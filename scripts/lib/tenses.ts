/**
 * Conjugue un verbe aux temps de la saison 2 (imparfait, futur, conditionnel, subjonctif présent)
 * à partir de son infinitif et de sa forme « yo » au présent (saison 2 § 2). Couvre les verbes du
 * contenu : irréguliers connus, changements de radical (détectés depuis le yo, y compris o → hue : huelo),
 * accent sur le yo (envío, reúno), verbes en -guir (sigo), orthographe (c → qu, g → gu, gu → gü, z → c),
 * verbes pronominaux et locutions (« echar de menos » : seul le premier mot se conjugue).
 * Un verbe que ces règles ne savent pas conjuguer (infinitif accentué : reír) fait échouer le script :
 * il s'écrit à la main dans verbs.json, et le script ne remplace jamais un temps déjà présent.
 */
type Forms = [string, string, string, string, string, string]

export type B1Tense = 'imperfecto' | 'futuro' | 'condicional' | 'subjuntivo'
export const B1_TENSE_LIST: B1Tense[] = ['imperfecto', 'futuro', 'condicional', 'subjuntivo']

const REFLEXIVE = ['me', 'te', 'se', 'nos', 'os', 'se']

/** Radical irrégulier du futur et du conditionnel. */
const FUTURE_STEM: Record<string, string> = {
  tener: 'tendr', hacer: 'har', salir: 'saldr', poner: 'pondr', venir: 'vendr',
  decir: 'dir', querer: 'querr', poder: 'podr', valer: 'valdr', saber: 'sabr', haber: 'habr',
}
const IMPERFECT: Record<string, Forms> = {
  ser: ['era', 'eras', 'era', 'éramos', 'erais', 'eran'],
  ir: ['iba', 'ibas', 'iba', 'íbamos', 'ibais', 'iban'],
  ver: ['veía', 'veías', 'veía', 'veíamos', 'veíais', 'veían'],
}
const SUBJUNCTIVE: Record<string, Forms> = {
  ser: ['sea', 'seas', 'sea', 'seamos', 'seáis', 'sean'],
  estar: ['esté', 'estés', 'esté', 'estemos', 'estéis', 'estén'],
  ir: ['vaya', 'vayas', 'vaya', 'vayamos', 'vayáis', 'vayan'],
  dar: ['dé', 'des', 'dé', 'demos', 'deis', 'den'],
  saber: ['sepa', 'sepas', 'sepa', 'sepamos', 'sepáis', 'sepan'],
  haber: ['haya', 'hayas', 'haya', 'hayamos', 'hayáis', 'hayan'],
}

type StemChange = 'e>ie' | 'e>i' | 'o>ue' | 'o>hue' | 'u>ue'
const CHANGES: [StemChange, string, string][] = [
  ['e>ie', 'e', 'ie'],
  ['e>i', 'e', 'i'],
  ['o>ue', 'o', 'ue'],
  ['o>hue', 'o', 'hue'],
  ['u>ue', 'u', 'ue'],
]
const lastVowel = (root: string) => root.search(/[aeiou][^aeiou]*$/)
const swapLastVowel = (root: string, to: string) => {
  const at = lastVowel(root)
  return root.slice(0, at) + to + root.slice(at + 1)
}
const unaccent = (s: string) => s.replace('í', 'i').replace('ú', 'u')

/** Changement de radical du présent, déduit en comparant le radical du yo à celui de l'infinitif. */
function stemChange(root: string, yoStem: string): StemChange | undefined {
  if (root === yoStem || lastVowel(root) < 0) return undefined
  return CHANGES.find(([, from, to]) => root[lastVowel(root)] === from && swapLastVowel(root, to) === yoStem)?.[0]
}

/**
 * Radical de nosotros / vosotros : celui de l'infinitif en -ar / -er (queramos, olamos), i ou u en -ir
 * (sintamos, durmamos, pidamos, sigamos), sinon celui du yo sans son accent (hagamos, enviemos).
 */
function nosotrosStem(base: string, root: string, yoStem: string): string {
  // Verbes en -guir : le u de l'infinitif tombe devant a (seguir : sigo, sigamos).
  const guir = base.endsWith('guir')
  const change = stemChange(root, guir ? yoStem + 'u' : yoStem)
  if (!change) return unaccent(yoStem)
  if (!base.endsWith('ir')) return root
  const stem = swapLastVowel(root, change === 'o>ue' ? 'u' : 'i')
  return guir ? stem.slice(0, -1) : stem
}

/** Orthographe devant e (subjonctif des verbes en -ar) : busque, pague, cruce, averigüe. */
function beforeE(stem: string): string {
  if (stem.endsWith('gu')) return stem.slice(0, -1) + 'ü'
  if (stem.endsWith('c')) return stem.slice(0, -1) + 'qu'
  if (stem.endsWith('g')) return stem + 'u'
  if (stem.endsWith('z')) return stem.slice(0, -1) + 'c'
  return stem
}

const six = (stem: string, endings: string[]) => endings.map((ending) => stem + ending) as Forms

/**
 * Les quatre temps de la saison 2. `presentYo` : forme « yo » du présent, avec pronom (« me levanto »)
 * et, pour une locution, avec la suite (« echo de menos »). Lève une erreur sur un infinitif accentué.
 */
export function b1Forms(infinitive: string, presentYo: string): Record<B1Tense, Forms> {
  const [head, ...restWords] = infinitive.split(' ')
  const rest = restWords.length ? ' ' + restWords.join(' ') : ''
  if (/[áéíóú]/.test(head)) throw new Error(`${infinitive} : infinitif accentué, à conjuguer à la main dans verbs.json`)
  const reflexive = head.endsWith('se')
  const base = reflexive ? head.slice(0, -2) : head
  const ending = base.slice(-2)
  if (!['ar', 'er', 'ir'].includes(ending)) throw new Error(`${infinitive} : infinitif non reconnu`)
  const root = base.slice(0, -2)
  const yoWords = presentYo.split(' ')
  const yo = yoWords[reflexive ? 1 : 0]
  if (!yo || !yo.endsWith('o') && !['soy', 'estoy', 'voy', 'doy', 'he', 'sé'].includes(yo)) {
    throw new Error(`${infinitive} : forme « yo » inattendue (${presentYo})`)
  }

  const imperfecto =
    IMPERFECT[base] ??
    six(root, ending === 'ar' ? ['aba', 'abas', 'aba', 'ábamos', 'abais', 'aban'] : ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'])
  const futureStem = FUTURE_STEM[base] ?? base
  const futuro = six(futureStem, ['é', 'ás', 'á', 'emos', 'éis', 'án'])
  const condicional = six(futureStem, ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'])

  let subjuntivo = SUBJUNCTIVE[base]
  if (!subjuntivo) {
    const vowel = ending === 'ar' ? 'e' : 'a'
    const stem = yo.slice(0, -1) // tengo → teng, quiero → quier, cojo → coj
    const nosStem = nosotrosStem(base, root, stem)
    const s1 = vowel === 'e' ? beforeE(stem) : stem
    const s2 = vowel === 'e' ? beforeE(nosStem) : nosStem
    subjuntivo = [s1 + vowel, s1 + vowel + 's', s1 + vowel, s2 + vowel + 'mos', s2 + (vowel === 'e' ? 'éis' : 'áis'), s1 + vowel + 'n']
  }

  const forms: Record<B1Tense, Forms> = { imperfecto, futuro, condicional, subjuntivo }
  const finish = (form: string, person: number) => (reflexive ? `${REFLEXIVE[person]} ` : '') + form + rest
  return Object.fromEntries(
    B1_TENSE_LIST.map((tense) => [tense, forms[tense].map(finish) as Forms]),
  ) as Record<B1Tense, Forms>
}
