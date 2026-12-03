import { describe, expect, it } from 'vitest'
import { backupFileName, BackupError, createBackup, parseBackup, type Backup } from './backup'
import type { StoredData } from './repo'

const data: StoredData = {
  itemStates: [
    {
      itemId: 'madrid:hola',
      card: { dueAt: '2026-12-02T09:00:00.000Z' } as never,
      ladder: 1,
      streakAtLevel: 0,
      introducedAt: '2026-12-01T09:00:00.000Z',
    },
  ],
  reviewLogs: [
    {
      id: 1, itemId: 'madrid:hola', sessionId: 's1', exercise: 'word', outcome: 'exact',
      rating: 3, ms: 4000, hint: 0, input: 'keyboard', at: '2026-12-01T09:01:00.000Z',
    },
  ],
  sessionLogs: [
    { id: 's1', startedAt: '2026-12-01T09:00:00.000Z', targetMin: 12, mode: 'ramp', planned: 1, done: 1, success: 1, reviewSuccess: 1, newCount: 1 },
  ],
  settings: { id: 'settings', targetMin: 12 },
  stageProgress: [{ stageId: 'madrid', sceneDoneAt: '2026-12-01T10:00:00.000Z' }],
  challengeRecords: [{ key: 'conjugation', best: 120, history: [{ at: '2026-12-01T09:20:00.000Z', score: 120 }] }],
  placementLogs: [{ id: 1, at: '2026-12-01T08:50:00.000Z', stagesTested: ['madrid'], knownItemIds: ['madrid:hola'], validatedStages: [] }],
  userItems: [
    {
      id: 'user:1', kind: 'word', es: 'el gato', fr: 'le chat', accept: [], level: 'A2', stageId: 'carnet', tags: [],
      source: 'user', createdAt: '2026-12-01T08:00:00.000Z',
    },
  ],
  hiddenItems: [{ itemId: 'anki:abc', hiddenAt: '2026-12-01T08:10:00.000Z' }],
}
const now = new Date('2026-12-01T10:00:00Z')
const backup = createBackup(data, now)
const withChange = (change: (copy: Record<string, unknown>) => void) => {
  const copy = JSON.parse(JSON.stringify(backup)) as Record<string, unknown>
  change(copy)
  return JSON.stringify(copy)
}

describe('sauvegarde', () => {
  it('aller-retour : la sauvegarde relue est identique', () => {
    expect(backup).toMatchObject({ app: 'dimelo', version: 1, exportedAt: now.toISOString() })
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup)
  })

  it('nom de fichier daté', () => {
    expect(backupFileName(backup)).toBe('dimelo-sauvegarde-2026-12-01.json')
  })

  it('refuse un fichier qui n’est pas du JSON ou pas une sauvegarde Dímelo', () => {
    expect(() => parseBackup('pas du json')).toThrow('Ce fichier n’est pas une sauvegarde Dímelo.')
    expect(() => parseBackup('{"app":"autre","version":1}')).toThrow(BackupError)
  })

  it('refuse une sauvegarde d’une version plus récente', () => {
    expect(() => parseBackup(withChange((b) => (b.version = 2)))).toThrow('version plus récente')
  })

  it('signale la ligne endommagée', () => {
    expect(() => parseBackup(withChange((b) => ((b.reviewLogs as Backup['reviewLogs'])[0].rating = 9 as never)))).toThrow(
      'Sauvegarde endommagée : réponse n° 1 invalide.',
    )
    expect(() => parseBackup(withChange((b) => delete b.sessionLogs))).toThrow('Sauvegarde endommagée : liste des sessions absente.')
    expect(() => parseBackup(withChange((b) => (b.settings = { id: 'settings', targetMin: 20 })))).toThrow('réglages invalides')
    expect(() => parseBackup(withChange((b) => (b.settings = { id: 'settings', targetMin: 12, voice: 'oui' as never })))).toThrow(
      'réglages invalides',
    )
    expect(() => parseBackup(withChange((b) => (b.settings = { id: 'settings', targetMin: 12, ttsRate: 3 as never })))).toThrow(
      'réglages invalides',
    )
  })

  it('accepte les réglages vocaux, et leur absence (sauvegarde de M2)', () => {
    const settings = { id: 'settings' as const, targetMin: 12 as const, voice: false, audio: true, ttsRate: 0.7 as const }
    expect(parseBackup(withChange((b) => (b.settings = settings))).settings).toEqual(settings)
    expect(parseBackup(withChange((b) => (b.settings = { id: 'settings', targetMin: 10 }))).settings).toEqual({ id: 'settings', targetMin: 10 })
  })

  it('accepte une sauvegarde sans réglages', () => {
    expect(parseBackup(withChange((b) => (b.settings = null))).settings).toBeNull()
  })
})

describe('sauvegarde — erreurs par personne (M4)', () => {
  it('accepte des erreurs par personne valides, refuse une liste qui n’a pas 6 nombres positifs', () => {
    const withErrors = (personErrors: unknown) =>
      withChange((b) => ((b.itemStates as Record<string, unknown>[])[0].personErrors = personErrors))
    expect(parseBackup(withErrors([0, 1, 0, 2, 0, 0])).itemStates[0].personErrors).toEqual([0, 1, 0, 2, 0, 0])
    expect(() => parseBackup(withErrors([0, 1]))).toThrow('état n° 1 invalide')
    expect(() => parseBackup(withErrors([0, -1, 0, 0, 0, 0]))).toThrow('état n° 1 invalide')
  })
})

describe('sauvegarde — progression du voyage (M5a)', () => {
  it('garde les étapes réussies ; une sauvegarde plus ancienne, sans voyage, donne une liste vide', () => {
    expect(parseBackup(JSON.stringify(backup)).stageProgress).toEqual([{ stageId: 'madrid', sceneDoneAt: '2026-12-01T10:00:00.000Z' }])
    expect(parseBackup(withChange((b) => delete b.stageProgress)).stageProgress).toEqual([])
  })

  it('refuse une étape endommagée', () => {
    expect(() => parseBackup(withChange((b) => (b.stageProgress = [{ stageId: 3 }])))).toThrow('Sauvegarde endommagée : étape n° 1 invalide.')
    expect(() => parseBackup(withChange((b) => (b.stageProgress = [{ stageId: 'madrid', missionDoneAt: 12 }])))).toThrow(
      'étape n° 1 invalide',
    )
  })
})

describe('sauvegarde — records des défis (M5b)', () => {
  it('garde les records ; une sauvegarde plus ancienne, sans records, donne une liste vide', () => {
    expect(parseBackup(JSON.stringify(backup)).challengeRecords).toEqual(data.challengeRecords)
    expect(parseBackup(withChange((b) => delete b.challengeRecords)).challengeRecords).toEqual([])
  })

  it('refuse un record endommagé', () => {
    expect(() => parseBackup(withChange((b) => (b.challengeRecords = [{ key: 'conjugation', best: '9', history: [] }])))).toThrow(
      'Sauvegarde endommagée : record n° 1 invalide.',
    )
    expect(() =>
      parseBackup(withChange((b) => (b.challengeRecords = [{ key: 'conjugation', best: 9, history: [{ at: 1, score: 9 }] }]))),
    ).toThrow('record n° 1 invalide')
  })
})

describe('sauvegarde — tests de positionnement (M5c)', () => {
  it('garde les tests ; une sauvegarde plus ancienne, sans tests, donne une liste vide', () => {
    expect(parseBackup(JSON.stringify(backup)).placementLogs).toEqual(data.placementLogs)
    expect(parseBackup(withChange((b) => delete b.placementLogs)).placementLogs).toEqual([])
  })

  it('refuse un test endommagé', () => {
    expect(() =>
      parseBackup(withChange((b) => (b.placementLogs = [{ at: '2026-12-01', stagesTested: 'madrid', knownItemIds: [], validatedStages: [] }]))),
    ).toThrow('Sauvegarde endommagée : test de positionnement n° 1 invalide.')
  })
})

describe('sauvegarde — carnet (M6)', () => {
  it('garde les mots du carnet ; une sauvegarde plus ancienne donne des listes vides', () => {
    const parsed = parseBackup(JSON.stringify(backup))
    expect(parsed.userItems).toEqual(data.userItems)
    expect(parsed.hiddenItems).toEqual(data.hiddenItems)
    const old = parseBackup(withChange((b) => {
      delete b.userItems
      delete b.hiddenItems
    }))
    expect(old.userItems).toEqual([])
    expect(old.hiddenItems).toEqual([])
  })

  it('refuse un mot du carnet endommagé', () => {
    expect(() => parseBackup(withChange((b) => (b.userItems = [{ id: 'madrid:hola', es: 'x', fr: 'y' }])))).toThrow(
      'Sauvegarde endommagée : mot du carnet n° 1 invalide.',
    )
    expect(() => parseBackup(withChange((b) => (b.hiddenItems = [{ itemId: 3 }])))).toThrow('mot mis de côté n° 1 invalide')
  })
})
