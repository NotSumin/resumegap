# ResumeGap

ResumeGap은 이력서와 채용 공고를 연결해 지원자가 준비할 다음 일을 정리하도록 돕는 생성형 AI 웹 앱입니다. 이력서·공고 분석, 지원 현황, 문서 정리, 면접 연습을 한곳에서 이어갑니다.

## 기술 구성

- Backend: FastAPI, SQLite, OpenAI API
- Frontend: React, Vite, Tailwind CSS
- API: `/api` 아래 JSON REST API. Vite 개발 서버와 Docker Nginx가 FastAPI로 요청을 전달합니다.

## 로컬 실행

Python 3.10 이상과 Node.js 22 이상이 필요합니다.

1. 백엔드 의존성을 설치합니다.

   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   Copy-Item .env.example .env
   ```

   `.env`에 사용할 OpenAI API 키를 설정한 뒤 다음 명령으로 서버를 실행합니다.

   ```powershell
   uvicorn app.main:app --reload --port 8000
   ```

2. 프로젝트 루트에서 프런트엔드를 실행합니다.

   ```powershell
   npm --prefix frontend ci
   npm run dev
   ```

3. `http://localhost:5173`에서 앱을 사용하고, `http://localhost:8000/docs`에서 API 문서를 확인합니다.

Vite는 `/api` 요청을 `http://localhost:8000`으로 프록시합니다. 개발 중에는 브라우저에 별도 API 주소를 넣지 않아도 됩니다.

## Docker Compose

`backend/.env.example`을 `backend/.env`로 복사하고 OpenAI API 키를 설정한 다음 프로젝트 루트에서 실행합니다.

```powershell
docker compose up --build
```

웹 앱은 `http://localhost`에서, FastAPI 문서는 `http://localhost:8000/docs`에서 확인할 수 있습니다. SQLite 데이터베이스는 Compose 볼륨에 보존됩니다.

## GitHub에서 받아 팀원이 실행하는 방법

저장소에는 프런트엔드와 FastAPI 백엔드, Docker 설정이 함께 포함됩니다. GitHub에 코드를 올리는 것만으로 서버가 자동 실행되지는 않으므로, 팀원은 저장소를 복제한 다음 각자 `backend/.env`를 만들고 Docker Compose 또는 로컬 실행 방법으로 두 서버를 시작해야 합니다.

```powershell
git clone <저장소 주소>
cd resumegap
Copy-Item backend/.env.example backend/.env
# backend/.env에서 필요한 키와 메일 설정을 입력
docker compose up --build
```

팀원 브라우저에서 `http://localhost`를 열면 Nginx가 `/api` 요청을 Compose의 FastAPI 서비스로 전달합니다. 데이터베이스는 `resumegap_data` 볼륨에 저장됩니다. `backend/.env`와 비밀 키는 커밋하지 말고, 각자 또는 배포 서비스의 보안 환경 변수로 관리하세요. GitHub Actions가 푸시와 PR에서 백엔드 문법, 프런트엔드 린트와 프로덕션 빌드를 확인합니다.

프런트엔드와 백엔드를 서로 다른 도메인에 배포할 때는 프런트엔드를 빌드하기 전에 `VITE_API_BASE_URL=https://<백엔드 도메인>/api`를 설정하고, 백엔드에는 `CORS_ORIGINS=https://<프런트엔드 도메인>`을 지정합니다. CORS 주소에는 실제 프런트엔드 출처만 넣으세요.

## 프로젝트 자료

- API 상세: [backend/API.md](backend/API.md)
- 프로젝트 기획 및 설계: [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)
- 발표 산출물과 생성 도구: [발표자료/README.md](발표자료/README.md)

## 데이터와 API 키

회원 데이터는 SQLite에 저장하고 비회원 데이터는 게스트 세션 단위로 처리합니다. OpenAI API 키는 `backend/.env`에만 두고 GitHub에 올리지 않습니다. 실제 서비스 배포 전에는 HTTPS, 비밀값 관리, 데이터 보존 기간, 접근 권한 정책을 별도로 설정해야 합니다.
