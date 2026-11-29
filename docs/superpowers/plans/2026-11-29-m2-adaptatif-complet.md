# M2 — Adaptatif complet : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** rendre la session quotidienne pleinement adaptative (rampe de démarrage, sessions allégées, dosage des nouveautés, points faibles), reprendre une session interrompue le même jour, et offrir un bilan détaillé, une série de jours, des réglages (durée cible) et une sauvegarde JSON.

**Architecture :** la logique nouvelle vit dans des modules purs testés : `session/policy` (mode de session et nombre de nouveautés), `session/weak` (points faibles), `progression/streak` (série de jours), plus des ajouts à `ladder` et au composeur. `storage` passe en version 2 (réglages, étapes de session pour la reprise), gagne l'export/import et un repli en mémoire. Le moteur `app/engine` assemble le tout ; l'interface n'appelle que le moteur. La carte d'exercice affiche désormais un message qui dépend de la note réellement attribuée par le moteur.

**Tech Stack :** inchangée depuis M1 (Vite 8.3.8, React 19.3.1, TypeScript 6.0.3, Dexie 4.4.7, ts-fsrs 6.0.0, Vitest 5.1.0). `fake-indexeddb` 6.2.8 passe des dépendances de développement aux dépendances (repli en mémoire).

**Spec de référence :** `docs/superpowers/specs/2026-11-29-app-espagnol-design.md`, jalon M2 au § 15. **Point de départ :** `main` après M1 (81 tests).

## Global Constraints

- Node ≥ 24 ; versions exactes des dépendances, sans `^`.
- Langue : interface, documentation et messages de commit **en français**. Contenu pédagogique : **espagnol d'Espagne**.
- Les modules `checker`, `srs`, `ladder`, `session` et `progression` sont **purs** : ni React, ni Dexie, ni navigateur.
- `CONTEXTE.md` ne doit **jamais** être modifié.
- **Chaque commit** ajoute une entrée datée en tête de `JOURNAL.md` (sous le premier `---`, suivie d'un `---`) et met à jour `A_FAIRE.md`.
- `sources/` n'est jamais commité. Aucune phrase de livre n'est recopiée telle quelle.
- Chaque message de commit se termine par la ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Interface pensée pour le téléphone : largeur utile maximale de 560 px, cibles tactiles d'au moins 44 px.
- Shell : Git Bash. Répertoire de travail : la racine du dépôt.
- Branche de travail : `m2-adaptatif`, créée à la tâche 1 et fusionnée dans `main` à la tâche 10. **Ne jamais pousser sans l'accord explicite de l'utilisateur** : un envoi sur `main` redéploie le site public.
- Dates : dans les entrées de `JOURNAL.md`, remplacer `AAAA-MM-JJ` par la date du jour d'exécution.

## Structure des fichiers

```
src/session/policy.ts (+ test)        mode de session, rampe, allègement, nombre de nouveautés (tâche 1)
src/session/weak.ts (+ test)          points faibles par tag (tâche 2)
src/session/compose.ts (+ test)       budget moins le bilan, items des points faibles (tâches 2 et 7)
src/ladder/ladder.ts (+ test)         palier interrogé, pas de montée sous le palier (tâche 3)
src/progression/streak.ts (+ test)    série de jours (tâche 4)
src/storage/db.ts, repo.ts (+ test)   base v2 : réglages, reprise, export/remplacement (tâche 5)
src/storage/backup.ts (+ test)        format et validation de la sauvegarde (tâche 6)
src/storage/open.ts (+ test)          ouverture avec repli en mémoire (tâche 6)
src/app/engine.ts (+ test)            politique, reprise, bilan, réglages, sauvegarde (tâche 7)
src/ui/screens/DoneScreen.tsx         bilan détaillé (tâche 7)
src/ui/screens/SettingsScreen.tsx     réglages : durée, sauvegarde (tâche 8)
src/ui/download.ts                    téléchargement d'un fichier (tâche 8)
src/content/fill.ts (+ test)          remplir une phrase à trous, majuscule en début de phrase (tâche 9)
src/ui/exercises/*, screens/*, App    note affichée, indice mis en avant, pause/reprise, accueil (tâche 9)
src/app/bootstrap.ts, src/main.tsx    repli en mémoire et bandeau (tâche 9)
src/ui/theme.css                      styles ajoutés par les tâches 7, 8 et 9
```

## Écarts assumés par rapport à la spec (reportés dans la spec à la tâche 10)

- **« Quitter » met en pause** (choix de l'utilisateur) : la session reste ouverte et l'accueil propose « Reprendre la session » le même jour. Le bilan ne s'affiche qu'en fin de session. Une session non finie un autre jour est close telle quelle.
- **Points faibles** (§ 5.3, étape 4) : un tag n'est jugé qu'à partir de 10 réponses, et les items des points faibles ne sont ajoutés que si aucune révision due n'est reportée (comme les nouveautés), pour ne pas aggraver un retard.
- **Rampe et allègement** (§ 5.5 et 5.6) : si la session précédente est sous 70 %, l'allègement s'applique aussi pendant la rampe (2 nouveautés) ; les autres règles de la rampe restent actives.
- **Budget** (§ 5.3, étapes 1, 7 et 8) : il n'y a pas encore de défi (M5) ; le budget est la durée cible moins les 30 s du bilan. Le retrait d'exercices en cours de session (étape 7) sert à préserver le défi : il est reporté à M5.
- **Bilan** : « temps passé » est le temps d'exercice (durée des réponses + 8 s par découverte), pas le temps écoulé, car une session peut être mise en pause.
- **Stockage indisponible** (§ 12) : en plus du bandeau, l'app se replie sur une base en mémoire pour rester utilisable.
- **Modèle de données** (§ 9) : `SessionLog` gagne `ramp`, `reviewCount`, `steps` et `index` (reprise). La sauvegarde contient ce qui existe en M2 : états, réponses, sessions et réglages.
- **Petits correctifs de la dette M1** intégrés au passage : majuscule en début de phrase dans les exemples (« ¡Hola! »), horloge de la carte initialisée une seule fois, bouton Indice qui garde le clavier ouvert, `aria-live` limité au retour, accueil et session qui ne restent plus bloqués en cas d'erreur, `newCount` juste même si l'on quitte tôt.

---

### Tâche 1 : politique de session (`session/policy`)

**Files :**
- Create : `src/session/policy.ts`, `src/session/policy.test.ts`

**Interfaces :**
- Produces : `type SessionMode = 'ramp' | 'light' | 'normal'` ; `interface FinishedSession { success: number; reviewSuccess: number; reviewCount: number }` ; `interface SessionPolicy { mode: SessionMode; ramp: boolean; light: boolean; newPerSession: number; nudgeHint: boolean }` ; `sessionPolicy(finished: FinishedSession[]): SessionPolicy` (sessions terminées, la plus récente en premier). Constantes `RAMP_SESSIONS = 5`, `RAMP_NEW_MAX = 4`, `LIGHT_NEW = 2`, `BASE_NEW = 6`, `SLOW_NEW = 3`, `FAST_NEW = 8`.

- [ ] **Étape 1 : créer la branche de travail**

```bash
git checkout main && git checkout -b m2-adaptatif
```

- [ ] **Étape 2 : écrire le test**

`src/session/policy.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { sessionPolicy, type FinishedSession } from './policy'

const session = (overrides: Partial<FinishedSession> = {}): FinishedSession => ({
  success: 0.85,
  reviewSuccess: 0.85,
  reviewCount: 10,
  ...overrides,
})
const times = (n: number, s: FinishedSession = session()) => Array.from({ length: n }, () => s)

describe('sessionPolicy', () => {
  it('débutant sans historique : rampe, 4 nouveautés au plus, indice mis en avant', () => {
    expect(sessionPolicy([])).toEqual({ mode: 'ramp', ramp: true, light: false, newPerSession: 4, nudgeHint: true })
  })

  it('la rampe dure 5 sessions terminées', () => {
    expect(sessionPolicy(times(4)).ramp).toBe(true)
    expect(sessionPolicy(times(5))).toEqual({ mode: 'normal', ramp: false, light: false, newPerSession: 6, nudgeHint: false })
  })

  it('session précédente sous 70 % : session allégée à 2 nouveautés', () => {
    const policy = sessionPolicy([session({ success: 0.6 }), ...times(5)])
    expect(policy).toEqual({ mode: 'light', ramp: false, light: true, newPerSession: 2, nudgeHint: true })
  })

  it('l’allègement prime aussi pendant la rampe', () => {
    const policy = sessionPolicy([session({ success: 0.5 })])
    expect(policy.mode).toBe('light')
    expect(policy.ramp).toBe(true)
    expect(policy.newPerSession).toBe(2)
  })

  it('révisions des 3 dernières sessions sous 80 % : 3 nouveautés', () => {
    expect(sessionPolicy(times(6, session({ reviewSuccess: 0.75 }))).newPerSession).toBe(3)
  })

  it('révisions au-dessus de 90 % : 8 nouveautés', () => {
    expect(sessionPolicy(times(6, session({ reviewSuccess: 0.95 }))).newPerSession).toBe(8)
  })

  it('le taux de révision est pondéré par le nombre de révisions des 3 dernières sessions', () => {
    const history = [
      session({ reviewSuccess: 1, reviewCount: 2 }),
      session({ reviewSuccess: 0.7, reviewCount: 18 }),
      session({ reviewSuccess: 1, reviewCount: 0 }),
      session({ reviewSuccess: 0, reviewCount: 50 }),
      ...times(2),
    ]
    // (1 × 2 + 0,7 × 18) / 20 = 0,73 → 3 nouveautés ; la 4e session est ignorée.
    expect(sessionPolicy(history).newPerSession).toBe(3)
  })

  it('sans aucune révision récente, pas d’ajustement', () => {
    expect(sessionPolicy(times(6, session({ reviewCount: 0, reviewSuccess: 0 }))).newPerSession).toBe(6)
  })

  it('pendant la rampe, l’accélération reste plafonnée à 4', () => {
    expect(sessionPolicy(times(3, session({ reviewSuccess: 1 }))).newPerSession).toBe(4)
  })
})
```

- [ ] **Étape 3 : vérifier qu'il échoue**

Run : `npx vitest run src/session/policy.test.ts`
Expected : FAIL, `Failed to resolve import "./policy"`.

- [ ] **Étape 4 : écrire le module**

`src/session/policy.ts` :

```ts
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
```

- [ ] **Étape 5 : vérifier**

Run : `npx vitest run src/session/policy.test.ts` → 9 passed. Puis `npm test` → 90 passed, et `npm run typecheck` sans erreur.

- [ ] **Étape 6 : fichiers de suivi**

Dans `A_FAIRE.md`, section « En cours », remplacer `- [ ] Exécuter le plan du jalon M2 (`docs/superpowers/plans/2026-11-29-m2-adaptatif-complet.md`)` par :

```markdown
- [ ] Exécuter le plan du jalon M2 (`docs/superpowers/plans/2026-11-29-m2-adaptatif-complet.md`) : tâche 1 (politique de session) faite
```

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : politique de session

- Nouveau module pur `session/policy` : rampe de démarrage (5 premières sessions, 4 nouveautés au plus), session allégée après une session sous 70 % (2 nouveautés), dosage des nouveautés selon les révisions des 3 dernières sessions (3 sous 80 %, 8 au-dessus de 90 %, 6 sinon).

---
```

- [ ] **Étape 7 : commit**

```bash
git add src/session/policy.ts src/session/policy.test.ts A_FAIRE.md JOURNAL.md
git commit -m "M2 : politique de session (rampe, allègement, nouveautés)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche 2 : points faibles et budget du composeur (`session/weak`, `session/compose`)

**Files :**
- Create : `src/session/weak.ts`, `src/session/weak.test.ts`
- Modify : `src/session/compose.ts` (contenu complet ci-dessous), `src/session/compose.test.ts` (contenu complet ci-dessous)

**Interfaces :**
- Produces : `interface TaggedAnswer { tags: string[]; rating: RatingValue }` ; `weakTags(answers: TaggedAnswer[]): Set<string>` (la plus récente en premier ; fenêtre de 30 réponses par tag, au moins 10, faible sous 70 % de Good/Easy). Dans `compose.ts` : `SUMMARY_MS = 30_000`, `budgetFor(targetMin: number): number`, champ optionnel `weakExtras?: ReviewCandidate[]` de `ComposeInput` (ajoutés jusqu'à 15 % du budget, seulement sans révision due reportée, sans doublon, avant les items dus sous 24 h).
- `NEW_PER_SESSION` reste exporté à titre provisoire : le moteur M1 l'utilise encore. La tâche 7 le retire.

- [ ] **Étape 1 : écrire les tests**

`src/session/weak.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import type { RatingValue } from '../shared/types'
import { weakTags, type TaggedAnswer } from './weak'

const answers = (tags: string[], ratings: RatingValue[]): TaggedAnswer[] => ratings.map((rating) => ({ tags, rating }))
const repeat = (rating: RatingValue, n: number): RatingValue[] => Array.from({ length: n }, () => rating)

describe('weakTags', () => {
  it('un tag sous 70 % de réussite est faible', () => {
    const history = answers(['hotel'], [...repeat(3, 6), ...repeat(1, 4)])
    expect(weakTags(history)).toEqual(new Set(['hotel']))
  })

  it('70 % pile n’est pas faible', () => {
    expect(weakTags(answers(['hotel'], [...repeat(3, 7), ...repeat(1, 3)]))).toEqual(new Set())
  })

  it('moins de 10 réponses : pas de jugement', () => {
    expect(weakTags(answers(['hotel'], repeat(1, 9)))).toEqual(new Set())
  })

  it('seules les 30 réponses les plus récentes comptent', () => {
    // 30 réponses récentes justes, puis 30 anciennes ratées.
    expect(weakTags(answers(['hotel'], [...repeat(4, 30), ...repeat(1, 30)]))).toEqual(new Set())
  })

  it('une réponse compte pour chacun de ses tags ; Hard ne compte pas comme réussi', () => {
    const history = [...answers(['transports', 'ville'], repeat(2, 10)), ...answers(['ville'], repeat(3, 20))]
    expect(weakTags(history)).toEqual(new Set(['transports', 'ville']))
  })
})
```

Remplacer le contenu de `src/session/compose.test.ts` par (tests M1 inchangés, plus `budgetFor` et les points faibles à la fin) :

```ts
import { describe, expect, it } from 'vitest'
import { DEFAULT_MS } from '../srs/rating'
import type { ExerciseType } from '../shared/types'
import {
  budgetFor,
  composeSession,
  NEW_ITEM_GAP,
  reinsertLater,
  type ComposeInput,
  type ReviewCandidate,
  type SessionStep,
} from './compose'

const now = new Date('2026-12-01T09:00:00Z')
const minutes = (n: number) => n * 60_000
const durationOf = (exercise: ExerciseType) => DEFAULT_MS[exercise]

function review(itemId: string, overrides: Partial<ReviewCandidate> = {}): ReviewCandidate {
  return { itemId, dueAt: new Date(now.getTime() - 1000), retrievability: 0.5, exercise: 'word', ...overrides }
}

function input(overrides: Partial<ComposeInput> = {}): ComposeInput {
  return { now, budgetMs: minutes(12), reviews: [], newItemIds: [], newPerSession: 6, durationOf, ...overrides }
}

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`)

/** Positions de toutes les étapes concernant un item. */
function positionsOf(steps: SessionStep[], itemId: string): number[] {
  return steps.flatMap((s, i) => (s.itemId === itemId ? [i] : []))
}

function expectNewItemsSpaced(steps: SessionStep[]) {
  const discovered = steps.filter((s) => s.kind === 'discover').map((s) => s.itemId)
  for (const id of discovered) {
    const positions = positionsOf(steps, id)
    expect(positions).toHaveLength(3)
    expect(steps[positions[0]].kind).toBe('discover')
    for (let i = 1; i < positions.length; i++) {
      expect(positions[i] - positions[i - 1]).toBeGreaterThan(NEW_ITEM_GAP)
    }
  }
}

describe('composeSession', () => {
  it('sans historique : 6 découvertes, chacune rappelée 2 fois et bien espacée', () => {
    const { steps, newCount, deferredReviews } = composeSession(input({ newItemIds: ids('n', 10) }))
    expect(newCount).toBe(6)
    expect(deferredReviews).toBe(0)
    expect(steps.filter((s) => s.kind === 'discover')).toHaveLength(6)
    expectNewItemsSpaced(steps)
  })

  it("commence par les révisions les plus fragiles (échauffement)", () => {
    const reviews = [
      review('solide', { retrievability: 0.95 }),
      review('fragile', { retrievability: 0.2 }),
      review('moyen', { retrievability: 0.6 }),
    ]
    const { steps } = composeSession(input({ reviews }))
    expect(steps.map((s) => s.itemId)).toEqual(['fragile', 'moyen', 'solide'])
  })

  it('mêle révisions et nouveautés en gardant les rappels espacés', () => {
    const reviews = ids('r', 40).map((id) => review(id))
    const { steps, newCount } = composeSession(input({ reviews, newItemIds: ids('n', 10) }))
    expect(newCount).toBe(6)
    expect(steps.filter((s) => s.kind === 'exercise' && !s.isNew)).toHaveLength(40)
    expectNewItemsSpaced(steps)
  })

  it('trop de révisions dues : aucune nouveauté, le reste est reporté, le budget est tenu', () => {
    const reviews = ids('r', 120).map((id) => review(id))
    const result = composeSession(input({ reviews, newItemIds: ids('n', 10) }))
    expect(result.newCount).toBe(0)
    expect(result.steps).toHaveLength(90) // 12 min / 8 s
    expect(result.deferredReviews).toBe(30)
    expect(result.plannedMs).toBeLessThanOrEqual(minutes(12))
  })

  it('complète avec les items dus dans les 24 h, pas au-delà', () => {
    const reviews = [
      review('demain', { dueAt: new Date(now.getTime() + 20 * 3_600_000) }),
      review('plus-tard', { dueAt: new Date(now.getTime() + 3 * 86_400_000) }),
    ]
    const { steps } = composeSession(input({ reviews }))
    expect(steps.map((s) => s.itemId)).toEqual(['demain'])
  })

  it("évite deux fois de suite le même type d'exercice quand c'est possible", () => {
    const reviews = [
      review('a', { exercise: 'word', retrievability: 0.1 }),
      review('b', { exercise: 'word', retrievability: 0.2 }),
      review('c', { exercise: 'cloze', retrievability: 0.3 }),
    ]
    const { steps } = composeSession(input({ reviews, budgetMs: minutes(0.1) + 20_000 }))
    // Échauffement (15 % de 26 s ≈ 4 s) : « a » ; puis « c » passe avant « b » pour alterner.
    expect(steps.map((s) => s.itemId)).toEqual(['a', 'c', 'b'])
  })

  it("ne dépasse jamais le budget", () => {
    const reviews = ids('r', 30).map((id, i) => review(id, { exercise: i % 2 ? 'cloze' : 'word' }))
    const result = composeSession(input({ reviews, newItemIds: ids('n', 10), budgetMs: minutes(5) }))
    expect(result.plannedMs).toBeLessThanOrEqual(minutes(5))
  })

  it('un seul nouvel item sans révision : découverte puis deux rappels serrés, faute de matière', () => {
    const { steps } = composeSession(input({ newItemIds: ['n0'] }))
    expect(steps).toHaveLength(3)
    expect(steps.map((s) => (s.kind === 'discover' ? `D${s.itemId}` : `R${s.itemId}`))).toEqual(['Dn0', 'Rn0', 'Rn0'])
  })

  it('deux nouveaux items sans révision : chacun découvert puis rappelé deux fois, découvertes d’abord', () => {
    const { steps } = composeSession(input({ newItemIds: ['n0', 'n1'] }))
    expect(steps).toHaveLength(6)
    expect(steps.map((s) => (s.kind === 'discover' ? `D${s.itemId}` : `R${s.itemId}`))).toEqual([
      'Dn0',
      'Dn1',
      'Rn0',
      'Rn1',
      'Rn0',
      'Rn1',
    ])
    for (const id of ['n0', 'n1']) {
      const positions = positionsOf(steps, id)
      expect(positions).toHaveLength(3)
      expect(steps[positions[0]].kind).toBe('discover')
      expect(steps.slice(positions[1], positions[2] + 1).every((s) => s.kind === 'exercise')).toBe(true)
    }
  })
})

describe('reinsertLater', () => {
  it('réinsère l’exercice 4 étapes plus loin, ou à la fin', () => {
    const steps: SessionStep[] = ids('s', 6).map((id) => ({ kind: 'exercise', itemId: id, exercise: 'word', isNew: false }))
    const failed = { kind: 'exercise' as const, itemId: 'x', exercise: 'word' as const, isNew: false }
    expect(reinsertLater(steps, 1, failed).map((s) => s.itemId)).toEqual(['s0', 's1', 's2', 's3', 's4', 'x', 's5'])
    expect(reinsertLater(steps, 4, failed).map((s) => s.itemId)).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 'x'])
  })
})

describe('budgetFor', () => {
  it('retire 30 s de bilan à la durée cible', () => {
    expect(budgetFor(12)).toBe(minutes(12) - 30_000)
    expect(budgetFor(10)).toBe(minutes(10) - 30_000)
  })
})

describe('composeSession — points faibles', () => {
  const later = (itemId: string) => review(itemId, { dueAt: new Date(now.getTime() + 10 * 86_400_000) })

  it('ajoute des items faibles non dus, jusqu’à 15 % du budget', () => {
    const weakExtras = ids('faible', 30).map(later)
    const { steps } = composeSession(input({ budgetMs: minutes(10), weakExtras }))
    // 15 % de 10 min = 90 s, soit 11 exercices « mot » de 8 s.
    expect(steps.filter((s) => s.itemId.startsWith('faible'))).toHaveLength(11)
  })

  it('n’ajoute pas deux fois un item déjà dû', () => {
    const { steps } = composeSession(input({ reviews: [review('a')], weakExtras: [review('a'), later('b')] }))
    expect(steps.map((s) => s.itemId)).toEqual(['a', 'b'])
  })

  it('pas de points faibles quand des révisions dues sont reportées', () => {
    const reviews = ids('r', 100).map((id) => review(id))
    const { steps, deferredReviews } = composeSession(input({ reviews, weakExtras: [later('faible')] }))
    expect(deferredReviews).toBeGreaterThan(0)
    expect(steps.some((s) => s.itemId === 'faible')).toBe(false)
  })

  it('les items faibles passent avant les items dus dans les 24 h', () => {
    const soon = review('bientot', { dueAt: new Date(now.getTime() + 3_600_000) })
    const { steps } = composeSession(input({ budgetMs: 60_000, reviews: [soon], weakExtras: [later('faible')] }))
    expect(steps.map((s) => s.itemId)).toEqual(['faible', 'bientot'])
  })
})
```

- [ ] **Étape 2 : vérifier qu'ils échouent**

Run : `npx vitest run src/session`
Expected : FAIL, `Failed to resolve import "./weak"`, et les nouveaux tests du composeur en échec (`budgetFor` n'existe pas, les points faibles ne sont pas ajoutés).

- [ ] **Étape 3 : écrire le code**

`src/session/weak.ts` :

```ts
import type { RatingValue } from '../shared/types'

/** Points faibles (spec § 5.3, étape 4). */
export interface TaggedAnswer {
  tags: string[]
  rating: RatingValue
}

export const WEAK_WINDOW = 30
/** En dessous de 10 réponses, le taux d'un tag n'est pas jugé. */
export const WEAK_MIN_ANSWERS = 10
const WEAK_BELOW = 0.7

/**
 * Tags dont les 30 dernières réponses ont moins de 70 % de Good ou Easy.
 * `answers` : la plus récente en premier.
 */
export function weakTags(answers: TaggedAnswer[]): Set<string> {
  const byTag = new Map<string, RatingValue[]>()
  for (const answer of answers) {
    for (const tag of answer.tags) {
      const ratings = byTag.get(tag) ?? []
      if (ratings.length < WEAK_WINDOW) ratings.push(answer.rating)
      byTag.set(tag, ratings)
    }
  }
  const weak = new Set<string>()
  for (const [tag, ratings] of byTag) {
    const success = ratings.filter((rating) => rating >= 3).length / ratings.length
    if (ratings.length >= WEAK_MIN_ANSWERS && success < WEAK_BELOW) weak.add(tag)
  }
  return weak
}
```

Remplacer le contenu de `src/session/compose.ts` par :

```ts
import type { ExerciseType } from '../shared/types'

export const DEFAULT_TARGET_MIN = 12
/** Nombre de nouveautés par session en M1 ; remplacé par la politique de session à la tâche 7. */
export const NEW_PER_SESSION = 6
/** Temps réservé au bilan de fin de session (spec § 3). */
export const SUMMARY_MS = 30_000
/** Nombre minimal d'étapes entre deux occurrences d'un nouvel item. */
export const NEW_ITEM_GAP = 3
/** Une découverte coûte l'équivalent de 3 exercices « mot » (fiche + 2 rappels). */
const DISCOVERY_COST = 3
const REVIEW_SHARE = 0.7
const WEAK_SHARE = 0.15
const WARMUP_SHARE = 0.15
const DAY_MS = 86_400_000

/** Budget d'exercices pour une durée cible : la durée moins le bilan (spec § 5.3, étape 1). */
export function budgetFor(targetMin: number): number {
  return targetMin * 60_000 - SUMMARY_MS
}

export type SessionStep =
  | { kind: 'discover'; itemId: string }
  | { kind: 'exercise'; itemId: string; exercise: ExerciseType; isNew: boolean }

export type ExerciseStep = Extract<SessionStep, { kind: 'exercise' }>

export interface ReviewCandidate {
  itemId: string
  dueAt: Date
  retrievability: number
  exercise: ExerciseType
}

export interface ComposeInput {
  now: Date
  budgetMs: number
  /** Tous les items déjà introduits. */
  reviews: ReviewCandidate[]
  /** Items jamais introduits, dans l'ordre d'introduction souhaité. */
  newItemIds: string[]
  newPerSession: number
  /** Items des points faibles, même non dus, les moins stables d'abord (spec § 5.3, étape 4). */
  weakExtras?: ReviewCandidate[]
  durationOf: (exercise: ExerciseType) => number
}

export interface ComposedSession {
  steps: SessionStep[]
  plannedMs: number
  newCount: number
  deferredReviews: number
}

interface PendingRecall {
  itemId: string
  readyAt: number
  left: number
}

const byRetrievability = (a: ReviewCandidate, b: ReviewCandidate) => a.retrievability - b.retrievability
const byDueDate = (a: ReviewCandidate, b: ReviewCandidate) => a.dueAt.getTime() - b.dueAt.getTime()

export function composeSession(input: ComposeInput): ComposedSession {
  const { now, budgetMs, durationOf } = input
  const nowMs = now.getTime()
  const selected: ReviewCandidate[] = []
  const chosen = new Set<string>()
  let used = 0
  const tryAdd = (review: ReviewCandidate, limit: number): boolean => {
    const cost = durationOf(review.exercise)
    if (used + cost > limit) return false
    selected.push(review)
    chosen.add(review.itemId)
    used += cost
    return true
  }

  // 1. Révisions dues, les plus fragiles d'abord, jusqu'à 70 % du budget.
  const due = input.reviews.filter((r) => r.dueAt.getTime() <= nowMs).sort(byRetrievability)
  let dueIndex = 0
  while (dueIndex < due.length && tryAdd(due[dueIndex], REVIEW_SHARE * budgetMs)) dueIndex++

  // 2. Nouveautés, seulement si aucune révision due n'a été reportée.
  const newIds: string[] = []
  if (dueIndex === due.length) {
    const cost = DISCOVERY_COST * durationOf('word')
    for (const id of input.newItemIds) {
      if (newIds.length >= input.newPerSession || used + cost > budgetMs) break
      newIds.push(id)
      used += cost
    }

    // 3. Points faibles, jusqu'à 15 % du budget, eux aussi seulement sans révision reportée.
    const weakLimit = Math.min(budgetMs, used + WEAK_SHARE * budgetMs)
    for (const extra of input.weakExtras ?? []) {
      if (!chosen.has(extra.itemId) && !tryAdd(extra, weakLimit)) break
    }
  }

  // 4. Remplissage : d'abord les révisions reportées, puis celles dues dans les 24 h.
  while (dueIndex < due.length && tryAdd(due[dueIndex], budgetMs)) dueIndex++
  const deferredReviews = due.length - dueIndex
  if (deferredReviews === 0) {
    const soon = input.reviews
      .filter((r) => r.dueAt.getTime() > nowMs && r.dueAt.getTime() <= nowMs + DAY_MS && !chosen.has(r.itemId))
      .sort(byDueDate)
    for (const review of soon) if (!tryAdd(review, budgetMs)) break
  }

  const steps = orderSteps(selected, newIds, WARMUP_SHARE * budgetMs, durationOf)
  return { steps, plannedMs: used, newCount: newIds.length, deferredReviews }
}

function reviewStep(review: ReviewCandidate): SessionStep {
  return { kind: 'exercise', itemId: review.itemId, exercise: review.exercise, isNew: false }
}

/** Prend la prochaine révision en évitant de répéter le type d'exercice précédent. */
function takeNextReview(queue: ReviewCandidate[], steps: SessionStep[]): ReviewCandidate {
  const last = steps.at(-1)
  const lastExercise = last?.kind === 'exercise' ? last.exercise : undefined
  const index = queue.findIndex((r) => r.exercise !== lastExercise)
  return queue.splice(index === -1 ? 0 : index, 1)[0]
}

function earliest(pending: PendingRecall[]): PendingRecall | undefined {
  return pending.reduce<PendingRecall | undefined>((best, p) => (!best || p.readyAt < best.readyAt ? p : best), undefined)
}

function orderSteps(
  reviews: ReviewCandidate[],
  newIds: string[],
  warmupMs: number,
  durationOf: (exercise: ExerciseType) => number,
): SessionStep[] {
  const steps: SessionStep[] = []
  const queue = [...reviews]

  // Échauffement : les révisions les plus fragiles.
  let warm = 0
  while (queue.length > 0 && warm < warmupMs) {
    const review = queue.shift()!
    steps.push(reviewStep(review))
    warm += durationOf(review.exercise)
  }

  // Cœur : révisions et nouveautés mêlées, rappels espacés d'au moins NEW_ITEM_GAP étapes.
  const fresh = [...newIds]
  const pending: PendingRecall[] = []
  const placeRecall = (recall: PendingRecall) => {
    const position = steps.length
    steps.push({ kind: 'exercise', itemId: recall.itemId, exercise: 'word', isNew: true })
    recall.left -= 1
    if (recall.left === 0) pending.splice(pending.indexOf(recall), 1)
    else recall.readyAt = position + NEW_ITEM_GAP + 1
  }

  while (queue.length > 0 || fresh.length > 0 || pending.length > 0) {
    const position = steps.length
    const ready = earliest(pending.filter((p) => p.readyAt <= position))
    const onlyNewLeft = queue.length === 0 && fresh.length > 0

    if (ready && !onlyNewLeft) {
      placeRecall(ready)
    } else if (fresh.length > 0 && (queue.length === 0 || position % 2 === 0)) {
      const itemId = fresh.shift()!
      steps.push({ kind: 'discover', itemId })
      pending.push({ itemId, readyAt: position + NEW_ITEM_GAP + 1, left: 2 })
    } else if (queue.length > 0) {
      steps.push(reviewStep(takeNextReview(queue, steps)))
    } else {
      // Aucun rappel n'est prêt et il ne reste rien à intercaler : on place quand même
      // le rappel le plus proche. L'espacement est alors réduit, le rappel n'est pas abandonné.
      placeRecall(earliest(pending)!)
    }
  }
  return steps
}

/** Réinsère un exercice raté quelques étapes plus loin (spec § 4, « Je ne sais pas »). */
export const REINSERT_GAP = 4

export function reinsertLater(steps: SessionStep[], currentIndex: number, step: ExerciseStep): SessionStep[] {
  const position = Math.min(currentIndex + REINSERT_GAP, steps.length)
  return [...steps.slice(0, position), step, ...steps.slice(position)]
}
```

- [ ] **Étape 4 : vérifier**

Run : `npx vitest run src/session` → 29 passed (policy 9, weak 5, compose 15). Puis `npm test` → 100 passed, et `npm run typecheck` sans erreur.

- [ ] **Étape 5 : fichiers de suivi**

Dans `A_FAIRE.md`, ligne « Exécuter le plan du jalon M2 », remplacer la fin par `: tâches 1 (politique de session) et 2 (points faibles) faites`.

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : points faibles et budget

- Nouveau module pur `session/weak` : un tag est faible quand ses 30 dernières réponses (au moins 10) comptent moins de 70 % de Good ou Easy.
- Composeur : le budget retire les 30 s du bilan (`budgetFor`) ; les items des points faibles, même non dus, sont ajoutés jusqu'à 15 % du budget, sauf si des révisions dues sont reportées.

---
```

- [ ] **Étape 6 : commit**

```bash
git add src/session/weak.ts src/session/weak.test.ts src/session/compose.ts src/session/compose.test.ts A_FAIRE.md JOURNAL.md
git commit -m "M2 : points faibles et budget du composeur

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche 3 : palier interrogé et montée bloquée (`ladder`)

**Files :**
- Modify : `src/ladder/ladder.ts`, `src/ladder/ladder.test.ts` (contenus complets ci-dessous)

**Interfaces :**
- Produces : `levelOfExercise(exercise: ExerciseType): LadderLevel | undefined` ; `interface AskOptions { ramp: boolean; light: boolean }` ; `askedLevel(ladder, maxLevel, options): LadderLevel` (allègement : paliers 3 et 4 descendent d'un cran ; rampe : 2 au plus) ; `applyRating(state, rating, maxLevel, canClimb = true)` : sans montée possible, Good/Easy ne change ni le palier ni la série ; Again descend toujours, Hard remet la série à zéro.

- [ ] **Étape 1 : écrire les tests**

Remplacer le contenu de `src/ladder/ladder.test.ts` par :

```ts
import { describe, expect, it } from 'vitest'
import type { Item } from '../content/types'
import { applyRating, askedLevel, exerciseForLevel, isMastered, levelOfExercise, maxLevelFor } from './ladder'

function makeItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'test:el-billete',
    kind: 'word',
    es: 'el billete',
    fr: 'le billet',
    gender: 'm',
    accept: [],
    level: 'A1',
    stageId: 'madrid',
    tags: [],
    source: 'core',
    ...overrides,
  }
}

const cloze = [{ es: 'El ___', fr: 'Le billet', answer: 'billete' }]
const sentences = [{ fr: 'J’ai le billet', es: 'Tengo el billete', accept: [] }]
const situations = [{ promptEs: '¿Billete?', promptFr: 'Montre ton billet', keywords: [['billete']], modelEs: 'Aquí tiene mi billete' }]

describe('maxLevelFor', () => {
  it('dépend du contenu disponible, sans trou', () => {
    expect(maxLevelFor(makeItem())).toBe(1)
    expect(maxLevelFor(makeItem({ cloze }))).toBe(2)
    expect(maxLevelFor(makeItem({ cloze, sentences }))).toBe(3)
    expect(maxLevelFor(makeItem({ cloze, sentences, situations }))).toBe(4)
    expect(maxLevelFor(makeItem({ sentences, situations }))).toBe(1)
  })
})

describe('exerciseForLevel', () => {
  it('associe un exercice à chaque palier', () => {
    expect(exerciseForLevel(1)).toBe('word')
    expect(exerciseForLevel(2)).toBe('cloze')
    expect(exerciseForLevel(3)).toBe('sentence')
    expect(exerciseForLevel(4)).toBe('situation')
  })
})

describe('applyRating', () => {
  it('monte après deux Good ou Easy consécutifs', () => {
    const once = applyRating({ ladder: 1, streakAtLevel: 0 }, 3, 2)
    expect(once).toEqual({ ladder: 1, streakAtLevel: 1 })
    expect(applyRating(once, 4, 2)).toEqual({ ladder: 2, streakAtLevel: 0 })
  })

  it('ne dépasse pas le palier maximum', () => {
    expect(applyRating({ ladder: 2, streakAtLevel: 1 }, 3, 2)).toEqual({ ladder: 2, streakAtLevel: 2 })
  })

  it('Hard remet la série à zéro sans descendre', () => {
    expect(applyRating({ ladder: 2, streakAtLevel: 1 }, 2, 4)).toEqual({ ladder: 2, streakAtLevel: 0 })
  })

  it('Again fait descendre d’un palier, jamais sous 1', () => {
    expect(applyRating({ ladder: 2, streakAtLevel: 1 }, 1, 4)).toEqual({ ladder: 1, streakAtLevel: 0 })
    expect(applyRating({ ladder: 1, streakAtLevel: 1 }, 1, 4)).toEqual({ ladder: 1, streakAtLevel: 0 })
  })
})

describe('isMastered', () => {
  it('exige le palier maximum et une stabilité d’au moins 21 jours', () => {
    expect(isMastered({ ladder: 2, streakAtLevel: 0 }, 2, 21)).toBe(true)
    expect(isMastered({ ladder: 2, streakAtLevel: 0 }, 2, 20)).toBe(false)
    expect(isMastered({ ladder: 1, streakAtLevel: 0 }, 2, 60)).toBe(false)
  })
})

describe('levelOfExercise', () => {
  it('donne le palier de chaque exercice à palier', () => {
    expect(levelOfExercise('word')).toBe(1)
    expect(levelOfExercise('cloze')).toBe(2)
    expect(levelOfExercise('sentence')).toBe(3)
    expect(levelOfExercise('situation')).toBe(4)
    expect(levelOfExercise('conjugation')).toBeUndefined()
  })
})

describe('askedLevel', () => {
  const normal = { ramp: false, light: false }
  it('session normale : le palier de l’item, borné par son contenu', () => {
    expect(askedLevel(3, 4, normal)).toBe(3)
    expect(askedLevel(3, 2, normal)).toBe(2)
  })

  it('session allégée : les paliers 3 et 4 descendent d’un cran, pas les paliers 1 et 2', () => {
    expect(askedLevel(4, 4, { ramp: false, light: true })).toBe(3)
    expect(askedLevel(3, 4, { ramp: false, light: true })).toBe(2)
    expect(askedLevel(2, 4, { ramp: false, light: true })).toBe(2)
  })

  it('rampe : jamais au-delà du palier 2', () => {
    expect(askedLevel(4, 4, { ramp: true, light: false })).toBe(2)
    expect(askedLevel(1, 4, { ramp: true, light: false })).toBe(1)
  })
})

describe('applyRating sans montée', () => {
  it('Good sous le palier : ni montée ni progression de la série', () => {
    expect(applyRating({ ladder: 3, streakAtLevel: 1 }, 3, 4, false)).toEqual({ ladder: 3, streakAtLevel: 1 })
  })

  it('Again sous le palier : la descente s’applique quand même', () => {
    expect(applyRating({ ladder: 3, streakAtLevel: 1 }, 1, 4, false)).toEqual({ ladder: 2, streakAtLevel: 0 })
  })
})
```

- [ ] **Étape 2 : vérifier qu'ils échouent**

Run : `npx vitest run src/ladder`
Expected : FAIL sur les nouveaux tests (`levelOfExercise` et `askedLevel` n'existent pas, la montée n'est pas bloquée).

- [ ] **Étape 3 : écrire le code**

Remplacer le contenu de `src/ladder/ladder.ts` par :

```ts
import type { Item } from '../content/types'
import type { ExerciseType, RatingValue } from '../shared/types'

export type LadderLevel = 1 | 2 | 3 | 4

export interface LadderState {
  ladder: LadderLevel
  streakAtLevel: number
}

const EXERCISE_BY_LEVEL: Record<LadderLevel, ExerciseType> = {
  1: 'word',
  2: 'cloze',
  3: 'sentence',
  4: 'situation',
}

const MASTERED_STABILITY_DAYS = 21

/** Dernier palier pour lequel l'item a du contenu, sans trou (spec § 5.2). */
export function maxLevelFor(item: Item): LadderLevel {
  if (!item.cloze?.length) return 1
  if (!item.sentences?.length) return 2
  if (!item.situations?.length) return 3
  return 4
}

export function exerciseForLevel(level: LadderLevel): ExerciseType {
  return EXERCISE_BY_LEVEL[level]
}

/** Palier d'un type d'exercice ; `undefined` pour les exercices hors paliers (conjugaison, rafale). */
export function levelOfExercise(exercise: ExerciseType): LadderLevel | undefined {
  const levels: LadderLevel[] = [1, 2, 3, 4]
  return levels.find((level) => EXERCISE_BY_LEVEL[level] === exercise)
}

export interface AskOptions {
  /** Rampe de démarrage (spec § 5.5) : exercices « mot » et « phrase à trous » seulement. */
  ramp: boolean
  /** Session allégée (spec § 5.6) : paliers 3 et 4 interrogés avec l'exercice du palier inférieur. */
  light: boolean
}

/** Palier auquel l'item est interrogé dans cette session. */
export function askedLevel(ladder: LadderLevel, maxLevel: LadderLevel, { ramp, light }: AskOptions): LadderLevel {
  let level = Math.min(ladder, maxLevel)
  if (light && level >= 3) level -= 1
  if (ramp) level = Math.min(level, 2)
  return level as LadderLevel
}

/**
 * Montée après 2 Good/Easy consécutifs, descente sur Again, Hard remet la série à zéro.
 * `canClimb` vaut faux quand l'item a été interrogé sous son palier : la réponse ne le fait pas monter.
 */
export function applyRating(state: LadderState, rating: RatingValue, maxLevel: LadderLevel, canClimb = true): LadderState {
  if (rating === 1) {
    return { ladder: Math.max(1, state.ladder - 1) as LadderLevel, streakAtLevel: 0 }
  }
  if (rating === 2) return { ladder: state.ladder, streakAtLevel: 0 }
  if (!canClimb) return { ladder: state.ladder, streakAtLevel: state.streakAtLevel }
  const streak = state.streakAtLevel + 1
  if (streak >= 2 && state.ladder < maxLevel) {
    return { ladder: (state.ladder + 1) as LadderLevel, streakAtLevel: 0 }
  }
  return { ladder: state.ladder, streakAtLevel: streak }
}

export function isMastered(state: LadderState, maxLevel: LadderLevel, stabilityDays: number): boolean {
  return state.ladder >= maxLevel && stabilityDays >= MASTERED_STABILITY_DAYS
}
```

- [ ] **Étape 4 : vérifier**

Run : `npx vitest run src/ladder` → 13 passed. Puis `npm test` → 106 passed, et `npm run typecheck` sans erreur.

- [ ] **Étape 5 : fichiers de suivi**

Dans `A_FAIRE.md`, ligne « Exécuter le plan du jalon M2 », remplacer la fin par `: tâches 1 à 3 faites (politique, points faibles, paliers)`.

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : paliers 3 et 4 en session allégée

- `ladder` : palier interrogé selon la session (allégée : paliers 3 et 4 interrogés au palier inférieur ; rampe : palier 2 au plus) ; une réponse donnée sous le palier de l'item compte pour FSRS mais ne le fait pas monter.

---
```

- [ ] **Étape 6 : commit**

```bash
git add src/ladder/ladder.ts src/ladder/ladder.test.ts A_FAIRE.md JOURNAL.md
git commit -m "M2 : palier interrogé et montée bloquée sous le palier

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche 4 : série de jours (`progression/streak`)

**Files :**
- Create : `src/progression/streak.ts`, `src/progression/streak.test.ts`

**Interfaces :**
- Produces : `localDay(date: Date): string` (AAAA-MM-JJ, fuseau local) ; `dayStreak(activeDays: Iterable<string>, today: string): number` (la série d'hier tient encore tant que rien n'est fait aujourd'hui).

- [ ] **Étape 1 : écrire le test**

`src/progression/streak.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { dayStreak, localDay } from './streak'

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
```

- [ ] **Étape 2 : vérifier qu'il échoue**

Run : `npx vitest run src/progression`
Expected : FAIL, `Failed to resolve import "./streak"`.

- [ ] **Étape 3 : écrire le module**

`src/progression/streak.ts` :

```ts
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
```

- [ ] **Étape 4 : vérifier**

Run : `npx vitest run src/progression` → 6 passed. Puis `npm test` → 112 passed, et `npm run typecheck` sans erreur.

- [ ] **Étape 5 : fichiers de suivi**

Dans `A_FAIRE.md`, ligne « Exécuter le plan du jalon M2 », remplacer la fin par `: tâches 1 à 4 faites (politique, points faibles, paliers, série de jours)`.

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : série de jours

- Nouveau module pur `progression/streak` : jours consécutifs avec au moins une session, en fuseau local ; la série d'hier reste en cours tant que la journée n'est pas finie.

---
```

- [ ] **Étape 6 : commit**

```bash
git add src/progression/streak.ts src/progression/streak.test.ts A_FAIRE.md JOURNAL.md
git commit -m "M2 : série de jours

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche 5 : base de données v2 (`storage/db`, `storage/repo`)

**Files :**
- Modify : `src/storage/db.ts`, `src/storage/repo.ts`, `src/storage/repo.test.ts` (contenus complets ci-dessous)

**Interfaces :**
- Consumes : `SessionMode` (tâche 1), `SessionStep` (`session/compose`).
- Produces : dans `db.ts`, `SessionLogRow` gagne `mode: SessionMode`, `ramp?`, `reviewCount?`, `steps?: SessionStep[]`, `index?: number` ; `type TargetMin = 10 | 12 | 15` ; `interface SettingsRow { id: 'settings'; targetMin: TargetMin; lastBackupAt?: string }` ; table `settings` (version 2 du schéma) ; `openDb(name?, options?: DexieOptions)`. Dans `repo.ts` : `interface StoredData { itemStates; reviewLogs; sessionLogs; settings: SettingsRow | null }` et les méthodes `recentReviews(limit)`, `allSessions()` (la plus récente en premier), `getSettings()`, `putSettings(row)`, `exportAll()`, `replaceAll(data)` (transaction unique).

- [ ] **Étape 1 : écrire les tests**

Remplacer le contenu de `src/storage/repo.test.ts` par (tests M1 inchangés, plus le bloc « repo — M2 ») :

```ts
import { describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { openDb, type ReviewLogRow, type SessionLogRow } from './db'
import { createRepo } from './repo'
import { createSrs, serializeCard } from '../srs/scheduler'

let counter = 0
const freshRepo = () => createRepo(openDb(`test-repo-${Date.now()}-${counter++}`))

function log(overrides: Partial<ReviewLogRow>): Omit<ReviewLogRow, 'id'> {
  return {
    itemId: 'madrid:hola',
    sessionId: 's1',
    exercise: 'word',
    outcome: 'exact',
    rating: 3,
    ms: 5000,
    hint: 0,
    input: 'keyboard',
    at: '2026-12-01T09:00:00.000Z',
    ...overrides,
  }
}

describe('repo', () => {
  it('enregistre et relit un état', async () => {
    const repo = freshRepo()
    const srs = await createSrs()
    const card = serializeCard(srs.newCard(new Date('2026-12-01T09:00:00Z')))
    await repo.putState({ itemId: 'madrid:hola', card, ladder: 1, streakAtLevel: 0, introducedAt: '2026-12-01T09:00:00.000Z' })
    expect((await repo.getState('madrid:hola'))?.ladder).toBe(1)
    expect(await repo.allStates()).toHaveLength(1)
  })

  it('renvoie les temps des réponses justes, les plus récentes en premier', async () => {
    const repo = freshRepo()
    await repo.addReview(log({ ms: 1000, at: '2026-12-01T09:00:01.000Z' }))
    await repo.addReview(log({ ms: 2000, at: '2026-12-01T09:00:03.000Z' }))
    await repo.addReview(log({ ms: 9999, at: '2026-12-01T09:00:04.000Z', outcome: 'wrong' }))
    await repo.addReview(log({ ms: 3000, at: '2026-12-01T09:00:02.000Z', exercise: 'cloze' }))
    expect(await repo.recentCorrectMs('word')).toEqual([2000, 1000])
    expect(await repo.recentCorrectMs('word', 1)).toEqual([2000])
  })

  it('retrouve les réponses d’une session et la session elle-même', async () => {
    const repo = freshRepo()
    await repo.addReview(log({ sessionId: 'a' }))
    await repo.addReview(log({ sessionId: 'b' }))
    await repo.putSession({
      id: 'a', startedAt: '2026-12-01T09:00:00.000Z', targetMin: 12, mode: 'normal',
      planned: 10, done: 0, success: 0, reviewSuccess: 0, newCount: 0,
    })
    expect(await repo.reviewsOfSession('a')).toHaveLength(1)
    expect((await repo.getSession('a'))?.planned).toBe(10)
  })
})

const session = (id: string, startedAt: string): SessionLogRow => ({
  id, startedAt, targetMin: 12, mode: 'normal', planned: 0, done: 0, success: 0, reviewSuccess: 0, newCount: 0,
})

describe('repo — M2', () => {
  it('dernières réponses toutes sessions confondues, les plus récentes en premier', async () => {
    const repo = freshRepo()
    await repo.addReview(log({ itemId: 'a', at: '2026-12-01T09:00:01.000Z' }))
    await repo.addReview(log({ itemId: 'b', at: '2026-12-01T09:00:03.000Z', sessionId: 's2' }))
    await repo.addReview(log({ itemId: 'c', at: '2026-12-01T09:00:02.000Z' }))
    expect((await repo.recentReviews(2)).map((r) => r.itemId)).toEqual(['b', 'c'])
  })

  it('sessions de la plus récente à la plus ancienne', async () => {
    const repo = freshRepo()
    await repo.putSession(session('vieille', '2026-12-01T09:00:00.000Z'))
    await repo.putSession(session('recente', '2026-12-03T09:00:00.000Z'))
    expect((await repo.allSessions()).map((s) => s.id)).toEqual(['recente', 'vieille'])
  })

  it('enregistre et relit les réglages', async () => {
    const repo = freshRepo()
    expect(await repo.getSettings()).toBeUndefined()
    await repo.putSettings({ id: 'settings', targetMin: 15 })
    expect(await repo.getSettings()).toEqual({ id: 'settings', targetMin: 15 })
  })

  it('exporte tout, puis remplace tout le contenu', async () => {
    const repo = freshRepo()
    await repo.addReview(log({ itemId: 'ancien' }))
    await repo.putSession(session('ancienne', '2026-12-01T09:00:00.000Z'))
    const other = freshRepo()
    await other.addReview(log({ itemId: 'importe' }))
    await other.putSettings({ id: 'settings', targetMin: 10 })
    await repo.replaceAll(await other.exportAll())
    const data = await repo.exportAll()
    expect(data.reviewLogs.map((r) => r.itemId)).toEqual(['importe'])
    expect(data.sessionLogs).toEqual([])
    expect(data.settings).toEqual({ id: 'settings', targetMin: 10 })
  })

  it('la version 2 de la base garde les données de la version 1', async () => {
    const name = `test-migration-${Date.now()}`
    const v1 = new Dexie(name)
    v1.version(1).stores({ itemStates: 'itemId', reviewLogs: '++id, itemId, sessionId, exercise, at', sessionLogs: 'id, startedAt' })
    await v1.table('sessionLogs').put(session('m1', '2026-12-01T09:00:00.000Z'))
    v1.close()
    const repo = createRepo(openDb(name))
    expect((await repo.allSessions()).map((s) => s.id)).toEqual(['m1'])
    expect(await repo.getSettings()).toBeUndefined()
  })
})
```

- [ ] **Étape 2 : vérifier qu'ils échouent**

Run : `npx vitest run src/storage`
Expected : FAIL sur les tests « repo — M2 » (`recentReviews`, `allSessions`, `getSettings`… n'existent pas).

- [ ] **Étape 3 : écrire le code**

Remplacer le contenu de `src/storage/db.ts` par :

```ts
import Dexie, { type DexieOptions, type EntityTable } from 'dexie'
import type { LadderLevel } from '../ladder/ladder'
import type { SessionMode } from '../session/policy'
import type { SessionStep } from '../session/compose'
import type { SerializedCard } from '../srs/scheduler'
import type { ExerciseType, HintLevel, InputMode, Outcome, RatingValue } from '../shared/types'

export interface ItemStateRow {
  itemId: string
  card: SerializedCard
  ladder: LadderLevel
  streakAtLevel: number
  introducedAt: string
}

export interface ReviewLogRow {
  id?: number
  itemId: string
  sessionId: string
  exercise: ExerciseType
  outcome: Outcome
  rating: RatingValue
  ms: number
  hint: HintLevel
  input: InputMode
  at: string
}

export interface SessionLogRow {
  id: string
  startedAt: string
  endedAt?: string
  targetMin: 10 | 12 | 15
  mode: SessionMode
  /** Session de la rampe de démarrage (spec § 5.5) ; absent pour les sessions de M1. */
  ramp?: boolean
  planned: number
  done: number
  success: number
  reviewSuccess: number
  /** Nombre de réponses de révision ; absent pour les sessions de M1. */
  reviewCount?: number
  newCount: number
  /** Étapes prévues et position atteinte, pour reprendre la session le même jour (spec § 3). */
  steps?: SessionStep[]
  index?: number
}

export type TargetMin = 10 | 12 | 15

export interface SettingsRow {
  id: 'settings'
  targetMin: TargetMin
  lastBackupAt?: string
}

export type DimeloDb = Dexie & {
  itemStates: EntityTable<ItemStateRow, 'itemId'>
  reviewLogs: EntityTable<ReviewLogRow, 'id'>
  sessionLogs: EntityTable<SessionLogRow, 'id'>
  settings: EntityTable<SettingsRow, 'id'>
}

/** `options` permet de fournir une autre implémentation d'IndexedDB (stockage en mémoire). */
export function openDb(name = 'dimelo', options?: DexieOptions): DimeloDb {
  const db = new Dexie(name, options) as DimeloDb
  db.version(1).stores({
    itemStates: 'itemId',
    reviewLogs: '++id, itemId, sessionId, exercise, at',
    sessionLogs: 'id, startedAt',
  })
  db.version(2).stores({ settings: 'id' })
  return db
}
```

Remplacer le contenu de `src/storage/repo.ts` par :

```ts
import type { ExerciseType } from '../shared/types'
import type { DimeloDb, ItemStateRow, ReviewLogRow, SessionLogRow, SettingsRow } from './db'

/** Tout le contenu de la base, tel qu'il est sauvegardé (spec § 9). */
export interface StoredData {
  itemStates: ItemStateRow[]
  reviewLogs: ReviewLogRow[]
  sessionLogs: SessionLogRow[]
  settings: SettingsRow | null
}

export interface Repo {
  allStates(): Promise<ItemStateRow[]>
  getState(itemId: string): Promise<ItemStateRow | undefined>
  putState(row: ItemStateRow): Promise<void>
  addReview(row: Omit<ReviewLogRow, 'id'>): Promise<void>
  /** Temps (ms) des dernières réponses justes à ce type d'exercice, les plus récentes en premier. */
  recentCorrectMs(exercise: ExerciseType, limit?: number): Promise<number[]>
  /** Dernières réponses, toutes sessions confondues, les plus récentes en premier. */
  recentReviews(limit: number): Promise<ReviewLogRow[]>
  reviewsOfSession(sessionId: string): Promise<ReviewLogRow[]>
  putSession(row: SessionLogRow): Promise<void>
  getSession(id: string): Promise<SessionLogRow | undefined>
  /** Toutes les sessions, la plus récente en premier. */
  allSessions(): Promise<SessionLogRow[]>
  getSettings(): Promise<SettingsRow | undefined>
  putSettings(row: SettingsRow): Promise<void>
  exportAll(): Promise<StoredData>
  /** Remplace tout le contenu de la base, en une seule transaction. */
  replaceAll(data: StoredData): Promise<void>
}

export function createRepo(db: DimeloDb): Repo {
  return {
    allStates: () => db.itemStates.toArray(),
    getState: (itemId) => db.itemStates.get(itemId),
    putState: async (row) => {
      await db.itemStates.put(row)
    },
    addReview: async (row) => {
      await db.reviewLogs.add(row)
    },
    recentCorrectMs: async (exercise, limit = 20) => {
      const rows = await db.reviewLogs.where('exercise').equals(exercise).toArray()
      return rows
        .filter((r) => r.outcome !== 'wrong' && r.outcome !== 'skipped')
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, limit)
        .map((r) => r.ms)
    },
    recentReviews: (limit) => db.reviewLogs.orderBy('at').reverse().limit(limit).toArray(),
    reviewsOfSession: (sessionId) => db.reviewLogs.where('sessionId').equals(sessionId).toArray(),
    putSession: async (row) => {
      await db.sessionLogs.put(row)
    },
    getSession: (id) => db.sessionLogs.get(id),
    allSessions: () => db.sessionLogs.orderBy('startedAt').reverse().toArray(),
    getSettings: () => db.settings.get('settings'),
    putSettings: async (row) => {
      await db.settings.put(row)
    },
    exportAll: async () => ({
      itemStates: await db.itemStates.toArray(),
      reviewLogs: await db.reviewLogs.toArray(),
      sessionLogs: await db.sessionLogs.toArray(),
      settings: (await db.settings.get('settings')) ?? null,
    }),
    replaceAll: (data) =>
      db.transaction('rw', [db.itemStates, db.reviewLogs, db.sessionLogs, db.settings], async () => {
        await Promise.all([db.itemStates.clear(), db.reviewLogs.clear(), db.sessionLogs.clear(), db.settings.clear()])
        await db.itemStates.bulkPut(data.itemStates)
        await db.reviewLogs.bulkPut(data.reviewLogs)
        await db.sessionLogs.bulkPut(data.sessionLogs)
        if (data.settings) await db.settings.put(data.settings)
      }),
  }
}
```

- [ ] **Étape 4 : vérifier**

Run : `npx vitest run src/storage` → 8 passed (dont la migration v1 → v2). Puis `npm test` → 117 passed, et `npm run typecheck` sans erreur.

- [ ] **Étape 5 : fichiers de suivi**

Dans `A_FAIRE.md`, ligne « Exécuter le plan du jalon M2 », remplacer la fin par `: tâches 1 à 5 faites (politique, points faibles, paliers, série de jours, base v2)`.

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : base de données v2

- Schéma Dexie en version 2 : table des réglages ; les sessions gardent leurs étapes et leur position pour être reprises.
- Accès aux données : dernières réponses toutes sessions confondues, liste des sessions, réglages, export complet et remplacement en une transaction. Les données de M1 sont conservées (test de migration).

---
```

- [ ] **Étape 6 : commit**

```bash
git add src/storage/db.ts src/storage/repo.ts src/storage/repo.test.ts A_FAIRE.md JOURNAL.md
git commit -m "M2 : base de données v2 (réglages, reprise, export)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche 6 : sauvegarde JSON et repli en mémoire (`storage/backup`, `storage/open`)

**Files :**
- Create : `src/storage/backup.ts`, `src/storage/backup.test.ts`, `src/storage/open.ts`, `src/storage/open.test.ts`
- Modify : `package.json`, `package-lock.json` (`fake-indexeddb` devient une dépendance)

**Interfaces :**
- Consumes : `StoredData` (tâche 5), `openDb`, `DimeloDb`.
- Produces : `BACKUP_VERSION = 1` ; `interface Backup extends StoredData { app: 'dimelo'; version: number; exportedAt: string }` ; `class BackupError extends Error` ; `createBackup(data, now): Backup` ; `backupFileName(backup): string` (`dimelo-sauvegarde-AAAA-MM-JJ.json`) ; `parseBackup(text): Backup` (lève `BackupError` avec un message en français). `interface OpenedStorage { db: DimeloDb; persistent: boolean }` ; `openStorage(primary: () => DimeloDb, inMemory: () => Promise<DimeloDb>): Promise<OpenedStorage>`.

- [ ] **Étape 1 : écrire les tests**

`src/storage/backup.test.ts` :

```ts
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
      'Sauvegarde endommagée : réponses n° 1 invalide.',
    )
    expect(() => parseBackup(withChange((b) => delete b.sessionLogs))).toThrow('Sauvegarde endommagée : sessions manquants.')
    expect(() => parseBackup(withChange((b) => (b.settings = { id: 'settings', targetMin: 20 })))).toThrow('réglages invalides')
  })

  it('accepte une sauvegarde sans réglages', () => {
    expect(parseBackup(withChange((b) => (b.settings = null))).settings).toBeNull()
  })
})
```

`src/storage/open.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { openDb, type DimeloDb } from './db'
import { openStorage } from './open'

let counter = 0
const name = () => `test-open-${Date.now()}-${counter++}`

describe('openStorage', () => {
  it('ouvre la base IndexedDB quand elle est disponible', async () => {
    const { db, persistent } = await openStorage(() => openDb(name()), () => Promise.reject(new Error('inutile')))
    expect(persistent).toBe(true)
    expect(db.isOpen()).toBe(true)
  })

  it('se replie sur la base en mémoire si IndexedDB refuse de s’ouvrir', async () => {
    const broken = () => {
      const db = openDb(name())
      db.open = () => Promise.reject(new Error('IndexedDB indisponible')) as never
      return db
    }
    const memory = openDb(name())
    const { db, persistent } = await openStorage(broken, async () => memory as DimeloDb)
    expect(persistent).toBe(false)
    expect(db).toBe(memory)
    expect(db.isOpen()).toBe(true)
  })
})
```

- [ ] **Étape 2 : vérifier qu'ils échouent**

Run : `npx vitest run src/storage`
Expected : FAIL, `Failed to resolve import "./backup"` et `"./open"`.

- [ ] **Étape 3 : écrire les modules**

`src/storage/backup.ts` :

```ts
import type { StoredData } from './repo'

/** Sauvegarde JSON de la progression (spec § 9 et § 12). */
export const BACKUP_VERSION = 1

export interface Backup extends StoredData {
  app: 'dimelo'
  version: number
  exportedAt: string
}

export class BackupError extends Error {}

export function createBackup(data: StoredData, now: Date): Backup {
  return { app: 'dimelo', version: BACKUP_VERSION, exportedAt: now.toISOString(), ...data }
}

/** Nom de fichier proposé au téléchargement, par exemple `dimelo-sauvegarde-2026-12-01.json`. */
export function backupFileName(backup: Backup): string {
  return `dimelo-sauvegarde-${backup.exportedAt.slice(0, 10)}.json`
}

type Json = Record<string, unknown>
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isRating = (value: unknown) => value === 1 || value === 2 || value === 3 || value === 4
const isTargetMin = (value: unknown) => value === 10 || value === 12 || value === 15

function checkRows(value: unknown, what: string, isValid: (row: Json) => boolean): void {
  if (!Array.isArray(value)) throw new BackupError(`Sauvegarde endommagée : ${what} manquants.`)
  const index = value.findIndex((row) => !isObject(row) || !isValid(row))
  if (index !== -1) throw new BackupError(`Sauvegarde endommagée : ${what} n° ${index + 1} invalide.`)
}

/** Lit et valide une sauvegarde. Lève une `BackupError` au message lisible si elle est inutilisable. */
export function parseBackup(text: string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new BackupError('Ce fichier n’est pas une sauvegarde Dímelo.')
  }
  if (!isObject(raw) || raw.app !== 'dimelo' || !isNumber(raw.version)) {
    throw new BackupError('Ce fichier n’est pas une sauvegarde Dímelo.')
  }
  if (raw.version > BACKUP_VERSION) {
    throw new BackupError('Cette sauvegarde vient d’une version plus récente de Dímelo : mets l’application à jour.')
  }
  if (!isString(raw.exportedAt)) throw new BackupError('Sauvegarde endommagée : date d’export manquante.')
  checkRows(raw.itemStates, 'états des mots', (row) =>
    isString(row.itemId) && isObject(row.card) && isString(row.card.dueAt) && isRating(row.ladder) && isString(row.introducedAt),
  )
  checkRows(raw.reviewLogs, 'réponses', (row) =>
    isString(row.itemId) && isString(row.sessionId) && isString(row.at) && isRating(row.rating) && isNumber(row.ms),
  )
  checkRows(raw.sessionLogs, 'sessions', (row) => isString(row.id) && isString(row.startedAt) && isTargetMin(row.targetMin))
  if (raw.settings !== null && !(isObject(raw.settings) && raw.settings.id === 'settings' && isTargetMin(raw.settings.targetMin))) {
    throw new BackupError('Sauvegarde endommagée : réglages invalides.')
  }
  return raw as unknown as Backup
}
```

`src/storage/open.ts` :

```ts
import type { DimeloDb } from './db'

export interface OpenedStorage {
  db: DimeloDb
  /** Faux si IndexedDB est indisponible : la progression ne survivra pas à la fermeture de l'app. */
  persistent: boolean
}

/**
 * Ouvre la base IndexedDB ; si c'est impossible (navigation privée, stockage bloqué),
 * se replie sur une base en mémoire pour que l'app reste utilisable (spec § 12).
 */
export async function openStorage(primary: () => DimeloDb, inMemory: () => Promise<DimeloDb>): Promise<OpenedStorage> {
  const db = primary()
  try {
    await db.open()
    return { db, persistent: true }
  } catch {
    db.close()
    const memory = await inMemory()
    await memory.open()
    return { db: memory, persistent: false }
  }
}
```

- [ ] **Étape 4 : déplacer `fake-indexeddb` dans les dépendances**

L'app en aura besoin en production (repli en mémoire, tâche 9). Dans `package.json`, retirer la ligne `"fake-indexeddb": "6.2.8",` de `devDependencies` et l'ajouter dans `dependencies`, entre `dexie` et `react` :

```json
  "dependencies": {
    "dexie": "4.4.7",
    "fake-indexeddb": "6.2.8",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "ts-fsrs": "6.0.0"
  },
```

Puis mettre à jour le fichier de verrouillage : `npm install`. Expected : `package-lock.json` ne change que sur le statut « dev » de `fake-indexeddb` (`git diff --stat` : 2 fichiers, quelques lignes).

- [ ] **Étape 5 : vérifier**

Run : `npx vitest run src/storage` → 16 passed. Puis `npm test` → 125 passed, et `npm run typecheck` sans erreur.

- [ ] **Étape 6 : fichiers de suivi**

Dans `A_FAIRE.md`, ligne « Exécuter le plan du jalon M2 », remplacer la fin par `: tâches 1 à 6 faites (politique, points faibles, paliers, série de jours, base v2, sauvegarde)`.

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : sauvegarde JSON et repli en mémoire

- `storage/backup` : format versionné de la sauvegarde, validation ligne par ligne avec des messages lisibles, nom de fichier daté.
- `storage/open` : si IndexedDB refuse de s'ouvrir, repli sur une base en mémoire (`fake-indexeddb`, désormais dépendance de l'app).

---
```

- [ ] **Étape 7 : commit**

```bash
git add src/storage/backup.ts src/storage/backup.test.ts src/storage/open.ts src/storage/open.test.ts package.json package-lock.json A_FAIRE.md JOURNAL.md
git commit -m "M2 : sauvegarde JSON et repli en mémoire

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche 7 : moteur adaptatif et bilan (`app/engine`, `DoneScreen`)

**Files :**
- Modify : `src/app/engine.ts`, `src/app/engine.test.ts`, `src/session/compose.ts`, `src/ui/screens/DoneScreen.tsx` (contenus complets ci-dessous), `src/ui/theme.css` (ajout à la fin)

**Interfaces :**
- Consumes : `sessionPolicy` (tâche 1), `weakTags`, `budgetFor`, `weakExtras` (tâche 2), `askedLevel`, `levelOfExercise`, `applyRating(…, canClimb)` (tâche 3), `localDay`, `dayStreak` (tâche 4), `Repo` v2 et `TargetMin` (tâche 5), `createBackup`, `Backup` (tâche 6).
- Produces (utilisé par les tâches 8 et 9) :
  - `interface SummaryItem { itemId: string; es: string; fr: string }`
  - `interface SessionSummary { done; correct; successRate; newCount; activeMs; succeeded: SummaryItem[]; toReview: SummaryItem[]; dueTomorrow: number; streak: number }` (le champ `durationMs` de M1 disparaît)
  - `interface HomeStats { due; newAvailable; introduced; mastered; streak: number; resumable: boolean; backupDue: boolean; targetMin: TargetMin }`
  - `interface StartedSession { sessionId: string; steps: SessionStep[]; index: number; nudgeHint: boolean }`
  - `interface Settings { targetMin: TargetMin; lastBackupAt?: string }`
  - `Engine` : `homeStats(now)`, `startSession(now): Promise<StartedSession>` (reprend la session du jour si elle n'est pas finie), `saveProgress(sessionId, steps, index)`, `discover`, `answer`, `finishSession(sessionId, now): Promise<SessionSummary>`, `getSettings()`, `setTargetMin(targetMin)`, `exportBackup(now): Promise<Backup>`, `importBackup(backup)`.
  - `EngineDeps` perd `targetMin` (lu dans les réglages).
- L'écran de session de M1 reste compatible avec ce moteur ; il est réécrit à la tâche 9.

- [ ] **Étape 1 : écrire les tests**

Remplacer le contenu de `src/app/engine.test.ts` par :

```ts
import { describe, expect, it } from 'vitest'
import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { createEngine, type AnswerInput, type Engine } from './engine'

let counter = 0
const t0 = new Date('2026-12-01T09:00:00Z')
const at = (seconds: number) => new Date(t0.getTime() + seconds * 1000)
const days = (n: number) => n * 86_400

async function setup() {
  const repo = createRepo(openDb(`test-engine-${Date.now()}-${counter++}`))
  let ids = 0
  const engine = createEngine({ content: loadContent(), repo, srs: await createSrs(), newId: () => `session-${ids++}` })
  return { engine, repo }
}

const answer = (overrides: Partial<AnswerInput>): AnswerInput => ({
  sessionId: 'hors-session',
  itemId: 'madrid:el-billete',
  exercise: 'word',
  outcome: 'exact',
  ms: 5000,
  hint: 0,
  input: 'keyboard',
  ...overrides,
})

/** Joue et termine une session d'une seule réponse, juste (`ok`) ou ratée. */
async function playSession(engine: Engine, when: Date, ok: boolean) {
  const { sessionId } = await engine.startSession(when)
  await engine.discover('madrid:hola', when)
  await engine.answer(answer({ sessionId, itemId: 'madrid:hola', outcome: ok ? 'exact' : 'wrong' }), when)
  return engine.finishSession(sessionId, when)
}

describe('engine — M1', () => {
  it('une découverte crée un état au palier 1, sans doublon', async () => {
    const { engine, repo } = await setup()
    await engine.discover('madrid:el-billete', t0)
    await engine.discover('madrid:el-billete', at(5))
    const state = await repo.getState('madrid:el-billete')
    expect(state?.ladder).toBe(1)
    expect(state?.introducedAt).toBe(t0.toISOString())
  })

  it('note la réponse, met à jour la carte et le palier, journalise', async () => {
    const { engine, repo } = await setup()
    await engine.discover('madrid:el-billete', t0)
    expect(await engine.answer(answer({ ms: 5000 }), at(10))).toBe(3)
    expect(await engine.answer(answer({ ms: 2000 }), at(60))).toBe(4)
    const state = await repo.getState('madrid:el-billete')
    expect(state?.ladder).toBe(2)
    expect(new Date(state!.card.dueAt).getTime()).toBeGreaterThan(at(60).getTime())
    expect(await repo.reviewsOfSession('hors-session')).toHaveLength(2)
  })

  it('une mauvaise réponse vaut Again', async () => {
    const { engine } = await setup()
    await engine.discover('madrid:el-billete', t0)
    expect(await engine.answer(answer({ outcome: 'wrong' }), at(10))).toBe(1)
  })

  it('la session suivante propose les items découverts en révision', async () => {
    const { engine } = await setup()
    await engine.discover('madrid:hola', t0)
    await engine.answer(answer({ itemId: 'madrid:hola', outcome: 'wrong' }), at(10))
    const { steps } = await engine.startSession(at(3600))
    expect(steps[0]).toEqual({ kind: 'exercise', itemId: 'madrid:hola', exercise: 'word', isNew: false })
  })
})

describe('engine — politique de session', () => {
  it('première session : rampe, 4 découvertes, étapes enregistrées pour la reprise', async () => {
    const { engine, repo } = await setup()
    const started = await engine.startSession(t0)
    expect(started).toMatchObject({ sessionId: 'session-0', index: 0, nudgeHint: true })
    expect(started.steps.filter((s) => s.kind === 'discover')).toHaveLength(4)
    expect(await repo.getSession('session-0')).toMatchObject({ mode: 'ramp', ramp: true, index: 0, planned: 8, steps: started.steps })
  })

  it('rampe : les seuils de rapidité partent des durées par défaut majorées de 50 %', async () => {
    const { engine } = await setup()
    const { sessionId } = await engine.startSession(t0)
    await engine.discover('madrid:el-billete', t0)
    // Référence 12 s au lieu de 8 s : 7 s est rapide (Easy), 13 s reste juste (Good).
    expect(await engine.answer(answer({ sessionId, ms: 7000 }), at(10))).toBe(4)
    expect(await engine.answer(answer({ sessionId, ms: 13_000 }), at(20))).toBe(3)
    // Hors rampe, 7 s vaut Good (référence 8 s).
    expect(await engine.answer(answer({ ms: 7000 }), at(30))).toBe(3)
  })

  it('après une session sous 70 % : session allégée, 2 découvertes', async () => {
    const { engine, repo } = await setup()
    await playSession(engine, t0, false)
    const { sessionId, steps, nudgeHint } = await engine.startSession(at(60))
    expect(steps.filter((s) => s.kind === 'discover')).toHaveLength(2)
    expect(nudgeHint).toBe(true)
    expect((await repo.getSession(sessionId))?.mode).toBe('light')
  })

  it('un item interrogé sous son palier ne progresse pas', async () => {
    const { engine, repo } = await setup()
    await engine.discover('madrid:el-billete', t0)
    await engine.answer(answer({ ms: 5000 }), at(10))
    await engine.answer(answer({ ms: 5000 }), at(20))
    expect((await repo.getState('madrid:el-billete'))?.ladder).toBe(2)
    // Au palier 2, une réponse juste à l'exercice « mot » ne fait pas avancer la série.
    await engine.answer(answer({ ms: 5000 }), at(30))
    expect(await repo.getState('madrid:el-billete')).toMatchObject({ ladder: 2, streakAtLevel: 0 })
  })

  it('points faibles : un item d’un thème raté revient même s’il n’est pas dû', async () => {
    /** « la reserva » (thème hotel), réussie vite : elle n'est pas due avant plusieurs jours. */
    async function sessionAfter(llaveOutcome: 'wrong' | 'exact') {
      const { engine } = await setup()
      await engine.discover('madrid:la-llave', t0)
      await engine.discover('madrid:la-reserva', t0)
      for (let i = 0; i < 10; i++) await engine.answer(answer({ itemId: 'madrid:la-llave', outcome: llaveOutcome }), at(i))
      await engine.answer(answer({ itemId: 'madrid:la-reserva', ms: 1000 }), at(20))
      return (await engine.startSession(at(days(1) + 3600))).steps
    }
    // Thème hotel faible (10 réponses ratées sur 11) : « la reserva » est ajoutée.
    expect((await sessionAfter('wrong')).some((s) => s.itemId === 'madrid:la-reserva')).toBe(true)
    // Thème hotel réussi : elle n'est pas proposée.
    expect((await sessionAfter('exact')).some((s) => s.itemId === 'madrid:la-reserva')).toBe(false)
  })
})

describe('engine — reprise de session', () => {
  it('le même jour, la session commencée reprend là où elle s’était arrêtée', async () => {
    const { engine } = await setup()
    const first = await engine.startSession(t0)
    await engine.saveProgress(first.sessionId, first.steps, 3)
    expect((await engine.homeStats(at(60))).resumable).toBe(true)
    expect(await engine.startSession(at(60))).toEqual({ ...first, index: 3 })
  })

  it('le lendemain, la session non finie est close telle quelle', async () => {
    const { engine, repo } = await setup()
    const { sessionId } = await engine.startSession(t0)
    await engine.discover('madrid:hola', at(1))
    await engine.answer(answer({ sessionId, itemId: 'madrid:hola' }), at(10))
    expect((await engine.startSession(at(days(1)))).sessionId).toBe('session-1')
    expect(await repo.getSession(sessionId)).toMatchObject({ endedAt: at(10).toISOString(), done: 1, newCount: 1 })
  })

  it('une session parcourue jusqu’au bout mais non terminée ne se reprend pas', async () => {
    const { engine } = await setup()
    const first = await engine.startSession(t0)
    await engine.saveProgress(first.sessionId, first.steps, first.steps.length)
    expect((await engine.homeStats(at(60))).resumable).toBe(false)
    expect((await engine.startSession(at(60))).sessionId).toBe('session-1')
  })
})

describe('engine — bilan et accueil', () => {
  it('bilan de fin de session : mots réussis et à revoir, temps, demain, série', async () => {
    const { engine, repo } = await setup()
    const { sessionId } = await engine.startSession(t0)
    await engine.discover('madrid:hola', at(1))
    await engine.discover('madrid:gracias', at(2))
    await engine.answer(answer({ sessionId, itemId: 'madrid:hola', ms: 5000 }), at(10))
    await engine.answer(answer({ sessionId, itemId: 'madrid:gracias', ms: 5000 }), at(20))
    await engine.answer(answer({ sessionId, itemId: 'madrid:gracias', outcome: 'wrong', ms: 3000 }), at(30))
    const summary = await engine.finishSession(sessionId, at(120))
    expect(summary).toEqual({
      done: 3,
      correct: 2,
      successRate: 2 / 3,
      newCount: 2,
      activeMs: 13_000 + 2 * 8_000,
      succeeded: [{ itemId: 'madrid:hola', es: 'hola', fr: 'salut / bonjour' }],
      toReview: [{ itemId: 'madrid:gracias', es: 'gracias', fr: 'merci' }],
      // « gracias », raté, revient vite ; « hola », noté Easy, dans plusieurs jours.
      dueTomorrow: 1,
      streak: 1,
    })
    expect((await repo.getSession(sessionId))?.endedAt).toBe(at(120).toISOString())
  })

  it('statistiques de l’accueil', async () => {
    const { engine } = await setup()
    const total = engine.content.items.length
    expect(await engine.homeStats(t0)).toEqual({
      due: 0,
      newAvailable: total,
      introduced: 0,
      mastered: 0,
      streak: 0,
      resumable: false,
      backupDue: false,
      targetMin: 12,
    })
    await engine.discover('madrid:hola', t0)
    expect(await engine.homeStats(t0)).toMatchObject({ due: 1, newAvailable: total - 1, introduced: 1 })
  })

  it('série de jours : deux jours de suite, puis un jour manqué', async () => {
    const { engine } = await setup()
    await playSession(engine, t0, true)
    await playSession(engine, at(days(1)), true)
    expect((await engine.homeStats(at(days(1) + 60))).streak).toBe(2)
    expect((await engine.homeStats(at(days(3)))).streak).toBe(0)
  })
})

describe('engine — réglages et sauvegarde', () => {
  it('la durée cible est enregistrée et sert aux sessions suivantes', async () => {
    const { engine, repo } = await setup()
    expect(await engine.getSettings()).toEqual({ targetMin: 12, lastBackupAt: undefined })
    await engine.setTargetMin(15)
    expect((await engine.homeStats(t0)).targetMin).toBe(15)
    const { sessionId } = await engine.startSession(t0)
    expect((await repo.getSession(sessionId))?.targetMin).toBe(15)
  })

  it('rappel de sauvegarde : après une première session, puis 7 jours après l’export', async () => {
    const { engine } = await setup()
    await playSession(engine, t0, true)
    expect((await engine.homeStats(at(60))).backupDue).toBe(true)
    await engine.exportBackup(at(60))
    expect((await engine.homeStats(at(120))).backupDue).toBe(false)
    expect((await engine.homeStats(at(days(8)))).backupDue).toBe(true)
  })

  it('export puis import dans une autre installation', async () => {
    const source = await setup()
    await playSession(source.engine, t0, true)
    const backup = await source.engine.exportBackup(at(60))
    expect(backup.settings?.lastBackupAt).toBe(at(60).toISOString())
    const target = await setup()
    await target.engine.importBackup(backup)
    expect(await target.repo.getState('madrid:hola')).toEqual(await source.repo.getState('madrid:hola'))
    expect((await target.engine.homeStats(at(120))).introduced).toBe(1)
  })
})
```

- [ ] **Étape 2 : vérifier qu'ils échouent**

Run : `npx vitest run src/app`
Expected : FAIL sur la plupart des nouveaux tests (`saveProgress`, `setTargetMin`, `exportBackup`… n'existent pas ; 6 découvertes au lieu de 4 en rampe).

- [ ] **Étape 3 : écrire le moteur**

Remplacer le contenu de `src/app/engine.ts` par :

```ts
import type { Content } from '../content/types'
import {
  applyRating,
  askedLevel,
  exerciseForLevel,
  isMastered,
  levelOfExercise,
  maxLevelFor,
  type LadderLevel,
} from '../ladder/ladder'
import { dayStreak, localDay } from '../progression/streak'
import { budgetFor, composeSession, DEFAULT_TARGET_MIN, type ReviewCandidate, type SessionStep } from '../session/compose'
import { sessionPolicy, type FinishedSession } from '../session/policy'
import { weakTags } from '../session/weak'
import { deduceRating, DEFAULT_MS, referenceMs } from '../srs/rating'
import { deserializeCard, serializeCard, type Srs } from '../srs/scheduler'
import { createBackup, type Backup } from '../storage/backup'
import type { SessionLogRow, TargetMin } from '../storage/db'
import type { Repo } from '../storage/repo'
import type { ExerciseType, HintLevel, InputMode, Outcome, RatingValue } from '../shared/types'

export interface AnswerInput {
  sessionId: string
  itemId: string
  exercise: ExerciseType
  outcome: Outcome
  ms: number
  hint: HintLevel
  input: InputMode
}

export interface SummaryItem {
  itemId: string
  es: string
  fr: string
}

export interface SessionSummary {
  done: number
  correct: number
  successRate: number
  newCount: number
  /** Temps d'exercice : durée des réponses, plus 8 s par découverte. */
  activeMs: number
  /** Items dont toutes les réponses de la session sont notées Good ou Easy. */
  succeeded: SummaryItem[]
  /** Items avec au moins une réponse Again ou Hard. */
  toReview: SummaryItem[]
  /** Items à réviser d'ici la fin de la journée de demain. */
  dueTomorrow: number
  streak: number
}

export interface HomeStats {
  due: number
  newAvailable: number
  introduced: number
  mastered: number
  streak: number
  /** Une session commencée aujourd'hui peut être reprise. */
  resumable: boolean
  /** Rappel de sauvegarde : jamais faite, ou plus de 7 jours (spec § 12). */
  backupDue: boolean
  targetMin: TargetMin
}

export interface StartedSession {
  sessionId: string
  steps: SessionStep[]
  /** Étape où reprendre (0 pour une nouvelle session). */
  index: number
  /** Mettre l'indice en avant après 5 s (rampe et session allégée). */
  nudgeHint: boolean
}

export interface Settings {
  targetMin: TargetMin
  lastBackupAt?: string
}

export interface Engine {
  readonly content: Content
  homeStats(now: Date): Promise<HomeStats>
  /** Reprend la session du jour si elle n'est pas finie, sinon en compose une nouvelle. */
  startSession(now: Date): Promise<StartedSession>
  saveProgress(sessionId: string, steps: SessionStep[], index: number): Promise<void>
  discover(itemId: string, now: Date): Promise<void>
  answer(input: AnswerInput, now: Date): Promise<RatingValue>
  finishSession(sessionId: string, now: Date): Promise<SessionSummary>
  getSettings(): Promise<Settings>
  setTargetMin(targetMin: TargetMin): Promise<void>
  exportBackup(now: Date): Promise<Backup>
  importBackup(backup: Backup): Promise<void>
}

export interface EngineDeps {
  content: Content
  repo: Repo
  srs: Srs
  newId?: () => string
}

const TIMED_EXERCISES: ExerciseType[] = ['word', 'cloze', 'conjugation', 'sentence', 'situation']
const DAY_MS = 86_400_000
const BACKUP_REMINDER_MS = 7 * DAY_MS
/** Nombre de réponses récentes examinées pour repérer les points faibles. */
const WEAK_HISTORY = 1_000
/** Pendant la rampe, les seuils de rapidité partent des durées par défaut majorées de 50 % (spec § 5.5). */
const RAMP_SLACK = 1.5
const DISCOVERY_MS = DEFAULT_MS.word

const isFinished = (s: SessionLogRow) => s.endedAt !== undefined && s.done > 0

export function createEngine({ content, repo, srs, newId = () => crypto.randomUUID() }: EngineDeps): Engine {
  const introducible = (introduced: Set<string>) =>
    content.items.filter((item) => item.kind !== 'verb' && !introduced.has(item.id))

  const isOpenToday = (s: SessionLogRow, now: Date) =>
    s.endedAt === undefined &&
    s.steps !== undefined &&
    (s.index ?? 0) < s.steps.length &&
    localDay(new Date(s.startedAt)) === localDay(now)

  const activeDays = (sessions: SessionLogRow[]) => sessions.filter(isFinished).map((s) => localDay(new Date(s.startedAt)))

  async function referenceDurations(): Promise<Map<ExerciseType, number>> {
    const entries = await Promise.all(
      TIMED_EXERCISES.map(async (exercise) => [exercise, referenceMs(exercise, await repo.recentCorrectMs(exercise))] as const),
    )
    return new Map(entries)
  }

  async function getSettings(): Promise<Settings> {
    const row = await repo.getSettings()
    return { targetMin: row?.targetMin ?? DEFAULT_TARGET_MIN, lastBackupAt: row?.lastBackupAt }
  }

  async function saveSettings(settings: Settings): Promise<void> {
    await repo.putSettings({ id: 'settings', ...settings })
  }

  /** Clôt une session : recalcule ses totaux à partir des réponses enregistrées. */
  async function finalize(session: SessionLogRow, endAt: Date) {
    const reviews = await repo.reviewsOfSession(session.id)
    const states = await repo.allStates()
    const endedAt = endAt.toISOString()
    const newIds = new Set(
      states.filter((s) => s.introducedAt >= session.startedAt && s.introducedAt <= endedAt).map((s) => s.itemId),
    )
    const correct = reviews.filter((r) => r.rating >= 3).length
    const old = reviews.filter((r) => !newIds.has(r.itemId))
    await repo.putSession({
      ...session,
      endedAt,
      done: reviews.length,
      success: reviews.length > 0 ? correct / reviews.length : 0,
      reviewSuccess: old.length > 0 ? old.filter((r) => r.rating >= 3).length / old.length : 0,
      reviewCount: old.length,
      newCount: newIds.size,
    })
    return { reviews, newIds, correct }
  }

  /** Clôt les sessions restées ouvertes un autre jour, ou déjà parcourues jusqu'au bout. */
  async function closeStaleSessions(now: Date): Promise<void> {
    for (const session of await repo.allSessions()) {
      if (session.endedAt !== undefined || isOpenToday(session, now)) continue
      const reviews = await repo.reviewsOfSession(session.id)
      const lastAt = reviews.map((r) => r.at).sort().at(-1) ?? session.startedAt
      await finalize(session, new Date(lastAt))
    }
  }

  const summaryItem = (itemId: string): SummaryItem => {
    const item = content.itemsById.get(itemId)
    return { itemId, es: item?.es ?? itemId, fr: item?.fr ?? '' }
  }

  return {
    content,

    async homeStats(now) {
      await closeStaleSessions(now)
      const [states, sessions, settings] = await Promise.all([repo.allStates(), repo.allSessions(), getSettings()])
      const introduced = new Set(states.map((s) => s.itemId))
      const mastered = states.filter((s) => {
        const item = content.itemsById.get(s.itemId)
        return item !== undefined && isMastered(s, maxLevelFor(item), s.card.stability)
      })
      const lastBackup = settings.lastBackupAt ? new Date(settings.lastBackupAt).getTime() : undefined
      return {
        due: states.filter((s) => new Date(s.card.dueAt).getTime() <= now.getTime()).length,
        newAvailable: introducible(introduced).length,
        introduced: introduced.size,
        mastered: mastered.length,
        streak: dayStreak(activeDays(sessions), localDay(now)),
        resumable: sessions.some((s) => isOpenToday(s, now)),
        backupDue: sessions.some(isFinished) && (lastBackup === undefined || now.getTime() - lastBackup > BACKUP_REMINDER_MS),
        targetMin: settings.targetMin,
      }
    },

    async startSession(now) {
      await closeStaleSessions(now)
      const sessions = await repo.allSessions()
      const open = sessions.find((s) => isOpenToday(s, now))
      if (open) {
        return { sessionId: open.id, steps: open.steps!, index: open.index ?? 0, nudgeHint: open.mode === 'light' || open.ramp === true }
      }

      const finished: FinishedSession[] = sessions
        .filter(isFinished)
        .map((s) => ({ success: s.success, reviewSuccess: s.reviewSuccess, reviewCount: s.reviewCount ?? 0 }))
      const policy = sessionPolicy(finished)
      const { targetMin } = await getSettings()
      const states = await repo.allStates()

      const stability = new Map<string, number>()
      const reviews: ReviewCandidate[] = states.flatMap((s) => {
        const item = content.itemsById.get(s.itemId)
        if (!item) return []
        const card = deserializeCard(s.card)
        stability.set(s.itemId, card.stability)
        const level = askedLevel(s.ladder, maxLevelFor(item), policy)
        return [{ itemId: s.itemId, dueAt: card.dueAt, retrievability: srs.retrievability(card, now), exercise: exerciseForLevel(level) }]
      })

      const weak = weakTags(
        (await repo.recentReviews(WEAK_HISTORY)).flatMap((r) => {
          const item = content.itemsById.get(r.itemId)
          return item ? [{ tags: item.tags, rating: r.rating }] : []
        }),
      )
      const weakExtras = reviews
        .filter((r) => content.itemsById.get(r.itemId)!.tags.some((tag) => weak.has(tag)))
        .sort((a, b) => stability.get(a.itemId)! - stability.get(b.itemId)!)

      const durations = await referenceDurations()
      const { steps, newCount } = composeSession({
        now,
        budgetMs: budgetFor(targetMin),
        reviews,
        newItemIds: introducible(new Set(states.map((s) => s.itemId))).map((i) => i.id),
        newPerSession: policy.newPerSession,
        weakExtras,
        durationOf: (exercise) => durations.get(exercise) ?? DEFAULT_MS[exercise],
      })
      const sessionId = newId()
      await repo.putSession({
        id: sessionId,
        startedAt: now.toISOString(),
        targetMin,
        mode: policy.mode,
        ramp: policy.ramp,
        planned: steps.filter((s) => s.kind === 'exercise').length,
        done: 0,
        success: 0,
        reviewSuccess: 0,
        reviewCount: 0,
        newCount,
        steps,
        index: 0,
      })
      return { sessionId, steps, index: 0, nudgeHint: policy.nudgeHint }
    },

    async saveProgress(sessionId, steps, index) {
      const session = await repo.getSession(sessionId)
      if (!session) throw new Error(`Session inconnue : ${sessionId}`)
      await repo.putSession({ ...session, steps, index })
    },

    async discover(itemId, now) {
      if (await repo.getState(itemId)) return
      await repo.putState({
        itemId,
        card: serializeCard(srs.newCard(now)),
        ladder: 1,
        streakAtLevel: 0,
        introducedAt: now.toISOString(),
      })
    },

    async answer(input, now) {
      const item = content.itemsById.get(input.itemId)
      if (!item) throw new Error(`Item inconnu : ${input.itemId}`)
      const state = (await repo.getState(input.itemId)) ?? {
        itemId: input.itemId,
        card: serializeCard(srs.newCard(now)),
        ladder: 1 as LadderLevel,
        streakAtLevel: 0,
        introducedAt: now.toISOString(),
      }
      const session = await repo.getSession(input.sessionId)
      const reference = session?.ramp
        ? RAMP_SLACK * DEFAULT_MS[input.exercise]
        : referenceMs(input.exercise, await repo.recentCorrectMs(input.exercise))
      const rating = deduceRating({ outcome: input.outcome, ms: input.ms, hint: input.hint, referenceMs: reference })
      const card = srs.review(deserializeCard(state.card), rating, now)
      // Un item interrogé sous son palier (session allégée, rampe) ne monte pas (spec § 5.6).
      const exerciseLevel = levelOfExercise(input.exercise)
      const canClimb = exerciseLevel === undefined || exerciseLevel >= state.ladder
      const ladder = applyRating(state, rating, maxLevelFor(item), canClimb)
      await repo.putState({ ...state, ...ladder, card: serializeCard(card) })
      await repo.addReview({
        itemId: input.itemId,
        sessionId: input.sessionId,
        exercise: input.exercise,
        outcome: input.outcome,
        rating,
        ms: input.ms,
        hint: input.hint,
        input: input.input,
        at: now.toISOString(),
      })
      return rating
    },

    async finishSession(sessionId, now) {
      const session = await repo.getSession(sessionId)
      if (!session) throw new Error(`Session inconnue : ${sessionId}`)
      const { reviews, newIds, correct } = await finalize(session, now)

      const byItem = new Map<string, RatingValue[]>()
      for (const review of [...reviews].sort((a, b) => a.at.localeCompare(b.at))) {
        byItem.set(review.itemId, [...(byItem.get(review.itemId) ?? []), review.rating])
      }
      const succeeded = [...byItem].filter(([, ratings]) => ratings.every((r) => r >= 3)).map(([id]) => summaryItem(id))
      const toReview = [...byItem].filter(([, ratings]) => ratings.some((r) => r <= 2)).map(([id]) => summaryItem(id))

      const [states, sessions] = await Promise.all([repo.allStates(), repo.allSessions()])
      const endOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2).getTime()
      return {
        done: reviews.length,
        correct,
        successRate: reviews.length > 0 ? correct / reviews.length : 0,
        newCount: newIds.size,
        activeMs: reviews.reduce((sum, r) => sum + r.ms, 0) + newIds.size * DISCOVERY_MS,
        succeeded,
        toReview,
        dueTomorrow: states.filter((s) => new Date(s.card.dueAt).getTime() < endOfTomorrow).length,
        streak: dayStreak(activeDays(sessions), localDay(now)),
      }
    },

    getSettings,

    async setTargetMin(targetMin) {
      await saveSettings({ ...(await getSettings()), targetMin })
    },

    async exportBackup(now) {
      await saveSettings({ ...(await getSettings()), lastBackupAt: now.toISOString() })
      return createBackup(await repo.exportAll(), now)
    },

    async importBackup(backup) {
      await repo.replaceAll({
        itemStates: backup.itemStates,
        reviewLogs: backup.reviewLogs,
        sessionLogs: backup.sessionLogs,
        settings: backup.settings,
      })
    },
  }
}
```

Dans `src/session/compose.ts`, retirer les deux lignes provisoires ajoutées à la tâche 2 :

```ts
/** Nombre de nouveautés par session en M1 ; remplacé par la politique de session à la tâche 7. */
export const NEW_PER_SESSION = 6
```

- [ ] **Étape 4 : écrire l'écran de bilan**

Remplacer le contenu de `src/ui/screens/DoneScreen.tsx` par :

```tsx
import type { SessionSummary, SummaryItem } from '../../app/engine'

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

function WordList({ title, items }: { title: string; items: SummaryItem[] }) {
  if (items.length === 0) return null
  return (
    <section className="stack-tight">
      <h2>{title}</h2>
      <ul className="word-list">
        {items.map((item) => (
          <li key={item.itemId}>
            <span lang="es">{item.es}</span>
            <span className="muted">{item.fr}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function DoneScreen({ summary, onHome }: { summary: SessionSummary; onHome: () => void }) {
  const percent = Math.round(summary.successRate * 100)
  const minutes = Math.max(1, Math.round(summary.activeMs / 60_000))
  return (
    <main className="screen">
      <section className="card stack">
        <span className="eyebrow">Bilan</span>
        <h1>Session terminée</h1>
        <div className="stats">
          <div className="stat">
            <strong>{summary.done}</strong>
            <span>exercices</span>
          </div>
          <div className="stat">
            <strong>{percent} %</strong>
            <span>de réussite</span>
          </div>
          <div className="stat">
            <strong>{summary.newCount}</strong>
            <span>nouveaux mots</span>
          </div>
        </div>
        <p className="muted">
          {minutes} min d’entraînement · Série : {plural(summary.streak, 'jour')}
        </p>
        <p>
          {summary.dueTomorrow > 0
            ? `D’ici demain soir : ${plural(summary.dueTomorrow, 'mot')} à réviser.`
            : 'Rien à réviser d’ici demain soir.'}
        </p>
        <WordList title="À revoir" items={summary.toReview} />
        <WordList title="Réussis" items={summary.succeeded} />
        <p className="muted">¡Hasta mañana!</p>
        <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onHome}>
          Retour à l’accueil
        </button>
      </section>
    </main>
  )
}
```

Ajouter à la fin de `src/ui/theme.css` :

```css

/* Bilan : listes de mots */
.stack-tight {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.stack-tight h2 {
  font-size: 1.1rem;
  margin: 0;
}

.word-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--line);
}

.word-list li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}

.word-list li span:first-child {
  font-weight: 600;
}
```

- [ ] **Étape 5 : vérifier**

Run : `npx vitest run src/app` → 18 passed. Puis `npm test` → 136 passed (les tests d'interface de M1 passent encore), et `npm run typecheck` sans erreur.

- [ ] **Étape 6 : fichiers de suivi**

Dans `A_FAIRE.md`, ligne « Exécuter le plan du jalon M2 », remplacer la fin par `: tâches 1 à 7 faites (logique, stockage et moteur)`.

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : moteur adaptatif et bilan

- Moteur : politique de session (rampe, allègement, dosage des nouveautés), seuils de rapidité de la rampe (durées par défaut + 50 %), palier interrogé selon la session, points faibles, budget lu dans les réglages.
- Reprise : les étapes et la position sont enregistrées ; la session du jour reprend là où elle s'est arrêtée, celles des jours précédents sont closes telles quelles.
- Bilan : mots réussis et à revoir, temps d'exercice, révisions d'ici demain soir, série de jours. Rappel de sauvegarde au bout de 7 jours. Export et import de la sauvegarde.

---
```

- [ ] **Étape 7 : commit**

```bash
git add src/app/engine.ts src/app/engine.test.ts src/session/compose.ts src/ui/screens/DoneScreen.tsx src/ui/theme.css A_FAIRE.md JOURNAL.md
git commit -m "M2 : moteur adaptatif, reprise de session et bilan détaillé

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche 8 : écran des réglages (`SettingsScreen`)

**Files :**
- Create : `src/ui/screens/SettingsScreen.tsx`, `src/ui/screens/SettingsScreen.test.tsx`, `src/ui/download.ts`
- Modify : `src/ui/theme.css` (ajout à la fin)

**Interfaces :**
- Consumes : `Engine.getSettings`, `setTargetMin`, `exportBackup`, `importBackup` (tâche 7) ; `backupFileName`, `parseBackup`, `BackupError` (tâche 6).
- Produces : `SettingsScreen({ engine, onBack, now?, download? })` ; `downloadText(fileName: string, text: string): void`. L'écran est branché dans `App` à la tâche 9.

- [ ] **Étape 1 : écrire le test**

`src/ui/screens/SettingsScreen.test.tsx` :

```tsx
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine } from '../../app/engine'
import { loadContent } from '../../content'
import { createSrs } from '../../srs/scheduler'
import { parseBackup } from '../../storage/backup'
import { openDb } from '../../storage/db'
import { createRepo } from '../../storage/repo'
import { SettingsScreen } from './SettingsScreen'

let counter = 0
async function makeEngine() {
  const repo = createRepo(openDb(`test-settings-${Date.now()}-${counter++}`))
  return createEngine({ content: loadContent(), repo, srs: await createSrs() })
}
const now = () => new Date('2026-12-01T10:00:00Z')

describe('SettingsScreen', () => {
  it('télécharge une sauvegarde valide et affiche sa date', async () => {
    const engine = await makeEngine()
    await engine.discover('madrid:hola', now())
    const download = vi.fn()
    render(<SettingsScreen engine={engine} onBack={vi.fn()} now={now} download={download} />)
    expect(await screen.findByText(/Aucune sauvegarde pour l’instant/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger une sauvegarde' }))
    expect(await screen.findByText('Sauvegarde téléchargée.')).toBeInTheDocument()
    const [fileName, text] = download.mock.calls[0]
    expect(fileName).toBe('dimelo-sauvegarde-2026-12-01.json')
    expect(parseBackup(text).itemStates.map((s) => s.itemId)).toEqual(['madrid:hola'])
    expect(screen.getByText('Dernière sauvegarde : 1 décembre 2026.')).toBeInTheDocument()
  })

  it('importe une sauvegarde après confirmation', async () => {
    const source = await makeEngine()
    await source.discover('madrid:hola', now())
    const backup = await source.exportBackup(now())
    const engine = await makeEngine()
    render(<SettingsScreen engine={engine} onBack={vi.fn()} now={now} download={vi.fn()} />)

    const file = new File([JSON.stringify(backup)], 'sauvegarde.json', { type: 'application/json' })
    await userEvent.upload(await screen.findByLabelText('Importer une sauvegarde'), file)
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('1 mot et 0 session')
    await userEvent.click(screen.getByRole('button', { name: 'Remplacer ma progression' }))
    expect(await screen.findByText('Sauvegarde importée : ta progression est restaurée.')).toBeInTheDocument()
    expect((await engine.homeStats(now())).introduced).toBe(1)
  })

  it('refuse un fichier qui n’est pas une sauvegarde, sans rien modifier', async () => {
    const engine = await makeEngine()
    render(<SettingsScreen engine={engine} onBack={vi.fn()} now={now} download={vi.fn()} />)
    const file = new File(['bonjour'], 'notes.json', { type: 'application/json' })
    await userEvent.upload(await screen.findByLabelText('Importer une sauvegarde'), file)
    expect(await screen.findByRole('alert')).toHaveTextContent('Ce fichier n’est pas une sauvegarde Dímelo.')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })
})
```

- [ ] **Étape 2 : vérifier qu'il échoue**

Run : `npx vitest run src/ui/screens`
Expected : FAIL, `Failed to resolve import "./SettingsScreen"`.

- [ ] **Étape 3 : écrire l'écran**

`src/ui/download.ts` :

```ts
/** Propose le téléchargement d'un fichier texte (sauvegarde JSON). */
export function downloadText(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
```

`src/ui/screens/SettingsScreen.tsx` :

```tsx
import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import type { Engine, Settings } from '../../app/engine'
import { backupFileName, BackupError, parseBackup, type Backup } from '../../storage/backup'
import type { TargetMin } from '../../storage/db'
import { downloadText } from '../download'

interface Props {
  engine: Engine
  onBack: () => void
  now?: () => Date
  /** Téléchargement du fichier de sauvegarde (injectable pour les tests). */
  download?: (fileName: string, text: string) => void
}

const DURATIONS: TargetMin[] = [10, 12, 15]
const currentDate = () => new Date()
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

export function SettingsScreen({ engine, onBack, now = currentDate, download = downloadText }: Props) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [candidate, setCandidate] = useState<Backup | null>(null)

  const reload = useCallback(
    () => engine.getSettings().then(setSettings, () => setError('Impossible de lire les réglages.')),
    [engine],
  )
  useEffect(() => {
    void reload()
  }, [reload])

  /** Exécute une action ; affiche `success` si elle réussit, `failure` sinon. */
  const attempt = async (work: () => Promise<void>, success: string, failure: string) => {
    try {
      await work()
      await reload()
      setError(null)
      setMessage(success)
    } catch {
      setMessage(null)
      setError(failure)
    }
  }

  const chooseDuration = (targetMin: TargetMin) =>
    attempt(
      () => engine.setTargetMin(targetMin),
      `Les prochaines sessions dureront environ ${targetMin} minutes.`,
      'Impossible d’enregistrer la durée.',
    )

  const exportBackup = () =>
    attempt(
      async () => {
        const backup = await engine.exportBackup(now())
        download(backupFileName(backup), JSON.stringify(backup))
      },
      'Sauvegarde téléchargée.',
      'Impossible de créer la sauvegarde.',
    )

  const pickFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      setCandidate(parseBackup(await file.text()))
      setMessage(null)
      setError(null)
    } catch (reason) {
      setCandidate(null)
      setError(reason instanceof BackupError ? reason.message : 'Impossible de lire ce fichier.')
    }
  }

  const confirmImport = (backup: Backup) =>
    attempt(
      async () => {
        await engine.importBackup(backup)
        setCandidate(null)
      },
      'Sauvegarde importée : ta progression est restaurée.',
      'L’import a échoué : ta progression actuelle n’a pas été modifiée.',
    )

  return (
    <main className="screen">
      <header className="home-top">
        <h1>Réglages</h1>
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Retour
        </button>
      </header>

      <section className="card stack">
        <h2>Durée d’une session</h2>
        <div className="row" role="group" aria-label="Durée d’une session">
          {DURATIONS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              className={settings?.targetMin === minutes ? 'btn btn-primary' : 'btn'}
              aria-pressed={settings?.targetMin === minutes}
              disabled={settings === null}
              onClick={() => void chooseDuration(minutes)}
            >
              {minutes} min
            </button>
          ))}
        </div>
      </section>

      <section className="card stack">
        <h2>Sauvegarde</h2>
        <p className="muted">
          {settings?.lastBackupAt
            ? `Dernière sauvegarde : ${formatDate(settings.lastBackupAt)}.`
            : 'Aucune sauvegarde pour l’instant. Ta progression n’existe que sur ce téléphone.'}
        </p>
        <button type="button" className="btn btn-primary btn-block" onClick={() => void exportBackup()}>
          Télécharger une sauvegarde
        </button>
        <label className="btn btn-block">
          Importer une sauvegarde
          <input type="file" accept="application/json,.json" className="visually-hidden" onChange={(e) => void pickFile(e)} />
        </label>

        {candidate && (
          <div className="banner banner-warn stack-tight" role="alertdialog" aria-label="Confirmer l’import">
            <p>
              Sauvegarde du {formatDate(candidate.exportedAt)} : {plural(candidate.itemStates.length, 'mot')} et{' '}
              {plural(candidate.sessionLogs.length, 'session')}. Elle remplacera toute ta progression actuelle.
            </p>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={() => void confirmImport(candidate)}>
                Remplacer ma progression
              </button>
              <button type="button" className="btn" onClick={() => setCandidate(null)}>
                Annuler
              </button>
            </div>
          </div>
        )}
      </section>

      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
    </main>
  )
}
```

Ajouter à la fin de `src/ui/theme.css` :

```css

/* En-têtes d'écran, messages, réglages */
.home-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.banner-warn {
  border-color: var(--terracotta);
}

.notice {
  margin: 0;
  padding: 12px;
  border-radius: 12px;
  background: var(--ok-soft);
  color: var(--ok);
}

.notice-error {
  background: var(--ko-soft);
  color: var(--ko);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

label.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  cursor: pointer;
}
```

- [ ] **Étape 4 : vérifier**

Run : `npx vitest run src/ui/screens` → 3 passed. Puis `npm test` → 139 passed, et `npm run typecheck` sans erreur.

- [ ] **Étape 5 : fichiers de suivi**

Dans `A_FAIRE.md`, ligne « Exécuter le plan du jalon M2 », remplacer la fin par `: tâches 1 à 8 faites (logique, stockage, moteur, réglages)`.

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : écran des réglages

- Réglages : durée d'une session (10, 12 ou 15 min), téléchargement d'une sauvegarde datée, import avec résumé et confirmation avant de remplacer la progression ; un fichier invalide est refusé sans rien modifier.

---
```

- [ ] **Étape 6 : commit**

```bash
git add src/ui/screens/SettingsScreen.tsx src/ui/screens/SettingsScreen.test.tsx src/ui/download.ts src/ui/theme.css A_FAIRE.md JOURNAL.md
git commit -m "M2 : écran des réglages (durée, sauvegarde)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche 9 : interface de session, accueil et démarrage

**Files :**
- Create : `src/content/fill.ts`, `src/content/fill.test.ts`
- Modify : `src/ui/exercises/ExerciseCard.tsx`, `src/ui/exercises/DiscoverCard.tsx`, `src/ui/exercises/exercises.test.tsx`, `src/ui/screens/SessionScreen.tsx`, `src/ui/screens/Home.tsx`, `src/ui/App.tsx`, `src/ui/App.test.tsx`, `src/app/bootstrap.ts`, `src/main.tsx` (contenus complets ci-dessous), `src/ui/theme.css` (ajout à la fin)

**Interfaces :**
- Consumes : tout le moteur de la tâche 7, `SettingsScreen` (tâche 8), `openStorage` (tâche 6).
- Produces :
  - `fillBlank(sentence, answer): string` ;
  - `ExerciseCard({ item, exercise, onCheck: (result) => Promise<RatingValue>, onNext, nudgeHintAfterMs?, clozeIndex?, clock? })`, qui remplace `onDone` ;
  - `SessionScreen({ engine, onFinish, onPause, now? })`, `NUDGE_MS = 5_000` ;
  - `Home({ stage, stats, failed, onRetry, onStart, onSettings, updateAvailable, onUpdate, persistent })` ;
  - `App({ engine, persistent?, updateAvailable?, onUpdate? })` ;
  - `interface AppStart { engine: Engine; persistent: boolean }` ; `createAppEngine(): Promise<AppStart>`.
- Comportement attendu :
  - la carte attend la note du moteur avant d'afficher son message : « ¡Perfecto! » (Easy), « ¡Correcto! » (Good), « Juste, mais à revoir » (Hard, avec la raison) ou « Pas tout à fait… » (Again) ;
  - la progression est enregistrée dès qu'une étape est notée ;
  - « Quitter » attend l'enregistrement en cours, puis revient à l'accueil sans clore la session.

- [ ] **Étape 1 : écrire les tests**

`src/content/fill.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { fillBlank } from './fill'

describe('fillBlank', () => {
  it('au milieu d’une phrase, la réponse reste telle quelle', () => {
    expect(fillBlank('¿Tienes el ___ de avión?', 'billete')).toBe('¿Tienes el billete de avión?')
  })

  it('en début de phrase, la réponse prend une majuscule', () => {
    expect(fillBlank('___, señora. ¿Cómo está?', 'buenos días')).toBe('Buenos días, señora. ¿Cómo está?')
    expect(fillBlank('¡___! Me llamo Ana.', 'hola')).toBe('¡Hola! Me llamo Ana.')
  })

  it('après un point ou un tiret de dialogue, c’est aussi un début de phrase', () => {
    expect(fillBlank('Me voy a dormir. ¡___!', 'buenas noches')).toBe('Me voy a dormir. ¡Buenas noches!')
    expect(fillBlank('—Gracias. —___.', 'de nada')).toBe('—Gracias. —De nada.')
  })
})
```

Remplacer le contenu de `src/ui/exercises/exercises.test.tsx` par :

```tsx
import { describe, expect, it, vi, type Mock } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Item } from '../../content/types'
import type { RatingValue } from '../../shared/types'
import { ExerciseCard, type ExerciseResult } from './ExerciseCard'
import { DiscoverCard } from './DiscoverCard'

const billete: Item = {
  id: 'madrid:el-billete',
  kind: 'word',
  es: 'el billete',
  fr: 'le billet',
  gender: 'm',
  accept: [],
  level: 'A1',
  stageId: 'madrid',
  tags: ['aeroport'],
  source: 'core',
  cloze: [{ es: '¿Tienes el ___ de avión?', fr: 'Tu as le billet d’avion ?', answer: 'billete' }],
}

const habitacion: Item = { ...billete, id: 'madrid:la-habitacion', es: 'la habitación', fr: 'la chambre', gender: 'f' }

/** Horloge factice : 1 000 ms au montage, puis 4 000 ms à la validation. */
function fakeClock() {
  const times = [1000, 4000]
  return () => times.shift() ?? 9999
}

type CheckMock = Mock<(result: ExerciseResult) => Promise<RatingValue>>
type CardProps = Parameters<typeof ExerciseCard>[0]

/** `onCheck` qui attribue toujours la même note. */
const rated = (rating: RatingValue): CheckMock => vi.fn(async () => rating)

function renderCard({ onCheck = rated(3), ...props }: Partial<Omit<CardProps, 'onCheck'>> & { onCheck?: CheckMock } = {}) {
  const onNext = vi.fn()
  render(<ExerciseCard item={billete} exercise="word" onCheck={onCheck} onNext={onNext} {...props} />)
  return { onCheck, onNext, input: screen.getByLabelText('Ta réponse en espagnol') }
}

describe('ExerciseCard — mot', () => {
  it('réponse juste : résultat transmis, message selon la note, puis étape suivante', async () => {
    const { onCheck, onNext, input } = renderCard({ clock: fakeClock() })
    expect(screen.getByText('le billet')).toBeInTheDocument()
    await userEvent.type(input, 'el billete{Enter}')
    expect(onCheck).toHaveBeenCalledWith({ outcome: 'exact', ms: 3000, hint: 0 })
    expect(await screen.findByText('¡Correcto!')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onNext).toHaveBeenCalledOnce()
  })

  it('note Easy : ¡Perfecto!', async () => {
    const { input } = renderCard({ onCheck: rated(4) })
    await userEvent.type(input, 'el billete{Enter}')
    expect(await screen.findByText('¡Perfecto!')).toBeInTheDocument()
  })

  it('juste mais noté Hard : le message dit pourquoi', async () => {
    const { input } = renderCard({ onCheck: rated(2) })
    await userEvent.type(input, 'el billete{Enter}')
    expect(await screen.findByRole('status')).toHaveTextContent('Juste, mais à revoir')
    expect(screen.getByRole('status')).toHaveTextContent('Un peu lent : il reviendra bientôt.')
  })

  it('faute de frappe notée Hard : remarque d’orthographe', async () => {
    const { onCheck, input } = renderCard({ onCheck: rated(2) })
    await userEvent.type(input, 'el bilete{Enter}')
    expect(onCheck.mock.calls[0][0].outcome).toBe('typo')
    expect(await screen.findByRole('status')).toHaveTextContent('Attention à l’orthographe.')
  })

  it('accent oublié : juste, avec la remarque et la bonne orthographe', async () => {
    const { onCheck, input } = renderCard({ item: habitacion })
    await userEvent.type(input, 'la habitacion{Enter}')
    expect(onCheck.mock.calls[0][0].outcome).toBe('accent')
    expect(await screen.findByRole('status')).toHaveTextContent('¡Correcto!')
    expect(screen.getByRole('status')).toHaveTextContent('Attention aux accents.')
    expect(screen.getByRole('status')).toHaveTextContent('la habitación')
  })

  it('indice : article puis premières lettres, niveau transmis', async () => {
    const { onCheck, input } = renderCard({ onCheck: rated(2) })
    await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
    expect(screen.getByText('Indice : el b…')).toBeInTheDocument()
    await userEvent.type(input, 'el billete{Enter}')
    expect(onCheck.mock.calls[0][0].hint).toBe(1)
    expect(await screen.findByRole('status')).toHaveTextContent('Trouvé avec un indice')
  })

  it('« Je ne sais pas » : affiche la réponse et transmet skipped', async () => {
    const { onCheck } = renderCard({ onCheck: rated(1) })
    await userEvent.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
    expect(onCheck.mock.calls[0][0].outcome).toBe('skipped')
    expect(await screen.findByRole('status')).toHaveTextContent('Pas tout à fait')
    expect(screen.getByRole('status')).toHaveTextContent('el billete')
  })

  it('« Continuer » attend la note ; si l’enregistrement échoue, on peut quand même avancer', async () => {
    const { onNext, input } = renderCard({ onCheck: vi.fn(() => Promise.reject(new Error('disque plein'))) as CheckMock })
    await userEvent.type(input, 'el billete{Enter}')
    expect(await screen.findByText('Réponse non enregistrée : elle ne comptera pas.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onNext).toHaveBeenCalledOnce()
  })

  it('indice mis en avant après le délai, jusqu’à ce qu’il soit utilisé', async () => {
    renderCard({ nudgeHintAfterMs: 0 })
    await userEvent.click(await screen.findByRole('button', { name: 'Besoin d’un indice ?' }))
    expect(screen.getByRole('button', { name: 'Indice' })).not.toHaveClass('btn-nudge')
  })

  it('les touches d’accent s’insèrent dans la réponse', async () => {
    const { input } = renderCard({ item: habitacion })
    await userEvent.type(input, 'la habitaci')
    await userEvent.click(screen.getByRole('button', { name: 'ó' }))
    await userEvent.type(input, 'n')
    expect(input).toHaveValue('la habitación')
  })
})

describe('ExerciseCard — phrase à trous', () => {
  it('affiche la phrase, attend le mot seul, montre la phrase complète', async () => {
    const { onCheck, input } = renderCard({ exercise: 'cloze', clozeIndex: 0 })
    expect(screen.getByText('Tu as le billet d’avion ?')).toBeInTheDocument()
    await userEvent.type(input, 'billete{Enter}')
    expect(onCheck.mock.calls[0][0].outcome).toBe('exact')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('¿Tienes el billete de avión?'))
  })

  it('l’indice vient du mot manquant, sans article', async () => {
    renderCard({ exercise: 'cloze', clozeIndex: 0 })
    await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
    expect(screen.getByText('Indice : b…')).toBeInTheDocument()
  })
})

describe('DiscoverCard', () => {
  it('montre le mot espagnol et un exemple, puis continue', async () => {
    const onDone = vi.fn()
    render(<DiscoverCard item={billete} onDone={onDone} />)
    expect(screen.getByText('el billete')).toBeInTheDocument()
    expect(screen.getByText('¿Tienes el billete de avión?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /continuer/ }))
    expect(onDone).toHaveBeenCalledOnce()
  })
})
```

Remplacer le contenu de `src/ui/App.test.tsx` par :

```tsx
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine, type Engine } from '../app/engine'
import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { App } from './App'

let counter = 0
async function makeEngine() {
  const repo = createRepo(openDb(`test-app-${Date.now()}-${counter++}`))
  return createEngine({ content: loadContent(), repo, srs: await createSrs() })
}

async function startFromHome(user: ReturnType<typeof userEvent.setup>, label = 'Commencer la session') {
  const start = await screen.findByRole('button', { name: label })
  await waitFor(() => expect(start).toBeEnabled())
  await user.click(start)
}

const seenWords = () => screen.getByText('mots vus').previousSibling

describe('App', () => {
  it('« Quitter » met la session en pause ; « Reprendre » repart de l’étape suivante', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)
    expect(await screen.findByText('Madrid — La llegada')).toBeInTheDocument()
    await startFromHome(user)

    // Première étape : découverte de « hola ».
    expect(await screen.findByText('Nouveau')).toBeInTheDocument()
    expect(screen.getByText('hola')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /continuer/ }))
    await waitFor(() => expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1'))

    await user.click(screen.getByRole('button', { name: 'Quitter' }))
    await waitFor(() => expect(seenWords()).toHaveTextContent('1'))
    await startFromHome(user, 'Reprendre la session')

    // On reprend à la deuxième étape, pas sur « hola ».
    await waitFor(() => expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1'))
    expect(screen.queryByText('hola')).not.toBeInTheDocument()
  })

  it('« Quitter » pendant un enregistrement attend sa fin', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    let release = () => {}
    const slowEngine: Engine = {
      ...engine,
      discover: async (itemId, now) => {
        await new Promise<void>((resolve) => (release = resolve))
        await engine.discover(itemId, now)
      },
    }
    render(<App engine={slowEngine} />)
    await startFromHome(user)
    await user.click(await screen.findByRole('button', { name: /continuer/ }))
    // La découverte est en cours d'enregistrement : elle ne doit pas être perdue.
    await user.click(screen.getByRole('button', { name: 'Quitter' }))
    release()
    await waitFor(() => expect(seenWords()).toHaveTextContent('1'))
  })

  it('session complète : découvertes, rappels, puis bilan', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)
    await startFromHome(user)

    for (let step = 0; step < 40 && !screen.queryByText('Session terminée'); step++) {
      const discover = screen.queryByRole('button', { name: /Je l’ai dit/ })
      if (discover) {
        await user.click(discover)
      } else if (screen.queryByRole('button', { name: 'Je ne sais pas' })) {
        // Rappel d'un mot découvert : on passe, la réponse est montrée.
        await user.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
        const next = await screen.findByRole('button', { name: 'Continuer' })
        await waitFor(() => expect(next).toBeEnabled())
        await user.click(next)
      }
      await new Promise((resolve) => setTimeout(resolve, 0))
    }

    expect(await screen.findByText('Session terminée')).toBeInTheDocument()
    expect(screen.getByText('À revoir')).toBeInTheDocument()
    expect(screen.getByText('hola')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour à l’accueil' }))
    expect(await screen.findByText('Série : 1 jour d’affilée')).toBeInTheDocument()
  })

  it('accueil : si la progression est illisible, « Réessayer » relance la lecture', async () => {
    const user = userEvent.setup()
    const engine = await makeEngine()
    let calls = 0
    const flaky: Engine = {
      ...engine,
      homeStats: (now) => (calls++ === 0 ? Promise.reject(new Error('IndexedDB')) : engine.homeStats(now)),
    }
    render(<App engine={flaky} />)
    await user.click(await screen.findByRole('button', { name: 'Réessayer' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Commencer la session' })).toBeEnabled())
  })

  it('réglages : la durée choisie s’affiche sur l’accueil', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)
    await user.click(await screen.findByRole('button', { name: 'Réglages' }))
    await user.click(await screen.findByRole('button', { name: '15 min' }))
    expect(await screen.findByText('Les prochaines sessions dureront environ 15 minutes.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour' }))
    expect(await screen.findByText('Ta session du jour : environ 15 minutes.')).toBeInTheDocument()
  })

  it('bannières : mise à jour disponible, stockage indisponible', async () => {
    render(<App engine={await makeEngine()} persistent={false} updateAvailable onUpdate={() => {}} />)
    expect(await screen.findByText('Une nouvelle version est disponible.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('ta progression ne sera pas conservée')
  })
})
```

- [ ] **Étape 2 : vérifier qu'ils échouent**

Run : `npx vitest run src/content/fill.test.ts src/ui`
Expected : FAIL, `Failed to resolve import "./fill"`, et les tests de la carte et de l'application en échec (`onCheck`, « Reprendre la session », « Réglages » n'existent pas encore).

- [ ] **Étape 3 : écrire le remplissage des phrases à trous et les cartes**

`src/content/fill.ts` :

```ts
/**
 * Remplit le trou (`___`) d'une phrase à trous.
 * Une réponse placée en début de phrase prend une majuscule : « ¡___! » → « ¡Hola! ».
 */
export function fillBlank(sentence: string, answer: string): string {
  const [before, after = ''] = sentence.split('___')
  const lead = before.replace(/[\s¿¡—«"]+$/u, '')
  const startsSentence = lead === '' || /[.!?…]$/u.test(lead)
  const filled = startsSentence ? answer.charAt(0).toUpperCase() + answer.slice(1) : answer
  return before + filled + after
}
```

Remplacer le contenu de `src/ui/exercises/DiscoverCard.tsx` par :

```tsx
import { fillBlank } from '../../content/fill'
import type { Item } from '../../content/types'

export function DiscoverCard({ item, onDone }: { item: Item; onDone: () => void }) {
  const example = item.cloze?.[0]
  return (
    <section className="card stack">
      <span className="eyebrow">Nouveau</span>
      <p className="prompt">{item.fr}</p>
      <p className="spanish" lang="es">
        {item.es}
      </p>
      {example && (
        <p>
          <span lang="es">{fillBlank(example.es, example.answer)}</span>
          <br />
          <span className="muted">{example.fr}</span>
        </p>
      )}
      <p className="muted">Dis-le à voix haute deux ou trois fois, puis continue.</p>
      <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
        Je l’ai dit, continuer
      </button>
    </section>
  )
}
```

Remplacer le contenu de `src/ui/exercises/ExerciseCard.tsx` par :

```tsx
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { checkAnswer, type CheckTarget } from '../../checker/check'
import { hintFor } from '../../checker/hint'
import { fillBlank } from '../../content/fill'
import type { Item } from '../../content/types'
import type { HintLevel, Outcome, RatingValue } from '../../shared/types'
import { AccentBar } from '../components/AccentBar'

export type CardExercise = 'word' | 'cloze'

export interface ExerciseResult {
  outcome: Outcome
  ms: number
  hint: HintLevel
}

interface Props {
  item: Item
  exercise: CardExercise
  /** Enregistre la réponse et renvoie la note attribuée, qui décide du message affiché. */
  onCheck: (result: ExerciseResult) => Promise<RatingValue>
  /** Passe à l'étape suivante. */
  onNext: () => void
  /** Délai après lequel le bouton d'indice est mis en avant (rampe, session allégée). */
  nudgeHintAfterMs?: number
  /** Phrase à trous à utiliser ; tirée au hasard si absent. */
  clozeIndex?: number
  /** Horloge en millisecondes (injectable pour les tests). */
  clock?: () => number
}

const TITLES: Record<RatingValue, string> = {
  4: '¡Perfecto!',
  3: '¡Correcto!',
  2: 'Juste, mais à revoir',
  1: 'Pas tout à fait…',
}

/** Pourquoi une réponse juste est notée Hard (spec § 5.1). */
function hardReason(result: ExerciseResult): string {
  if (result.outcome === 'typo') return 'Attention à l’orthographe.'
  if (result.outcome === 'article') return 'Attention à l’article.'
  if (result.hint > 0) return 'Trouvé avec un indice : il reviendra bientôt.'
  return 'Un peu lent : il reviendra bientôt.'
}

function remark(result: ExerciseResult, rating: RatingValue): string | undefined {
  if (rating === 2) return hardReason(result)
  if (result.outcome === 'accent') return 'Attention aux accents.'
  if (result.outcome === 'skipped') return 'Voici la réponse. Elle reviendra un peu plus loin.'
  return undefined
}

const TONE: Record<RatingValue, string> = { 4: 'ok', 3: 'ok', 2: 'warn', 1: 'ko' }

export function ExerciseCard({ item, exercise, onCheck, onNext, nudgeHintAfterMs, clozeIndex, clock = () => performance.now() }: Props) {
  const [index] = useState(() => clozeIndex ?? Math.floor(Math.random() * (item.cloze?.length ?? 1)))
  const cloze = exercise === 'cloze' ? item.cloze?.[index] : undefined
  const target: CheckTarget = cloze
    ? { answers: [cloze.answer, ...(cloze.accept ?? [])] }
    : { answers: [item.es, ...item.accept], gender: item.gender }
  const fullAnswer = cloze ? fillBlank(cloze.es, cloze.answer) : item.es

  const [startedAt] = useState(() => clock())
  const inputRef = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const [value, setValue] = useState('')
  const [hint, setHint] = useState<HintLevel>(0)
  const [result, setResult] = useState<ExerciseResult | null>(null)
  const [rating, setRating] = useState<RatingValue | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [nudge, setNudge] = useState(false)

  useLayoutEffect(() => {
    if (caret.current === null) return
    inputRef.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value])

  // « Continuer » ne prend le focus qu'une fois la note connue (Entrée enchaîne alors).
  const continueRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (rating !== null || saveFailed) continueRef.current?.focus()
  }, [rating, saveFailed])

  useEffect(() => {
    if (nudgeHintAfterMs === undefined) return
    const timer = setTimeout(() => setNudge(true), nudgeHintAfterMs)
    return () => clearTimeout(timer)
  }, [nudgeHintAfterMs])

  const finish = (outcome: Outcome) => {
    if (result) return
    const answered: ExerciseResult = { outcome, ms: Math.round(clock() - startedAt), hint }
    setResult(answered)
    onCheck(answered).then(setRating, () => setSaveFailed(true))
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (value.trim() === '') return
    finish(checkAnswer(value, target).outcome)
  }

  const insert = (character: string) => {
    const input = inputRef.current
    const start = input?.selectionStart ?? value.length
    const end = input?.selectionEnd ?? value.length
    caret.current = start + character.length
    setValue(value.slice(0, start) + character + value.slice(end))
    input?.focus()
  }

  const [before, after] = cloze ? cloze.es.split('___') : ['', '']
  const showNudge = nudge && hint === 0

  return (
    <section className="card stack">
      {cloze ? (
        <div>
          <span className="eyebrow">Complète la phrase</span>
          <p className="prompt prompt-es" lang="es">
            {before}
            <span className="blank" aria-label="mot manquant" />
            {after}
          </p>
          <p className="muted">{cloze.fr}</p>
        </div>
      ) : (
        <div>
          <span className="eyebrow">Dis-le en espagnol</span>
          <p className="prompt">{item.fr}</p>
          {item.gender && <p className="muted">avec l’article (el / la)</p>}
        </div>
      )}

      {result === null ? (
        <form className="stack" onSubmit={submit}>
          <input
            ref={inputRef}
            className="answer-input"
            aria-label="Ta réponse en espagnol"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            lang="es"
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
          />
          <AccentBar onInsert={insert} />
          {hint > 0 && <p className="hint">Indice : {hintFor(target.answers[0], hint)}</p>}
          <button type="submit" className="btn btn-primary btn-block" disabled={value.trim() === ''}>
            Valider
          </button>
          <div className="row">
            <button
              type="button"
              className={showNudge ? 'btn btn-nudge' : 'btn'}
              disabled={hint >= 2}
              // Garde le focus dans le champ : le clavier du téléphone reste ouvert.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setHint((hint + 1) as HintLevel)}
            >
              {showNudge ? 'Besoin d’un indice ?' : 'Indice'}
            </button>
            <button type="button" className="btn" onClick={() => finish('skipped')}>
              Je ne sais pas
            </button>
          </div>
        </form>
      ) : (
        <div className="stack">
          <div className={`feedback ${rating ? TONE[rating] : 'pending'}`} role="status" aria-live="polite">
            {rating && <strong>{TITLES[rating]}</strong>}
            {rating && remark(result, rating) && <p>{remark(result, rating)}</p>}
            {saveFailed && <p>Réponse non enregistrée : elle ne comptera pas.</p>}
            <p lang="es">
              Réponse : <strong>{fullAnswer}</strong>
            </p>
          </div>
          <button
            ref={continueRef}
            type="button"
            className="btn btn-primary btn-block"
            disabled={rating === null && !saveFailed}
            onClick={onNext}
          >
            Continuer
          </button>
        </div>
      )}
    </section>
  )
}
```

- [ ] **Étape 4 : écrire les écrans et l'application**

Remplacer le contenu de `src/ui/screens/SessionScreen.tsx` par :

```tsx
import { useEffect, useRef, useState } from 'react'
import type { Engine, SessionSummary } from '../../app/engine'
import { reinsertLater, type SessionStep } from '../../session/compose'
import { DiscoverCard } from '../exercises/DiscoverCard'
import { ExerciseCard, type CardExercise, type ExerciseResult } from '../exercises/ExerciseCard'

interface Props {
  engine: Engine
  onFinish: (summary: SessionSummary) => void
  /** « Quitter » : la session reste ouverte et pourra être reprise aujourd'hui. */
  onPause: () => void
  now?: () => Date
}

interface RunningSession {
  id: string
  steps: SessionStep[]
  nudgeHint: boolean
}

/** Délai avant de mettre l'indice en avant, en rampe et en session allégée (spec § 5.5 et 5.6). */
export const NUDGE_MS = 5_000

const currentDate = () => new Date()

export function SessionScreen({ engine, onFinish, onPause, now = currentDate }: Props) {
  const [session, setSession] = useState<RunningSession | null>(null)
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState(false)
  const started = useRef(false)
  const busy = useRef(false)
  const finishing = useRef(false)
  /** Dernier enregistrement en cours (réponse, découverte, progression). */
  const pending = useRef<Promise<unknown>>(Promise.resolve())
  /** Étapes à suivre une fois l'étape courante enregistrée (avec une éventuelle réinsertion). */
  const nextSteps = useRef<SessionStep[] | null>(null)
  const reinserted = useRef(new Set<string>())

  useEffect(() => {
    if (started.current) return
    started.current = true
    engine.startSession(now()).then(
      (opened) => {
        setSession({ id: opened.sessionId, steps: opened.steps, nudgeHint: opened.nudgeHint })
        setIndex(opened.index)
      },
      () => setFailed(true),
    )
  }, [engine, now])

  if (failed) {
    return (
      <main className="screen">
        <section className="card stack">
          <h2>Impossible de préparer la session</h2>
          <p className="muted">Ta progression n’est pas perdue. Réessaie dans un instant.</p>
          <button type="button" className="btn btn-primary" onClick={onPause}>
            Retour à l’accueil
          </button>
        </section>
      </main>
    )
  }

  if (session === null) {
    return (
      <main className="screen">
        <p className="muted">Préparation de la session…</p>
      </main>
    )
  }

  const track = <T,>(work: Promise<T>): Promise<T> => {
    pending.current = work.catch(() => {})
    return work
  }

  /** Termine la session une seule fois ; en cas d'échec, retour à l'accueil (elle sera close plus tard). */
  const finish = async () => {
    if (finishing.current) return
    finishing.current = true
    try {
      onFinish(await engine.finishSession(session.id, now()))
    } catch {
      onPause()
    }
  }

  /** « Quitter » : attend la fin de l'enregistrement en cours, puis revient à l'accueil. */
  const quit = async () => {
    await pending.current
    onPause()
  }

  /** Mémorise la suite de la session : après une interruption, on reprendra à l'étape suivante. */
  const record = async (steps: SessionStep[]) => {
    nextSteps.current = steps
    await engine.saveProgress(session.id, steps, index + 1).catch(() => {})
  }

  /** Passe à l'étape suivante une fois l'étape courante enregistrée. Empêche les doubles clics. */
  const moveOn = async () => {
    if (busy.current || finishing.current) return
    busy.current = true
    try {
      await pending.current
      const steps = nextSteps.current ?? session.steps
      nextSteps.current = null
      if (index + 1 >= steps.length) {
        await finish()
      } else {
        setSession({ ...session, steps })
        setIndex(index + 1)
      }
    } finally {
      busy.current = false
    }
  }

  if (session.steps.length === 0) {
    return (
      <main className="screen">
        <section className="card stack">
          <h2>Rien à faire pour l’instant</h2>
          <p className="muted">Tout est à jour. Reviens demain !</p>
          <button type="button" className="btn btn-primary" onClick={() => void quit()}>
            Retour
          </button>
        </section>
      </main>
    )
  }

  const step = session.steps[index]
  const item = engine.content.itemsById.get(step.itemId)!
  const total = session.steps.length

  const onDiscovered = () => {
    if (busy.current) return
    track(
      (async () => {
        await engine.discover(step.itemId, now())
        await record(session.steps)
      })(),
    )
    void moveOn()
  }

  const onCheck = (exercise: CardExercise) => (result: ExerciseResult) =>
    track(
      (async () => {
        const rating = await engine.answer(
          { sessionId: session.id, itemId: step.itemId, exercise, ...result, input: 'keyboard' },
          now(),
        )
        let steps = session.steps
        if (rating === 1 && step.kind === 'exercise' && !reinserted.current.has(step.itemId)) {
          reinserted.current.add(step.itemId)
          steps = reinsertLater(steps, index, step)
        }
        await record(steps)
        return rating
      })(),
    )

  const exercise: CardExercise = step.kind === 'exercise' && step.exercise === 'cloze' && item.cloze?.length ? 'cloze' : 'word'

  return (
    <main className="screen">
      <div className="session-top">
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
          <div style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => void quit()}>
          Quitter
        </button>
      </div>
      {step.kind === 'discover' ? (
        <DiscoverCard key={index} item={item} onDone={onDiscovered} />
      ) : (
        <ExerciseCard
          key={index}
          item={item}
          exercise={exercise}
          onCheck={onCheck(exercise)}
          onNext={() => void moveOn()}
          nudgeHintAfterMs={session.nudgeHint ? NUDGE_MS : undefined}
        />
      )}
    </main>
  )
}
```

Remplacer le contenu de `src/ui/screens/Home.tsx` par :

```tsx
import type { HomeStats } from '../../app/engine'
import type { Stage } from '../../content/types'

interface Props {
  stage: Stage
  stats: HomeStats | null
  /** La lecture de la progression a échoué. */
  failed: boolean
  onRetry: () => void
  onStart: () => void
  onSettings: () => void
  updateAvailable: boolean
  onUpdate: () => void
  /** Faux si la progression n'est gardée qu'en mémoire (IndexedDB indisponible). */
  persistent: boolean
}

const days = (n: number) => `${n} jour${n > 1 ? 's' : ''}`

export function Home({ stage, stats, failed, onRetry, onStart, onSettings, updateAvailable, onUpdate, persistent }: Props) {
  return (
    <main className="screen">
      <header className="home-top">
        <div>
          <span className="eyebrow">Dímelo</span>
          <h1>¡Hola!</h1>
          <p className="muted">{stats ? `Ta session du jour : environ ${stats.targetMin} minutes.` : 'Chargement de ta progression…'}</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onSettings}>
          Réglages
        </button>
      </header>

      {!persistent && (
        <div className="banner banner-warn" role="alert">
          Stockage indisponible sur ce navigateur : ta progression ne sera pas conservée à la fermeture.
        </div>
      )}

      {failed && (
        <div className="banner banner-warn" role="alert">
          <span>Impossible de lire ta progression.</span>
          <button type="button" className="btn" onClick={onRetry}>
            Réessayer
          </button>
        </div>
      )}

      {updateAvailable && (
        <div className="banner" role="status">
          <span>Une nouvelle version est disponible.</span>
          <button type="button" className="btn" onClick={onUpdate}>
            Mettre à jour
          </button>
        </div>
      )}

      {stats?.backupDue && (
        <div className="banner" role="status">
          <span>Pense à sauvegarder ta progression.</span>
          <button type="button" className="btn" onClick={onSettings}>
            Sauvegarder
          </button>
        </div>
      )}

      <section className="postcard">
        <span className="eyebrow">Étape {stage.order}</span>
        <h2>
          {stage.city} — {stage.title}
        </h2>
        <p>{stage.theme}</p>
      </section>

      <section className="stats" aria-label="Statistiques">
        <div className="stat">
          <strong>{stats ? stats.due : '…'}</strong>
          <span>à réviser</span>
        </div>
        <div className="stat">
          <strong>{stats ? stats.introduced : '…'}</strong>
          <span>mots vus</span>
        </div>
        <div className="stat">
          <strong>{stats ? stats.mastered : '…'}</strong>
          <span>maîtrisés</span>
        </div>
      </section>

      {stats !== null && stats.streak > 0 && <p className="streak">Série : {days(stats.streak)} d’affilée</p>}

      <button type="button" className="btn btn-primary btn-block" onClick={onStart} disabled={stats === null}>
        {stats?.resumable ? 'Reprendre la session' : 'Commencer la session'}
      </button>
    </main>
  )
}
```

Remplacer le contenu de `src/ui/App.tsx` par :

```tsx
import { useEffect, useState } from 'react'
import type { Engine, HomeStats, SessionSummary } from '../app/engine'
import { DoneScreen } from './screens/DoneScreen'
import { Home } from './screens/Home'
import { SessionScreen } from './screens/SessionScreen'
import { SettingsScreen } from './screens/SettingsScreen'

type Screen = { name: 'home' } | { name: 'session' } | { name: 'done'; summary: SessionSummary } | { name: 'settings' }

interface Props {
  engine: Engine
  /** Faux si IndexedDB est indisponible et que la progression n'est gardée qu'en mémoire. */
  persistent?: boolean
  updateAvailable?: boolean
  onUpdate?: () => void
}

export function App({ engine, persistent = true, updateAvailable = false, onUpdate = () => {} }: Props) {
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [stats, setStats] = useState<HomeStats | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (screen.name !== 'home') return
    let active = true
    setStats(null)
    setFailed(false)
    engine.homeStats(new Date()).then(
      (value) => {
        if (active) setStats(value)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [engine, screen.name, attempt])

  const home = () => setScreen({ name: 'home' })

  if (screen.name === 'session') {
    return <SessionScreen engine={engine} onFinish={(summary) => setScreen({ name: 'done', summary })} onPause={home} />
  }
  if (screen.name === 'done') {
    return <DoneScreen summary={screen.summary} onHome={home} />
  }
  if (screen.name === 'settings') {
    return <SettingsScreen engine={engine} onBack={home} />
  }
  return (
    <Home
      stage={engine.content.stages[0]}
      stats={stats}
      failed={failed}
      onRetry={() => setAttempt(attempt + 1)}
      onStart={() => setScreen({ name: 'session' })}
      onSettings={() => setScreen({ name: 'settings' })}
      updateAvailable={updateAvailable}
      onUpdate={onUpdate}
      persistent={persistent}
    />
  )
}
```

Ajouter à la fin de `src/ui/theme.css` :

```css

/* Session : retours selon la note, indice mis en avant ; accueil : série */
:root {
  --warn: #7a4f00;
  --warn-soft: #fff3d6;
}

.feedback.warn {
  background: var(--warn-soft);
  color: var(--warn);
}

.feedback.pending {
  background: var(--paper-deep);
}

.btn-nudge {
  border-color: var(--ochre);
  background: var(--warn-soft);
  color: var(--warn);
  font-weight: 600;
}

.streak {
  margin: 0;
  text-align: center;
  font-weight: 600;
  color: var(--terracotta-deep);
}
```

- [ ] **Étape 5 : écrire le démarrage avec repli en mémoire**

Remplacer le contenu de `src/app/bootstrap.ts` par :

```ts
import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { openStorage } from '../storage/open'
import { createRepo } from '../storage/repo'
import { createEngine, type Engine } from './engine'

export interface AppStart {
  engine: Engine
  /** Faux si la progression n'est gardée qu'en mémoire (IndexedDB indisponible). */
  persistent: boolean
}

export async function createAppEngine(): Promise<AppStart> {
  // Demande un stockage persistant (absent de jsdom et de certains navigateurs).
  void navigator.storage?.persist?.().catch(() => false)
  const srs = await createSrs()
  const { db, persistent } = await openStorage(
    () => openDb(),
    async () => {
      // Chargé seulement en cas de besoin : une implémentation d'IndexedDB en mémoire.
      const { indexedDB, IDBKeyRange } = await import('fake-indexeddb')
      return openDb('dimelo-memoire', { indexedDB, IDBKeyRange })
    },
  )
  return { engine: createEngine({ content: loadContent(), repo: createRepo(db), srs }), persistent }
}
```

Remplacer le contenu de `src/main.tsx` par :

```tsx
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createAppEngine, type AppStart } from './app/bootstrap'
import { applyUpdate, onUpdateAvailable } from './pwa'
import { App } from './ui/App'
import './ui/theme.css'

function Root() {
  const [start, setStart] = useState<AppStart | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [updateAvailable, setUpdateAvailable] = useState(false)

  useEffect(() => {
    createAppEngine().then(setStart, (reason: unknown) => setError(String(reason)))
  }, [])
  useEffect(() => onUpdateAvailable(setUpdateAvailable), [])

  if (error) {
    return (
      <main className="screen">
        <p>Impossible de démarrer l’application : {error}</p>
      </main>
    )
  }
  if (!start) {
    return (
      <main className="screen">
        <p className="muted">Chargement…</p>
      </main>
    )
  }
  return <App engine={start.engine} persistent={start.persistent} updateAvailable={updateAvailable} onUpdate={applyUpdate} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
```

- [ ] **Étape 6 : vérifier**

Run : `npx vitest run src/content src/ui` → tous les tests passent (fill 3, carte 13, réglages 3, application 6, plus les tests de contenu). Puis :
- `npm test` → 151 passed, sortie sans avertissement ;
- lancer `npm test` deux fois de plus : les tests d'interface ne doivent pas échouer de temps en temps ;
- `npm run typecheck` sans erreur ;
- `npm run build` réussi. Le paquet `fake-indexeddb` doit apparaître comme un fichier JavaScript séparé (`dist/assets/esm-*.js`, environ 56 kB), chargé seulement en cas de repli.

- [ ] **Étape 7 : vérification manuelle en vue téléphone**

Lancer `npm run preview -- --port 4317 --strictPort`, ouvrir `http://localhost:4317` en largeur 375 px, puis vérifier :
1. Accueil : bouton « Réglages » en haut à droite, « Commencer la session ».
2. Session : 4 découvertes (rampe). Au premier rappel, sans rien taper, le bouton « Besoin d'un indice ? » apparaît après 5 s.
3. Taper la réponse, Entrée : un message selon la note ; Entrée de nouveau passe à l'étape suivante.
4. « Quitter » : l'accueil propose « Reprendre la session ». Recharger la page : le bouton est toujours là. « Reprendre » repart à l'étape suivante.
5. Réglages : choisir 15 min, revenir : « environ 15 minutes ».

Arrêter ensuite le serveur. L'enregistrement du service worker peut échouer dans certains navigateurs intégrés ; c'est déjà le cas avec M1 et cela ne concerne pas cette tâche.

- [ ] **Étape 8 : fichiers de suivi**

Dans `A_FAIRE.md`, ligne « Exécuter le plan du jalon M2 », remplacer la fin par `: tâches 1 à 9 faites ; reste la tâche 10 (spec, fusion, mise en ligne)`.

Dans la section « Dette technique relevée en M1 », remplacer la ligne **ui** par :

```markdown
- **ui** : role et aria-label des éléments décoratifs ; la barre de progression recule après une réinsertion ; « Quitter » est sans effet visible pendant un enregistrement très lent
```

et la ligne **engine** par :

```markdown
- **engine** : `answer()` sans transaction ; `homeStats` compte les items retirés du contenu ; tests manquants (≥ 10 échantillons, `mastered` > 0, item inconnu, plafond du palier)
```

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : interface de session et accueil

- Carte d'exercice : le message suit la note attribuée (« ¡Perfecto! », « ¡Correcto! », « Juste, mais à revoir » avec la raison, « Pas tout à fait… ») ; indice mis en avant après 5 s en rampe et en session allégée ; le bouton Indice garde le clavier ouvert.
- Session : progression enregistrée à chaque étape, « Quitter » met en pause, reprise le même jour ; plus d'écran bloqué en cas d'erreur.
- Accueil : « Reprendre la session », série de jours, rappel de sauvegarde, accès aux réglages, bandeau si le stockage est indisponible (repli en mémoire).
- Exemples : majuscule en début de phrase (« ¡Hola! Me llamo Ana. »).

---
```

- [ ] **Étape 9 : commit**

```bash
git add src/content/fill.ts src/content/fill.test.ts src/ui src/app/bootstrap.ts src/main.tsx A_FAIRE.md JOURNAL.md
git commit -m "M2 : interface de session, pause et reprise, accueil et démarrage

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Tâche 10 : spec, suivi, fusion et mise en ligne

**Files :**
- Modify : `docs/superpowers/specs/2026-11-29-app-espagnol-design.md`, `A_FAIRE.md`, `JOURNAL.md`

- [ ] **Étape 1 : reporter les écarts dans la spec**

Dans `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` :

1. § 3, remplacer la ligne qui commence par `**Interruption**` par :

```markdown
**Interruption** : chaque réponse est enregistrée immédiatement. « Quitter » met la session en pause : l'accueil propose de la reprendre là où elle s'est arrêtée si on revient le même jour ; sinon elle est close telle quelle. Le bilan s'affiche en fin de session.
```

2. § 5.3, à la fin de l'étape 4 (`… jusqu'à 15 % du budget.`), ajouter : ` Un tag n'est jugé qu'à partir de 10 réponses, et ces items ne sont ajoutés que si aucune révision due n'est reportée.`

3. § 5.3, à la fin de l'étape 7 (`… pour préserver le défi.`), ajouter : ` Cette règle arrive avec les défis (M5) ; d'ici là, le budget est la durée cible moins les 30 s du bilan.`

4. § 5.5, ajouter une dernière puce : `- si la session précédente est sous 70 %, la session allégée (§ 5.6) s'applique aussi pendant la rampe : 2 nouveautés.`

5. § 9, dans `interface SessionLog`, remplacer la ligne `planned: number; done: number; success: number; reviewSuccess: number; newCount: number;` par :

```ts
                       planned: number; done: number; success: number; reviewSuccess: number; newCount: number;
                       ramp?: boolean; reviewCount?: number;        // rampe, nombre de révisions
                       steps?: SessionStep[]; index?: number;       // reprise le même jour (§ 3)
```

6. § 12, remplacer la ligne `- **Stockage** : …` par : `- **Stockage** : écriture après chaque réponse et à chaque étape. Si IndexedDB est indisponible (navigation privée), l'app se replie sur une base en mémoire et un bandeau prévient que la progression ne sera pas conservée.`

7. § 15, à la fin de la ligne M2, ajouter : ` Le bilan indique le temps d'exercice, pas le temps écoulé (une session peut être mise en pause).`

- [ ] **Étape 2 : fichiers de suivi**

Dans `A_FAIRE.md` :
- remplacer la ligne « Exécuter le plan du jalon M2 … » par `- [ ] Vérifier M2 sur Chrome Android après la mise en ligne : session en rampe, indice mis en avant, pause et reprise (y compris après fermeture de l'app), réglages, téléchargement puis import d'une sauvegarde` ;
- cocher la ligne M2 (`- [x] **M2 — Adaptatif complet**…`) et remplacer ses 4 sous-points par un seul : `  - Reporté en M5 : retrait des derniers exercices quand la session dépasse l'estimation de plus de 20 % (sert à préserver le défi)`.

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M2 : spec à jour et fusion

- Spec : « Quitter » met en pause, conditions des points faibles, rampe et allègement, budget sans défi, champs de reprise de `SessionLog`, repli en mémoire, temps d'exercice du bilan.
- Branche `m2-adaptatif` fusionnée dans `main`.

---
```

- [ ] **Étape 3 : commit, fusion et vérification**

```bash
git add docs/superpowers/specs/2026-11-29-app-espagnol-design.md A_FAIRE.md JOURNAL.md
git commit -m "M2 : spec à jour et suivi

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git checkout main
git merge --no-ff m2-adaptatif -m "Fusion du jalon M2 (adaptatif complet)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
npm test && npm run typecheck && npm run build
```

Expected : 151 tests passent, le typage et le build réussissent sur `main`. Supprimer ensuite la branche : `git branch -d m2-adaptatif`.

- [ ] **Étape 4 : mise en ligne — DEMANDER L'ACCORD DE L'UTILISATEUR D'ABORD**

`git push` sur `main` redéploie https://kimblee17.github.io/dimelo/. Avec son accord :

```bash
git push
gh run watch -R Kimblee17/dimelo --exit-status
```

Expected : le workflow « Déploiement GitHub Pages » réussit. La page, `manifest.webmanifest` et `sw.js` répondent 200 sous `/dimelo/`. L'utilisateur fait ensuite la vérification Android listée dans `A_FAIRE.md`.
