const fs = require('fs');
const code = fs.readFileSync('src/MyPage.jsx', 'utf8');
let depth = 0;
let inString = false;
let stringChar = null;
let inComment = false;
for (let i = 0; i < code.length; i++) {
  const ch = code[i];
  const prev = code[i - 1];
  if (inComment) {
    if (ch === '\n') inComment = false;
    continue;
  }
  if (prev === '/' && ch === '/') { inComment = true; continue; }
  if (inString) {
    if (ch === stringChar && prev !== '\\') inString = false;
    continue;
  }
  if (ch === '"' || ch === "'" || ch === '`') { inString = true; stringChar = ch; continue; }
  if (ch === '{') depth++;
  if (ch === '}') {
    depth--;
    if (depth < 0) {
      console.log('NEGATIVE at', i, 'char:', JSON.stringify(code[i]));
      console.log('Context:', JSON.stringify(code.substring(Math.max(0, i - 30), i + 30)));
      process.exit(1);
    }
  }
}
console.log('Final depth:', depth);
