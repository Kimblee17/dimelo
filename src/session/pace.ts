import type { SessionStep } from './compose'

/** Retard toléré avant de retirer des exercices pour préserver le défi (spec § 5.3, étape 7). */
export const PACE_TOLERANCE = 1.2

/**
 * Rythme de la session (spec § 5.3, étape 7) : si le temps réel dépasse de plus de 20 % celui
 * prévu pour les étapes faites, les dernières révisions du cœur (les moins urgentes) sont retirées
 * jusqu'à ce que la fin prévue du cœur retombe sous `plannedMs`. Les découvertes et leurs
 * rappels restent, le défi aussi. Sans défi à préserver, rien ne change.
 *
 * @param index première étape pas encore faite
 * @param plannedMs durée prévue du cœur (étapes avant le défi) à la composition
 */
export function trimToPace(
  steps: SessionStep[],
  index: number,
  elapsedMs: number,
  plannedMs: number,
  estimateOf: (step: SessionStep) => number,
): SessionStep[] {
  const challengeAt = steps.findIndex((step) => step.kind === 'challenge')
  if (challengeAt === -1 || index >= challengeAt) return steps
  const sum = (list: SessionStep[]) => list.reduce((total, step) => total + estimateOf(step), 0)
  const expected = sum(steps.slice(0, index))
  if (elapsedMs <= PACE_TOLERANCE * expected) return steps

  let excess = elapsedMs + sum(steps.slice(index, challengeAt)) - plannedMs
  const dropped = new Set<number>()
  for (let i = challengeAt - 1; i >= index && excess > 0; i--) {
    const step = steps[i]
    if (step.kind !== 'exercise' || step.isNew) continue
    dropped.add(i)
    excess -= estimateOf(step)
  }
  return dropped.size === 0 ? steps : steps.filter((_, i) => !dropped.has(i))
}
