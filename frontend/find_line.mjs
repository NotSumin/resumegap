import fs from 'fs';
const code = fs.readFileSync('src/MyPage.jsx', 'utf8');
let offset = 0;
let lineNum = 1;
for (let i = 0; i < code.length; i++) {
  if (code[i] === '\n') {
    lineNum++;
    offset = i + 1;
  }
  if (i >= 23470 && i <= 23510) {
    console.log('Line', lineNum, 'char', i, ':', JSON.stringify(code.substring(Math.max(0, i - 5), i + 5)));
  }
}
