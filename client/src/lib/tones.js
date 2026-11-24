// Six friendly colour tones (see .tone-0 ... .tone-5 in styles.css).
// The same condition always gets the same colour.
export function toneFor(key = '') {
  if (key === 'all') return 'tone-2'
  let sum = 0
  for (const ch of String(key)) sum += ch.charCodeAt(0)
  return `tone-${sum % 6}`
}
export const toneByIndex = (i) => `tone-${i % 6}`
