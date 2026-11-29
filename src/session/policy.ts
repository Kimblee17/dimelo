/**
 * Politique d'une session, déduite des sessions précédentes :
 * rampe de démarrage (spec § 5.5), session allégée (§ 5.6) et dosage des nouveautés (§ 5.3, étape 3).
 */
export type SessionMode = 'ramp' | 'light' | 'normal'

export interface FinishedSession {
  /** Part des réponses notées Good ou Easy, de 0 à 1. */
  success: number
  /** Part des révisions (items connus avant la session) notées Good ou Easy, de 0 à 1. */
  reviewSuccess: number
  /** Nombre de réponses de révision dans la session. */
  reviewCount: number
}

export interface SessionPolicy {
  mode: SessionMode
  /** Une des 5 premières sessions terminées. */
  ramp: boolean
  /** La session précédente était sous 70 % de réussite. */
  light: boolean
  newPerSession: number
  /** Mettre l'indice en avant après 5 s sans réponse. */
  nudgeHint: boolean
}

export const RAMP_SESSIONS = 5
export const RAMP_NEW_MAX = 4
export const LIGHT_NEW = 2
export const BASE_NEW = 6
export const SLOW_NEW = 3
export const FAST_NEW = 8
const LIGHT_BELOW = 0.7
const SLOW_BELOW = 0.8
const FAST_ABOVE = 0.9
const RECENT_SESSIONS = 3

/** `finished` : sessions terminées avec au moins une réponse, la plus récente en premier. */
export function sessionPolicy(finished: FinishedSession[]): SessionPolicy {
  const ramp = finished.length < RAMP_SESSIONS
  const light = finished.length > 0 && finished[0].success < LIGHT_BELOW
  const mode: SessionMode = light ? 'light' : ramp ? 'ramp' : 'normal'
  return { mode, ramp, light, newPerSession: newItemQuota(finished, ramp, light), nudgeHint: ramp || light }
}

function newItemQuota(finished: FinishedSession[], ramp: boolean, light: boolean): number {
  if (light) return LIGHT_NEW
  let quota = BASE_NEW
  const recent = finished.slice(0, RECENT_SESSIONS)
  const reviews = recent.reduce((sum, s) => sum + s.reviewCount, 0)
  if (reviews > 0) {
    const rate = recent.reduce((sum, s) => sum + s.reviewSuccess * s.reviewCount, 0) / reviews
    if (rate < SLOW_BELOW) quota = SLOW_NEW
    else if (rate > FAST_ABOVE) quota = FAST_NEW
  }
  return ramp ? Math.min(quota, RAMP_NEW_MAX) : quota
}
