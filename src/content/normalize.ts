/**
 * Forme de comparaison d'un mot espagnol, pour repérer les doublons (spec M6 § 1) :
 * minuscules, sans accents (ñ gardé), sans ponctuation espagnole, sans article initial.
 */
export function normalizeEs(value: string): string {
  return value
    .toLowerCase()
    .replace(/ñ/g, '\u0000')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\u0000/g, 'ñ')
    .replace(/[¿?¡!.,;:«»"()]/g, ' ')
    .replace(/^\s*(el|la|los|las|un|una|unos|unas)\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()
}
