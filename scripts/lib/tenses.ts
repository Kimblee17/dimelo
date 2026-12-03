/**
 * Conjugue un verbe aux temps de la saison 2 (imparfait, futur, conditionnel, subjonctif présent)
 * à partir de son infinitif et de sa forme « yo » au présent (saison 2 § 2). Couvre les verbes du
 * contenu : irréguliers connus, changements de radical (détectés depuis le yo), orthographe (c → qu, g → gu, z → c) et verbes
 * pronominaux. Un verbe hors de ces cas (oler : huelo) se corrige à la main dans verbs.json : le script ne
 * remplace jamais un temps déjà présent.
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
/** Verbes dont le yo ne laisse pas deviner le radical de nosotros / vosotros (seguir : sigo, mais sigamos). */
const SUBJ_NOS_STEM: Record<string, string> = { seguir: 'sig' }

type StemChange = 'e>ie' | 'e>i' | 'o>ue' | 'u>ue'
const CHANGES: [StemChange, string, string][] = [
  ['e>ie', 'e', 'ie'],
  ['e>i', 'e', 'i'],
  ['o>ue', 'o', 'ue'],
  ['u>ue', 'u', 'ue'],
]
const lastVowel = (root: string) => root.search(/[aeiou][^aeiou]*$/)
const swapLastVowel = (root: string, to: string) => {
  const at = lastVowel(root)
  return root.slice(0, at) + to + root.slice(at + 1)
}

/** Changement de radical du présent, déduit en comparant le radical du yo à celui de l'infinitif. */
function stemChange(root: string, yoStem: string): StemChange | undefined {
  if (root === yoStem || lastVowel(root) < 0) return undefined
  return CHANGES.find(([, from, to]) => root[lastVowel(root)] === from && swapLastVowel(root, to) === yoStem)?.[0]
}

/** Radical de nosotros / vosotros : celui de l'infinitif en -ar / -er (queramos), i ou u en -ir (sintamos, durmamos, pidamos). */
function nosotrosStem(base: string, root: string, yoStem: string): string {
  if (SUBJ_NOS_STEM[base]) return SUBJ_NOS_STEM[base]
  const change = stemChange(root, yoStem)
  if (!change) return yoStem
  if (!base.endsWith('ir')) return root
  return swapLastVowel(root, change === 'o>ue' ? 'u' : 'i')
}

/** Orthographe devant e (subjonctif des verbes en -ar) : busque, pague, cruce. */
function beforeE(stem: string): string {
  if (stem.endsWith('c')) return stem.slice(0, -1) + 'qu'
  if (stem.endsWith('g')) return stem + 'u'
  if (stem.endsWith('z')) return stem.slice(0, -1) + 'c'
  return stem
}

const six = (stem: string, endings: string[]) => endings.map((ending) => stem + ending) as Forms

/** Les quatre temps de la saison 2. `presentYo` : forme « yo » du présent, avec ou sans pronom (« me levanto »). */
export function b1Forms(infinitive: string, presentYo: string): Record<B1Tense, Forms> {
  const reflexive = infinitive.endsWith('se')
  const base = reflexive ? infinitive.slice(0, -2) : infinitive
  const ending = base.slice(-2)
  const root = base.slice(0, -2)
  const yo = presentYo.split(' ').at(-1)!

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
  if (!reflexive) return forms
  return Object.fromEntries(
    B1_TENSE_LIST.map((tense) => [tense, forms[tense].map((form, person) => `${REFLEXIVE[person]} ${form}`) as Forms]),
  ) as Record<B1Tense, Forms>
}
