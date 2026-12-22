import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = 'C:\\Program Files\\WindowsApps\\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\\dependencies\\node\\node_modules';
const { FileBlob, PresentationFile } = await import(pathToFileURL(path.join(root, '@oai', 'artifact-tool', 'dist', 'artifact_tool.mjs')).href);
const input = "C:\\Users\\404_12'\\Desktop\\goodvibe_al_커리어코치_프로젝트발표_웹시연.pptx";
const presentation = await PresentationFile.importPptx(await FileBlob.load(input));
const result = await presentation.inspect({select:'$.slides[*]', include:['id','index','title','notes','elements.id','elements.kind','elements.name','elements.text','elements.position']});
console.log('slides', presentation.slides.items.length);
for (const s of result.records) { console.log(`\n---SLIDE ${s.index+1}---`); for (const e of (s.elements||[])) if (e.text) console.log(`${e.id}\t${e.name||''}\t${String(e.text).replaceAll('\n',' / ')}`); }
