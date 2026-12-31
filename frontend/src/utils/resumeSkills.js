export function normalizeSkill(skill) {
  const entry = typeof skill === 'string' ? { name: skill } : skill
  let name = (entry.name || '').trim()
  let level = entry.level
  // Older records can contain repeated suffixes such as HTML (중)(중).
  const suffix = /\s*\(\s*([상중하])\s*\)$/
  while (suffix.test(name)) {
    level ||= name.match(suffix)[1]
    name = name.replace(suffix, '')
  }
  return { name, level: level || '중' }
}

export function formatSkill(skill) {
  const { name, level } = normalizeSkill(skill)
  return name ? `${name} (${level})` : ''
}
