import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import JSZip from "jszip";

const skillDir = "C:\\Users\\404_12'\\.codex\\plugins\\cache\\openai-primary-runtime\\presentations\\26.1218.11356\\skills\\presentations";
const workspaceDir = "D:\\goodvibe\\resumegap";
process.env.RUNTIME_NODE_MODULES = "C:\\Program Files\\WindowsApps\\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\\dependencies\\node\\node_modules";
process.env.RUNTIME_PYTHON = "C:\\Program Files\\WindowsApps\\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\\dependencies\\python\\python.exe";
process.env.RUNTIME_NODE = "C:\\Program Files\\WindowsApps\\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\\dependencies\\node\\bin\\node.exe";
const sourcePath = "C:\\Users\\404_12'\\Desktop\\goodvibe_al_커리어코치_프로젝트발표_사이트기반.pptx";
const candidatePath = path.join(workspaceDir, ".presentation-build", "site-based-candidate.pptx");
const finalPath = path.join(workspaceDir, "presentation-output", "goodvibe_al_커리어코치_프로젝트발표_사이트기반.pptx");
await fs.mkdir(path.dirname(finalPath), { recursive: true });
const candidateZip = await JSZip.loadAsync(await fs.readFile(candidatePath));
let contentTypes = await candidateZip.file("[Content_Types].xml").async("string");
contentTypes = contentTypes.replace(/<Override PartName="\/ppt\/slideMasters\/slideMaster(\d+)\.xml"[^>]*\/>/g, (tag, number) =>
  candidateZip.file(`ppt/slideMasters/slideMaster${number}.xml`) ? tag : "",
);
candidateZip.file("[Content_Types].xml", contentTypes);
await fs.writeFile(candidatePath, await candidateZip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
const { finalizePresentation } = await import(pathToFileURL(path.join(skillDir, "container_tools", "artifact_tool_utils.mjs")).href);
const sourceSha256 = createHash("sha256").update(await fs.readFile(sourcePath)).digest("hex");
const result = await finalizePresentation({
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
  receiptPath: path.join(workspaceDir, ".presentation-build", "desktop-edit", "validation.json"),
});
console.log(JSON.stringify(result, null, 2));
