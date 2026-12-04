/** Série de jours (spec § 3, bilan). Les jours sont ceux du fuseau local, au format AAAA-MM-JJ. */

const pad = (n: number) => String(n).padStart(2, '0')

export function localDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function previousDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  return localDay(new Date(year, month - 1, date - 1))
}

/**
 * Nombre de jours consécutifs avec au moins une session, en comptant aujourd'hui.
 * Si rien n'a été fait aujourd'hui, la série d'hier est encore en cours ; avant, elle est perdue.
 */
export function dayStreak(activeDays: Iterable<string>, today: string): number {
  const days = new Set(activeDays)
  let day = days.has(today) ? today : previousDay(today)
  let streak = 0
  while (days.has(day)) {
    streak += 1
    day = previousDay(day)
  }
  return streak
}

/**
 * Semaine en cours, du lundi au dimanche : pour chaque jour, au moins une session ce jour-là.
 * Les jours à venir sont faux.
 */
export function weekDays(activeDays: Iterable<string>, today: Date): boolean[] {
  const days = new Set(activeDays)
  // getDay : 0 pour dimanche ; la semaine commence le lundi.
  const sinceMonday = (today.getDay() + 6) % 7
  return Array.from({ length: 7 }, (_, i) =>
    days.has(localDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - sinceMonday + i))),
  )
}
