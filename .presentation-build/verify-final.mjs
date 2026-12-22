import { pathToFileURL } from 'node:url'; import path from 'node:path';
const root='C:\\Program Files\\WindowsApps\\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\\dependencies\\node\\node_modules';
const {FileBlob,PresentationFile}=await import(pathToFileURL(path.join(root,'@oai','artifact-tool','dist','artifact_tool.mjs')).href);
const p=await PresentationFile.importPptx(await FileBlob.load('D:\\goodvibe\\resumegap\\presentation-output\\goodvibe_al_커리어코치_프로젝트발표_사이트기반_최종.pptx'));
const res=await p.inspect({select:'$.slides[*]',include:['index','elements.name','elements.text','notes']});
console.log('slides',p.slides.items.length,'records',res.recordCount);
for (const s of res.records) console.log(s.index+1, (s.elements||[]).filter(e=>e.name==='slide-title').map(e=>e.text).join(''));

