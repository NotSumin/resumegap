# 등록 API

기본 주소는 `http://localhost:8000/api`입니다. 등록 데이터는 SQLite 데이터베이스(`backend/resumegap.sqlite3`)에 저장되어 서버를 재시작해도 유지됩니다. 다른 파일을 사용하려면 서버 실행 환경에 `RESUMEGAP_DB_PATH`를 설정할 수 있습니다.

## 이력서 등록

`POST /resumes`는 이력서를 등록하고 `201 Created`와 등록된 리소스를 반환합니다.

요청 본문:

```json
{
  "name": "홍길동",
  "summary": "백엔드 개발자",
  "skills": ["Python", "FastAPI", "SQL"]
}
```

응답 본문:

```json
{
  "id": "생성된 UUID",
  "name": "홍길동",
  "summary": "백엔드 개발자",
  "skills": ["Python", "FastAPI", "SQL"]
}
```

## 채용 공고 등록

`POST /jobs`는 채용 공고를 등록하고 `201 Created`와 등록된 리소스를 반환합니다.

요청 본문:

```json
{
  "company": "좋은회사",
  "title": "백엔드 개발자",
  "description": "서비스 API 개발 및 운영",
  "required_skills": ["Python", "FastAPI", "PostgreSQL"]
}
```

응답 본문:

```json
{
  "id": "생성된 UUID",
  "company": "좋은회사",
  "title": "백엔드 개발자",
  "description": "서비스 API 개발 및 운영",
  "required_skills": ["Python", "FastAPI", "PostgreSQL"]
}
```

## 입력 규칙

- `name`, `company`, `title`은 공백만 입력할 수 없습니다.
- 문자열 앞뒤 공백은 제거됩니다.
- `skills`와 `required_skills`의 빈 값은 제거하고, 대소문자 기준 중복 항목은 첫 항목만 남깁니다.
- 정의되지 않은 요청 필드는 `422 Unprocessable Entity`로 거부합니다.
- ID 조회 경로는 `GET /resumes/{resume_id}`, `GET /jobs/{job_id}`입니다. 등록 목록은 각각 `GET /resumes`, `GET /jobs`에서 조회합니다.

## 매칭 분석

`POST /analyses/match`는 저장된 이력서와 공고의 ID를 받아 데이터베이스에서 정보를 읽어 매칭 결과를 계산합니다.

요청 본문:

```json
{
  "resume_id": "등록된 이력서 UUID",
  "job_id": "등록된 공고 UUID"
}
```

이력서 또는 공고 ID를 찾을 수 없으면 `404 Not Found`를 반환합니다.

개발 서버 실행은 `backend` 디렉터리에서 `uvicorn app.main:app --reload`를 사용합니다. Swagger UI는 `/docs`에서 확인할 수 있습니다.
