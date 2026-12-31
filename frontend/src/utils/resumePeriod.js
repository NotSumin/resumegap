export function formatPeriod(value = '') {
  const normalized = String(value || '').replace(
    /((?:19|20)\d{2})\s*[.\-/년]\s*(0?[1-9]|1[0-2])(?!\d)(?:\s*월(?:\s*\d{1,2}일)?|[./-]\d{1,2}(?!\d)일?)?/g,
    (_, year, month) => year + '.' + month.padStart(2, '0')
  )
  return normalized.replace(/(\d{4}\.\d{2})\.?\s*[~～〜–—-]\s*(?=\d{4}\.|현재|재직|재학)/, '$1 ~ ')
}
