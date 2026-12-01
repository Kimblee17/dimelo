import type { AiModel } from '../storage/db'
import type { AiUsage } from './types'

/** Tarifs en dollars par million de tokens (entrée, sortie, écriture et lecture du cache). */
export const PRICES: Record<AiModel, { input: number; output: number; cacheWrite: number; cacheRead: number }> = {
  opus: { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 },
  haiku: { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 },
}

/** Identifiant de l'API pour chaque modèle. */
export const MODEL_IDS: Record<AiModel, string> = {
  opus: 'claude-opus-5-5',
  haiku: 'claude-haiku-5-5',
}

/** Ordre de grandeur affiché dans les réglages. */
export const MODEL_LABELS: Record<AiModel, { name: string; cost: string }> = {
  opus: { name: 'Opus 5.5', cost: 'environ 10 centimes par conversation' },
  haiku: { name: 'Haiku 5.5', cost: 'moins d’un centime par conversation' },
}

/** Coût d'une requête, en dollars. */
export function costOf(usage: AiUsage, model: AiModel): number {
  const price = PRICES[model]
  return (
    (usage.input * price.input + usage.output * price.output + usage.cacheWrite * price.cacheWrite + usage.cacheRead * price.cacheRead) /
    1_000_000
  )
}

/** « 0,12 $ », « moins d'un centime ». */
export function formatUsd(usd: number): string {
  if (usd > 0 && usd < 0.01) return 'moins d’un centime'
  return `${usd.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
}
