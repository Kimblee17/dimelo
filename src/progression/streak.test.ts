import { describe, expect, it } from 'vitest'
import { dayStreak, localDay, weekDays } from './streak'

describe('localDay', () => {
  it('donne la date locale au format AAAA-MM-JJ', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(localDay(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31')
  })
})

describe('dayStreak', () => {
  it('aucune session : 0', () => {
    expect(dayStreak([], '2026-12-10')).toBe(0)
  })

  it('compte les jours consécutifs jusqu’à aujourd’hui', () => {
    expect(dayStreak(['2026-12-08', '2026-12-09', '2026-12-10'], '2026-12-10')).toBe(3)
  })

  it('la série d’hier tient encore si rien n’a été fait aujourd’hui', () => {
    expect(dayStreak(['2026-12-08', '2026-12-09'], '2026-12-10')).toBe(2)
  })

  it('un jour manqué casse la série', () => {
    expect(dayStreak(['2026-12-06', '2026-12-07', '2026-12-10'], '2026-12-10')).toBe(1)
    expect(dayStreak(['2026-12-07', '2026-12-08'], '2026-12-10')).toBe(0)
  })

  it('plusieurs sessions le même jour comptent une fois ; passage de mois et d’année', () => {
    expect(dayStreak(['2026-12-31', '2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2)
    expect(dayStreak(['2026-02-28', '2026-03-01'], '2026-03-01')).toBe(2)
  })
})

describe('weekDays', () => {
  it('donne les sept jours de la semaine en cours, du lundi au dimanche', () => {
    // Jeudi 3 décembre 2026 : la semaine va du lundi 30 novembre au dimanche 6 décembre.
    const thursday = new Date(2026, 11, 3, 18)
    expect(weekDays(['2026-11-29', '2026-11-30', '2026-12-02', '2026-12-03'], thursday)).toEqual([
      true, false, true, true, false, false, false,
    ])
  })

  it('un dimanche, la semaine commence six jours plus tôt', () => {
    expect(weekDays(['2026-11-30', '2026-12-06'], new Date(2026, 11, 6))).toEqual([true, false, false, false, false, false, true])
  })
})
