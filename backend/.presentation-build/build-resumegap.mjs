import fs from "node:fs/promises";
import path from "node:path";

const workspaceDir = process.cwd();
const buildDir = path.join(workspaceDir, ".presentation-build");
const outputDir = path.join(workspaceDir, "output");
const finalPath = path.join(outputDir, "ResumeGap_서비스소개.pptx");
const runtimeModules = "C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1205-1369-0_26.1205.1369.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules";
const PptxGenJS = (await import(new URL(`file:///${runtimeModules.replaceAll("\\", "/")}/pptxgenjs/dist/pptxgen.es.js`))).default;
const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "ResumeGap 팀";
pptx.subject = "ResumeGap 서비스 기획 발표";
pptx.title = "ResumeGap 서비스 소개";
pptx.company = "ResumeGap";
const fontFamily = "Arial";
pptx.theme = {
  headFontFace: fontFamily,
  bodyFontFace: fontFamily,
  lang: "ko-KR",
};
const C = {
  navy: "#15324F",
  ink: "#1B2B3A",
  orange: "#E97823",
  orangePale: "#FFF0E3",
  bluePale: "#EAF0F5",
  paper: "#F7F5F0",
  gray: "#586675",
  gray2: "#7A8793",
  line: "#D6DDE4",
  white: "#FFFFFF",
  green: "#28765B",
  greenPale: "#E7F3EC",
  yellowPale: "#FFF4D6",
  purplePale: "#F0ECF8",
};

const presentation = {
  slides: {
    items: [],
    add() {
      const slide = pptx.addSlide();
      slide._previewElements = [];
      slide._previewBackground = C.paper;
      this.items.push(slide);
      return slide;
    },
  },
};

const toInches = (value) => value / 96;
const toHex = (value) => (value || "#000000").replace("#", "");
const previewColor = (value) => `#${toHex(value)}`;

function addRect(slide, name, left, top, width, height, fill, lineFill = "none", lineWidth = 0) {
  slide._previewElements.push({ type: "rect", name, left, top, width, height, fill, lineFill, lineWidth });
  return slide.addShape(pptx.ShapeType.rect, {
    x: toInches(left), y: toInches(top), w: toInches(width), h: toInches(height),
    fill: { color: toHex(fill) },
    line: { color: toHex(lineFill === "none" ? fill : lineFill), transparency: lineFill === "none" || lineWidth === 0 ? 100 : 0, width: lineWidth * 0.75 },
    objectName: name,
  });
}

function addText(slide, name, text, left, top, width, height, options = {}) {
  slide._previewElements.push({ type: "text", name, text, left, top, width, height, options: { ...options } });
  return slide.addText(text, {
    x: toInches(left), y: toInches(top), w: toInches(width), h: toInches(height),
    fontFace: fontFamily,
    fontSize: Number.parseFloat(options.fontSize || "17pt"),
    color: toHex(options.color || C.ink),
    bold: options.bold || false,
    align: options.alignment || "left",
    valign: options.verticalAlignment === "top" ? "top" : "mid",
    margin: 0,
    breakLine: false,
    fit: "shrink",
    paraSpaceAfterPt: 0,
    objectName: name,
  });
}

function addLabel(slide, name, text, left, top, width, fill = C.orangePale, color = C.orange) {
  addRect(slide, `${name}-fill`, left, top, width, 31, fill);
  addText(slide, name, text, left + 10, top, width - 20, 31, {
    fontSize: "11.5pt",
    bold: true,
    color,
    alignment: "center",
  });
}

function addNotes(slide, cues) {
  slide.addNotes(cues.join("\n\n"));
}

function bodySlide(title, subtitle) {
  const slide = presentation.slides.add();
  slide._previewBackground = C.paper;
  slide.background = { color: toHex(C.paper) };
  addText(slide, "slide-title", title, 72, 42, 1136, 58, { fontSize: "29pt", bold: true, color: C.navy });
  addText(slide, "slide-subtitle", subtitle, 72, 105, 1136, 38, { fontSize: "15pt", color: C.gray });
  addRect(slide, "title-accent", 72, 155, 58, 5, C.orange);
  addText(slide, "slide-number", String(presentation.slides.items.length), 1172, 674, 42, 20, { fontSize: "10pt", color: C.gray2, alignment: "right" });
  return slide;
}

function flowStep(slide, index, title, detail, left, top, width = 190) {
  addRect(slide, `step-${index}-surface`, left, top, width, 112, C.white, C.line, 1);
  addRect(slide, `step-${index}-number`, left, top, 42, 42, C.orange);
  addText(slide, `step-${index}-number-text`, String(index), left, top, 42, 42, {
    fontSize: "17pt", bold: true, color: C.white, alignment: "center",
  });
  addText(slide, `step-${index}-title`, title, left + 16, top + 51, width - 32, 29, {
    fontSize: "17pt", bold: true, color: C.navy,
  });
  addText(slide, `step-${index}-detail`, detail, left + 16, top + 81, width - 32, 24, {
    fontSize: "11.5pt", color: C.gray,
  });
}

// Cover
{
  const slide = presentation.slides.add();
  slide._previewBackground = C.paper;
  slide.background = { color: toHex(C.paper) };
  addRect(slide, "cover-top-rule", 0, 0, 1280, 10, C.orange);
  addText(slide, "cover-kicker", "서비스 기획 발표", 76, 92, 310, 30, {
    fontSize: "14pt", bold: true, color: C.orange,
  });
  addText(slide, "cover-title", "ResumeGap", 72, 155, 590, 84, {
    fontSize: "48pt", bold: true, color: C.navy,
  });
  addText(slide, "cover-subtitle", "지원 준비를 한 흐름으로", 76, 255, 590, 55, {
    fontSize: "28pt", bold: true, color: C.ink,
  });
  addText(slide, "cover-description", "이력서 분석부터 문서 수정, 지원 관리와 면접 연습까지", 78, 326, 560, 52, {
    fontSize: "17pt", color: C.gray,
  });
  addRect(slide, "cover-left-accent", 76, 418, 5, 108, C.orange);
  addText(slide, "cover-purpose", "공고의 요구와 내 경험을 연결하고\n다음 준비를 구체적으로 안내합니다", 98, 416, 500, 116, {
    fontSize: "21pt", color: C.navy, bold: true,
  });

  addRect(slide, "cover-experience-box", 740, 155, 190, 76, C.white, C.line, 1);
  addText(slide, "cover-experience", "내 경험", 750, 155, 170, 76, { fontSize: "19pt", bold: true, color: C.navy, alignment: "center" });
  addRect(slide, "cover-plus-box", 947, 155, 42, 76, C.orangePale);
  addText(slide, "cover-plus", "+", 947, 155, 42, 76, { fontSize: "26pt", bold: true, color: C.orange, alignment: "center" });
  addRect(slide, "cover-job-box", 1006, 155, 190, 76, C.white, C.line, 1);
  addText(slide, "cover-job", "채용 공고", 1016, 155, 170, 76, { fontSize: "19pt", bold: true, color: C.navy, alignment: "center" });
  addRect(slide, "cover-left-line", 835, 231, 2, 57, C.orange);
  addRect(slide, "cover-right-line", 1101, 231, 2, 57, C.orange);
  addRect(slide, "cover-join-line", 835, 286, 268, 2, C.orange);
  addRect(slide, "cover-down-line", 968, 288, 2, 40, C.orange);
  addRect(slide, "cover-match-box", 842, 328, 254, 78, C.navy);
  addText(slide, "cover-match", "요구 조건별 매칭", 856, 328, 226, 78, { fontSize: "19pt", bold: true, color: C.white, alignment: "center" });
  addRect(slide, "cover-output-rule", 968, 406, 2, 49, C.orange);
  addText(slide, "cover-output", "문서 수정   지원 관리   면접 연습", 754, 462, 430, 44, {
    fontSize: "16pt", bold: true, color: C.orange, alignment: "center",
  });
  addText(slide, "cover-access", "모든 사용자가 이용하고, 회원은 저장해 이어서 작업합니다", 741, 548, 454, 42, {
    fontSize: "12pt", color: C.gray, alignment: "center",
  });
  addNotes(slide, [
    "안녕하세요. 오늘 소개드릴 ResumeGap은 이력서 분석에서 지원 관리와 면접 연습까지 이어지는 취업 준비 서비스입니다.",
    "공고의 요구 조건과 내 경험을 연결하고, 어떤 부분이 맞는지와 다음에 무엇을 보완하면 좋을지를 보여주는 방향으로 기획했습니다.",
  ]);
}

// Slide 2: service flow
{
  const slide = bodySlide("지원 준비는 공고 분석에서 면접까지 이어집니다", "ResumeGap은 문서 작성과 지원 관리를 같은 준비 과정 안에 둡니다");
  const steps = [
    [1, "이력서", "내 경험 정리"],
    [2, "공고 분석", "요구 조건 파악"],
    [3, "문서 다듬기", "직무에 맞춰 수정"],
    [4, "지원 관리", "마감과 다음 할 일"],
    [5, "면접 연습", "답변 연습과 기록"],
  ];
  const xs = [72, 306, 540, 774, 1008];
  steps.forEach((step, i) => flowStep(slide, step[0], step[1], step[2], xs[i], 248, 190));
  [262, 496, 730, 964].forEach((x, i) => {
    addRect(slide, `flow-link-${i}`, x, 301, 35, 3, C.orange);
    addText(slide, `flow-arrow-${i}`, "›", x + 10, 278, 24, 44, { fontSize: "24pt", bold: true, color: C.orange, alignment: "center" });
  });
  addText(slide, "flow-bottom-label", "한 공고에 맞춘 준비 과정을 기록으로 이어갑니다", 190, 430, 900, 60, {
    fontSize: "23pt", bold: true, color: C.navy, alignment: "center",
  });
  addText(slide, "flow-bottom-note", "이력서 입력 → 조건별 분석 → 문서 수정 → 지원 일정 → 면접 답변", 215, 502, 850, 32, {
    fontSize: "14pt", color: C.gray, alignment: "center",
  });
  addNotes(slide, [
    "취업 준비는 이력서 작성만으로 끝나지 않습니다. 공고를 읽고, 지원 문서를 다듬고, 마감일을 챙긴 뒤 면접을 준비해야 합니다.",
    "ResumeGap은 이 단계를 따로따로 두지 않고 한 공고에 맞춘 준비 흐름으로 이어주려 합니다.",
  ]);
}

// Slide 3: guest and member
{
  const slide = bodySlide("누구나 사용하고, 회원은 작업을 이어서 합니다", "로그인 없이도 주요 기능을 이용하고, 저장은 사용자가 선택합니다");
  addRect(slide, "guest-panel", 72, 215, 536, 340, C.white, C.line, 1);
  addRect(slide, "guest-header", 72, 215, 536, 58, C.bluePale);
  addText(slide, "guest-title", "비회원", 98, 215, 470, 58, { fontSize: "21pt", bold: true, color: C.navy });
  addText(slide, "guest-all", "전체 기능 이용", 100, 302, 450, 38, { fontSize: "18pt", bold: true, color: C.ink });
  addText(slide, "guest-detail", "이력서 분석, 자소서 다듬기,\n기업 정보 확인, 면접 연습", 100, 350, 440, 72, { fontSize: "16pt", color: C.gray });
  addText(slide, "guest-save", "저장과 이전 기록 조회는 제공하지 않음", 100, 460, 450, 40, { fontSize: "14pt", color: C.gray });

  addRect(slide, "member-panel", 672, 215, 536, 340, C.white, C.line, 1);
  addRect(slide, "member-header", 672, 215, 536, 58, C.orangePale);
  addText(slide, "member-title", "회원", 698, 215, 470, 58, { fontSize: "21pt", bold: true, color: C.orange });
  addText(slide, "member-all", "비회원과 같은 기능 + 임시저장", 700, 302, 450, 38, { fontSize: "18pt", bold: true, color: C.ink });
  addText(slide, "member-detail", "이력서·자소서 초안, 분석 결과,\n지원 현황과 면접 연습 기록 이어보기", 700, 350, 450, 72, { fontSize: "16pt", color: C.gray });
  addText(slide, "member-security", "저장 자료는 회원 계정별로 분리", 700, 460, 450, 40, { fontSize: "14pt", color: C.gray });

  addText(slide, "save-prompt", "비회원이 저장을 누르면 로그인·회원가입을 안내합니다", 170, 594, 940, 30, {
    fontSize: "14pt", bold: true, color: C.navy, alignment: "center",
  });
  addNotes(slide, [
    "회원가입을 해야만 쓸 수 있는 구조는 아닙니다. 비회원도 분석과 연습을 포함한 주요 기능을 사용할 수 있습니다.",
    "회원에게는 임시저장과 기록 조회를 제공합니다. 비회원이 저장을 선택하면 그때 로그인이나 회원가입을 안내합니다.",
  ]);
}

// Slide 4: matching
{
  const slide = bodySlide("요구 조건마다 근거와 보완할 점을 보여줍니다", "점수 하나보다 조건별 판단과 이력서 경험의 연결을 먼저 제시합니다");
  addText(slide, "match-example-label", "분석 화면 예시", 72, 196, 300, 30, { fontSize: "12pt", bold: true, color: C.orange });
  addRect(slide, "match-table-head", 72, 236, 1136, 44, C.navy);
  addText(slide, "match-th-1", "공고 요구 조건", 92, 236, 280, 44, { fontSize: "13pt", bold: true, color: C.white });
  addText(slide, "match-th-2", "상태", 410, 236, 150, 44, { fontSize: "13pt", bold: true, color: C.white, alignment: "center" });
  addText(slide, "match-th-3", "경험 근거와 보완 안내", 606, 236, 570, 44, { fontSize: "13pt", bold: true, color: C.white });

  const rows = [
    { y: 280, req: "직무 관련 기술", status: "충족", color: C.green, fill: C.greenPale, why: "연관 프로젝트와 활용 경험을 근거로 표시" },
    { y: 360, req: "성과와 기여 범위", status: "일부 충족", color: C.orange, fill: C.orangePale, why: "결과는 있으나 개인 역할이나 수치 근거를 더 확인" },
    { y: 440, req: "협업 경험", status: "확인 필요", color: C.gray, fill: C.bluePale, why: "구체적인 상황과 맡은 역할을 추가하도록 안내" },
  ];
  rows.forEach((row, i) => {
    addRect(slide, `match-row-${i}`, 72, row.y, 1136, 80, C.white, C.line, 1);
    addText(slide, `match-req-${i}`, row.req, 92, row.y, 280, 80, { fontSize: "16pt", bold: true, color: C.ink });
    addRect(slide, `match-status-bg-${i}`, 424, row.y + 23, 126, 34, row.fill);
    addText(slide, `match-status-${i}`, row.status, 424, row.y + 23, 126, 34, { fontSize: "12pt", bold: true, color: row.color, alignment: "center" });
    addText(slide, `match-why-${i}`, row.why, 606, row.y, 570, 80, { fontSize: "14pt", color: C.gray });
  });
  addText(slide, "fit-types", "직무 적합성   조직 문화 적합성   지원 동기 적합성", 90, 548, 670, 34, { fontSize: "14pt", bold: true, color: C.navy });
  addText(slide, "match-score-note", "조건 일치도 참고치   |   합격 확률 예측이 아닙니다", 760, 548, 420, 34, { fontSize: "13pt", bold: true, color: C.orange, alignment: "right" });
  addNotes(slide, [
    "분석 결과는 전체 점수 하나로 끝나지 않습니다. 공고의 조건마다 충족 정도를 표시하고, 어떤 이력서 경험을 근거로 판단했는지 보여줍니다.",
    "경험이 부족하거나 근거가 불분명한 항목은 보완 방법을 안내합니다. 전체 점수도 합격 확률이 아니라 공고와 이력서의 조건 일치도 참고치로 표현합니다.",
  ]);
}

// Slide 5: writing support
{
  const slide = bodySlide("수정 제안에는 바꾼 이유를 함께 담습니다", "사용자가 원문을 확인하고 자기 경험에 맞게 문장을 확정합니다");
  addText(slide, "rewrite-original-label", "원문", 72, 207, 320, 32, { fontSize: "13pt", bold: true, color: C.gray });
  addRect(slide, "rewrite-original-box", 72, 248, 330, 133, C.white, C.line, 1);
  addText(slide, "rewrite-original", "“프로젝트에\n최선을 다했습니다.”", 94, 248, 286, 133, { fontSize: "19pt", color: C.ink, bold: true });

  addText(slide, "rewrite-questions-label", "먼저 확인할 내용", 474, 207, 320, 32, { fontSize: "13pt", bold: true, color: C.gray });
  addRect(slide, "rewrite-questions-box", 474, 248, 330, 133, C.bluePale);
  addText(slide, "rewrite-questions", "내 역할은 무엇이었나?\n어떤 행동을 했나?\n결과를 뒷받침할 근거는?", 496, 248, 286, 133, { fontSize: "15pt", color: C.navy });

  addText(slide, "rewrite-result-label", "수정 제안 형식", 876, 207, 320, 32, { fontSize: "13pt", bold: true, color: C.gray });
  addRect(slide, "rewrite-result-box", 876, 248, 332, 133, C.orangePale);
  addText(slide, "rewrite-result", "[문제]에서\n[내 행동]으로\n[근거 있는 결과]를 만들었습니다", 898, 248, 288, 133, { fontSize: "15pt", bold: true, color: C.navy });

  addText(slide, "rewrite-structure-title", "문서 구성 가이드", 72, 427, 280, 32, { fontSize: "16pt", bold: true, color: C.navy });
  addText(slide, "rewrite-motivation", "지원 동기   회사 특징 → 직무 경험 → 기여", 72, 472, 550, 34, { fontSize: "14pt", color: C.ink });
  addText(slide, "rewrite-growth", "성장 배경   계기 → 노력 → 변화 → 직무 연결", 72, 514, 550, 34, { fontSize: "14pt", color: C.ink });
  addText(slide, "rewrite-strength", "장단점·입사 포부   사례와 개선 과정, 실행 계획", 72, 556, 550, 34, { fontSize: "14pt", color: C.ink });
  addRect(slide, "rewrite-rule-bg", 700, 456, 508, 111, C.white, C.line, 1);
  addText(slide, "rewrite-rule", "성과는 확인 가능한 내용만 사용\n팀 성과와 내 기여를 구분\n맞춤법·띄어쓰기·글자 수 점검", 724, 456, 460, 111, { fontSize: "13pt", color: C.gray });
  addNotes(slide, [
    "AI가 문장을 매끄럽게 바꾸는 데서 멈추지 않도록 합니다. 먼저 본인의 역할과 행동, 결과를 확인하고, 수정 전후와 수정 이유를 함께 보여줍니다.",
    "지원 동기는 회사의 특징과 직무 경험, 기여 계획을 연결합니다. 성과를 과장하거나 없는 경험을 만들지 않고 사용자가 최종 문장을 고릅니다.",
  ]);
}

// Slide 6: company facts and source
{
  const slide = bodySlide("공고 원문과 기업 정보를 출처별로 나눕니다", "연봉·복지·재무·근속 정보는 확인 날짜와 함께 보여줍니다");
  addRect(slide, "job-posting-panel", 72, 220, 520, 278, C.white, C.line, 1);
  addRect(slide, "job-posting-head", 72, 220, 520, 56, C.navy);
  addText(slide, "job-posting-title", "채용 공고 원문", 96, 220, 470, 56, { fontSize: "18pt", bold: true, color: C.white });
  addText(slide, "job-posting-body", "회사에서 게시한 내용\n\n직무와 담당 업무\n요구 역량과 자격 조건\n지원 마감일과 고용 조건", 98, 298, 448, 168, { fontSize: "15pt", color: C.ink });

  addRect(slide, "company-info-panel", 688, 220, 520, 278, C.white, C.line, 1);
  addRect(slide, "company-info-head", 688, 220, 520, 56, C.orange);
  addText(slide, "company-info-title", "외부 기업 정보", 712, 220, 470, 56, { fontSize: "18pt", bold: true, color: C.white });
  addText(slide, "company-info-body", "연봉·복지·재무·근속 정보\n\n정보마다 출처 URL과 확인 날짜\n자료 없음은 ‘정보 없음’\n서로 다르면 ‘출처 간 불일치’", 714, 298, 448, 168, { fontSize: "15pt", color: C.ink });

  addText(slide, "company-info-rule", "외부 정보가 공고 원문에 포함된 것처럼 보이지 않게 구분합니다", 130, 553, 1020, 42, {
    fontSize: "16pt", bold: true, color: C.navy, alignment: "center",
  });
  addNotes(slide, [
    "채용 공고에 적힌 조건과 외부 사이트에서 찾은 기업 정보는 성격이 다릅니다. 화면과 데이터에서도 두 정보를 분리합니다.",
    "연봉, 복지, 재무, 근속 정보에는 출처와 확인 날짜를 붙입니다. 찾지 못했거나 자료끼리 다르면 그 사실을 그대로 표시합니다.",
  ]);
}

// Slide 7: applications and dashboard
{
  const slide = bodySlide("지원 현황과 마감일을 한곳에서 확인합니다", "마이페이지에서 제출 문서와 다음 할 일까지 이어서 관리합니다");
  const statuses = ["관심 공고", "지원 완료", "면접 예정", "결과 대기"];
  const statusXs = [72, 360, 648, 936];
  statuses.forEach((status, i) => {
    addRect(slide, `app-stage-${i}`, statusXs[i], 218, 248, 64, i === 1 ? C.orange : C.navy);
    addText(slide, `app-stage-name-${i}`, status, statusXs[i] + 10, 218, 228, 64, { fontSize: "17pt", bold: true, color: C.white, alignment: "center" });
  });
  addText(slide, "app-fields-title", "지원 건마다 확인할 정보", 72, 329, 490, 36, { fontSize: "16pt", bold: true, color: C.navy });
  addText(slide, "app-fields", "기업명     지원일     마감일     다음 할 일\n제출한 이력서·자소서 버전", 72, 374, 590, 94, { fontSize: "16pt", color: C.ink });
  addRect(slide, "mypage-panel", 730, 326, 478, 176, C.white, C.line, 1);
  addText(slide, "mypage-title", "마이페이지", 756, 346, 410, 36, { fontSize: "18pt", bold: true, color: C.navy });
  addText(slide, "mypage-body", "내 이력서와 문서 버전\n지원 단계와 일정\nPDF·워드 내보내기", 756, 391, 410, 90, { fontSize: "14pt", color: C.gray });
  addRect(slide, "deadline-callout", 72, 546, 1136, 62, C.orangePale);
  addText(slide, "deadline-callout-text", "회원 로그인 후 마감 임박 공고와 다음 할 일을 먼저 보여줍니다", 94, 546, 1092, 62, { fontSize: "16pt", bold: true, color: C.navy, alignment: "center" });
  addNotes(slide, [
    "분석을 하고 나면 실제 지원 단계와 일정을 관리해야 합니다. 관심 공고부터 지원 완료, 면접 예정, 결과 대기까지 단계별로 볼 수 있게 합니다.",
    "마이페이지에는 기업명, 지원일, 마감일, 다음 할 일과 제출한 이력서·자소서 버전을 연결합니다. 회원은 로그인 후 마감이 가까운 건을 확인합니다.",
  ]);
}

// Slide 8: interview practice
{
  const slide = bodySlide("답변을 연습하고 기록을 비교합니다", "텍스트 연습부터 시작해 STAR와 직무 연관성을 함께 봅니다");
  const star = [
    ["S", "상황", "어떤 맥락이었나"],
    ["T", "과제", "내 역할과 목표"],
    ["A", "행동", "내가 한 일"],
    ["R", "결과", "성과와 배움"],
  ];
  const starX = [72, 360, 648, 936];
  star.forEach((item, i) => {
    addRect(slide, `star-${i}-bar`, starX[i], 222, 248, 8, C.orange);
    addText(slide, `star-${i}-letter`, item[0], starX[i], 244, 58, 58, { fontSize: "28pt", bold: true, color: C.orange, alignment: "center" });
    addText(slide, `star-${i}-title`, item[1], starX[i] + 70, 246, 166, 30, { fontSize: "17pt", bold: true, color: C.navy });
    addText(slide, `star-${i}-detail`, item[2], starX[i] + 70, 284, 170, 40, { fontSize: "12pt", color: C.gray });
  });
  addRect(slide, "interview-left-rule", 72, 370, 5, 186, C.navy);
  addText(slide, "interview-feedback", "피드백 기준", 96, 372, 220, 32, { fontSize: "16pt", bold: true, color: C.navy });
  addText(slide, "interview-feedback-detail", "직무와 답변의 연결\n핵심을 먼저 말하는 구조\n성과와 내 기여 범위\n부족한 부분에 후속 질문", 96, 416, 470, 126, { fontSize: "14pt", color: C.ink });
  addRect(slide, "interview-history-panel", 656, 370, 552, 186, C.bluePale);
  addText(slide, "interview-history-title", "연습 기록", 682, 392, 480, 34, { fontSize: "16pt", bold: true, color: C.navy });
  addText(slide, "interview-history-body", "질문과 답변을 저장하고\n이전 답변과 비교합니다\n\n영상·음성 피드백은 동의를 받은 뒤 확장", 682, 436, 488, 98, { fontSize: "14pt", color: C.ink });
  addNotes(slide, [
    "면접 연습에서는 답변을 STAR 흐름으로 정리하고, 직무와 실제 경험이 연결되는지 확인합니다. 모범 답안을 외우게 하기보다 자신의 경험을 더 분명하게 말하도록 돕습니다.",
    "답변과 피드백을 저장하면 다음 연습 때 이전 내용과 비교할 수 있습니다. 영상이나 음성을 분석하는 기능은 별도 동의와 삭제 방법을 마련한 뒤 확장합니다.",
  ]);
}

// Slide 9: architecture and split
{
  const slide = bodySlide("화면과 API를 나눠 두 명이 병렬로 개발합니다", "각 기능은 독립된 파일로 두고 공통 데이터 형식부터 합의합니다");
  addRect(slide, "frontend-panel", 72, 216, 530, 280, C.white, C.line, 1);
  addRect(slide, "frontend-head", 72, 216, 530, 54, C.navy);
  addText(slide, "frontend-title", "프론트엔드  React / Vite", 96, 216, 470, 54, { fontSize: "17pt", bold: true, color: C.white });
  addText(slide, "frontend-files", "src/pages/\n홈 · 이력서 · 분석 · 마이페이지 · 면접\n\nsrc/features/\n이력서 · 매칭 · 기업 정보 · 지원 · 면접\n\nsrc/api/\n인증 · 이력서 · 공고 · 분석 · 지원 · 면접", 98, 286, 458, 194, { fontSize: "12.5pt", color: C.ink });

  addRect(slide, "backend-panel", 678, 216, 530, 280, C.white, C.line, 1);
  addRect(slide, "backend-head", 678, 216, 530, 54, C.orange);
  addText(slide, "backend-title", "백엔드  FastAPI", 702, 216, 470, 54, { fontSize: "17pt", bold: true, color: C.white });
  addText(slide, "backend-files", "app/routers/   API 경로\napp/schemas/   요청·응답 형식\napp/services/   매칭·문서·기업·면접 처리\napp/models/ · app/db/   저장 모델·연결\napp/core/   설정·인증", 704, 286, 458, 194, { fontSize: "12.5pt", color: C.ink });

  addText(slide, "role-a", "담당 A   DB·인증·저장·지원 관리", 84, 536, 520, 40, { fontSize: "14pt", bold: true, color: C.navy });
  addText(slide, "role-b", "담당 B   매칭·문서 수정·출처·면접 API", 678, 536, 530, 40, { fontSize: "14pt", bold: true, color: C.navy });
  addText(slide, "roles-shared", "비회원 요청은 저장하지 않고, 회원 자료는 계정별로 분리합니다", 150, 592, 980, 32, { fontSize: "13pt", color: C.gray, alignment: "center" });
  addNotes(slide, [
    "프론트엔드는 화면과 기능 컴포넌트, API 호출을 나눕니다. 백엔드는 라우터, 데이터 형식, 서비스 로직, 저장 계층을 나눠 관리합니다.",
    "두 명이 작업할 때 먼저 이력서와 공고의 필드, 분석 응답 형식에 합의하면 충돌을 줄일 수 있습니다. 저장 자료에는 계정 소유자를 연결하고 비회원 요청은 저장하지 않습니다.",
  ]);
}

// Slide 10: roadmap
{
  const slide = bodySlide("저장과 매칭을 먼저 완성하고 기능을 넓힙니다", "핵심 흐름을 확인한 뒤 내보내기와 알림을 추가합니다");
  const phases = [
    { x: 72, n: "01", title: "기반", lines: "회원 인증\nDB 저장\n비회원 이용" },
    { x: 360, n: "02", title: "핵심 분석", lines: "조건별 매칭\n근거와 보완 방법\n기업 정보 출처" },
    { x: 648, n: "03", title: "준비 기록", lines: "문서 수정 이력\n지원 현황\n면접 연습 기록" },
    { x: 936, n: "04", title: "확장", lines: "PDF·워드 내보내기\n일정 알림·공고 비교\n예상 질문·영상 연습" },
  ];
  phases.forEach((phase, i) => {
    const fill = i === 0 ? C.navy : C.white;
    addRect(slide, `roadmap-${i}-panel`, phase.x, 232, 248, 244, fill, i === 0 ? C.navy : C.line, 1);
    addText(slide, `roadmap-${i}-number`, phase.n, phase.x + 18, 250, 65, 36, { fontSize: "16pt", bold: true, color: i === 0 ? C.orange : C.orange });
    addText(slide, `roadmap-${i}-title`, phase.title, phase.x + 18, 294, 210, 38, { fontSize: "18pt", bold: true, color: i === 0 ? C.white : C.navy });
    addText(slide, `roadmap-${i}-lines`, phase.lines, phase.x + 18, 354, 210, 100, { fontSize: "14pt", color: i === 0 ? C.white : C.ink });
    if (i < phases.length - 1) {
      addRect(slide, `roadmap-link-${i}`, phase.x + 248, 350, 40, 3, C.orange);
    }
  });
  addText(slide, "roadmap-close", "먼저 저장·분석·지원 관리가 이어지는 흐름을 구현합니다", 132, 536, 1016, 44, {
    fontSize: "18pt", bold: true, color: C.navy, alignment: "center",
  });
  addNotes(slide, [
    "개발 순서는 저장 기반과 핵심 분석을 먼저 두는 편이 좋습니다. 그래야 회원이 작성한 문서와 지원 정보가 다음 화면에서도 이어집니다.",
    "그 다음 문서 수정 이력과 면접 기록을 연결하고, PDF·워드 내보내기와 일정 알림, 공고 비교, 영상 연습을 확장 기능으로 추가합니다.",
  ]);
}

await fs.mkdir(buildDir, { recursive: true });
await fs.mkdir(outputDir, { recursive: true });
await pptx.writeFile({ fileName: finalPath, compression: true });

const escapeXml = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
function roughTextWidth(value, fontPx) {
  return Array.from(value).reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? fontPx : fontPx * 0.54), 0);
}
function wrapPreviewLine(value, maxWidth, fontPx) {
  const wrapped = [];
  let line = "";
  for (const char of value) {
    if (line && roughTextWidth(line + char, fontPx) > maxWidth) {
      wrapped.push(line.trimEnd());
      line = char === " " ? "" : char;
    } else {
      line += char;
    }
  }
  wrapped.push(line);
  return wrapped;
}
function slideSvg(slide) {
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="${previewColor(slide._previewBackground || C.paper)}"/>`];
  for (const element of slide._previewElements) {
    if (element.type === "rect") {
      const stroke = element.lineFill === "none" || element.lineWidth === 0 ? "none" : previewColor(element.lineFill);
      parts.push(`<rect x="${element.left}" y="${element.top}" width="${element.width}" height="${element.height}" fill="${previewColor(element.fill)}" stroke="${stroke}" stroke-width="${element.lineWidth}"/>`);
      continue;
    }
    const options = element.options || {};
    const fontPx = Number.parseFloat(options.fontSize || "17pt") * 4 / 3;
    const lineHeight = fontPx * 1.25;
    const lines = String(element.text).split("\n").flatMap((line) => wrapPreviewLine(line, element.width, fontPx));
    const totalHeight = lines.length * lineHeight;
    let baseline = options.verticalAlignment === "top" ? element.top + fontPx : element.top + (element.height - totalHeight) / 2 + fontPx * 0.85;
    const alignment = options.alignment || "left";
    const anchor = alignment === "center" ? "middle" : alignment === "right" ? "end" : "start";
    const textX = alignment === "center" ? element.left + element.width / 2 : alignment === "right" ? element.left + element.width : element.left;
    const tspans = lines.map((line, index) => `<tspan x="${textX}" dy="${index === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`).join("");
    parts.push(`<text x="${textX}" y="${baseline}" fill="${previewColor(options.color || C.ink)}" font-family="Arial, 'Malgun Gothic', sans-serif" font-size="${fontPx}px" font-weight="${options.bold ? 700 : 400}" text-anchor="${anchor}">${tspans}</text>`);
  }
  parts.push("</svg>");
  return parts.join("");
}

const sharp = (await import(new URL(`file:///${runtimeModules}/sharp/dist/index.mjs`))).default;
const previewDir = path.join(buildDir, "preview");
await fs.mkdir(previewDir, { recursive: true });
const pngPaths = [];
for (const [index, slide] of presentation.slides.items.entries()) {
  const svgPath = path.join(previewDir, `slide-${String(index + 1).padStart(2, "0")}.svg`);
  const pngPath = path.join(previewDir, `slide-${String(index + 1).padStart(2, "0")}.png`);
  await fs.writeFile(svgPath, slideSvg(slide), "utf8");
  await sharp(Buffer.from(await fs.readFile(svgPath))).png().toFile(pngPath);
  pngPaths.push(pngPath);
}
const tileWidth = 640;
const tileHeight = 360;
const composite = [];
for (let index = 0; index < pngPaths.length; index += 1) {
  const input = await sharp(pngPaths[index]).resize(tileWidth, tileHeight).png().toBuffer();
  composite.push({ input, left: (index % 2) * tileWidth, top: Math.floor(index / 2) * tileHeight });
}
const montagePath = path.join(previewDir, "all-slides.png");
await sharp({ create: { width: tileWidth * 2, height: tileHeight * 5, channels: 4, background: "#FFFFFF" } })
  .composite(composite).png().toFile(montagePath);
console.log(JSON.stringify({ fontFamily, slideCount: presentation.slides.items.length, finalPath, preview: montagePath }, null, 2));
