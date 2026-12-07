"""Bearer-token authentication helpers."""

import hashlib
from datetime import datetime, timezone

from fastapi import Depends, Header, HTTPException, status

from app import database


def _token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def get_optional_user(
    authorization: str | None = Header(default=None),
) -> dict[str, str] | None:
    if authorization is None:
        return None
    scheme, separator, token = authorization.partition(" ")
    if not separator or scheme.casefold() != "bearer" or not token.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="유효한 Bearer 토큰이 필요합니다.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = database.get_user_for_session(
        _token_digest(token.strip()), datetime.now(timezone.utc).isoformat()
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="세션이 만료되었거나 유효하지 않습니다.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return {"id": user["id"], "email": user["email"], "name": user["name"]}


def require_user(user: dict[str, str] | None = Depends(get_optional_user)) -> dict[str, str]:
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="이 기능은 로그인 후 사용할 수 있습니다.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def token_hash(token: str) -> str:
    return _token_digest(token)
