import type { Outcome } from '../shared/types'
import { AiError, type Correction, type DebriefResult, type JudgeResult, type TurnResult, type Verdict } from './types'

/** Schémas JSON des sorties structurées (`output_config.format`). */
export const TURN_SCHEMA = {
  type: 'object',
  properties: {
    replyEs: { type: 'string' },
    stepsDone: { type: 'array', items: { type: 'string' } },
    missionComplete: { type: 'boolean' },
  },
  required: ['replyEs', 'stepsDone', 'missionComplete'],
  additionalProperties: false,
}

export const DEBRIEF_SCHEMA = {
  type: 'object',
  properties: {
    used: { type: 'array', items: { type: 'string' } },
    missed: { type: 'array', items: { type: 'string' } },
    corrections: {
      type: 'array',
      items: {
        type: 'object',
        properties: { learnerEs: { type: 'string' }, betterEs: { type: 'string' }, whyFr: { type: 'string' } },
        required: ['learnerEs', 'betterEs', 'whyFr'],
        additionalProperties: false,
      },
    },
  },
  required: ['used', 'missed', 'corrections'],
  additionalProperties: false,
}

export const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['correct', 'acceptable', 'incorrect'] },
    correction: { type: 'string' },
    explicationFr: { type: 'string' },
  },
  required: ['verdict'],
  additionalProperties: false,
}

type Json = Record<string, unknown>

function parseObject(text: string): Json {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new AiError('invalidOutput')
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new AiError('invalidOutput')
  return value as Json
}

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [])
const text = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined)

/** Réplique du personnage : les sous-objectifs inconnus sont ignorés. */
export function parseTurn(raw: string, stepIds: readonly string[]): TurnResult {
  const value = parseObject(raw)
  const replyEs = text(value.replyEs)
  if (replyEs === undefined) throw new AiError('invalidOutput')
  const known = new Set(stepIds)
  return {
    replyEs,
    stepsDone: [...new Set(strings(value.stepsDone).filter((id) => known.has(id)))],
    missionComplete: value.missionComplete === true,
  }
}

/** Bilan : seuls les mots transmis comptent ; au plus 3 corrections complètes. */
export function parseDebrief(raw: string, wordIds: readonly string[]): DebriefResult {
  const value = parseObject(raw)
  const known = new Set(wordIds)
  const keep = (list: unknown) => [...new Set(strings(list).filter((id) => known.has(id)))]
  const corrections: Correction[] = (Array.isArray(value.corrections) ? value.corrections : []).flatMap((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null) return []
    const e = entry as Json
    const learnerEs = text(e.learnerEs)
    const betterEs = text(e.betterEs)
    const whyFr = text(e.whyFr)
    return learnerEs && betterEs && whyFr ? [{ learnerEs, betterEs, whyFr }] : []
  })
  return { used: keep(value.used), missed: keep(value.missed), corrections: corrections.slice(0, 3) }
}

const VERDICTS: Verdict[] = ['correct', 'acceptable', 'incorrect']

export function parseVerdict(raw: string): JudgeResult {
  const value = parseObject(raw)
  const verdict = VERDICTS.find((v) => v === value.verdict)
  if (verdict === undefined) throw new AiError('invalidOutput')
  if (verdict === 'correct') return { verdict }
  return { verdict, correction: text(value.correction), explicationFr: text(value.explicationFr) }
}

/** Verdict de l'IA → résultat de l'exercice, comme les boutons de jugement (design M7 § 4). */
export function verdictOutcome(verdict: Verdict): Outcome {
  if (verdict === 'correct') return 'self-good'
  return verdict === 'acceptable' ? 'self-hard' : 'wrong'
}
