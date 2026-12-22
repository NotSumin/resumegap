import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PptxGenJS from "pptxgenjs";
import sharp from "sharp";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const presentationDir = path.resolve(scriptDir, "..");
const buildDir = path.join(presentationDir, ".presentation-build");
const finalPath = path.join(presentationDir, "goodvibe_al_커리어코치_프로젝트발표.pptx");
const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "goodvibe al 팀";
pptx.subject = "goodvibe al 커리어 코치 프로젝트 발표";
pptx.title = "goodvibe al 커리어 코치";
pptx.company = "goodvibe al";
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
  addText(slide, "header-brand", "GOODVIBE AL  /  CAREER COACH", 90, 18, 360, 24, { fontSize: "9.5pt", bold: true, color: C.green });
  addText(slide, "slide-title", title, 72, 54, 1136, 54, { fontSize: "28pt", bold: true, color: C.navy });
  addText(slide, "slide-subtitle", subtitle, 72, 111, 1136, 34, { fontSize: "14pt", color: C.gray });
  addRect(slide, "title-accent", 72, 157, 68, 5, C.orange);
  addRect(slide, "footer-rule", 72, 656, 1136, 1, C.line);
  addText(slide, "footer-brand", "goodvibe al · 커리어 코치", 72, 666, 420, 22, { fontSize: "9.5pt", color: C.gray2 });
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
  addText(slide, "cover-title", "goodvibe al", 72, 155, 590, 84, {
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
  addText(slide, "cover-access", "모든 사용자가 이용하고, 회원은 저장해 이어서 작업합니다", 741, 548, 454, 42, {
    fontSize: "12pt", color: "#C5D5CE", alignment: "center",
  });
  addNotes(slide, [
    "안녕하세요. 저희 4인 팀이 만든 goodvibe al 커리어 코치를 소개하겠습니다. 취업 준비를 하다 보면 이력서와 채용 공고, 자기소개서, 지원 일정, 면접 준비가 서로 다른 곳에 흩어집니다. 이 서비스는 준비 과정을 한곳에서 이어가도록 만들었습니다. 특히 공고가 요구하는 조건과 지원자의 실제 경험을 연결해서, 무엇이 맞고 무엇을 더 준비해야 하는지 살펴볼 수 있게 했습니다. 오늘은 서비스 흐름과 주요 기능, 팀원별 작업과 프로젝트를 하며 느낀 점을 차례로 말씀드리겠습니다.",
  ]);
}

// Slide 2: service flow
{
  const slide = bodySlide("지원 준비는 공고 분석에서 면접까지 이어집니다", "goodvibe al은 문서 작성과 지원 관리를 같은 준비 과정 안에 둡니다");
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
    "먼저 서비스가 다루는 흐름을 보겠습니다. 지원자는 이력서를 정리한 다음 채용 공고의 조건을 확인하고, 자기소개서 같은 제출 문서를 직무에 맞게 다듬습니다. 지원을 마치면 단계와 마감일을 기록하고, 마지막으로 면접 답변을 연습합니다. 중요한 점은 이 과정이 공고 하나를 중심으로 이어진다는 것입니다. 앞에서 정리한 이력서와 공고 정보가 뒤의 문서 작성과 면접 준비에도 다시 쓰이도록 구성했습니다.",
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
    "사용 방식은 회원과 비회원으로 나뉩니다. 비회원도 이력서와 공고를 입력해 주요 분석과 면접 연습을 이용할 수 있어서, 가입 전에 서비스 흐름을 확인할 수 있습니다. 다만 비회원 자료는 작업 중에만 사용하고 계정 기록으로 저장하지 않습니다. 회원은 같은 기능을 사용하면서 자료와 이전 기록을 계정에 저장해 다음 방문에도 이어서 볼 수 있습니다. 저장이 필요한 시점에 로그인과 회원가입을 안내하는 구조입니다.",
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
  addText(slide, "match-score-note", "조건 일치도 참고치   |   합격 확률 예측이 아닙니다", 736, 548, 472, 34, { fontSize: "12pt", bold: true, color: C.orange, alignment: "right" });
  addNotes(slide, [
    "이 화면은 공고와 이력서를 비교하는 방식을 보여줍니다. 결과를 숫자 하나로만 보여주면 왜 그런 결과가 나왔는지 알기 어렵습니다. 그래서 직무 기술, 성과와 기여, 협업 경험처럼 공고의 요구 조건을 나눠 보고, 이력서에서 확인한 근거를 함께 제시합니다. 근거가 충분하지 않으면 사용자가 어떤 내용을 보완하면 좋을지도 알려줍니다. 여기서 점수는 합격 가능성이 아니라 조건 일치도를 살펴보는 참고 값입니다.",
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
    "자기소개서를 다듬을 때는 문장만 대신 써주는 방식으로 끝내지 않으려 했습니다. 예를 들어 ‘프로젝트에 최선을 다했다’는 문장만으로는 실제 역할과 결과를 알기 어렵습니다. 그래서 먼저 어떤 일을 맡았는지, 어떤 행동을 했는지, 결과를 확인할 근거가 있는지를 질문합니다. 그 답을 바탕으로 수정 방향을 제안하고, 사용자가 원문과 비교해 최종 문장을 결정합니다. 실제로 하지 않은 경험이나 확인되지 않은 성과를 만들어 넣지 않는 것이 기준입니다.",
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
    "기업 정보를 보여줄 때는 채용 공고 원문과 외부 정보를 구분해야 합니다. 공고에 직접 적힌 업무와 자격 조건은 원문으로 확인하고, 연봉이나 복지처럼 별도 자료에서 찾은 내용은 출처와 확인 시점을 붙여 보여줍니다. 자료를 찾지 못했거나 출처끼리 내용이 다르면 그 상태도 표시합니다. 이렇게 나누면 사용자가 공고에 실제로 적힌 내용과 참고 정보를 혼동하지 않고 판단할 수 있습니다.",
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
    "공고를 분석하고 문서를 준비한 뒤에는 지원 상태를 놓치지 않게 관리해야 합니다. 지원 건을 관심 공고, 지원 완료, 면접 예정, 결과 대기처럼 현재 단계에 따라 정리하고, 지원일과 마감일도 함께 기록합니다. 제출한 이력서와 자기소개서 버전을 연결해 두면 어떤 자료로 지원했는지도 확인할 수 있습니다. 마이페이지에서는 다음 할 일을 중심으로 다시 살펴볼 수 있습니다.",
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
    "면접 연습은 답변을 외우는 것보다 실제 경험을 분명하게 말하는 데 초점을 둡니다. STAR 방식으로 상황과 과제, 행동, 결과를 정리하고, 지원 직무와 답변이 어떻게 연결되는지 확인합니다. 답변이 짧거나 내 역할이 잘 드러나지 않을 때는 후속 질문을 통해 내용을 더 구체적으로 만들 수 있습니다. 회원은 연습 기록과 피드백을 저장해 이전 답변과 비교할 수 있습니다. 영상과 음성 분석은 개인정보 처리와 동의 절차를 마련한 뒤 확장하는 항목으로 두었습니다.",
  ]);
}

// Slide 9: architecture and split
{
  const slide = bodySlide("4인 팀이 기능을 나눠 goodvibe al을 만들었습니다", "화면과 API를 연결하고, 공통 데이터 형식을 맞춰 작업했습니다");
  addRect(slide, "frontend-panel", 72, 216, 530, 280, C.white, C.line, 1);
  addRect(slide, "frontend-head", 72, 216, 530, 54, C.navy);
  addText(slide, "frontend-title", "프론트엔드  React / Vite", 96, 216, 470, 54, { fontSize: "17pt", bold: true, color: C.white });
  addText(slide, "frontend-files", "src/pages/\n홈 · 이력서 · 분석 · 마이페이지 · 면접\n\nsrc/features/\n이력서 · 매칭 · 기업 정보 · 지원 · 면접\n\nsrc/api/\n인증 · 이력서 · 공고 · 분석 · 지원 · 면접", 98, 286, 458, 194, { fontSize: "12.5pt", color: C.ink });

  addRect(slide, "backend-panel", 678, 216, 530, 280, C.white, C.line, 1);
  addRect(slide, "backend-head", 678, 216, 530, 54, C.orange);
  addText(slide, "backend-title", "백엔드  FastAPI", 702, 216, 470, 54, { fontSize: "17pt", bold: true, color: C.white });
  addText(slide, "backend-files", "app/routers/   API 경로\napp/schemas/   요청·응답 형식\napp/services/   매칭·문서·기업·면접 처리\napp/models/ · app/db/   저장 모델·연결\napp/core/   설정·인증", 704, 286, 458, 194, { fontSize: "12.5pt", color: C.ink });

  addText(slide, "team-members-label", "프로젝트 팀", 72, 530, 1136, 26, { fontSize: "12pt", bold: true, color: C.gray });
  ["권일구", "조수민", "박성현", "황용현"].forEach((name, i) => {
    const left = 72 + i * 284;
    addRect(slide, `team-member-${i}-box`, left, 562, 264, 52, C.white, C.line, 1);
    addText(slide, `team-member-${i}-name`, name, left + 12, 562, 240, 52, { fontSize: "16pt", bold: true, color: C.navy, alignment: "center" });
  });
  addText(slide, "roles-shared", "회원 자료는 계정별로 분리하고 비회원 자료는 저장하지 않습니다", 150, 626, 980, 26, { fontSize: "12pt", color: C.gray, alignment: "center" });
  addNotes(slide, [
    "이 프로젝트는 권일구, 조수민, 박성현, 황용현 네 명이 함께 진행했습니다. 화면은 React와 Vite로 만들고 서버 API는 FastAPI로 구성했습니다. 작업을 기능별로 나눠도 이력서와 공고 데이터, API 요청과 응답 형식이 맞아야 화면에서 자연스럽게 이어집니다. 그래서 기능 구현과 함께 공통 데이터 형식과 계정별 저장 기준도 맞춰 갔습니다. 각자의 실제 작업과 프로젝트를 하며 느낀 점은 다음 두 장에 정리했습니다.",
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
  const slide = bodySlide("핵심 흐름을 다지고 다음 기능으로 넓힙니다", "자료 저장과 조건별 분석을 연결한 뒤 확장 기능을 더합니다");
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
    "마지막으로 개발 우선순위를 말씀드리겠습니다. 먼저 회원 인증과 자료 저장, 비회원 이용 흐름을 안정화하고, 그 위에 조건별 매칭과 근거 안내를 둡니다. 이후 문서 수정 이력과 지원 현황, 면접 기록을 연결하면 한 공고에 대한 준비를 이어갈 수 있습니다. PDF와 워드 내보내기, 일정 알림, 공고 비교와 영상 연습은 핵심 흐름을 확인한 뒤 확장할 기능입니다. 이상으로 goodvibe al 커리어 코치 소개를 마치겠습니다. 감사합니다.",
  ]);
}

// Slide 13: run the project locally
{
  const slide = bodySlide("프로젝트 직접 실행 방법", "서버를 켠 뒤 링크를 누르면 발표 중인 컴퓨터에서 앱이 열립니다");
  addRect(slide, "run-first-panel", 72, 205, 548, 376, C.white, C.line, 1);
  addRect(slide, "run-first-header", 72, 205, 548, 58, C.navy);
  addText(slide, "run-first-title", "처음 한 번 설치", 96, 205, 500, 58, { fontSize: "18pt", bold: true, color: C.white });
  addText(slide, "run-first-intro", "resumegap 폴더에서 PowerShell을 열고 순서대로 실행", 96, 284, 500, 30, { fontSize: "13pt", color: C.gray });
  addText(slide, "run-backend-label", "01  백엔드 패키지", 96, 330, 500, 28, { fontSize: "13pt", bold: true, color: C.green });
  addRect(slide, "run-backend-command-bg", 96, 364, 500, 56, C.bluePale);
  addText(slide, "run-backend-command", "py -3.12 -m pip install -r backend/requirements.txt", 110, 364, 472, 56, { fontSize: "12pt", bold: true, color: C.navy });
  addText(slide, "run-frontend-label", "02  프런트엔드 패키지", 96, 444, 500, 28, { fontSize: "13pt", bold: true, color: C.green });
  addRect(slide, "run-frontend-command-bg", 96, 478, 500, 56, C.bluePale);
  addText(slide, "run-frontend-command", "npm.cmd --prefix frontend ci", 110, 478, 472, 56, { fontSize: "14pt", bold: true, color: C.navy });

  addRect(slide, "run-next-panel", 660, 205, 548, 376, C.white, C.line, 1);
  addRect(slide, "run-next-header", 660, 205, 548, 58, C.green);
  addText(slide, "run-next-title", "실행하고 앱 열기", 684, 205, 500, 58, { fontSize: "18pt", bold: true, color: C.white });
  addText(slide, "run-command", "03  앱 실행", 684, 284, 500, 30, { fontSize: "13pt", bold: true, color: C.green });
  addRect(slide, "run-command-bg", 684, 322, 500, 56, C.bluePale);
  addText(slide, "run-command-text", "npm.cmd run dev", 700, 322, 468, 56, { fontSize: "16pt", bold: true, color: C.navy });
  addText(slide, "run-link-label", "04  브라우저에서 앱 열기", 684, 405, 500, 30, { fontSize: "13pt", bold: true, color: C.green });
  addRect(slide, "run-link-bg", 684, 443, 500, 66, C.greenPale);
  addText(slide, "run-link", "http://localhost:5173  ↗", 700, 443, 468, 66, { fontSize: "18pt", bold: true, color: C.green, hyperlink: { url: "http://localhost:5173" } });
  addText(slide, "run-api-docs", "API 문서  ·  http://localhost:8000/docs", 684, 530, 500, 26, { fontSize: "11.5pt", color: C.gray });
  addText(slide, "run-local-note", "AI 기능은 backend/.env에 OPENAI_API_KEY 설정이 필요합니다. Python 3.12와 Node.js가 설치되어 있어야 합니다.", 112, 602, 1056, 34, { fontSize: "11.5pt", color: C.gray, alignment: "center" });
  addNotes(slide, [
    "발표 후 앱을 직접 확인하려면 이 장의 순서대로 실행하면 됩니다. 처음 한 번만 프로젝트 루트에서 예시 환경 파일을 복사하고, Python 3.12 백엔드 패키지와 프런트엔드 패키지를 설치합니다. 이후에는 프로젝트 루트에서 npm.cmd run dev를 실행하면 개발 스크립트가 백엔드와 프런트엔드를 차례로 시작합니다. 준비가 끝나면 화면의 localhost 링크를 누르면 됩니다. AI 기능을 확인하려면 backend/.env에 본인 API 키가 설정돼 있어야 합니다. 이 주소는 발표자의 컴퓨터에서 실행한 앱을 여는 링크라서 다른 사람이 자기 컴퓨터에서 열려면 각자 로컬 실행이 필요합니다.",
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
