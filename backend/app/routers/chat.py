from typing import Literal
import logging

from fastapi import APIRouter
from openai import OpenAI
from pydantic import BaseModel, Field
from app.config import get_openai_api_key

router = APIRouter(prefix="/chat", tags=["chat"])
logger = logging.getLogger(__name__)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2_000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2_000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=12)


class ChatResponse(BaseModel):
    reply: str
    mode: Literal["ai", "rules"]


def _basic_reply(message: str) -> str:
    text = message.casefold()
    if any(word in text for word in ("이력서", "경력", "학력", "기술", "제목")):
        return "이력서 작성 메뉴에서 원문을 불러온 다음 학력·경력·기술을 확인해 주세요. 제목 추천과 일반 진단은 작성 화면에서 백엔드로 실행할 수 있어요."
    if any(word in text for word in ("자소서", "맞춤법", "자기소개")):
        return "자소서 메뉴에서 문항을 작성하고 ‘맞춤법·문장 다듬기’를 눌러 주세요. 저장하면 마이페이지에서 다시 확인할 수 있습니다."
    if any(word in text for word in ("공고", "매칭", "갭", "분석", "적합")):
        return "공고 매칭·갭 진단 메뉴에서 이력서와 채용 공고를 입력하면 조건별 근거와 보완점을 볼 수 있습니다."
    if any(word in text for word in ("면접", "질문", "연습")):
        return "AI 실전 모의면접 메뉴에서 연습 모드를 선택해 시작해 주세요. 답변과 피드백은 면접 기록으로 저장됩니다."
    if any(word in text for word in ("로그인", "회원", "계정", "저장")):
        return "회원 계정에 로그인하면 이력서, 자소서, 분석, 면접 연습을 마이페이지에서 이어서 볼 수 있습니다."
    return "이력서 작성, 자소서 코칭, 공고 매칭, 모의면접 중 어떤 준비가 궁금하신가요? 원하는 기능을 말해 주시면 해당 메뉴를 안내할게요."


@router.post("", response_model=ChatResponse, summary="메인 페이지 커리어 챗봇")
def chat(payload: ChatRequest) -> ChatResponse:
    api_key = get_openai_api_key()
    if not api_key:
        return ChatResponse(reply=_basic_reply(payload.message), mode="rules")
    try:
        history = [
            {"role": item.role, "content": item.content}
            for item in payload.history[-8:]
        ]
        response = OpenAI(api_key=api_key, timeout=20.0, max_retries=1).responses.create(
            model="gpt-6-luna",
            reasoning={"effort": "low"},
            instructions=(
                "당신은 굿바이브의 한국어 취업 준비 도우미입니다. 이력서 작성, 자소서 코칭, "
                "공고 매칭, 모의면접 메뉴를 간결하고 친절하게 안내하세요. 서비스에서 확인하지 않은 "
                "개인 자료나 지원 현황을 아는 척하지 말고, 합격을 보장하지 마세요."
            ),
            input=[*history, {"role": "user", "content": payload.message}],
        )
        reply = (response.output_text or "").strip()
        if reply:
            return ChatResponse(reply=reply[:4_000], mode="ai")
    except Exception as exc:
        logger.exception("Chat AI error, falling back to rules: %s", exc)
    return ChatResponse(reply=_basic_reply(payload.message), mode="rules")
