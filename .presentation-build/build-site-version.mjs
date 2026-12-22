import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PptxGenJS from "pptxgenjs";
import sharp from "sharp";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const presentationDir = path.resolve(scriptDir, "..");
const buildDir = path.join(presentationDir, ".presentation-build");
const finalPath = path.join(buildDir, "site-based-candidate.pptx");
const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "goodvibe AI 팀";
pptx.subject = "goodvibe AI 커리어 코치 프로젝트 발표";
pptx.title = "goodvibe AI 커리어 코치";
pptx.company = "goodvibe AI";
const fontFamily = "Malgun Gothic";
pptx.theme = {
  headFontFace: fontFamily,
  bodyFontFace: fontFamily,
  lang: "ko-KR",
};
const C = {
  navy: "#102D2B",
  ink: "#203A37",
  orange: "#71851F",
  orangePale: "#EEF3D8",
  bluePale: "#EDF3F2",
  paper: "#FAFBF7",
  gray: "#53635F",
  gray2: "#7A8782",
  line: "#D8E0DB",
  white: "#FFFFFF",
  green: "#0A8068",
  greenPale: "#E5F3ED",
  yellowPale: "#F3F5E8",
  purplePale: "#EEF0F4",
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
    ...(options.hyperlink ? { hyperlink: options.hyperlink } : {}),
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
  addRect(slide, "header-brand-mark", 72, 22, 7, 16, C.orange);
  addText(slide, "header-brand", "GOODVIBE AI  /  CAREER COACH", 90, 18, 360, 24, { fontSize: "9.5pt", bold: true, color: C.green });
  addText(slide, "slide-title", title, 72, 54, 1136, 54, { fontSize: "28pt", bold: true, color: C.navy });
  addText(slide, "slide-subtitle", subtitle, 72, 111, 1136, 34, { fontSize: "14pt", color: C.gray });
  addRect(slide, "title-accent", 72, 157, 68, 5, C.orange);
  addRect(slide, "footer-rule", 72, 656, 1136, 1, C.line);
  addText(slide, "footer-brand", "goodvibe AI · 커리어 코치", 72, 666, 420, 22, { fontSize: "9.5pt", color: C.gray2 });
  addText(slide, "slide-number", String(presentation.slides.items.length).padStart(2, "0"), 1172, 666, 36, 22, { fontSize: "10pt", bold: true, color: C.green, alignment: "right" });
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
  slide._previewBackground = C.navy;
  slide.background = { color: toHex(C.navy) };
  addRect(slide, "cover-top-rule", 0, 0, 1280, 10, "#C9E548");
  addRect(slide, "cover-side-panel", 700, 0, 580, 720, "#173E39");
  addText(slide, "cover-kicker", "서비스 기획 발표", 76, 92, 310, 30, {
    fontSize: "14pt", bold: true, color: "#D5EB71",
  });
  addText(slide, "cover-title", "goodvibe AI", 72, 155, 590, 84, {
    fontSize: "48pt", bold: true, color: C.white,
  });
  addText(slide, "cover-subtitle", "커리어 코치", 76, 255, 590, 55, {
    fontSize: "28pt", bold: true, color: C.white,
  });
  addText(slide, "cover-description", "이력서와 채용 공고를 연결해 지원 준비를 돕습니다", 78, 326, 560, 52, {
    fontSize: "17pt", color: "#C5D5CE",
  });
  addRect(slide, "cover-left-accent", 76, 418, 5, 108, "#C9E548");
  addText(slide, "cover-purpose", "공고의 요구와 내 경험을 연결하고\n다음 준비를 구체적으로 안내합니다", 98, 416, 500, 116, {
    fontSize: "21pt", color: C.white, bold: true,
  });

  addRect(slide, "cover-experience-box", 740, 155, 190, 76, C.white, C.line, 1);
  addText(slide, "cover-experience", "내 경험", 750, 155, 170, 76, { fontSize: "19pt", bold: true, color: C.navy, alignment: "center" });
  addRect(slide, "cover-plus-box", 947, 155, 42, 76, "#D5EB71");
  addText(slide, "cover-plus", "+", 947, 155, 42, 76, { fontSize: "26pt", bold: true, color: C.navy, alignment: "center" });
  addRect(slide, "cover-job-box", 1006, 155, 190, 76, C.white, C.line, 1);
  addText(slide, "cover-job", "채용 공고", 1016, 155, 170, 76, { fontSize: "19pt", bold: true, color: C.navy, alignment: "center" });
  addRect(slide, "cover-left-line", 835, 231, 2, 57, "#C9E548");
  addRect(slide, "cover-right-line", 1101, 231, 2, 57, "#C9E548");
  addRect(slide, "cover-join-line", 835, 286, 268, 2, "#C9E548");
  addRect(slide, "cover-down-line", 968, 288, 2, 40, "#C9E548");
  addRect(slide, "cover-match-box", 842, 328, 254, 78, "#C9E548");
  addText(slide, "cover-match", "요구 조건별 매칭", 856, 328, 226, 78, { fontSize: "19pt", bold: true, color: C.navy, alignment: "center" });
  addRect(slide, "cover-output-rule", 968, 406, 2, 49, "#C9E548");
  addText(slide, "cover-output", "문서 수정   지원 관리   면접 연습", 754, 462, 430, 44, {
    fontSize: "16pt", bold: true, color: "#D5EB71", alignment: "center",
  });
  addText(slide, "cover-access", "비회원은 첨부 자료로 이용하고, 회원은 저장 자료로 이어서 준비합니다", 741, 548, 454, 42, {
    fontSize: "12pt", color: "#C5D5CE", alignment: "center",
  });
  addNotes(slide, [
    "안녕하세요. 저희 네 명이 만든 goodvibe AI 커리어 코치를 소개하겠습니다. 이 사이트에서는 이력서 작성, 자기소개서 작성, 기업 분석, AI 코칭, 모의 면접 메뉴로 취업 준비를 이어갈 수 있습니다. 오늘은 실제 사이트의 화면 흐름과 팀 프로젝트 구성을 차례로 소개하겠습니다.",
  ]);
}

// Slide 2: service flow
{
  const slide = bodySlide("홈에서 준비할 기능으로 바로 이동합니다", "이력서 작성부터 모의 면접까지 메뉴 흐름으로 연결합니다");
  const steps = [
    [1, "이력서 작성", "기본 정보·경력"],
    [2, "자소서 작성", "필수 문항 작성"],
    [3, "기업 분석", "공고 요구사항 확인"],
    [4, "AI 코칭", "저장 자료 분석"],
    [5, "모의 면접", "유형과 자료 선택"],
  ];
  const xs = [72, 306, 540, 774, 1008];
  steps.forEach((step, i) => flowStep(slide, step[0], step[1], step[2], xs[i], 248, 190));
  [262, 496, 730, 964].forEach((x, i) => {
    addRect(slide, `flow-link-${i}`, x, 301, 35, 3, C.orange);
    addText(slide, `flow-arrow-${i}`, "›", x + 10, 278, 24, 44, { fontSize: "24pt", bold: true, color: C.orange, alignment: "center" });
  });
  addText(slide, "flow-bottom-label", "다섯 가지 메뉴에서 준비 단계를 이어갑니다", 190, 430, 900, 60, {
    fontSize: "23pt", bold: true, color: C.navy, alignment: "center",
  });
  addText(slide, "flow-bottom-note", "이력서 작성   자소서 작성   기업 분석   AI 코칭   모의 면접", 215, 502, 850, 32, {
    fontSize: "14pt", color: C.gray, alignment: "center",
  });
  addNotes(slide, [
    "홈 화면에는 이력서 작성, 자소서 작성, 기업 분석, AI 코칭, 모의 면접 메뉴가 있습니다. 각 메뉴로 이동하면서 지원 준비를 이어가도록 구성했습니다. 지금부터 각 화면에서 실제로 할 수 있는 일을 살펴보겠습니다.",
  ]);
}

// Slide 3: guest and member
{
  const slide = bodySlide("회원은 저장하고, 비회원은 첨부해 이용합니다", "로그인 상태에 따라 자료 선택과 저장 방식이 달라집니다");
  addRect(slide, "guest-panel", 72, 215, 536, 340, C.white, C.line, 1);
  addRect(slide, "guest-header", 72, 215, 536, 58, C.bluePale);
  addText(slide, "guest-title", "비회원", 98, 215, 470, 58, { fontSize: "21pt", bold: true, color: C.navy });
  addText(slide, "guest-all", "자료를 직접 첨부", 100, 302, 450, 38, { fontSize: "18pt", bold: true, color: C.ink });
  addText(slide, "guest-detail", "이력서·자기소개서 작성\n공고 분석·면접 연습", 100, 350, 440, 72, { fontSize: "16pt", color: C.gray });
  addText(slide, "guest-save", "비회원 자료는 저장되지 않습니다", 100, 460, 450, 40, { fontSize: "14pt", color: C.gray });

  addRect(slide, "member-panel", 672, 215, 536, 340, C.white, C.line, 1);
  addRect(slide, "member-header", 672, 215, 536, 58, C.orangePale);
  addText(slide, "member-title", "회원", 698, 215, 470, 58, { fontSize: "21pt", bold: true, color: C.orange });
  addText(slide, "member-all", "계정 저장 자료 활용", 700, 302, 450, 38, { fontSize: "18pt", bold: true, color: C.ink });
  addText(slide, "member-detail", "저장한 이력서와 자소서 선택\n마이페이지에서 자료 관리", 700, 350, 450, 72, { fontSize: "16pt", color: C.gray });
  addText(slide, "member-security", "AI 코칭은 로그인 후 이용", 700, 460, 450, 40, { fontSize: "14pt", color: C.gray });

  addText(slide, "save-prompt", "면접 화면에서 회원은 저장 자료, 비회원은 첨부 자료를 선택합니다", 170, 594, 940, 30, {
    fontSize: "14pt", bold: true, color: C.navy, alignment: "center",
  });
  addNotes(slide, [
    "비회원은 이력서와 자기소개서를 작성하고, 공고를 분석하거나 자료를 첨부해 면접 연습을 할 수 있습니다. 비회원 자료는 저장되지 않습니다. 회원은 로그인한 뒤 저장한 자료를 선택해 이어서 이용할 수 있습니다. AI 코칭 화면은 로그인이 필요하다는 안내를 확인했습니다.",
  ]);
}

// Slide 4: matching
{
  const slide = bodySlide("공고 분석에서 요구 조건과 근거를 확인합니다", "URL을 입력하고 분석해 공고 내용과 조건별 현황을 살펴봅니다");
  addText(slide, "match-example-label", "분석 결과 예시", 72, 196, 300, 30, { fontSize: "12pt", bold: true, color: C.orange });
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
  addText(slide, "match-score-note", "실제 결과는 공고와 이력서에 따라 달라집니다", 736, 548, 472, 34, { fontSize: "12pt", bold: true, color: C.orange, alignment: "right" });
  addNotes(slide, [
    "기업 분석 화면에서는 채용 공고 URL을 입력하고 공고 분석을 실행합니다. 결과 화면에서 실제 공고 요구사항과 외부 기업 정보, 조건별 충족 현황을 확인하도록 만들었습니다. 표에 있는 항목은 화면 구성을 설명하기 위한 예시이며, 실제 결과는 선택한 공고와 이력서에 따라 달라집니다.",
  ]);
}

// Slide 5: writing support
{
  const slide = bodySlide("문항별로 작성하고 AI 코칭을 실행합니다", "지원 동기·직무 경험·성장 과정 문항을 한 화면에서 작성합니다");
  addText(slide, "rewrite-original-label", "필수 문항", 72, 207, 320, 32, { fontSize: "13pt", bold: true, color: C.gray });
  addRect(slide, "rewrite-original-box", 72, 248, 330, 133, C.white, C.line, 1);
  addText(slide, "rewrite-original", "지원 동기\n직무 경험 및 역량\n성장 과정", 94, 248, 286, 133, { fontSize: "19pt", color: C.ink, bold: true });

  addText(slide, "rewrite-questions-label", "작성 화면에서 확인", 474, 207, 320, 32, { fontSize: "13pt", bold: true, color: C.gray });
  addRect(slide, "rewrite-questions-box", 474, 248, 330, 133, C.bluePale);
  addText(slide, "rewrite-questions", "작성 힌트\n글자 수 확인\n문항 복사", 496, 248, 286, 133, { fontSize: "15pt", color: C.navy });

  addText(slide, "rewrite-result-label", "AI 코칭", 876, 207, 320, 32, { fontSize: "13pt", bold: true, color: C.gray });
  addRect(slide, "rewrite-result-box", 876, 248, 332, 133, C.orangePale);
  addText(slide, "rewrite-result", "맞춤법과 표현을 교정하고\n문항별 역량을 점검합니다", 898, 248, 288, 133, { fontSize: "15pt", bold: true, color: C.navy });

  addText(slide, "rewrite-structure-title", "추가 문항 선택", 72, 427, 280, 32, { fontSize: "16pt", bold: true, color: C.navy });
  addText(slide, "rewrite-motivation", "직접 문항 추가", 72, 472, 550, 34, { fontSize: "14pt", color: C.ink });
  addText(slide, "rewrite-growth", "성취 경험 · 실패 극복 · 입사 후 포부", 72, 514, 550, 34, { fontSize: "14pt", color: C.ink });
  addText(slide, "rewrite-strength", "프로젝트 경험 · 장단점 · 갈등 해결", 72, 556, 550, 34, { fontSize: "14pt", color: C.ink });
  addRect(slide, "rewrite-rule-bg", 700, 456, 508, 111, C.white, C.line, 1);
  addText(slide, "rewrite-rule", "원하는 문항을 선택해 작성하고\nAI 코칭을 실행합니다", 724, 456, 460, 111, { fontSize: "13pt", color: C.gray });
  addNotes(slide, [
    "자기소개서 작성 화면에는 지원 동기, 직무 경험과 역량, 성장 과정 문항이 있습니다. 작성 힌트와 글자 수를 확인하고, 추가 문항도 선택하거나 직접 만들 수 있습니다. 문항을 작성한 뒤 AI 코칭을 실행하면 맞춤법과 표현, 역량을 점검하는 흐름입니다.",
  ]);
}

// Slide 6: company facts and source
{
  const slide = bodySlide("공고와 기업 정보를 출처와 함께 확인합니다", "분석 화면에서 공고 내용과 참고 정보를 나눠 살펴봅니다");
  addRect(slide, "job-posting-panel", 72, 220, 520, 278, C.white, C.line, 1);
  addRect(slide, "job-posting-head", 72, 220, 520, 56, C.navy);
  addText(slide, "job-posting-title", "채용 공고 원문", 96, 220, 470, 56, { fontSize: "18pt", bold: true, color: C.white });
  addText(slide, "job-posting-body", "회사에서 게시한 내용\n\n직무와 담당 업무\n요구 역량과 자격 조건\n지원 마감일과 고용 조건", 98, 298, 448, 168, { fontSize: "15pt", color: C.ink });

  addRect(slide, "company-info-panel", 688, 220, 520, 278, C.white, C.line, 1);
  addRect(slide, "company-info-head", 688, 220, 520, 56, C.orange);
  addText(slide, "company-info-title", "외부 기업 정보", 712, 220, 470, 56, { fontSize: "18pt", bold: true, color: C.white });
  addText(slide, "company-info-body", "외부 기업 참고 정보\n\n출처 URL과 확인 날짜\n자료가 없으면 ‘정보 없음’\n출처에 차이가 있으면 구분", 714, 298, 448, 168, { fontSize: "15pt", color: C.ink });

  addText(slide, "company-info-rule", "공고에 적힌 내용과 외부 참고 정보를 구분해서 확인합니다", 130, 553, 1020, 42, {
    fontSize: "16pt", bold: true, color: C.navy, alignment: "center",
  });
  addNotes(slide, [
    "채용 공고 원문에 적힌 직무와 자격 조건을 먼저 확인하고, 기업 정보는 출처와 확인 날짜를 함께 살펴봅니다. 공고에 적힌 내용과 외부 참고 정보를 나누어 보여주면 자료를 더 정확히 해석할 수 있습니다.",
  ]);
}

// Slide 7: applications and dashboard
{
  const slide = bodySlide("회원은 저장한 자료를 이어서 관리합니다", "이력서와 자기소개서를 계정에 보관하고 다음 작업에 활용합니다");
  const statuses = ["이력서 보관", "자소서 보관", "자료 선택", "작성 이어가기"];
  const statusXs = [72, 360, 648, 936];
  statuses.forEach((status, i) => {
    addRect(slide, `app-stage-${i}`, statusXs[i], 218, 248, 64, C.navy);
    addText(slide, `app-stage-name-${i}`, status, statusXs[i] + 10, 218, 228, 64, { fontSize: "17pt", bold: true, color: C.white, alignment: "center" });
  });
  addText(slide, "app-fields-title", "회원 계정에서 확인할 자료", 72, 329, 490, 36, { fontSize: "16pt", bold: true, color: C.navy });
  addText(slide, "app-fields", "저장한 이력서와 자기소개서\n마이페이지에서 자료 확인 및 선택", 72, 374, 590, 94, { fontSize: "16pt", color: C.ink });
  addRect(slide, "mypage-panel", 730, 326, 478, 176, C.white, C.line, 1);
  addText(slide, "mypage-title", "비회원 이용", 756, 346, 410, 36, { fontSize: "18pt", bold: true, color: C.navy });
  addText(slide, "mypage-body", "공고와 이력서 직접 첨부\n자료 저장 없이 면접 연습", 756, 391, 410, 90, { fontSize: "14pt", color: C.gray });
  addRect(slide, "deadline-callout", 72, 546, 1136, 62, C.orangePale);
  addText(slide, "deadline-callout-text", "AI 코칭은 로그인 후 저장한 이력서 또는 자소서를 선택해 이용합니다", 94, 546, 1092, 62, { fontSize: "16pt", bold: true, color: C.navy, alignment: "center" });
  addNotes(slide, [
    "회원은 이력서와 자기소개서를 계정에 저장하고 마이페이지에서 관리합니다. 비회원은 공고와 이력서를 직접 첨부해 면접 연습에 사용할 수 있고 자료는 저장되지 않습니다. AI 코칭은 로그인 후 저장한 문서를 선택해 이용합니다.",
  ]);
}

// Slide 8: interview practice
{
  const slide = bodySlide("면접 유형을 고르고 답변을 연습합니다", "공고와 이력서 자료를 바탕으로 질문과 꼬리 질문을 이어갑니다");
  const star = [
    ["01", "직무 기술 면접", "직무 지식과 경험"],
    ["02", "역량 갭 면접", "보완할 역량 확인"],
    ["03", "인성 · STAR 면접", "상황과 행동, 결과"],
    ["Q", "질문 목록", "시작 전에 미리보기"],
  ];
  const starX = [72, 360, 648, 936];
  star.forEach((item, i) => {
    addRect(slide, `star-${i}-bar`, starX[i], 222, 248, 8, C.orange);
    addText(slide, `star-${i}-letter`, item[0], starX[i], 244, 58, 58, { fontSize: "28pt", bold: true, color: C.orange, alignment: "center" });
    addText(slide, `star-${i}-title`, item[1], starX[i] + 70, 246, 180, 30, { fontSize: "13.5pt", bold: true, color: C.navy });
    addText(slide, `star-${i}-detail`, item[2], starX[i] + 70, 284, 170, 40, { fontSize: "12pt", color: C.gray });
  });
  addRect(slide, "interview-left-rule", 72, 370, 5, 186, C.navy);
  addText(slide, "interview-feedback", "진행 방식", 96, 372, 220, 32, { fontSize: "16pt", bold: true, color: C.navy });
  addText(slide, "interview-feedback-detail", "질문에 답하기\n답변에 맞춰 꼬리 질문\n직접 종료할 때까지 계속", 96, 416, 470, 126, { fontSize: "14pt", color: C.ink });
  addRect(slide, "interview-history-panel", 656, 370, 552, 186, C.bluePale);
  addText(slide, "interview-history-title", "시작 전 준비", 682, 392, 480, 34, { fontSize: "16pt", bold: true, color: C.navy });
  addText(slide, "interview-history-body", "공고와 이력서를 선택하거나 첨부합니다\n회사 정보와 질문 목록을 확인합니다\n자료를 모두 선택하면 면접을 시작합니다", 682, 436, 488, 98, { fontSize: "14pt", color: C.ink });
  addNotes(slide, [
    "모의 면접 화면에서는 직무 기술 면접, 역량 갭 면접, 인성 STAR 면접을 선택할 수 있습니다. 공고와 이력서를 선택하거나 첨부하고 질문 목록을 확인한 뒤 시작합니다. 진행 방식은 질문에 답하고 꼬리 질문을 받은 다음, 종료할 때까지 계속 이어지는 구조입니다.",
  ]);
}

// Slide 9: architecture and split
{
  const slide = bodySlide("4인 팀이 기능을 나눠 goodvibe AI를 만들었습니다", "화면과 API를 연결하고, 공통 데이터 형식을 맞춰 작업했습니다");
  addRect(slide, "frontend-panel", 72, 216, 530, 280, C.white, C.line, 1);
  addRect(slide, "frontend-head", 72, 216, 530, 54, C.navy);
  addText(slide, "frontend-title", "프론트엔드  React / Vite", 96, 216, 470, 54, { fontSize: "17pt", bold: true, color: C.white });
  addText(slide, "frontend-files", "src/pages/\n홈 · 이력서 · 분석 · 마이페이지 · 면접\n\nsrc/features/\n이력서 · 매칭 · 기업 정보 · 지원 · 면접\n\nsrc/api/\n인증 · 이력서 · 공고 · 분석 · 지원 · 면접", 98, 286, 458, 194, { fontSize: "12.5pt", color: C.ink });

  addRect(slide, "backend-panel", 678, 216, 530, 280, C.white, C.line, 1);
  addRect(slide, "backend-head", 678, 216, 530, 54, C.orange);
  addText(slide, "backend-title", "백엔드  FastAPI", 702, 216, 470, 54, { fontSize: "17pt", bold: true, color: C.white });
  addText(slide, "backend-files", "backend/app/routers/  기능별 API 엔드포인트\nbackend/app/services/  매칭·자소서·면접·내보내기\nbackend/main.py  FastAPI·CORS·라우터 등록\nbackend/app/database.py  SQLite·libsql/Turso·CRUD\nbackend/app/auth.py  PBKDF2·세션 토큰·인증 의존성\nbackend/app/schemas.py  Pydantic 요청·응답 모델", 704, 282, 458, 206, { fontSize: "10.5pt", color: C.ink });

  addText(slide, "team-members-label", "프로젝트 팀", 72, 530, 1136, 26, { fontSize: "12pt", bold: true, color: C.gray });
  ["권일구", "조수민", "박성현", "황용현"].forEach((name, i) => {
    const left = 72 + i * 284;
    addRect(slide, `team-member-${i}-box`, left, 562, 264, 52, C.white, C.line, 1);
    addText(slide, `team-member-${i}-name`, name, left + 12, 562, 240, 52, { fontSize: "16pt", bold: true, color: C.navy, alignment: "center" });
  });
  addText(slide, "roles-shared", "회원 자료는 계정별로 분리하고 비회원 자료는 저장하지 않습니다", 150, 626, 980, 26, { fontSize: "12pt", color: C.gray, alignment: "center" });
  addNotes(slide, [
    "이 프로젝트는 권일구, 조수민, 박성현, 황용현 네 명이 함께 진행했습니다. 프런트엔드는 React와 Vite로 구성했고, 백엔드는 FastAPI로 구현했습니다. 기능별 API 경로는 backend/app/routers에, 매칭·문서·면접 같은 핵심 처리는 backend/app/services에 나눴습니다. main.py가 앱과 라우터를 연결하고, database.py가 SQLite와 libsql/Turso 연결 및 CRUD를 맡습니다. auth.py는 비밀번호와 세션 인증을 처리하고 schemas.py는 API 요청과 응답 형식을 정의합니다. 각자의 실제 작업과 느낀 점은 다음 두 장에 정리했습니다.",
  ]);
}

// Slide 10: team contributions
{
  const slide = bodySlide("팀원별 맡은 작업과 기여를 정리합니다", "이름 아래 칸을 눌러 실제 담당 업무와 결과를 입력하세요");
  const members = ["권일구", "조수민", "박성현", "황용현"];
  members.forEach((name, i) => {
    const left = 72 + i * 284;
    addRect(slide, `contribution-${i}-panel`, left, 208, 264, 390, C.white, C.line, 1);
    addRect(slide, `contribution-${i}-head`, left, 208, 264, 56, i % 2 === 0 ? C.navy : C.green);
    addText(slide, `contribution-${i}-name`, name, left + 16, 208, 232, 56, { fontSize: "17pt", bold: true, color: C.white });
    addText(slide, `contribution-${i}-task-label`, "맡은 작업", left + 16, 286, 232, 24, { fontSize: "12pt", bold: true, color: C.gray });
    addRect(slide, `contribution-${i}-task-box`, left + 16, 314, 232, 112, C.bluePale);
    addText(slide, `contribution-${i}-task-placeholder`, "담당 기능과 구체적으로 한 일을 입력하세요", left + 28, 326, 208, 88, { fontSize: "13pt", color: C.gray, verticalAlignment: "top" });
    addText(slide, `contribution-${i}-result-label`, "기여한 결과", left + 16, 444, 232, 24, { fontSize: "12pt", bold: true, color: C.gray });
    addRect(slide, `contribution-${i}-result-box`, left + 16, 472, 232, 100, C.orangePale);
    addText(slide, `contribution-${i}-result-placeholder`, "완성한 기능이나 팀에 보탠 점을 입력하세요", left + 28, 484, 208, 76, { fontSize: "13pt", color: C.gray, verticalAlignment: "top" });
  });
  addNotes(slide, [
    "이 장은 네 명이 맡은 실제 작업을 정리하는 자리입니다. 권일구, 조수민, 박성현, 황용현 각자의 칸에 담당 기능과 구체적으로 진행한 일, 그리고 완성한 결과를 적으면 됩니다. 아직 역할을 여기에 채우지 않았기 때문에, 발표 전에 각 팀원이 본인 작업을 확인해 직접 입력해 주세요. 화면이나 API 이름만 적기보다 어떤 문제를 해결했고 어떤 결과가 남았는지 짧게 설명하면 좋습니다.",
  ]);
}

// Slide 11: team reflections
{
  const slide = bodySlide("프로젝트를 하며 배운 점과 느낀 점", "각자 기억에 남는 경험을 짧고 구체적으로 남겨보세요");
  const members = ["권일구", "조수민", "박성현", "황용현"];
  members.forEach((name, i) => {
    const left = 72 + i * 284;
    addRect(slide, `reflection-${i}-panel`, left, 208, 264, 390, C.white, C.line, 1);
    addRect(slide, `reflection-${i}-head`, left, 208, 264, 56, i % 2 === 0 ? C.green : C.navy);
    addText(slide, `reflection-${i}-name`, name, left + 16, 208, 232, 56, { fontSize: "17pt", bold: true, color: C.white });
    addText(slide, `reflection-${i}-challenge-label`, "기억에 남는 어려움", left + 16, 286, 232, 24, { fontSize: "12pt", bold: true, color: C.gray });
    addRect(slide, `reflection-${i}-challenge-box`, left + 16, 314, 232, 86, C.bluePale);
    addText(slide, `reflection-${i}-challenge-placeholder`, "어려웠던 점을 입력하세요", left + 28, 326, 208, 62, { fontSize: "13pt", color: C.gray, verticalAlignment: "top" });
    addText(slide, `reflection-${i}-lesson-label`, "배운 점과 느낀 점", left + 16, 420, 232, 24, { fontSize: "12pt", bold: true, color: C.gray });
    addRect(slide, `reflection-${i}-lesson-box`, left + 16, 448, 232, 124, C.greenPale);
    addText(slide, `reflection-${i}-lesson-placeholder`, "해결 과정에서 배운 점과 팀 프로젝트를 하며 느낀 점을 입력하세요", left + 28, 460, 208, 100, { fontSize: "13pt", color: C.gray, verticalAlignment: "top" });
  });
  addNotes(slide, [
    "마지막으로 개인별로 느낀 점을 나눌 수 있는 장입니다. 각자 기억에 남는 어려움 하나와 해결 과정에서 배운 점을 적고, 팀 프로젝트를 하며 느낀 점을 덧붙이면 됩니다. 예를 들어 역할을 나눌 때 생긴 문제, API를 연결하며 배운 점, 의견을 맞추는 과정에서 달라진 생각처럼 본인이 직접 경험한 내용을 쓰면 발표가 더 구체적이고 자연스러워집니다.",
  ]);
}

// Slide 12: roadmap
{
  const slide = bodySlide("현재 흐름을 다듬고 다음 기능으로 이어갑니다", "작성·분석·면접 화면을 바탕으로 자료 연결을 보완합니다");
  const phases = [
    { x: 72, n: "01", title: "현재 화면", lines: "이력서 작성\n자소서 작성\n기업 분석·면접 준비" },
    { x: 360, n: "02", title: "자료 연결", lines: "공고와 이력서 입력\n회원 저장 자료 선택\n비회원 첨부 이용" },
    { x: 648, n: "03", title: "사용성 보완", lines: "분석 결과 확인\n자료 선택 흐름 점검\n화면 안내 개선" },
    { x: 936, n: "04", title: "추가 검토", lines: "지원 현황 연결\n문서 내보내기\n면접 연습 기능 확장" },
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
  addText(slide, "roadmap-close", "현재 화면의 흐름을 안정적으로 연결하는 데 집중합니다", 132, 536, 1016, 44, {
    fontSize: "18pt", bold: true, color: C.navy, alignment: "center",
  });
  addNotes(slide, [
    "앞으로는 현재의 작성, 분석, 면접 흐름이 안정적으로 이어지도록 보완하겠습니다. 그다음 회원 저장 자료와 분석 결과를 더 편하게 연결하고, 지원 현황이나 문서 내보내기처럼 추가할 기능을 검토하겠습니다. 이 장은 이후 발전 방향을 정리했습니다.",
  ]);
}

// Slide 13: open the deployed project
{
  const serviceUrl = "https://goodvibe-frontend.vercel.app/resume-builder";
  const slide = bodySlide("웹에서 프로젝트 바로 체험하기", "아래 서비스 링크를 누르면 goodvibe AI 커리어 코치가 열립니다");
  addRect(slide, "demo-panel", 72, 205, 1136, 376, C.white, C.line, 1);
  addRect(slide, "demo-panel-accent", 72, 205, 14, 376, C.green);
  addText(slide, "demo-eyebrow", "GOODVIBE AI  ·  CAREER COACH", 124, 246, 1032, 28, { fontSize: "12pt", bold: true, color: C.green });
  addText(slide, "demo-title", "지원 준비를 한곳에서 이어가세요", 124, 288, 1032, 56, { fontSize: "26pt", bold: true, color: C.navy });
  addText(slide, "demo-description", "이력서 작성부터 공고 분석, 면접 연습까지 웹에서 직접 확인할 수 있습니다.", 124, 356, 1032, 34, { fontSize: "15pt", color: C.gray });
  addRect(slide, "demo-link-bg", 124, 414, 1032, 74, C.greenPale, C.green, 1);
  addText(slide, "demo-link-label", "서비스 열기  ↗", 148, 414, 984, 28, { fontSize: "14pt", bold: true, color: C.green, hyperlink: { url: serviceUrl } });
  addText(slide, "demo-link", serviceUrl, 148, 448, 984, 28, { fontSize: "13pt", color: C.navy, hyperlink: { url: serviceUrl } });
  const demoSteps = [
    { x: 124, n: "01", title: "이력서 정리" },
    { x: 476, n: "02", title: "공고 분석" },
    { x: 828, n: "03", title: "면접 연습" },
  ];
  demoSteps.forEach((step) => {
    addText(slide, `demo-step-${step.n}-number`, step.n, step.x, 522, 40, 24, { fontSize: "11pt", bold: true, color: C.green });
    addText(slide, `demo-step-${step.n}-title`, step.title, step.x + 48, 520, 260, 30, { fontSize: "14pt", bold: true, color: C.ink });
  });
  addNotes(slide, [
    "마지막으로 배포된 사이트에서 직접 확인해 보겠습니다. 링크를 누르면 이력서 작성 페이지가 열립니다. 상단 메뉴에서 자기소개서 작성, 기업 분석, AI 코칭, 모의 면접 화면으로 이동할 수 있습니다. 지금까지 goodvibe AI 커리어 코치를 소개해 드렸습니다. 감사합니다.",
  ]);
}

await fs.mkdir(buildDir, { recursive: true });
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
await sharp({ create: { width: tileWidth * 2, height: tileHeight * Math.ceil(pngPaths.length / 2), channels: 4, background: "#FFFFFF" } })
  .composite(composite).png().toFile(montagePath);
console.log(JSON.stringify({ fontFamily, slideCount: presentation.slides.items.length, finalPath, preview: montagePath }, null, 2));
