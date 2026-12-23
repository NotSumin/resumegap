import hashlib
import hmac
import logging
import os
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from uuid import uuid4
from urllib.parse import quote

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from dotenv import load_dotenv
import httpx
try:
    import libsql
except ModuleNotFoundError:
    # libsql is optional for local SQLite development.  The database layer
    # already falls back to SQLite when Turso is not configured, so importing
    # the API must not fail just because the optional driver is absent.
    libsql = None

from app import database
from app.auth import require_user, token_hash
from app.schemas import (
    LoginRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    RecoveryByEmailRequest,
    RecoveryResponse,
    TokenResponse,
    UserCreate,
    UserProfileUpdate,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["auth"])
load_dotenv()
_PASSWORD_ITERATIONS = 310_000
_SESSION_DAYS = 30
_RECOVERY_TOKEN_MINUTES = 30
_RECOVERY_LIMIT_PER_HOUR = 3
_logger = logging.getLogger(__name__)
_INTEGRITY_ERRORS = (sqlite3.IntegrityError,)
if libsql is not None and hasattr(libsql, "Error"):
    _INTEGRITY_ERRORS = (sqlite3.IntegrityError, libsql.Error)


def _hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, _PASSWORD_ITERATIONS
    )
    return f"pbkdf2_sha256${_PASSWORD_ITERATIONS}${salt.hex()}${derived.hex()}"


def _verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, iterations, salt_hex, digest_hex = encoded.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        derived = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(iterations)
        )
        return hmac.compare_digest(derived.hex(), digest_hex)
    except (ValueError, TypeError):
        return False


def _issue_session(user: dict[str, str]) -> TokenResponse:
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(days=_SESSION_DAYS)
    database.create_session(token_hash(token), user["id"], expires_at.isoformat())
    return TokenResponse(
        access_token=token,
        expires_at=expires_at,
        user=UserResponse(
            id=user["id"], email=user["email"], name=user["name"],
            username=user.get("username"),
        ),
    )


def _brevo_ready() -> bool:
    return bool(os.getenv("BREVO_API_KEY") and os.getenv("SMTP_FROM"))


def _send_email(recipient: str, subject: str, body: str) -> None:
    api_key = os.environ["BREVO_API_KEY"]
    sender_email = os.environ["SMTP_FROM"]
    payload = {
        "sender": {"name": "goodvibe", "email": sender_email},
        "to": [{"email": recipient}],
        "subject": subject,
        "textContent": body,
    }
    with httpx.Client(timeout=15.0) as client:
        resp = client.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={
                "api-key": api_key,
                "accept": "application/json",
                "content-type": "application/json",
            },
            json=payload,
        )
        _logger.info("Brevo response: status=%s body=%s", resp.status_code, resp.text[:500])
        resp.raise_for_status()


def _may_send_recovery(user_id: str, purpose: str, now: datetime) -> bool:
    since = (now - timedelta(hours=1)).isoformat()
    if database.count_recent_recovery_attempts(user_id, purpose, since) >= _RECOVERY_LIMIT_PER_HOUR:
        return False
    database.record_recovery_attempt(user_id, purpose, now.isoformat())
    return True


def _generic_recovery_response() -> RecoveryResponse:
    return RecoveryResponse(
        message="요청을 처리했습니다. 계정 정보가 일치하면 등록된 이메일로 안내를 보냈습니다."
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="회원 가입",
)
def register(payload: UserCreate) -> TokenResponse:
    user = {
        "id": str(uuid4()),
        "email": payload.email.casefold(),
        "name": payload.name,
        "username": payload.username or f"user-{secrets.token_hex(4)}",
        "phone": None,
        "location": None,
        "birth_date": None,
        "photo_url": None,
        "password_hash": _hash_password(payload.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        database.create_user(user)
    except _INTEGRITY_ERRORS as exc:
        _logger.warning("Registration failed - duplicate email/username: %s", user["email"])
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="이메일 또는 아이디가 이미 사용 중입니다.",
        ) from exc
    except ValueError as exc:
        message = str(exc).lower()
        if "unique constraint" in message or "sqlite_constraint" in message:
            _logger.warning("Registration failed - duplicate email/username: %s", user["email"])
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="이메일 또는 아이디가 이미 사용 중입니다.",
            ) from exc
        raise
    return _issue_session(user)


@router.post("/login", response_model=TokenResponse, summary="로그인")
def login(payload: LoginRequest) -> TokenResponse:
    user = database.get_user_by_identifier(payload.login_identifier)
    if user is None or not _verify_password(payload.password, user["password_hash"]):
        _logger.warning("Login failed for identifier: %s", payload.login_identifier)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="아이디 또는 비밀번호가 올바르지 않습니다.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return _issue_session(user)


@router.post("/recovery/username", response_model=RecoveryResponse, summary="아이디 찾기 이메일 발송")
def recover_username(payload: RecoveryByEmailRequest) -> RecoveryResponse:
    if not _brevo_ready():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="계정 복구 메일 설정이 필요합니다. 관리자에게 문의해 주세요.",
        )
    user = database.get_user_by_email(payload.email)
    if user is None:
        return _generic_recovery_response()
    now = datetime.now(timezone.utc)
    rate_ok = _may_send_recovery(user["id"], "username", now)
    if not rate_ok:
        return _generic_recovery_response()
    account_id = user.get("username") or user["email"]
    try:
        _send_email(
            user["email"],
            "goodvibe 아이디 안내",
            f"안녕하세요, {user['name']}님.\n\n회원님의 goodvibe 아이디는 다음과 같습니다.\n\n{account_id}\n\n본인이 요청하지 않았다면 이 메일을 무시해 주세요.",
        )
    except (OSError, httpx.HTTPError, ValueError):
        _logger.exception("Unable to send username recovery email")
    return _generic_recovery_response()


@router.post("/password-reset/request", response_model=RecoveryResponse, summary="비밀번호 재설정 이메일 발송")
def request_password_reset(payload: PasswordResetRequest) -> RecoveryResponse:
    if not _brevo_ready():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="계정 복구 메일 설정이 필요합니다. 관리자에게 문의해 주세요.",
        )
    user = database.get_user_by_identifier(payload.identifier)
    if user is None:
        return _generic_recovery_response()
    now = datetime.now(timezone.utc)
    rate_ok = _may_send_recovery(user["id"], "password_reset", now)
    if not rate_ok:
        return _generic_recovery_response()
    raw_token = secrets.token_urlsafe(32)
    hashed_token = token_hash(raw_token)
    database.create_recovery_token({
        "token_hash": hashed_token,
        "user_id": user["id"],
        "purpose": "password_reset",
        "expires_at": (now + timedelta(minutes=_RECOVERY_TOKEN_MINUTES)).isoformat(),
        "created_at": now.isoformat(),
        "used_at": None,
    })
    public_url = os.getenv("APP_PUBLIC_URL", "http://localhost:5173").rstrip("/")
    reset_url = f"{public_url}/reset-password?token={quote(raw_token)}"
    try:
        _send_email(
            user["email"],
            "goodvibe 비밀번호 재설정",
            f"안녕하세요, {user['name']}님.\n\n아래 링크에서 30분 안에 비밀번호를 재설정해 주세요.\n\n{reset_url}\n\n본인이 요청하지 않았다면 링크를 사용하지 말고 이 메일을 무시해 주세요.",
        )
    except (OSError, httpx.HTTPError, ValueError):
        database.delete_recovery_token(hashed_token)
        _logger.exception("Unable to send password reset email")
    return _generic_recovery_response()


@router.post("/password-reset/confirm", response_model=RecoveryResponse, summary="비밀번호 재설정 완료")
def confirm_password_reset(payload: PasswordResetConfirm) -> RecoveryResponse:
    user_id = database.consume_password_reset_token(
        token_hash(payload.token),
        datetime.now(timezone.utc).isoformat(),
        _hash_password(payload.new_password),
    )
    if user_id is None:
        _logger.warning("Password reset token invalid or expired")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="재설정 링크가 만료되었거나 이미 사용되었습니다.",
        )
    return RecoveryResponse(message="비밀번호를 변경했습니다. 새 비밀번호로 로그인해 주세요.")


@router.get("/me", response_model=UserResponse, summary="내 계정 조회")
def get_me(user: dict[str, str] = Depends(require_user)) -> UserResponse:
    record = database.get_user(user["id"])
    if record is None:
        _logger.warning("User not found: id=%s", user["id"])
        raise HTTPException(status_code=404, detail="회원 정보를 찾을 수 없습니다.")
    return UserResponse.model_validate(record)


@router.patch("/profile", response_model=UserResponse, summary="내 프로필 수정")
def update_profile(
    payload: UserProfileUpdate,
    user: dict[str, str] = Depends(require_user),
) -> UserResponse:
    changes = payload.model_dump(mode="json", exclude_unset=True)
    updated = database.update_user_profile(user["id"], changes)
    if updated is None:
        _logger.warning("Profile update failed - user not found: id=%s", user["id"])
        raise HTTPException(status_code=404, detail="회원 정보를 찾을 수 없습니다.")
    return UserResponse.model_validate(updated)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="로그아웃")
def logout(
    response: Response,
    user: dict[str, str] = Depends(require_user),
    authorization: str = Header(),
) -> Response:
    del user
    _, _, token = authorization.partition(" ")
    database.delete_session(token_hash(token.strip()))
    response.status_code = status.HTTP_204_NO_CONTENT
    return response
