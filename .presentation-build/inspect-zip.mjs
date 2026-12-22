import JSZip from 'jszip'; import fs from 'node:fs/promises';
const z=await JSZip.loadAsync(await fs.readFile('.presentation-build/site-based-candidate.pptx'));
console.log(Object.keys(z.files).filter(k=>k.includes('slideMaster')));
console.log((await z.file('[Content_Types].xml').async('string')).slice(0,5000));
