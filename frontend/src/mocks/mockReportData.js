export const mockReportData = {
  reportId: 1,
  companyName: "(주)테크비전",
  position: "생성형 AI 플랫폼 백엔드 엔지니어",
  totalScore: 78,
  categoryScores: [
    { label: "기술 스택 일치도", score: 85 },
    { label: "직무 경험 연관성", score: 75 },
    { label: "우대 사항 충족도", score: 60 },
  ],
  evidences: [
    {
      jdReq: "LLM API 활용 서비스 개발 경험 (필수)",
      resumeSentence: "OpenAI API와 LangChain을 연동해 PDF 문서를 검색하는 챗봇을 개발함",
      matchLevel: "매우 높음",
    },
    {
      jdReq: "성능 최적화 및 트러블슈팅 경험 (우대)",
      resumeSentence: "응답 속도가 느린 문제를 해결하기 위해 청크 사이즈를 조정함",
      matchLevel: "보통 (수치 보완 필요)",
    },
  ],
  gaps: [
    {
      type: "필수",
      priority: "상",
      title: "데이터 정량적 성과 수치 부재",
      desc: "응답 시간 단축률(%)이나 처리량 수치가 명시되지 않았습니다.",
    },
    {
      type: "우대",
      priority: "중",
      title: "Vector DB 활용 역량 미표기",
      desc: "사용한 벡터 저장소(Chroma, FAISS 등) 기술명이 누락되었습니다.",
    },
  ],
  coaching: {
    before: "응답 속도가 느린 문제를 해결하기 위해 청크 사이즈를 조정함.",
    after: "대용량 PDF 검색 시 평균 응답 지연(4.5초) 문제를 해결하기 위해 문서 청크 사이즈(1000→500자) 최적화 및 비동기 API 처리를 적용하여 응답 속도를 42% 단축(2.6초)시켰습니다.",
    questions: [
      {
        q: "RAG 챗봇 개발 시 어떤 Vector DB를 사용하셨고, 청크 사이즈 결정 기준은 무엇인가요?",
        tip: "임베딩 모델의 토큰 제한과 검색 정확도 간의 트레이드오프를 중심으로 답변하세요.",
      },
    ],
  },
};
