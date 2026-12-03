import type { Level } from '../content/types'

/** Part des items d'un niveau à maîtriser pour l'atteindre (spec § 5.7). */
export const LEVEL_MASTERY = 0.8
/** Étapes dont la scène doit être réussie pour chaque niveau (ordre dans le voyage). */
export const LEVEL_STAGES: Record<Level, [number, number]> = { A1: [1, 5], A2: [6, 10], B1: [11, 20] }

export interface LevelItem {
  level: Level
  mastered: boolean
}

export interface LevelStage {
  order: number
  /** Scène réussie ou étape validée par le test. */
  done: boolean
}

export interface LevelGauge {
  /** Part des items du niveau maîtrisés, de 0 à 1 (0 sans item). */
  ratio: number
  /** Niveau atteint en production : 80 % maîtrisés et scènes des étapes correspondantes réussies. */
  reached: boolean
}

/** Jauge de niveau de l'accueil : « A1 : x % · A2 : y % » (spec § 5.7). */
export function levelGauge(items: LevelItem[], stages: LevelStage[]): Record<Level, LevelGauge> {
  const gauge = (level: Level): LevelGauge => {
    const ofLevel = items.filter((item) => item.level === level)
    const ratio = ofLevel.length > 0 ? ofLevel.filter((item) => item.mastered).length / ofLevel.length : 0
    const [first, last] = LEVEL_STAGES[level]
    const concerned = stages.filter((stage) => stage.order >= first && stage.order <= last)
    const scenesDone = concerned.length > 0 && concerned.every((stage) => stage.done)
    return { ratio, reached: ratio >= LEVEL_MASTERY && scenesDone }
  }
  return { A1: gauge('A1'), A2: gauge('A2'), B1: gauge('B1') }
}
