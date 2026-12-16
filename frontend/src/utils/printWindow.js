export function printWindowContent(contentHtml, title = '문서 인쇄') {
  const printWindow = window.open('', '_blank', 'width=900,height=1000')
  if (!printWindow) return
  const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((node) => node.outerHTML).join('\n')
  let printTriggered = false
  const triggerPrint = () => {
    if (printTriggered || printWindow.closed) return
    printTriggered = true
    printWindow.focus()
    printWindow.print()
    printWindow.close()
  }
  printWindow.document.open()
  printWindow.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title>${styles}<style>body{margin:0;padding:18px;background:#fff}@page{size:A4 portrait;margin:12mm}@media print{body{padding:0}body *{visibility:visible!important}}</style></head><body>${contentHtml}</body></html>`)
  printWindow.document.close()
  printWindow.onload = triggerPrint
  const waitForLoad = () => {
    if (printTriggered || printWindow.closed) return
    if (printWindow.document.readyState === 'complete') triggerPrint()
    else setTimeout(waitForLoad, 50)
  }
  waitForLoad()
}
