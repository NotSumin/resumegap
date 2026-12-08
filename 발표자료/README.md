# 발표자료

이 폴더는 ResumeGap 프로젝트의 발표 산출물과 생성 도구를 보관합니다. 웹 앱과 FastAPI는 이 폴더를 참조하지 않으므로 자료를 이곳에 두어도 서비스 기능에는 영향이 없습니다.

- `output/`: 최종 발표용 PPTX와 한눈에 보기 이미지
- `.presentation-build/build-resumegap.mjs`: PPTX와 슬라이드 미리보기 생성 스크립트
- `.presentation-build/preview/`: 슬라이드별 SVG·PNG와 전체 미리보기 이미지

자료를 다시 생성하려면 이 폴더에서 `npm install`을 실행한 뒤 `npm run build`를 실행합니다. 스크립트는 실행한 위치와 관계없이 이 폴더 안의 `.presentation-build`와 `output`에 결과를 저장합니다.
