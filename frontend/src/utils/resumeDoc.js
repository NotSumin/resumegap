import { toCanvas } from 'html-to-image'

// Word reads RTF pictures in twips. Leave space for the final paragraph.
function wordDocument(png, width, height) {
  const hex = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'))
  const parts = [
    String.raw`{\rtf1\ansi\paperw11906\paperh16838\margl0\margr0\margt0\margb0`,
    String.raw`\pard\qc\sa0\sb0\fs2{\pict\pngblip\picw${width}\pich${height}\picwgoal11848\pichgoal16756 `,
  ]
  for (let i = 0; i < png.length; i += 128) {
    parts.push(Array.from(png.subarray(i, i + 128), byte => hex[byte]).join('') + '\n')
  }
  parts.push('}}')
  return new Blob(parts, { type: 'application/msword' })
}

export async function createResumeDoc(sheet) {
  await document.fonts.ready
  await Promise.all([...sheet.querySelectorAll('img')].map(img => img.decode()))
  await new Promise(resolve => requestAnimationFrame(resolve))
  if (!sheet.offsetWidth || !sheet.offsetHeight) throw new Error('Missing resume preview')
  const canvas = await toCanvas(sheet, {
    backgroundColor: '#fff',
    pixelRatio: 3,
    skipFonts: true,
    style: { transform: 'none' },
  })
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  const png = new Uint8Array(await blob.arrayBuffer())
  return wordDocument(png, canvas.width, canvas.height)
}
