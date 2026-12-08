# ResumeGap 프로젝트 기획

## 1. 문제와 목표

구직자는 이력서, 채용 공고, 자기소개서, 지원 일정, 면접 준비를 서로 다른 문서와 서비스에서 관리합니다. ResumeGap은 이 자료를 한 흐름으로 묶고, 공고의 요구 조건과 이력서의 근거를 비교해 다음 준비 행동을 제안합니다. AI 결과는 참고 정보이며 합격을 보장하거나 자동으로 판단하지 않습니다.

## 2. 페르소나와 핵심 과업

**주 사용자:** 여러 회사에 지원하는 취업 준비생 또는 초기 경력자. 공고마다 요구 역량을 비교하고, 자기 경험을 직무에 맞게 정리하며, 마감일과 면접 준비를 놓치지 않으려 합니다.

**핵심 과업:**

1. 이력서와 경력 근거를 저장하고 수정합니다.
2. 채용 공고를 등록하고 요구 역량을 확인합니다.
3. 이력서 근거와 공고 요건의 일치 항목 및 보완할 항목을 봅니다.
4. 지원 단계와 마감일, 다음 할 일을 기록합니다.
5. 자기소개서와 면접 답변을 연습하고 다시 확인합니다.

## 3. 기능 범위

| 영역 | 기능 |
| --- | --- |
| 계정 | 회원가입, 로그인, 로그아웃, 게스트 세션 |
| 이력서 | CRUD, 파일에서 텍스트 추출, OpenAI 기반 항목 정리 |
| 채용 공고 | CRUD, 공고 URL 분석, 요건 구조화 |
| 매칭 | 요건별 근거와 누락 역량을 JSON으로 제공하고 저장 |
| 지원 관리 | 회사·단계·마감일·다음 할 일 CRUD 및 대시보드 요약 |
| 문서 | 자기소개서 초안과 수정 이력 관리 |
| 면접 | 직무별 질문 생성, 답변 저장, 답변 개선 피드백 |

## 4. 사용자 흐름과 내비게이션

```mermaid
flowchart LR
  Home[홈] --> Resume[이력서 작성·관리]
  Home --> Job[공고 등록·분석]
  Job --> Match[요건별 매칭 결과]
  Match --> Docs[자기소개서·문서]
  Match --> Apply[지원 현황]
  Apply --> Interview[면접 연습]
  Resume --> Interview
  Home --> Account[로그인·회원가입]
  Account --> MyPage[마이페이지]
```

## 5. 유스케이스 다이어그램

```mermaid
flowchart LR
  User[구직자]
  Guest[비회원]
  subgraph ResumeGap
    R1((이력서 관리))
    R2((공고 분석))
    R3((매칭 근거 확인))
    R4((지원 현황 관리))
    R5((문서 수정))
    R6((면접 연습))
    R7((계정에 저장))
  end
  User --> R1
  User --> R2
  User --> R3
  User --> R4
  User --> R5
  User --> R6
  User --> R7
  Guest --> R1
  Guest --> R2
  Guest --> R3
  Guest --> R4
  Guest --> R5
  Guest --> R6
```

## 6. 도메인 클래스 다이어그램

```mermaid
classDiagram
  class User {
    +id
    +email
    +name
  }
  class Resume {
    +id
    +name
    +summary
    +skills
    +sections
  }
  class Job {
    +id
    +company
    +title
    +required_skills
    +qualifications
  }
  class Analysis {
    +id
    +match_score
    +evidence
    +recommendations
  }
  class Application {
    +id
    +stage
    +deadline_at
    +next_action
  }
  class Document {
    +id
    +type
    +content
    +revision
  }
  class Interview {
    +id
    +mode
    +questions
    +answers
  }
  User "1" --> "0..*" Resume
  User "1" --> "0..*" Job
  Resume "1" --> "0..*" Analysis
  Job "1" --> "0..*" Analysis
  Job "1" --> "0..*" Application
  Application "0..1" --> "0..*" Document
  Application "0..1" --> "0..*" Interview
  Resume "0..1" --> "0..*" Interview
```

## 7. AI와 프롬프트 설계

- 공고 URL과 이력서 추출은 FastAPI에서 OpenAI API를 호출하고 구조화된 JSON으로 반환합니다.
- 이력서에 없는 경험이나 기술을 만들어 내지 않도록 프롬프트에 명시합니다.
- 매칭 근거와 원문을 함께 보여 사용자가 직접 검토하도록 합니다.
- fine-tuning은 현재 구현 범위가 아닙니다. 동의된 데이터의 비식별화, 검수된 예시, 평가셋과 기준을 먼저 마련한 뒤 필요성을 검증하는 후속 단계로 둡니다.

## 8. QA 및 배포

- 단위 QA: 매칭 점수, 입력 검증, 권한 확인, 데이터 직렬화
- 통합 QA: FastAPI CRUD와 SQLite, React 프록시, 게스트 쿠키, OpenAI 실패 응답
- 배포 구성: FastAPI와 React/Nginx 이미지를 Docker Compose로 실행하고 SQLite는 named volume에 보존
- 개인 정보와 API 키는 저장소에 올리지 않습니다.
