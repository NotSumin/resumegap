from fastapi import APIRouter, Depends, HTTPException, Response, status

from app import database
from app.auth import get_optional_user
import logging

router = APIRouter(prefix="/trash", tags=["trash"])
logger = logging.getLogger(__name__)


def _require_member(user: dict[str, str] | None) -> dict[str, str]:
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="휴지통은 회원 계정에서 이용할 수 있습니다.")
    return user


@router.get("", summary="내 휴지통 목록")
def list_trash(user: dict[str, str] | None = Depends(get_optional_user)) -> list[dict]:
    member = _require_member(user)
    return database.list_trash(member["id"])


@router.post("/{trash_id}/restore", status_code=status.HTTP_204_NO_CONTENT, summary="휴지통 항목 복구")
def restore_trash_item(
    trash_id: str,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> Response:
    member = _require_member(user)
    if not database.restore_from_trash(trash_id, member["id"]):
        logger.warning("Trash restore not found: trash_id=%s user=%s", trash_id, member["id"])
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="복구할 항목을 찾을 수 없습니다.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{trash_id}", status_code=status.HTTP_204_NO_CONTENT, summary="휴지통 항목 영구 삭제")
def permanently_delete_trash_item(
    trash_id: str,
    user: dict[str, str] | None = Depends(get_optional_user),
) -> Response:
    member = _require_member(user)
    if not database.permanently_delete_from_trash(trash_id, member["id"]):
        logger.warning("Trash delete not found: trash_id=%s user=%s", trash_id, member["id"])
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="삭제할 항목을 찾을 수 없습니다.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
