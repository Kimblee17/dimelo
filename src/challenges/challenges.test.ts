import { describe, expect, it } from 'vitest'
import { addScore, leastRecentlyPlayed, recentScores, RECORD_HISTORY, type ChallengeRecord } from './records'
import { drawConjugationForms, recordKey, rotationAfter } from './rotation'
import {
  challengeCorrect,
  comboOf,
  conjugationTally,
  expressScore,
  matchBurstWord,
  type BurstWord,
} from './scores'

describe('rotation des défis', () => {
  it('part de la rafale, puis suit Rafale → Conjugaison → Scène express', () => {
    expect(rotationAfter()).toEqual(['burst', 'conjugation', 'express'])
    expect(rotationAfter('burst')).toEqual(['conjugation', 'express', 'burst'])
    expect(rotationAfter('express')).toEqual(['burst', 'conjugation', 'express'])
  })

  it('clé de record : par thème, globale, par scène', () => {
    expect(recordKey({ kind: 'burst', tag: 'famille', itemIds: [], known: [] })).toBe('burst:famille')
    expect(recordKey({ kind: 'conjugation', forms: [] })).toBe('conjugation')
    expect(recordKey({ kind: 'express', stageId: 'madrid' })).toBe('express:madrid')
  })

  it('tire 10 formes, les verbes à tour de rôle, une autre personne quand un item revient', () => {
    const ids = ['a', 'b', 'c', 'd', 'e']
    let seed = 0.13
    const random = () => (seed = (seed * 9301 + 0.49297) % 1)
    const forms = drawConjugationForms(ids, random)
    expect(forms).toHaveLength(10)
    expect(new Set(forms.slice(0, 5).map((f) => f.itemId))).toEqual(new Set(ids))
    for (const id of ids) {
      const persons = forms.filter((f) => f.itemId === id).map((f) => f.person)
      expect(persons).toHaveLength(2)
      expect(persons[0]).not.toBe(persons[1])
    }
    expect(forms.every((f) => f.person >= 0 && f.person <= 5)).toBe(true)
  })

  it('sans item, aucune forme', () => {
    expect(drawConjugationForms([], Math.random)).toEqual([])
  })
})

describe('scores', () => {
  it('une réponse rapporte des points si elle est juste et sans indice', () => {
    expect(challengeCorrect('exact', 0)).toBe(true)
    expect(challengeCorrect('typo', 0)).toBe(true)
    expect(challengeCorrect('self-hard', 0)).toBe(true)
    expect(challengeCorrect('exact', 1)).toBe(false)
    expect(challengeCorrect('wrong', 0)).toBe(false)
    expect(challengeCorrect('skipped', 0)).toBe(false)
  })

  it('combo ×2 dès 3 justes d’affilée, ×3 dès 6', () => {
    expect([1, 2, 3, 5, 6, 9].map(comboOf)).toEqual([1, 1, 2, 2, 3, 3])
  })

  it('contre-la-montre : 10 points × combo, plus 1 point par seconde gagnée sous 10 s par forme juste', () => {
    const slow = { correct: true, ms: 12_000 }
    // 10 + 10 + 20 (3e d'affilée) ; la série repart après une erreur.
    expect(conjugationTally([slow, slow, slow])).toEqual({ score: 40, streak: 3 })
    expect(conjugationTally([slow, slow, { correct: false, ms: 1000 }, slow])).toEqual({ score: 30, streak: 1 })
    // 6 justes lentes : 10 + 10 + 20 + 20 + 20 + 30.
    expect(conjugationTally(Array(6).fill(slow)).score).toBe(110)
    // 4,5 s : 5 secondes entières d'avance.
    expect(conjugationTally([{ correct: true, ms: 4_500 }]).score).toBe(15)
  })

  it('scène express : 10 points par réplique juste dans les 20 s, plus le bonus de temps', () => {
    expect(expressScore([{ correct: true, ms: 12_000 }])).toBe(18)
    expect(expressScore([{ correct: true, ms: 20_000 }])).toBe(10)
    expect(expressScore([{ correct: true, ms: 20_001 }])).toBe(0)
    expect(expressScore([{ correct: false, ms: 1_000 }, { correct: true, ms: 19_500 }])).toBe(10)
  })
})

describe('matchBurstWord', () => {
  const words: BurstWord[] = [
    { itemId: 'la-madre', answers: ['la madre', 'mamá'] },
    { itemId: 'el-hermano', answers: ['el hermano'] },
    { itemId: 'los-abuelos', answers: ['los abuelos'] },
  ]

  it('accepte le mot avec ou sans article, sans accents, et les formes acceptées', () => {
    expect(matchBurstWord('madre', words)).toBe('la-madre')
    expect(matchBurstWord('La madre.', words)).toBe('la-madre')
    expect(matchBurstWord('mama', words)).toBe('la-madre')
    expect(matchBurstWord('el madre', words)).toBe('la-madre')
    expect(matchBurstWord('abuelos', words)).toBe('los-abuelos')
  })

  it('tolère une faute de frappe sur un mot assez long', () => {
    expect(matchBurstWord('hermamo', words)).toBe('el-hermano')
  })

  it('refuse un mot absent du thème ou une entrée vide', () => {
    expect(matchBurstWord('perro', words)).toBeUndefined()
    expect(matchBurstWord('  ', words)).toBeUndefined()
    expect(matchBurstWord('la', words)).toBeUndefined()
  })
})

describe('records', () => {
  it('le record ne baisse jamais ; l’historique garde les 50 derniers essais', () => {
    let record: ChallengeRecord | undefined
    record = addScore(record, 'conjugation', 80, '2026-12-01')
    record = addScore(record, 'conjugation', 60, '2026-12-02')
    expect(record).toEqual({
      key: 'conjugation',
      best: 80,
      history: [
        { at: '2026-12-01', score: 80 },
        { at: '2026-12-02', score: 60 },
      ],
    })
    for (let i = 0; i < 60; i++) record = addScore(record, 'conjugation', i, `2026-12-${i}`)
    expect(record.history).toHaveLength(RECORD_HISTORY)
    expect(record.best).toBe(80)
  })

  it('tendance : les 7 derniers scores, du plus ancien au plus récent', () => {
    let record: ChallengeRecord | undefined
    for (let i = 1; i <= 9; i++) record = addScore(record, 'k', i, `t${i}`)
    expect(recentScores(record!)).toEqual([3, 4, 5, 6, 7, 8, 9])
  })

  it('choisit la clé jouée il y a le plus longtemps, une clé jamais jouée d’abord', () => {
    const records = new Map<string, ChallengeRecord>([
      ['burst:famille', { key: 'burst:famille', best: 5, history: [{ at: '2026-12-03T09:00:00Z', score: 5 }] }],
      ['burst:description', { key: 'burst:description', best: 4, history: [{ at: '2026-12-01T09:00:00Z', score: 4 }] }],
    ])
    expect(leastRecentlyPlayed(['burst:famille', 'burst:description'], records)).toBe('burst:description')
    expect(leastRecentlyPlayed(['burst:famille', 'burst:hotel', 'burst:ville'], records)).toBe('burst:hotel')
    expect(leastRecentlyPlayed([], records)).toBeUndefined()
  })
})
