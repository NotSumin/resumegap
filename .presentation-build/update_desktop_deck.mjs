import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

const runtimeModules = "C:\\Program Files\\WindowsApps\\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\\dependencies\\node\\node_modules";
const skillDir = "C:\\Users\\404_12'\\.codex\\plugins\\cache\\openai-primary-runtime\\presentations\\26.1218.11356\\skills\\presentations";
const { FileBlob, PresentationFile } = await import(pathToFileURL(path.join(runtimeModules, "@oai", "artifact-tool", "dist", "artifact_tool.mjs")).href);
const { finalizePresentation } = await import(pathToFileURL(path.join(skillDir, "container_tools", "artifact_tool_utils.mjs")).href);

const sourcePath = "C:\\Users\\404_12'\\Desktop\\goodvibe_al_커리어코치_프로젝트발표_웹시연.pptx";
const workspaceDir = "D:\\goodvibe\\resumegap";
const draftDir = path.join(workspaceDir, ".presentation-build", "desktop-edit");
const outputDir = path.join(workspaceDir, "presentation-output");
const candidatePath = path.join(draftDir, "site-based-candidate.pptx");
const finalPath = path.join(outputDir, "goodvibe_al_커리어코치_프로젝트발표_웹시연_사이트반영.pptx");
const scriptPath = path.join(workspaceDir, ".presentation-build", "speaker-script.md");
await fs.mkdir(draftDir, { recursive: true });
await fs.mkdir(outputDir, { recursive: true });

const presentation = await PresentationFile.importPptx(await FileBlob.load(sourcePath));
console.log("Imported source deck", presentation.slides.items.length);
if (presentation.slides.items.length !== 13) throw new Error(`원본 슬라이드 수 확인 실패: ${presentation.slides.items.length}`);
const snapshot = await presentation.inspect({
  select: "$.slides[*]",
  include: ["id", "index", "elements.id", "elements.name", "elements.text"],
});
console.log("Inspected shapes", snapshot.recordCount);
const elementsBySlide = snapshot.records.map((slide) => new Map((slide.elements ?? []).map((element) => [element.name, element])));
console.log("Indexed slide elements");
function setText(slideNumber, name, value) {
  const element = elementsBySlide[slideNumber - 1]?.get(name);
  if (!element) throw new Error(`슬라이드 ${slideNumber} 요소를 찾지 못했습니다: ${name}`);
  console.log("Editing", slideNumber, name);
  presentation.resolve(element.id).text = value;
  console.log("Edited", slideNumber, name);
}

const edits = {
  1: {
    "cover-access": "비회원은 첨부 자료로 이용하고, 회원은 저장 자료로 이어서 준비합니다",
  },
  2: {
    "slide-title": "홈에서 준비할 기능으로 바로 이동합니다",
    "slide-subtitle": "이력서 작성부터 모의 면접까지 메뉴 흐름으로 연결합니다",
    "step-1-title": "이력서 작성",
    "step-1-detail": "기본 정보와 경력 입력",
    "step-2-title": "자소서 작성",
    "step-2-detail": "필수 문항 작성",
    "step-3-title": "기업 분석",
    "step-3-detail": "공고 요구사항 확인",
    "step-4-title": "AI 코칭",
    "step-4-detail": "저장 자료 분석",
    "step-5-title": "모의 면접",
    "step-5-detail": "유형과 자료 선택",
    "flow-bottom-label": "다섯 가지 메뉴에서 준비 단계를 이어갑니다",
    "flow-bottom-note": "이력서 작성   자소서 작성   기업 분석   AI 코칭   모의 면접",
  },
  3: {
    "slide-title": "회원은 저장하고, 비회원은 첨부해 이용합니다",
    "slide-subtitle": "로그인 상태에 따라 자료 선택과 저장 방식이 달라집니다",
    "guest-all": "자료를 직접 첨부",
    "guest-detail": "이력서·자기소개서 작성\n공고 분석·면접 연습",
    "guest-save": "비회원 자료는 저장되지 않습니다",
    "member-all": "계정 저장 자료 활용",
    "member-detail": "저장한 이력서와 자소서 선택\n마이페이지에서 자료 관리",
    "member-security": "AI 코칭은 로그인 후 이용",
    "save-prompt": "면접 화면에서 회원은 저장 자료, 비회원은 첨부 자료를 선택합니다",
  },
  4: {
    "slide-title": "공고 분석에서 요구 조건과 근거를 확인합니다",
    "slide-subtitle": "URL을 입력하고 분석해 공고 내용과 조건별 현황을 살펴봅니다",
    "match-example-label": "분석 결과에서 확인하는 항목",
    "match-score-note": "실제 항목과 결과는 선택한 공고와 이력서에 따라 달라집니다",
  },
  5: {
    "slide-title": "문항별로 작성하고 AI 코칭을 실행합니다",
    "slide-subtitle": "지원 동기·직무 경험·성장 과정 문항을 한 화면에서 작성합니다",
    "rewrite-original-label": "필수 문항",
    "rewrite-original": "지원 동기\n직무 경험 및 역량\n성장 과정",
    "rewrite-questions-label": "작성 화면에서 확인",
    "rewrite-questions": "작성 힌트\n글자 수 확인\n문항 복사",
    "rewrite-result-label": "AI 코칭",
    "rewrite-result": "맞춤법과 표현을 교정하고\n문항별 역량을 점검합니다",
    "rewrite-structure-title": "추가 문항 선택",
    "rewrite-motivation": "직접 문항 추가",
    "rewrite-growth": "성취 경험 · 실패 극복 · 입사 후 포부",
    "rewrite-strength": "프로젝트 경험 · 장단점 · 갈등 해결",
    "rewrite-rule": "원하는 문항을 선택해 작성하고 코칭을 실행합니다",
  },
  7: {
    "slide-title": "회원은 저장한 자료를 이어서 관리합니다",
    "slide-subtitle": "이력서와 자기소개서를 계정에 보관하고 다음 작업에 활용합니다",
    "app-stage-name-0": "이력서 보관",
    "app-stage-name-1": "자소서 보관",
    "app-stage-name-2": "자료 선택",
    "app-stage-name-3": "작성 이어가기",
    "app-fields-title": "회원 계정에서 확인할 자료",
    "app-fields": "저장한 이력서와 자기소개서\n마이페이지에서 자료 확인 및 선택",
    "mypage-title": "비회원 이용",
    "mypage-body": "공고와 이력서 직접 첨부\n자료 저장 없이 면접 연습",
    "deadline-callout-text": "AI 코칭은 로그인 후 저장한 이력서 또는 자소서를 선택해 이용합니다",
  },
  8: {
    "slide-title": "면접 유형을 고르고 답변을 연습합니다",
    "slide-subtitle": "공고와 이력서 자료를 바탕으로 질문과 꼬리 질문을 이어갑니다",
    "star-0-letter": "01",
    "star-0-title": "직무 기술 면접",
    "star-0-detail": "직무 지식과 경험",
    "star-1-letter": "02",
    "star-1-title": "역량 갭 면접",
    "star-1-detail": "보완할 역량 확인",
    "star-2-letter": "03",
    "star-2-title": "인성 · STAR 면접",
    "star-2-detail": "상황과 행동, 결과",
    "star-3-letter": "Q",
    "star-3-title": "질문 목록",
    "star-3-detail": "시작 전에 미리보기",
    "interview-feedback": "진행 방식",
    "interview-feedback-detail": "질문에 답하기\n답변에 맞춰 꼬리 질문\n직접 종료할 때까지 계속",
    "interview-history-title": "시작 전 준비",
    "interview-history-body": "공고와 이력서를 선택하거나 첨부합니다\n회사 정보와 질문 목록을 확인합니다\n자료를 모두 선택하면 면접을 시작합니다",
  },
  12: {
    "slide-title": "현재 흐름을 다듬고 다음 기능으로 이어갑니다",
    "slide-subtitle": "작성·분석·면접 화면을 바탕으로 자료 연결을 보완합니다",
    "roadmap-0-title": "현재 화면",
    "roadmap-0-lines": "이력서 작성\n자소서 작성\n기업 분석·면접 준비",
    "roadmap-1-title": "자료 연결",
    "roadmap-1-lines": "공고와 이력서 입력\n회원 저장 자료 선택\n비회원 첨부 이용",
    "roadmap-2-title": "사용성 보완",
    "roadmap-2-lines": "분석 결과 확인\n자료 선택 흐름 점검\n화면 안내 개선",
    "roadmap-3-title": "추가 검토",
    "roadmap-3-lines": "지원 현황 연결\n문서 내보내기\n면접 연습 기능 확장",
    "roadmap-close": "현재 화면의 흐름을 안정적으로 연결하는 데 집중합니다",
  },
};

const scriptNotes = [
  "안녕하세요. 저희 네 명이 만든 goodvibe AI 커리어 코치를 소개하겠습니다. 이 사이트에서는 이력서 작성, 자기소개서 작성, 기업 분석, AI 코칭, 모의 면접 메뉴로 취업 준비를 이어갈 수 있습니다. 오늘은 실제 사이트의 화면 흐름과 팀 프로젝트 구성을 차례로 소개하겠습니다.",
  "홈 화면에는 이력서 작성, 자소서 작성, 기업 분석, AI 코칭, 모의 면접 메뉴가 있습니다. 각 메뉴로 이동하면서 지원 준비를 이어가도록 구성했습니다. 지금부터 각 화면에서 실제로 할 수 있는 일을 살펴보겠습니다.",
  "비회원은 이력서와 자기소개서를 작성하고, 공고를 분석하거나 자료를 첨부해 면접 연습을 할 수 있습니다. 비회원 자료는 저장되지 않습니다. 회원은 로그인한 뒤 저장한 자료를 선택해 이어서 이용할 수 있습니다. AI 코칭 화면은 로그인이 필요하다는 안내를 확인했습니다.",
  "기업 분석 화면에서는 채용 공고 URL을 입력하고 공고 분석을 실행합니다. 결과 화면에서 실제 공고 요구사항과 외부 기업 정보, 조건별 충족 현황을 확인하도록 만들었습니다. 표에 있는 항목은 화면 구성을 설명하기 위한 예시이며, 실제 결과는 선택한 공고와 이력서에 따라 달라집니다.",
  "자기소개서 작성 화면에는 지원 동기, 직무 경험과 역량, 성장 과정 문항이 있습니다. 작성 힌트와 글자 수를 확인하고, 추가 문항도 선택하거나 직접 만들 수 있습니다. 문항을 작성한 뒤 AI 코칭을 실행하면 맞춤법과 표현, 역량을 점검하는 흐름입니다.",
  "채용 공고 원문에 적힌 직무와 자격 조건을 먼저 확인하고, 기업 정보는 출처와 확인 날짜를 함께 살펴봅니다. 공고에 적힌 내용과 외부 참고 정보를 나누어 보여주면 자료를 더 정확히 해석할 수 있습니다.",
  "회원은 이력서와 자기소개서를 계정에 저장하고 마이페이지에서 관리합니다. 비회원은 공고와 이력서를 직접 첨부해 면접 연습에 사용할 수 있고 자료는 저장되지 않습니다. AI 코칭은 로그인 후 저장한 문서를 선택해 이용합니다.",
  "모의 면접 화면에서는 직무 기술 면접, 역량 갭 면접, 인성 STAR 면접을 선택할 수 있습니다. 공고와 이력서를 선택하거나 첨부하고 질문 목록을 확인한 뒤 시작합니다. 진행 방식은 질문에 답하고 꼬리 질문을 받은 다음, 종료할 때까지 계속 이어지는 구조입니다.",
  "프런트엔드는 React와 Vite를 사용했습니다. pages에 화면을 두고 features에 기능을 나누며 api 경로로 서버와 연결합니다. 백엔드는 FastAPI입니다. routers가 기능별 API를 제공하고 services가 매칭과 문서, 면접 처리를 합니다. main.py는 앱과 라우터를 등록합니다. database.py는 SQLite와 libsql 또는 Turso 연결 및 CRUD를 맡고, auth.py는 PBKDF2 비밀번호 해싱과 세션 인증을 담당합니다. schemas.py에는 요청과 응답 모델을 정의했습니다.",
  "저희 팀은 권일구, 조수민, 박성현, 황용현 네 명입니다. 각자 맡은 기능과 구체적으로 한 일, 완성한 결과를 한 가지씩 말씀드리겠습니다. 권일구 팀원부터 담당 작업과 결과를 소개하겠습니다. 이어서 조수민, 박성현, 황용현 팀원 순서로 말씀드리겠습니다.",
  "이번 프로젝트에서 기억에 남는 어려움과 해결 과정을 각자 나누겠습니다. 맡은 기능을 구현하면서 어떤 점을 배웠는지, 팀으로 맞춰 가며 느낀 점이 무엇이었는지 한 문장씩 말씀드리겠습니다.",
  "앞으로는 현재의 작성, 분석, 면접 흐름이 안정적으로 이어지도록 보완하겠습니다. 그다음 회원 저장 자료와 분석 결과를 더 편하게 연결하고, 지원 현황이나 문서 내보내기처럼 추가할 기능을 검토하겠습니다. 이 장은 이후 발전 방향을 정리했습니다.",
  "마지막으로 배포된 사이트에서 직접 확인해 보겠습니다. 링크를 누르면 이력서 작성 페이지가 열립니다. 상단 메뉴에서 자기소개서 작성, 기업 분석, AI 코칭, 모의 면접 화면으로 이동할 수 있습니다. 지금까지 goodvibe AI 커리어 코치를 소개해 드렸습니다. 감사합니다.",
];

for (const [slideNumberString, map] of Object.entries(edits)) {
  const slideNumber = Number(slideNumberString);
  for (const [name, value] of Object.entries(map)) setText(slideNumber, name, value);
}
console.log("Updated visible text");
for (let index = 0; index < presentation.slides.items.length; index += 1) {
  presentation.slides.getItem(index).speakerNotes.text = scriptNotes[index];
}
console.log("Updated speaker notes");

const exported = await PresentationFile.exportPptx(presentation);
console.log("Created PPTX export blob");
await exported.save(candidatePath);
console.log("Saved candidate", candidatePath);
const sourceBytes = await fs.readFile(sourcePath);
const sourceSha256 = createHash("sha256").update(sourceBytes).digest("hex");
const finalResult = await finalizePresentation({
  candidatePath,
  finalPath,
  workspaceDir,
  pythonExecutable: "C:\\Program Files\\WindowsApps\\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\\dependencies\\python\\python.exe",
  integrityValidatorPath: path.join(skillDir, "container_tools", "inspect_presentation_package_integrity.py"),
  layoutValidatorPath: path.join(skillDir, "container_tools", "inspect_presentation_layout_geometry.py"),
  requestedSlideCount: 13,
  sourcePresentationPath: sourcePath,
  expectedSlideSizeEmu: "12192000,6858000",
  layoutArgs: ["--cover-role", "preserve", "--expected-slide-size-emu", "12192000,6858000", "--validate-bullet-geometry"],
  fontPolicy: { basis: "reference", families: ["Malgun Gothic"], referencePath: sourcePath, referenceSha256: sourceSha256 },
  verifyArtifactToolImport: true,
  receiptPath: path.join(draftDir, "validation.json"),
});

const titles = [
  "goodvibe AI 커리어 코치",
  "홈에서 준비할 기능으로 바로 이동합니다",
  "회원은 저장하고, 비회원은 첨부해 이용합니다",
  "공고 분석에서 요구 조건과 근거를 확인합니다",
  "문항별로 작성하고 AI 코칭을 실행합니다",
  "공고 원문과 기업 정보를 출처별로 나눕니다",
  "회원은 저장한 자료를 이어서 관리합니다",
  "면접 유형을 고르고 답변을 연습합니다",
  "4인 팀이 기능을 나눠 goodvibe AI를 만들었습니다",
  "팀원별 맡은 작업과 기여를 정리합니다",
  "프로젝트를 하며 배운 점과 느낀 점",
  "현재 흐름을 다듬고 다음 기능으로 이어갑니다",
  "웹에서 프로젝트 바로 체험하기",
];
const markdown = [
  "# goodvibe AI 커리어 코치 발표 대본",
  "",
  "**예상 발표 시간** 약 4~5분  ",
  "**발표자료** goodvibe_al_커리어코치_프로젝트발표_웹시연.pptx",
  "",
  ...scriptNotes.flatMap((note, index) => [`## ${index + 1}. ${titles[index]}`, "", note, ""]),
  "### 발표 전 확인",
  "",
  "- 10번 슬라이드에서 네 팀원이 실제 맡은 기능과 결과를 차례로 말합니다.",
  "- 11번 슬라이드에서 네 팀원이 실제 어려움과 배운 점을 한 문장씩 말합니다.",
  "- 7번 슬라이드의 마이페이지 자료 관리는 로그인 상태에서 시연합니다.",
  "- 4번 슬라이드 표는 공고 분석 화면의 항목 설명이며 고정된 실제 분석 결과가 아닙니다.",
].join("\n");
await fs.writeFile(scriptPath, markdown, "utf8");
console.log(JSON.stringify({ finalPath, validation: finalResult, slideCount: presentation.slides.items.length, scriptPath }, null, 2));
