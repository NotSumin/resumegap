import { useLayoutEffect, useRef } from 'react'
import './ResumeSheet.css'

export function ResumeColumns({ widths }) {
  return <colgroup>{widths.map((width, i) => <col key={i} style={{ width: width + '%' }} />)}</colgroup>
}

export default function ResumeSheet({ children }) {
  const frame = useRef(null)
  useLayoutEffect(() => {
    const host = frame.current
    const sheet = host.firstElementChild
    const content = sheet.firstElementChild
    const fit = () => {
      const zoom = host.clientWidth / sheet.offsetWidth
      sheet.style.transform = `scale(${zoom})`
      host.style.height = Math.ceil(sheet.offsetHeight * zoom) + 'px'
      const available = sheet.clientHeight - 2 * content.offsetTop - 2
      content.classList.remove('resume-dense')
      if (content.scrollHeight > available) content.classList.add('resume-dense')
      const scale = Math.min(1, available / content.scrollHeight, content.clientWidth / content.scrollWidth)
      content.style.transform = `scale(${scale})`
    }
    fit()
    if (!window.ResizeObserver) return
    const observer = new ResizeObserver(fit)
    observer.observe(host)
    observer.observe(content)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={frame} className="resume-frame">
      <div id="resume-a4-sheet">
        <div className="resume-content">{children}</div>
      </div>
    </div>
  )
}
