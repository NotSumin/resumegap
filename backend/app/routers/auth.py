import hashlib
import hmac
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status

from app import database
from app.auth import require_user, token_hash
from app.schemas import LoginRequest, TokenResponse, UserCreate, UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])
_PASSWORD_ITERATIONS = 310_000
_SESSION_DAYS = 30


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
        user=UserResponse(id=user["id"], email=user["email"], name=user["name"]),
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
        "password_hash": _hash_password(payload.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        database.create_user(user)
    except sqlite3.IntegrityError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="이미 가입된 이메일입니다.",
        ) from exc
    return _issue_session(user)


@router.post("/login", response_model=TokenResponse, summary="로그인")
def login(payload: LoginRequest) -> TokenResponse:
    user = database.get_user_by_email(payload.email)
    if user is None or not _verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="이메일 또는 비밀번호가 올바르지 않습니다.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return _issue_session(user)


@router.get("/me", response_model=UserResponse, summary="내 계정 조회")
def get_me(user: dict[str, str] = Depends(require_user)) -> UserResponse:
    return UserResponse(**user)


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
