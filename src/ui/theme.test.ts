import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** Variables de la charte (spec redesign § 3.1), lues dans theme.css pour ne pas dériver. */
// Vitest vide les imports CSS : on lit le fichier (les tests tournent depuis la racine du projet).
const css = readFileSync('src/ui/theme.css', 'utf8')
const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')))
const vars = Object.fromEntries([...root.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]))

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Paires texte / fond réellement employées par l'interface. */
const PAIRS: [string, string][] = [
  ['ink', 'bg'],
  ['ink', 'surface'],
  ['ink', 'saffron'],
  ['ink', 'sand'],
  ['ink-soft', 'bg'],
  ['ink-soft', 'surface'],
  ['saffron-ink', 'saffron'],
  ['surface', 'accent'],
  ['surface', 'accent-deep'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['ok', 'ok-soft'],
  ['close', 'close-soft'],
  ['ko', 'ko-soft'],
]

describe('contrastes de la charte', () => {
  it.each(PAIRS)('%s sur %s : au moins 4,5:1', (text, background) => {
    expect(vars[text], text).toBeDefined()
    expect(vars[background], background).toBeDefined()
    expect(contrast(vars[text], vars[background])).toBeGreaterThanOrEqual(4.5)
  })
})
