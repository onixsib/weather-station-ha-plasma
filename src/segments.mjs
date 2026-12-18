// Seven-segment glyphs in a 50 × 100 cell. The decimal point has its own advance.
const glyphs = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg',
  5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  '-': 'g', C: 'adef', 'Ч': 'bcfg', 'Т': 'a'
}
const horizontal = 'M3 5 8 0H42L47 5 41 10H9Z'
const vertical = 'M5 7 10 12V43L5 49 0 44V12Z'
const strokes = {
  a: [horizontal, ''], b: [vertical, 'translate(40 0)'],
  c: [vertical, 'translate(40 44)'], d: [horizontal, 'translate(0 90)'],
  e: [vertical, 'translate(0 44)'], f: [vertical, ''],
  g: [horizontal, 'translate(0 45)']
}

function glyph(char) {
  if (char === '.') return '<circle cx="7" cy="94" r="6"/>'
  if (char === ':') return '<circle cx="12" cy="30" r="6"/><circle cx="12" cy="70" r="6"/>'
  if (!glyphs[char]) throw new Error('Unsupported glyph ' + char)
  const paths = [...glyphs[char]].map(segment => {
    const [d, transform] = strokes[segment]
    return `<path d="${d}" transform="${transform}"/>`
  })
  if (char === 'Т') paths.push('<path d="M20 17 25 12 30 17V94L25 100 20 94Z"/>')
  return paths.join('')
}

export function digits(value, x, y, width, height, color) {
  const chars = [...String(value ?? '--')]
  let advance = 0
  const cells = chars.map(char => {
    const offset = advance
    advance += ({ '.': 18, ':': 32 }[char] ?? 58)
    return `<g transform="translate(${offset} 0)">${glyph(char)}</g>`
  })
  const scale = Math.min(height / 100, width / (advance - 4))
  const left = x + width - (advance - 4) * scale
  return `<g fill="${color}" transform="translate(${left} ${y}) scale(${scale} ${height / 100}) skewX(-3) translate(5 0)">${cells.join('')}</g>`
}
