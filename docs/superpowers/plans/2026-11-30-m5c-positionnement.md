# M5c — Test de positionnement et jauge : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** proposer au premier lancement (et depuis les réglages) un test de positionnement qui range les mots déjà connus et valide les étapes maîtrisées, introduire les autres items des étapes validées en rappel direct, et afficher sur l'accueil la jauge de niveau A1/A2.

**Architecture :** un module pur `placement/` tire les questions, détecte les items déjà connus, décide de l'arrêt anticipé et des étapes validées ; `progression/level.ts` calcule la jauge. Le composeur sait introduire une nouveauté en rappel direct, et la transformer en découverte normale si elle est ratée. La base passe en version 5 (table `placementLogs`), sauvegardée avec le reste. Le moteur prépare le test, l'applique (états au palier 2, étapes validées, journal) et fournit à l'accueil l'offre du test et la jauge. L'interface ajoute l'écran du test, qui réutilise la carte d'exercice.

**Tech Stack :** inchangée (Vite 8.3.8, React 19.3.1, TypeScript 6.0.3, Dexie 4.4.7, ts-fsrs 6.0.0, Vitest 5.1.0, Testing Library). Aucune nouvelle dépendance.

**Spec de référence :** `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` : test de positionnement au § 5.4, jauge au § 5.7, composeur au § 5.3 (étape 3, rappel direct), modèle de données au § 9, jalon M5 au § 15. **Point de départ :** `main` après M5b (352 tests).

## Global Constraints

- Node ≥ 24 ; versions exactes des dépendances, sans `^`. Aucune dépendance ajoutée.
- Langue : interface, documentation et messages de commit **en français**. Contenu pédagogique : **espagnol d'Espagne**.
- Les modules `checker`, `srs`, `ladder`, `session`, `challenges`, `journey`, `placement`, `progression` sont **purs** : ni React, ni Dexie, ni navigateur.
- `CONTEXTE.md` ne doit **jamais** être modifié.
- **Chaque commit** ajoute une entrée datée en tête de `JOURNAL.md` (sous le premier `---`, suivie d'un `---`) et met à jour `A_FAIRE.md`.
- `sources/` n'est jamais commité.
- Chaque message de commit se termine par la ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Interface pensée pour le téléphone : largeur utile maximale de 560 px, cibles tactiles d'au moins 44 px. Pas d'emoji ni d'animation clignotante.
- Shell : Git Bash. Répertoire de travail : la racine du dépôt.
- Branche de travail : `m5c-positionnement`, créée à la tâche 1. Elle est fusionnée dans `main` après la revue finale, par le contrôleur. **Ne jamais pousser** : un envoi sur `main` redéploie le site public.
- Dates : dans les entrées de `JOURNAL.md`, remplacer `AAAA-MM-JJ` par la date du jour d'exécution.
- Écrire les fichiers avec les outils d'écriture ou d'édition de fichiers, pas avec des heredocs Bash : les apostrophes typographiques (’) cassent les heredocs dans ce shell. Message de commit : `git commit -F <fichier>` (fichier hors du dépôt, ou supprimé ensuite).
- Les diffs du plan sont unifiés, 3 lignes de contexte, fins de ligne LF ; les fichiers du dépôt peuvent être en CRLF : appliquer chaque bloc à la main (outil d'édition), à l'endroit indiqué. Les fichiers donnés en entier s'écrivent tels quels.

## Structure des fichiers

```
src/placement/placement.ts (+ test)     tirage, items connus, arrêt anticipé, étapes validées (tâche 1)
src/progression/level.ts (+ test)       jauge A1/A2 (tâche 1)
src/session/compose.ts (+ test)         rappel direct ; rappel direct raté → découverte (tâche 1)
src/storage/db.ts, repo.ts, backup.ts (+ tests)  base v5 : journal des tests, sauvegarde (tâche 2)
src/app/engine.ts (+ test)              préparer, appliquer et refuser le test ; offre et jauge de l'accueil ; rappel direct (tâche 3)
src/ui/screens/PlacementScreen.tsx (+ placement.test.tsx)  écran du test (tâche 4)
src/ui/screens/Home.tsx, App.tsx, SettingsScreen.tsx, SessionScreen.tsx, theme.css  offre, jauge, réglages, rappel direct raté (tâche 4)
docs/…/2026-11-29-app-espagnol-design.md  spec à jour (tâche 5)
```

## Choix de conception (reportés dans la spec à la tâche 5)

- **Offre** : une carte de l'accueil « Tu connais déjà un peu d’espagnol ? » (« Faire le test » / « Non merci, je commence à Madrid »), affichée tant que rien n'est introduit, qu'aucune session n'est terminée et qu'aucun test n'a été journalisé. Un refus est journalisé comme un test vide. Le test reste accessible depuis les réglages (« Refaire le test »), sur les items pas encore introduits. Quitter un test en cours n'enregistre rien.
- **Questions** : par étape qui a du contenu, dans l'ordre du voyage, 5 mots ou expressions tirés au hasard (exercice « mot ») et 1 conjugaison d'un verbe de l'étape au dernier temps introduit par elle ou avant elle, à une personne tirée au hasard ; moins s'il reste moins d'items à tester ; une étape sans rien à tester est sautée. Chaque question se joue sur la carte d'exercice (voix comprise), sans chrono visible.
- **Déjà connu** : juste (accents et fautes compris), sans indice, en moins de 1,5 × la durée par défaut de l'exercice. L'item entre au palier 2 (1 pour une conjugaison) avec une première révision *Good*.
- **Arrêt anticipé** après 2 étapes consécutives à 2/6 ou moins (en proportion). **Étape validée** à 5/6 ou plus si toutes les précédentes le sont aussi ou étaient déjà réussies ; elle est enregistrée `validatedByPlacement` et compte comme réussie pour le voyage (et la scène express).
- **Rappel direct** : les nouveautés des étapes validées par le test sont demandées tout de suite (un seul exercice, sans fiche ni rappels, coût d'un exercice dans le budget). Ratée, la fiche de découverte s'affiche juste après, puis deux rappels espacés, toujours avant le défi.
- **Jauge** : « A1 : x % · A2 : y % », une barre par niveau sous les statistiques de l'accueil ; x et y sont la part des items de ce niveau maîtrisés, sur tout le contenu ; « atteint » quand 80 % sont maîtrisés et que les étapes 1 à 5 (A1) ou 6 à 10 (A2) sont réussies.

---

### Tâche 1 : règles du test de positionnement, jauge et rappel direct

**Files :**
- Create : `src/placement/placement.ts`, `src/placement/placement.test.ts`, `src/progression/level.ts`, `src/progression/level.test.ts`
- Modify : `src/session/compose.ts`, `src/session/compose.test.ts`, `JOURNAL.md`, `A_FAIRE.md`

**Interfaces :**
- Consumes : `Person`, `StageId`, `Level` (`src/content/types.ts`), `HintLevel`, `Outcome` (`src/shared/types.ts`).
- Produces :
  - `placement.ts` : `WORDS_PER_STAGE = 5`, `KNOWN_SLACK = 1.5`, `VALIDATE_SHARE = 5 / 6`, `STOP_SHARE = 2 / 6`, `STOP_AFTER = 2` ; `type PlacementExercise = 'word' | 'conjugation'` ; `interface PlacementQuestion { itemId; exercise; person? }` ; `interface PlacementStage { stageId; questions }` ; `interface PlacementCandidates { stageId; words: string[]; verbs: string[] }` ; `interface PlacementAnswer { itemId; exercise; outcome; hint; ms }` ; `interface PlacementResult { stagesTested; knownItemIds; validatedStages }` ; `buildPlacement(stages, random): PlacementStage[]` ; `isKnown(answer, defaultMs): boolean` ; `shouldStop(played, known): boolean` ; `placementResult(played, answers, order, done, defaultMs): PlacementResult`.
  - `level.ts` : `LEVEL_MASTERY = 0.8`, `LEVEL_STAGES`, `interface LevelItem { level; mastered }`, `interface LevelStage { order; done }`, `interface LevelGauge { ratio; reached }`, `levelGauge(items, stages): Record<Level, LevelGauge>`.
  - `compose.ts` : étape d'exercice avec `direct?: boolean` ; `ComposeInput.directItemIds?: ReadonlySet<string>` ; `expandFailedDirect<S extends SessionStep>(steps: S[], currentIndex: number, step: ExerciseStep): (S | CoreStep)[]`.

- [ ] **Étape 1 : créer la branche**

Run : `git checkout -b m5c-positionnement`

- [ ] **Étape 2 : écrire les tests**

`src/placement/placement.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import {
  buildPlacement,
  isKnown,
  placementResult,
  shouldStop,
  type PlacementAnswer,
  type PlacementStage,
} from './placement'

const defaultMs = (exercise: 'word' | 'conjugation') => (exercise === 'word' ? 8000 : 7000)
const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`)
let seed = 0.37
const random = () => (seed = (seed * 9301 + 0.49297) % 1)

/** Une étape de 6 questions (5 mots + 1 conjugaison). */
function stage(stageId: string): PlacementStage {
  return {
    stageId,
    questions: [...ids(`${stageId}:w`, 5).map((itemId) => ({ itemId, exercise: 'word' as const })), { itemId: `${stageId}:v`, exercise: 'conjugation', person: 0 }],
  }
}

/** Réponses : les `right` premières questions justes et rapides, les autres fausses. */
function answersFor(s: PlacementStage, right: number): PlacementAnswer[] {
  return s.questions.map((q, i) => ({ itemId: q.itemId, exercise: q.exercise, outcome: i < right ? 'exact' : 'wrong', hint: 0, ms: 3000 }))
}

const known = (answers: PlacementAnswer[]) => new Set(answers.filter((a) => isKnown(a, defaultMs)).map((a) => a.itemId))

describe('buildPlacement', () => {
  it('5 mots tirés au hasard et 1 conjugaison par étape, dans l’ordre ; une étape sans rien à tester est sautée', () => {
    const plan = buildPlacement(
      [
        { stageId: 'madrid', words: ids('m', 20), verbs: ['vm1', 'vm2'] },
        { stageId: 'toledo', words: [], verbs: [] },
        { stageId: 'valencia', words: ids('v', 3), verbs: [] },
      ],
      random,
    )
    expect(plan.map((s) => s.stageId)).toEqual(['madrid', 'valencia'])
    const [madrid, valencia] = plan
    expect(madrid.questions.filter((q) => q.exercise === 'word')).toHaveLength(5)
    expect(new Set(madrid.questions.map((q) => q.itemId)).size).toBe(6)
    const verb = madrid.questions.at(-1)!
    expect(verb.exercise).toBe('conjugation')
    expect(['vm1', 'vm2']).toContain(verb.itemId)
    expect(verb.person).toBeGreaterThanOrEqual(0)
    expect(valencia.questions.map((q) => q.itemId).sort()).toEqual(['v0', 'v1', 'v2'])
  })
})

describe('isKnown', () => {
  const answer = (overrides: Partial<PlacementAnswer>): PlacementAnswer => ({ itemId: 'x', exercise: 'word', outcome: 'exact', hint: 0, ms: 5000, ...overrides })

  it('juste en moins de 1,5 × la durée par défaut, sans indice', () => {
    expect(isKnown(answer({}), defaultMs)).toBe(true)
    expect(isKnown(answer({ outcome: 'accent' }), defaultMs)).toBe(true)
    expect(isKnown(answer({ ms: 11_999 }), defaultMs)).toBe(true)
    expect(isKnown(answer({ ms: 12_000 }), defaultMs)).toBe(false)
    expect(isKnown(answer({ exercise: 'conjugation', ms: 10_500 }), defaultMs)).toBe(false)
    expect(isKnown(answer({ hint: 1 }), defaultMs)).toBe(false)
    expect(isKnown(answer({ outcome: 'wrong' }), defaultMs)).toBe(false)
    expect(isKnown(answer({ outcome: 'skipped' }), defaultMs)).toBe(false)
  })
})

describe('shouldStop', () => {
  it('s’arrête après 2 étapes consécutives à 2/6 ou moins', () => {
    const [a, b, c] = [stage('a'), stage('b'), stage('c')]
    expect(shouldStop([a], known(answersFor(a, 0)))).toBe(false)
    expect(shouldStop([a, b], known([...answersFor(a, 2), ...answersFor(b, 1)]))).toBe(true)
    expect(shouldStop([a, b], known([...answersFor(a, 3), ...answersFor(b, 0)]))).toBe(false)
    expect(shouldStop([a, b, c], known([...answersFor(a, 0), ...answersFor(b, 6), ...answersFor(c, 0)]))).toBe(false)
  })
})

describe('placementResult', () => {
  const order = ['madrid', 'toledo', 'valencia']

  it('valide les étapes à 5/6 ou plus tant que toutes les précédentes le sont ; garde les items connus', () => {
    const played = order.map(stage)
    const answers = [...answersFor(played[0], 6), ...answersFor(played[1], 5), ...answersFor(played[2], 6)]
    const result = placementResult(played, answers, order, new Set(), defaultMs)
    expect(result.validatedStages).toEqual(['madrid', 'toledo', 'valencia'])
    expect(result.stagesTested).toEqual(order)
    expect(result.knownItemIds).toHaveLength(17)
  })

  it('une étape sous 5/6 interrompt la chaîne', () => {
    const played = order.map(stage)
    const answers = [...answersFor(played[0], 6), ...answersFor(played[1], 4), ...answersFor(played[2], 6)]
    expect(placementResult(played, answers, order, new Set(), defaultMs).validatedStages).toEqual(['madrid'])
  })

  it('une étape déjà réussie compte comme validée pour la suite, sans être revalidée', () => {
    const played = [stage('toledo')]
    const result = placementResult(played, answersFor(played[0], 6), order, new Set(['madrid']), defaultMs)
    expect(result.validatedStages).toEqual(['toledo'])
  })

  it('les étapes non jouées (test arrêté) ne sont pas validées ; un test refusé ne valide rien', () => {
    const played = [stage('madrid')]
    expect(placementResult(played, answersFor(played[0], 6), order, new Set(), defaultMs).validatedStages).toEqual(['madrid'])
    expect(placementResult([], [], order, new Set(), defaultMs)).toEqual({ stagesTested: [], knownItemIds: [], validatedStages: [] })
  })
})
```

`src/progression/level.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { levelGauge } from './level'

const items = (level: 'A1' | 'A2', mastered: number, total: number) =>
  Array.from({ length: total }, (_, i) => ({ level, mastered: i < mastered }))
const stages = (doneUpTo: number) => Array.from({ length: 10 }, (_, i) => ({ order: i + 1, done: i + 1 <= doneUpTo }))

describe('levelGauge', () => {
  it('part des items maîtrisés par niveau, 0 sans item', () => {
    const gauge = levelGauge([...items('A1', 3, 10), ...items('A2', 1, 4)], stages(0))
    expect(gauge.A1.ratio).toBeCloseTo(0.3)
    expect(gauge.A2.ratio).toBeCloseTo(0.25)
    expect(levelGauge([], stages(0)).A1).toEqual({ ratio: 0, reached: false })
  })

  it('niveau atteint : 80 % maîtrisés et scènes des étapes correspondantes réussies', () => {
    expect(levelGauge(items('A1', 8, 10), stages(5)).A1.reached).toBe(true)
    expect(levelGauge(items('A1', 7, 10), stages(5)).A1.reached).toBe(false)
    expect(levelGauge(items('A1', 10, 10), stages(4)).A1.reached).toBe(false)
    expect(levelGauge(items('A2', 10, 10), stages(9)).A2.reached).toBe(false)
    expect(levelGauge(items('A2', 10, 10), stages(10)).A2.reached).toBe(true)
  })
})
```

Dans `src/session/compose.test.ts` :

```diff
@@ -4,6 +4,7 @@ import type { ExerciseType } from '../shared/types'
 import {
   budgetFor,
   composeSession,
+  expandFailedDirect,
   NEW_ITEM_GAP,
   reinsertLater,
   type ComposeInput,
@@ -199,3 +200,41 @@ describe('composeSession — rappels de conjugaison', () => {
     expect(steps.filter((s) => s.kind === 'exercise' && s.itemId === 'w1').every((s) => s.kind === 'exercise' && s.exercise === 'word')).toBe(true)
   })
 })
+
+describe('composeSession — rappel direct (test de positionnement)', () => {
+  it('une nouveauté d’une étape validée est demandée tout de suite, sans découverte ni rappels', () => {
+    const { steps, newCount } = composeSession(input({ newItemIds: ['direct', 'normal'], directItemIds: new Set(['direct']) }))
+    expect(newCount).toBe(2)
+    expect(steps.filter((s) => s.kind === 'exercise' && s.itemId === 'direct')).toEqual([
+      { kind: 'exercise', itemId: 'direct', exercise: 'word', isNew: true, direct: true },
+    ])
+    expect(steps.some((s) => s.kind === 'discover' && s.itemId === 'direct')).toBe(false)
+    expect(positionsOf(steps, 'normal')).toHaveLength(3)
+  })
+
+  it('un rappel direct coûte un seul exercice dans le budget', () => {
+    const many = ids('n', 6)
+    const budgetMs = 4 * DEFAULT_MS.word
+    expect(composeSession(input({ budgetMs, newItemIds: many })).newCount).toBe(1)
+    expect(composeSession(input({ budgetMs, newItemIds: many, directItemIds: new Set(many) })).newCount).toBe(4)
+  })
+})
+
+describe('expandFailedDirect', () => {
+  const direct = { kind: 'exercise' as const, itemId: 'x', exercise: 'word' as const, isNew: true, direct: true }
+  const others: SessionStep[] = ids('s', 10).map((id) => ({ kind: 'exercise', itemId: id, exercise: 'word', isNew: false }))
+  const names = (steps: SessionStep[]) => steps.map((s) => (s.kind === 'challenge' ? 'défi' : s.kind === 'discover' ? `fiche:${s.itemId}` : s.itemId))
+
+  it('rappel direct raté : la fiche juste après, puis deux rappels espacés', () => {
+    const steps = [direct, ...others]
+    const expanded = expandFailedDirect(steps, 0, direct)
+    expect(names(expanded).slice(0, 11)).toEqual(['x', 'fiche:x', 's0', 's1', 's2', 'x', 's3', 's4', 's5', 'x', 's6'])
+    expect(expanded.filter((s) => s.kind === 'exercise' && s.itemId === 'x' && !s.direct)).toHaveLength(2)
+  })
+
+  it('les rappels restent avant le défi, même rapprochés', () => {
+    const challenge: SessionStep = { kind: 'challenge', challenge: { kind: 'conjugation', forms: [] } }
+    const steps: SessionStep[] = [others[0], direct, others[1], challenge]
+    expect(names(expandFailedDirect(steps, 1, direct))).toEqual(['s0', 'x', 'fiche:x', 's1', 'x', 'x', 'défi'])
+  })
+})
```

- [ ] **Étape 3 : vérifier qu'ils échouent**

Run : `npx vitest run src/placement src/progression src/session`
Expected : FAIL (`./placement` et `./level` introuvables ; `expandFailedDirect` n'existe pas ; le rappel direct n'est pas composé).

- [ ] **Étape 4 : écrire les modules**

`src/placement/placement.ts` :

```ts
import type { Person, StageId } from '../content/types'
import type { HintLevel, Outcome } from '../shared/types'

/** Items tirés par étape, en traduction de mot (spec § 5.4). */
export const WORDS_PER_STAGE = 5
/** Un item est « déjà connu » s'il est juste en moins de 1,5 × la durée par défaut de son exercice. */
export const KNOWN_SLACK = 1.5
/** Part des questions d'une étape à réussir pour la valider (5 sur 6). */
export const VALIDATE_SHARE = 5 / 6
/** Part sous laquelle (ou à laquelle) une étape compte comme ratée pour l'arrêt anticipé (2 sur 6). */
export const STOP_SHARE = 2 / 6
/** Nombre d'étapes ratées d'affilée qui arrêtent le test. */
export const STOP_AFTER = 2

export type PlacementExercise = 'word' | 'conjugation'

export interface PlacementQuestion {
  itemId: string
  exercise: PlacementExercise
  /** Conjugaison : personne demandée. */
  person?: Person
}

export interface PlacementStage {
  stageId: StageId
  questions: PlacementQuestion[]
}

/** Ce que le test sait d'une étape avant de commencer. */
export interface PlacementCandidates {
  stageId: StageId
  /** Mots et expressions de l'étape pas encore introduits. */
  words: string[]
  /** Conjugaisons de l'étape, au temps de son point de grammaire, pas encore introduites. */
  verbs: string[]
}

export interface PlacementAnswer {
  itemId: string
  exercise: PlacementExercise
  outcome: Outcome
  hint: HintLevel
  ms: number
}

export interface PlacementResult {
  /** Étapes dont au moins une question a été posée, dans l'ordre du voyage. */
  stagesTested: StageId[]
  /** Items justes et rapides : ils entrent au palier 2 (spec § 5.4). */
  knownItemIds: string[]
  /** Étapes validées par le test : débloquées, scène non exigée. */
  validatedStages: StageId[]
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * Questions du test, étape par étape dans l'ordre du voyage : 5 mots tirés au hasard et
 * 1 conjugaison du point de grammaire (moins s'il en reste moins à tester). Une étape sans rien
 * à tester n'apparaît pas.
 */
export function buildPlacement(stages: PlacementCandidates[], random: () => number): PlacementStage[] {
  return stages.flatMap(({ stageId, words, verbs }) => {
    const questions: PlacementQuestion[] = shuffled(words, random)
      .slice(0, WORDS_PER_STAGE)
      .map((itemId) => ({ itemId, exercise: 'word' }))
    const [verb] = shuffled(verbs, random)
    if (verb !== undefined) questions.push({ itemId: verb, exercise: 'conjugation', person: Math.floor(random() * 6) as Person })
    return questions.length > 0 ? [{ stageId, questions }] : []
  })
}

/** Juste, sans indice et rapide : l'item est déjà connu. */
export function isKnown(answer: PlacementAnswer, defaultMs: (exercise: PlacementExercise) => number): boolean {
  const correct = answer.outcome !== 'wrong' && answer.outcome !== 'skipped'
  return correct && answer.hint === 0 && answer.ms < KNOWN_SLACK * defaultMs(answer.exercise)
}

/** Part des questions d'une étape réussies (déjà connues). */
const shareOf = (stage: PlacementStage, known: ReadonlySet<string>) =>
  stage.questions.filter((q) => known.has(q.itemId)).length / stage.questions.length

/**
 * Faut-il arrêter après les étapes déjà jouées ? Oui après 2 étapes consécutives à 2/6 ou moins
 * (spec § 5.4, arrêt anticipé).
 */
export function shouldStop(played: PlacementStage[], known: ReadonlySet<string>): boolean {
  const last = played.slice(-STOP_AFTER)
  return last.length === STOP_AFTER && last.every((stage) => shareOf(stage, known) <= STOP_SHARE)
}

/**
 * Résultat du test. Une étape est validée si elle est à 5/6 ou plus et que toutes les étapes
 * précédentes le sont aussi, ou étaient déjà réussies (`done`). Une étape sans question (déjà
 * entièrement introduite) ne compte que si elle était réussie.
 *
 * @param played étapes jouées, dans l'ordre (le test a pu s'arrêter avant la fin)
 * @param order toutes les étapes avec du contenu, dans l'ordre du voyage
 */
export function placementResult(
  played: PlacementStage[],
  answers: PlacementAnswer[],
  order: StageId[],
  done: ReadonlySet<StageId>,
  defaultMs: (exercise: PlacementExercise) => number,
): PlacementResult {
  const known = new Set(answers.filter((answer) => isKnown(answer, defaultMs)).map((answer) => answer.itemId))
  const byStage = new Map(played.map((stage) => [stage.stageId, stage]))
  const validatedStages: StageId[] = []
  for (const stageId of order) {
    if (done.has(stageId)) continue
    const stage = byStage.get(stageId)
    if (!stage || shareOf(stage, known) < VALIDATE_SHARE) break
    validatedStages.push(stageId)
  }
  return {
    stagesTested: played.map((stage) => stage.stageId),
    knownItemIds: [...known],
    validatedStages,
  }
}
```

`src/progression/level.ts` :

```ts
import type { Level } from '../content/types'

/** Part des items d'un niveau à maîtriser pour l'atteindre (spec § 5.7). */
export const LEVEL_MASTERY = 0.8
/** Étapes dont la scène doit être réussie pour chaque niveau (ordre dans le voyage). */
export const LEVEL_STAGES: Record<Level, [number, number]> = { A1: [1, 5], A2: [6, 10] }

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
  return { A1: gauge('A1'), A2: gauge('A2') }
}
```

Dans `src/session/compose.ts` :

```diff
@@ -28,7 +28,8 @@ export function budgetFor(targetMin: number, withChallenge = false): number {
 /** Étape du cœur de la session : découverte ou exercice. */
 export type CoreStep =
   | { kind: 'discover'; itemId: string }
-  | { kind: 'exercise'; itemId: string; exercise: ExerciseType; isNew: boolean; person?: Person }
+  /** `direct` : rappel direct d'un item d'une étape validée par le test, sans découverte (spec § 5.4). */
+  | { kind: 'exercise'; itemId: string; exercise: ExerciseType; isNew: boolean; person?: Person; direct?: boolean }
 
 /** Étape de session : celles du cœur, puis le défi, toujours en dernier (spec § 5.3, étape 6). */
 export type SessionStep = CoreStep | { kind: 'challenge'; challenge: PlannedChallenge }
@@ -52,6 +53,11 @@ export interface ComposeInput {
   newPerSession: number
   /** Exercice des rappels d'une nouveauté : « mot » par défaut, conjugaison pour un verbe. */
   recallExerciseOf?: (itemId: string) => ExerciseType
+  /**
+   * Nouveautés introduites en rappel direct (étapes validées par le test de positionnement) :
+   * un seul exercice, sans découverte ni rappels (spec § 5.4).
+   */
+  directItemIds?: ReadonlySet<string>
   /** Items des points faibles, même non dus, les moins stables d'abord (spec § 5.3, étape 4). */
   weakExtras?: ReviewCandidate[]
   durationOf: (exercise: ExerciseType) => number
@@ -77,6 +83,7 @@ const byDueDate = (a: ReviewCandidate, b: ReviewCandidate) => a.dueAt.getTime()
 export function composeSession(input: ComposeInput): ComposedSession {
   const { now, budgetMs, durationOf } = input
   const recallOf = input.recallExerciseOf ?? (() => 'word')
+  const direct = input.directItemIds ?? new Set<string>()
   const nowMs = now.getTime()
   const selected: ReviewCandidate[] = []
   const chosen = new Set<string>()
@@ -99,7 +106,7 @@ export function composeSession(input: ComposeInput): ComposedSession {
   const newIds: string[] = []
   if (dueIndex === due.length) {
     for (const id of input.newItemIds) {
-      const cost = DISCOVERY_COST * durationOf(recallOf(id))
+      const cost = (direct.has(id) ? 1 : DISCOVERY_COST) * durationOf(recallOf(id))
       if (newIds.length >= input.newPerSession || used + cost > budgetMs) break
       newIds.push(id)
       used += cost
@@ -122,7 +129,7 @@ export function composeSession(input: ComposeInput): ComposedSession {
     for (const review of soon) if (!tryAdd(review, budgetMs)) break
   }
 
-  const steps = orderSteps(selected, newIds, WARMUP_SHARE * budgetMs, durationOf, recallOf)
+  const steps = orderSteps(selected, newIds, WARMUP_SHARE * budgetMs, durationOf, recallOf, direct)
   return { steps, plannedMs: used, newCount: newIds.length, deferredReviews }
 }
 
@@ -148,6 +155,7 @@ function orderSteps(
   warmupMs: number,
   durationOf: (exercise: ExerciseType) => number,
   recallOf: (itemId: string) => ExerciseType,
+  direct: ReadonlySet<string>,
 ): CoreStep[] {
   const steps: CoreStep[] = []
   const queue = [...reviews]
@@ -180,8 +188,12 @@ function orderSteps(
       placeRecall(ready)
     } else if (fresh.length > 0 && (queue.length === 0 || position % 2 === 0)) {
       const itemId = fresh.shift()!
-      steps.push({ kind: 'discover', itemId })
-      pending.push({ itemId, exercise: recallOf(itemId), readyAt: position + NEW_ITEM_GAP + 1, left: 2 })
+      if (direct.has(itemId)) {
+        steps.push({ kind: 'exercise', itemId, exercise: recallOf(itemId), isNew: true, direct: true })
+      } else {
+        steps.push({ kind: 'discover', itemId })
+        pending.push({ itemId, exercise: recallOf(itemId), readyAt: position + NEW_ITEM_GAP + 1, left: 2 })
+      }
     } else if (queue.length > 0) {
       steps.push(reviewStep(takeNextReview(queue, steps)))
     } else {
@@ -196,6 +208,27 @@ function orderSteps(
 /** Réinsère un exercice raté quelques étapes plus loin (spec § 4, « Je ne sais pas »). */
 export const REINSERT_GAP = 4
 
+/**
+ * Rappel direct raté (spec § 5.4) : la fiche de découverte s'affiche juste après, puis l'item suit
+ * le parcours normal, deux rappels espacés d'au moins `NEW_ITEM_GAP` étapes, toujours avant le défi.
+ */
+export function expandFailedDirect<S extends SessionStep>(steps: S[], currentIndex: number, step: ExerciseStep): (S | CoreStep)[] {
+  const { direct: _direct, ...rest } = step
+  const recall: CoreStep = { ...rest, isNew: true }
+  const out: (S | CoreStep)[] = [...steps]
+  const end = () => {
+    const challengeAt = out.findIndex((s) => s.kind === 'challenge')
+    return challengeAt === -1 ? out.length : challengeAt
+  }
+  let at = currentIndex + 1
+  out.splice(at, 0, { kind: 'discover', itemId: step.itemId })
+  for (let i = 0; i < 2; i++) {
+    at = Math.min(at + NEW_ITEM_GAP + 1, end())
+    out.splice(at, 0, recall)
+  }
+  return out
+}
+
 export function reinsertLater<S extends SessionStep>(steps: S[], currentIndex: number, step: ExerciseStep): (S | ExerciseStep)[] {
   // Le défi reste en dernier (spec § 5.3, étape 6) : la reprise passe avant lui.
   const challengeAt = steps.findIndex((s) => s.kind === 'challenge')
```

- [ ] **Étape 5 : vérifier**

Run : `npx tsc -p tsconfig.json && npx vitest run`
Expected : aucune erreur de typage ; 365 tests au vert.

- [ ] **Étape 6 : suivi**

`JOURNAL.md`, nouvelle entrée en tête :

```markdown
## AAAA-MM-JJ — M5c : règles du test de positionnement et de la jauge

- Module pur `placement/` : 5 mots et 1 conjugaison par étape, items déjà connus (juste, sans indice, en moins de 1,5 × la durée par défaut), arrêt après 2 étapes à 2/6 ou moins, étapes validées à 5/6 en chaîne.
- Jauge A1/A2 dans `progression/level.ts` : part des items maîtrisés, niveau atteint à 80 % avec les scènes des étapes correspondantes.
- Composeur : rappel direct des nouveautés des étapes validées ; raté, il devient une découverte normale, avant le défi.

---
```

`A_FAIRE.md` : cocher la ligne « Tâche 1 — règles du test et de la jauge » du plan M5c.

- [ ] **Étape 7 : commit**

```bash
git add src/placement src/progression/level.ts src/progression/level.test.ts src/session/compose.ts src/session/compose.test.ts JOURNAL.md A_FAIRE.md
git commit -F <fichier du message>
```

Message : `M5c : règles du test de positionnement et de la jauge` (puis une ligne vide et la ligne `Co-Authored-By`).

---

### Tâche 2 : base en version 5, journal des tests

**Files :**
- Modify : `src/storage/db.ts`, `src/storage/repo.ts`, `src/storage/backup.ts`, `src/app/engine.ts`
- Test : `src/storage/repo.test.ts`, `src/storage/backup.test.ts`
- Modify : `JOURNAL.md`, `A_FAIRE.md`

**Interfaces :**
- Produces :
  - `db.ts` : `interface PlacementLogRow { id?: number; at: string; stagesTested: string[]; knownItemIds: string[]; validatedStages: string[] }` ; table `placementLogs` (`++id`), `db.version(5)`.
  - `repo.ts` : `StoredData.placementLogs: PlacementLogRow[]` ; `Repo.allPlacementLogs()`, `Repo.addPlacementLog(row: Omit<PlacementLogRow, 'id'>)` ; `exportAll` et `replaceAll` incluent le journal.
  - `backup.ts` : `parseBackup` valide `placementLogs` (liste vide pour une sauvegarde plus ancienne).

- [ ] **Étape 1 : écrire les tests**

Dans `src/storage/repo.test.ts` :

```diff
@@ -96,6 +96,16 @@ describe('repo — M2', () => {
     expect(data.settings).toEqual({ id: 'settings', targetMin: 10 })
   })
 
+  it('journalise les tests de positionnement, les exporte et les remplace', async () => {
+    const repo = freshRepo()
+    const log = { at: '2026-12-01T09:00:00.000Z', stagesTested: ['madrid'], knownItemIds: ['madrid:hola'], validatedStages: [] }
+    await repo.addPlacementLog(log)
+    expect(await repo.allPlacementLogs()).toEqual([{ ...log, id: 1 }])
+    const other = freshRepo()
+    await other.replaceAll(await repo.exportAll())
+    expect(await other.allPlacementLogs()).toEqual([{ ...log, id: 1 }])
+  })
+
   it('enregistre, relit, exporte et remplace les records des défis', async () => {
     const repo = freshRepo()
     const record = { key: 'burst:famille', best: 9, history: [{ at: '2026-12-01T09:00:00.000Z', score: 9 }] }
```

Dans `src/storage/backup.test.ts` :

```diff
@@ -24,6 +24,7 @@ const data: StoredData = {
   settings: { id: 'settings', targetMin: 12 },
   stageProgress: [{ stageId: 'madrid', sceneDoneAt: '2026-12-01T10:00:00.000Z' }],
   challengeRecords: [{ key: 'conjugation', best: 120, history: [{ at: '2026-12-01T09:20:00.000Z', score: 120 }] }],
+  placementLogs: [{ id: 1, at: '2026-12-01T08:50:00.000Z', stagesTested: ['madrid'], knownItemIds: ['madrid:hola'], validatedStages: [] }],
 }
 const now = new Date('2026-12-01T10:00:00Z')
 const backup = createBackup(data, now)
@@ -113,3 +114,16 @@ describe('sauvegarde — records des défis (M5b)', () => {
     ).toThrow('record n° 1 invalide')
   })
 })
+
+describe('sauvegarde — tests de positionnement (M5c)', () => {
+  it('garde les tests ; une sauvegarde plus ancienne, sans tests, donne une liste vide', () => {
+    expect(parseBackup(JSON.stringify(backup)).placementLogs).toEqual(data.placementLogs)
+    expect(parseBackup(withChange((b) => delete b.placementLogs)).placementLogs).toEqual([])
+  })
+
+  it('refuse un test endommagé', () => {
+    expect(() =>
+      parseBackup(withChange((b) => (b.placementLogs = [{ at: '2026-12-01', stagesTested: 'madrid', knownItemIds: [], validatedStages: [] }]))),
+    ).toThrow('Sauvegarde endommagée : test de positionnement n° 1 invalide.')
+  })
+})
```

- [ ] **Étape 2 : vérifier qu'ils échouent**

Run : `npx vitest run src/storage`
Expected : FAIL (`addPlacementLog` n'existe pas ; `placementLogs` absent après lecture).

- [ ] **Étape 3 : base, dépôt et sauvegarde**

Dans `src/storage/db.ts` :

```diff
@@ -82,6 +82,15 @@ export interface StageProgressRow {
 /** Record d'un défi (spec § 9). */
 export type ChallengeRecordRow = ChallengeRecord
 
+/** Un test de positionnement passé ou refusé (spec § 9, `PlacementLog`) ; refusé : listes vides. */
+export interface PlacementLogRow {
+  id?: number
+  at: string
+  stagesTested: string[]
+  knownItemIds: string[]
+  validatedStages: string[]
+}
+
 export type DimeloDb = Dexie & {
   itemStates: EntityTable<ItemStateRow, 'itemId'>
   reviewLogs: EntityTable<ReviewLogRow, 'id'>
@@ -89,6 +98,7 @@ export type DimeloDb = Dexie & {
   settings: EntityTable<SettingsRow, 'id'>
   stageProgress: EntityTable<StageProgressRow, 'stageId'>
   challengeRecords: EntityTable<ChallengeRecordRow, 'key'>
+  placementLogs: EntityTable<PlacementLogRow, 'id'>
 }
 
 /** `options` permet de fournir une autre implémentation d'IndexedDB (stockage en mémoire). */
@@ -102,5 +112,6 @@ export function openDb(name = 'dimelo', options?: DexieOptions): DimeloDb {
   db.version(2).stores({ settings: 'id' })
   db.version(3).stores({ stageProgress: 'stageId' })
   db.version(4).stores({ challengeRecords: 'key' })
+  db.version(5).stores({ placementLogs: '++id' })
   return db
 }
```

Dans `src/storage/repo.ts` :

```diff
@@ -1,5 +1,14 @@
 import type { ExerciseType } from '../shared/types'
-import type { ChallengeRecordRow, DimeloDb, ItemStateRow, ReviewLogRow, SessionLogRow, SettingsRow, StageProgressRow } from './db'
+import type {
+  ChallengeRecordRow,
+  DimeloDb,
+  ItemStateRow,
+  PlacementLogRow,
+  ReviewLogRow,
+  SessionLogRow,
+  SettingsRow,
+  StageProgressRow,
+} from './db'
 
 /** Tout le contenu de la base, tel qu'il est sauvegardé (spec § 9). */
 export interface StoredData {
@@ -9,6 +18,7 @@ export interface StoredData {
   settings: SettingsRow | null
   stageProgress: StageProgressRow[]
   challengeRecords: ChallengeRecordRow[]
+  placementLogs: PlacementLogRow[]
 }
 
 export interface Repo {
@@ -32,6 +42,8 @@ export interface Repo {
   allChallengeRecords(): Promise<ChallengeRecordRow[]>
   getChallengeRecord(key: string): Promise<ChallengeRecordRow | undefined>
   putChallengeRecord(row: ChallengeRecordRow): Promise<void>
+  allPlacementLogs(): Promise<PlacementLogRow[]>
+  addPlacementLog(row: Omit<PlacementLogRow, 'id'>): Promise<void>
   exportAll(): Promise<StoredData>
   /** Remplace tout le contenu de la base, en une seule transaction. */
   replaceAll(data: StoredData): Promise<void>
@@ -75,6 +87,10 @@ export function createRepo(db: DimeloDb): Repo {
     putChallengeRecord: async (row) => {
       await db.challengeRecords.put(row)
     },
+    allPlacementLogs: () => db.placementLogs.toArray(),
+    addPlacementLog: async (row) => {
+      await db.placementLogs.add(row)
+    },
     exportAll: async () => ({
       itemStates: await db.itemStates.toArray(),
       reviewLogs: await db.reviewLogs.toArray(),
@@ -82,9 +98,10 @@ export function createRepo(db: DimeloDb): Repo {
       settings: (await db.settings.get('settings')) ?? null,
       stageProgress: await db.stageProgress.toArray(),
       challengeRecords: await db.challengeRecords.toArray(),
+      placementLogs: await db.placementLogs.toArray(),
     }),
     replaceAll: (data) =>
-      db.transaction('rw', [db.itemStates, db.reviewLogs, db.sessionLogs, db.settings, db.stageProgress, db.challengeRecords], async () => {
+      db.transaction('rw', [db.itemStates, db.reviewLogs, db.sessionLogs, db.settings, db.stageProgress, db.challengeRecords, db.placementLogs], async () => {
         await Promise.all([
           db.itemStates.clear(),
           db.reviewLogs.clear(),
@@ -92,6 +109,7 @@ export function createRepo(db: DimeloDb): Repo {
           db.settings.clear(),
           db.stageProgress.clear(),
           db.challengeRecords.clear(),
+          db.placementLogs.clear(),
         ])
         await db.itemStates.bulkPut(data.itemStates)
         await db.reviewLogs.bulkPut(data.reviewLogs)
@@ -99,6 +117,7 @@ export function createRepo(db: DimeloDb): Repo {
         if (data.settings) await db.settings.put(data.settings)
         await db.stageProgress.bulkPut(data.stageProgress)
         await db.challengeRecords.bulkPut(data.challengeRecords)
+        await db.placementLogs.bulkPut(data.placementLogs)
       }),
   }
 }
```

Dans `src/storage/backup.ts` :

```diff
@@ -89,5 +89,11 @@ export function parseBackup(text: string): Backup {
     Array.isArray(row.history) &&
     row.history.every((entry) => isObject(entry) && isString(entry.at) && isNumber(entry.score)),
   )
-  return { ...raw, stageProgress, challengeRecords } as unknown as Backup
+  // Tests de positionnement (M5c) : absents des sauvegardes plus anciennes, ils valent alors une liste vide.
+  const placementLogs = raw.placementLogs ?? []
+  const isStringList = (value: unknown) => Array.isArray(value) && value.every(isString)
+  checkRows(placementLogs, 'liste des tests de positionnement', 'test de positionnement', (row) =>
+    isString(row.at) && isStringList(row.stagesTested) && isStringList(row.knownItemIds) && isStringList(row.validatedStages),
+  )
+  return { ...raw, stageProgress, challengeRecords, placementLogs } as unknown as Backup
 }
```

Dans `src/app/engine.ts`, `importBackup` transmet le journal :

```diff
@@ -570,6 +570,7 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
         settings: backup.settings,
         stageProgress: backup.stageProgress,
         challengeRecords: backup.challengeRecords,
+        placementLogs: backup.placementLogs,
       })
     },
 
```

- [ ] **Étape 4 : vérifier**

Run : `npx tsc -p tsconfig.json && npx vitest run`
Expected : aucune erreur de typage ; 368 tests au vert.

- [ ] **Étape 5 : suivi**

`JOURNAL.md`, nouvelle entrée en tête :

```markdown
## AAAA-MM-JJ — M5c : base en version 5

- Table `placementLogs` (tests de positionnement passés ou refusés), lue, exportée et remplacée avec le reste ; une sauvegarde plus ancienne, sans journal, reste lisible.

---
```

`A_FAIRE.md` : cocher la ligne « Tâche 2 — base en version 5 » du plan M5c.

- [ ] **Étape 6 : commit**

```bash
git add src/storage src/app/engine.ts JOURNAL.md A_FAIRE.md
git commit -F <fichier du message>
```

Message : `M5c : base en version 5 (journal des tests)`.

---

### Tâche 3 : le test et la jauge dans le moteur

**Files :**
- Modify : `src/app/engine.ts`, `src/app/engine.test.ts`, `JOURNAL.md`, `A_FAIRE.md`

**Interfaces :**
- Consumes : tâche 1 (`buildPlacement`, `placementResult`, `PlacementAnswer`, `PlacementResult`, `PlacementStage`, `levelGauge`, `LevelGauge`, `ComposeInput.directItemIds`) ; tâche 2 (`Repo.allPlacementLogs`, `Repo.addPlacementLog`).
- Produces :
  - `HomeStats.placementOffered: boolean`, `HomeStats.levels: Record<Level, LevelGauge>`.
  - `Engine.placementPlan(): Promise<PlacementStage[]>` ; `Engine.finishPlacement(played: PlacementStage[], answers: PlacementAnswer[], now: Date): Promise<PlacementResult>` ; `Engine.skipPlacement(now: Date): Promise<void>`.
  - `startSession` passe au composeur les nouveautés des étapes validées par le test (`directItemIds`).

- [ ] **Étape 1 : écrire les tests**

Dans `src/app/engine.test.ts` (imports, statistiques de l'accueil, et la suite « test de positionnement et jauge ») :

```diff
@@ -3,7 +3,8 @@ import { loadContent } from '../content'
 import { createSrs } from '../srs/scheduler'
 import { openDb } from '../storage/db'
 import type { ScoredChallenge } from '../challenges/rotation'
-import type { LadderLevel } from '../ladder/ladder'
+import { maxLevelFor, type LadderLevel } from '../ladder/ladder'
+import type { PlacementAnswer, PlacementStage } from '../placement/placement'
 import type { SessionStep } from '../session/compose'
 import type { Repo } from '../storage/repo'
 import { createRepo } from '../storage/repo'
@@ -199,6 +200,8 @@ describe('engine — bilan et accueil', () => {
       backupDue: false,
       targetMin: 12,
       stage: expect.objectContaining({ state: 'open', stage: expect.objectContaining({ id: 'madrid' }) }),
+      placementOffered: true,
+      levels: { A1: { ratio: 0, reached: false }, A2: { ratio: 0, reached: false } },
     })
     await engine.discover('madrid:hola', t0)
     expect(await engine.homeStats(t0)).toMatchObject({ due: 1, newAvailable: total - 1, introduced: 1 })
@@ -540,3 +543,78 @@ describe('engine — défis (M5b)', () => {
     expect((await repo.getSession(sessionId))?.steps).toEqual(kept)
   })
 })
+
+describe('engine — test de positionnement et jauge (M5c)', () => {
+  const allKnown = (plan: PlacementStage[]): PlacementAnswer[] =>
+    plan.flatMap((stage) => stage.questions.map((q) => ({ itemId: q.itemId, exercise: q.exercise, outcome: 'exact' as const, hint: 0 as const, ms: 2000 })))
+
+  it('propose le test au premier lancement, plus après l’avoir refusé', async () => {
+    const { engine } = await setup()
+    expect((await engine.homeStats(t0)).placementOffered).toBe(true)
+    await engine.skipPlacement(t0)
+    expect((await engine.homeStats(t0)).placementOffered).toBe(false)
+  })
+
+  it('le test porte sur les étapes avec du contenu : 5 mots et 1 conjugaison au présent, pas encore introduits', async () => {
+    const { engine } = await setup(() => 0.4)
+    await engine.discover('madrid:hola', t0)
+    const plan = await engine.placementPlan()
+    expect(plan.map((s) => s.stageId)).toEqual(['madrid', 'toledo'])
+    for (const stage of plan) {
+      expect(stage.questions).toHaveLength(6)
+      const verb = stage.questions.at(-1)!
+      expect(verb).toMatchObject({ exercise: 'conjugation' })
+      expect(engine.content.itemsById.get(verb.itemId)?.verb?.tense).toBe('presente')
+      expect(engine.content.itemsById.get(verb.itemId)?.stageId).toBe(stage.stageId)
+    }
+    expect(plan.flatMap((s) => s.questions).some((q) => q.itemId === 'madrid:hola')).toBe(false)
+  })
+
+  it('tout juste : items connus au palier 2 avec une échéance future, étapes validées, test journalisé', async () => {
+    const { engine, repo } = await setup(() => 0.4)
+    const plan = await engine.placementPlan()
+    const result = await engine.finishPlacement(plan, allKnown(plan), t0)
+    expect(result.validatedStages).toEqual(['madrid', 'toledo'])
+    const word = plan[0].questions[0].itemId
+    const state = await repo.getState(word)
+    expect(state?.ladder).toBe(2)
+    expect(new Date(state!.card.dueAt).getTime()).toBeGreaterThan(at(days(1)).getTime())
+    expect((await repo.getState(plan[0].questions[5].itemId))?.ladder).toBe(1)
+    const journey = await engine.journey()
+    expect(journey.stages.slice(0, 2).map((s) => s.state)).toEqual(['done', 'done'])
+    expect(await repo.allPlacementLogs()).toHaveLength(1)
+    expect((await engine.homeStats(t0)).placementOffered).toBe(false)
+  })
+
+  it('étapes validées : leurs items non testés arrivent en rappel direct', async () => {
+    const { engine } = await setup(() => 0.4)
+    const plan = await engine.placementPlan()
+    await engine.finishPlacement(plan, allKnown(plan), t0)
+    const { steps } = await engine.startSession(at(60))
+    const fresh = steps.filter((s) => s.kind === 'exercise' && s.isNew)
+    expect(fresh.length).toBeGreaterThan(0)
+    expect(fresh.every((s) => s.kind === 'exercise' && s.direct === true)).toBe(true)
+    expect(steps.some((s) => s.kind === 'discover')).toBe(false)
+  })
+
+  it('tout faux : rien n’est validé, le voyage reste à Madrid', async () => {
+    const { engine, repo } = await setup(() => 0.4)
+    const plan = await engine.placementPlan()
+    const wrong = allKnown(plan).map((a) => ({ ...a, outcome: 'wrong' as const }))
+    expect(await engine.finishPlacement(plan, wrong, t0)).toMatchObject({ knownItemIds: [], validatedStages: [] })
+    expect(await repo.allStates()).toEqual([])
+    expect((await engine.journey()).current.stage.id).toBe('madrid')
+  })
+
+  it('jauge : part des items A1 maîtrisés', async () => {
+    const { engine, repo } = await setup()
+    const a1 = engine.content.items.filter((i) => i.level === 'A1')
+    await engine.discover('madrid:hola', t0)
+    const state = (await repo.getState('madrid:hola'))!
+    await repo.putState({ ...state, ladder: maxLevelFor(engine.content.itemsById.get('madrid:hola')!), card: { ...state.card, stability: 30 } })
+    const { levels } = await engine.homeStats(t0)
+    expect(levels.A1.ratio).toBeCloseTo(1 / a1.length)
+    expect(levels.A1.reached).toBe(false)
+    expect(levels.A2.ratio).toBe(0)
+  })
+})
```

- [ ] **Étape 2 : vérifier qu'ils échouent**

Run : `npx vitest run src/app`
Expected : FAIL (`placementPlan`, `finishPlacement`, `skipPlacement` n'existent pas ; l'accueil n'a ni `placementOffered` ni `levels`).

- [ ] **Étape 3 : moteur**

Dans `src/app/engine.ts` (l'état laissé par la tâche 2) :

```diff
@@ -8,7 +8,7 @@ import {
   type ScoredChallenge,
 } from '../challenges/rotation'
 import { themeLabel } from '../content/themes'
-import type { Content, Item, Person } from '../content/types'
+import type { Content, Item, Level, Person, Tense } from '../content/types'
 import {
   applyRating,
   askedLevel,
@@ -19,9 +19,17 @@ import {
   type LadderLevel,
 } from '../ladder/ladder'
 import { journeyOf, scenePassed, type Journey, type StageView } from '../journey/journey'
+import {
+  buildPlacement,
+  placementResult,
+  type PlacementAnswer,
+  type PlacementResult,
+  type PlacementStage,
+} from '../placement/placement'
+import { levelGauge, type LevelGauge } from '../progression/level'
 import { burstThemes, conjugationOpen } from '../progression/challenges'
 import { dayStreak, localDay } from '../progression/streak'
-import { unlockedTenses } from '../progression/tenses'
+import { TENSE_STAGE, unlockedTenses } from '../progression/tenses'
 import { budgetFor, composeSession, DEFAULT_TARGET_MIN, type ReviewCandidate, type SessionStep } from '../session/compose'
 import { trimToPace } from '../session/pace'
 import { pickPerson, updatePersonErrors } from '../session/person'
@@ -93,6 +101,10 @@ export interface HomeStats {
   targetMin: TargetMin
   /** Étape en cours du voyage (spec § 6). */
   stage: StageView
+  /** Premier lancement : proposer le test de positionnement (spec § 5.4). */
+  placementOffered: boolean
+  /** Jauge de niveau : part des items maîtrisés et niveau atteint (spec § 5.7). */
+  levels: Record<Level, LevelGauge>
 }
 
 export interface StartedSession {
@@ -147,6 +159,15 @@ export interface Engine {
   finishScene(stageId: string, ratings: RatingValue[], now: Date): Promise<boolean>
   /** Enregistre le score d'un défi : record, historique et défi joué par la session (spec § 7). */
   finishChallenge(sessionId: string, challenge: ScoredChallenge, score: number, now: Date): Promise<ChallengeOutcome>
+  /** Questions du test de positionnement, sur les items pas encore introduits (spec § 5.4). */
+  placementPlan(): Promise<PlacementStage[]>
+  /**
+   * Applique le test : items déjà connus au palier 2 avec une première révision Good, étapes
+   * validées débloquées, test journalisé.
+   */
+  finishPlacement(played: PlacementStage[], answers: PlacementAnswer[], now: Date): Promise<PlacementResult>
+  /** Test refusé au premier lancement : il n'est plus proposé (il reste dans les réglages). */
+  skipPlacement(now: Date): Promise<void>
 }
 
 export interface EngineDeps {
@@ -182,11 +203,17 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
     return journeyOf(stageInputs, (itemId) => ladders.get(itemId), records)
   }
 
-  async function currentJourney(): Promise<{ states: ItemStateRow[]; journey: Journey }> {
+  async function currentJourney(): Promise<{ states: ItemStateRow[]; records: StageProgressRow[]; journey: Journey }> {
     const [states, records] = await Promise.all([repo.allStates(), repo.allStageProgress()])
-    return { states, journey: journeyFrom(states, records) }
+    return { states, records, journey: journeyFrom(states, records) }
   }
 
+  const stageOrder = new Map(content.stages.map((stage) => [stage.id, stage.order]))
+  /** Temps du point de grammaire d'une étape : le dernier introduit par elle ou avant elle (spec § 5.7). */
+  const tenseOfStage = (order: number): Tense =>
+    (Object.keys(TENSE_STAGE) as Tense[]).filter((tense) => (stageOrder.get(TENSE_STAGE[tense]) ?? Infinity) <= order).at(-1) ??
+    'presente'
+
   /**
    * Ce qui peut être proposé : les items des étapes débloquées, et les conjugaisons des temps
    * qu'elles ont introduits (spec § 5.7). Les nouveautés viennent d'abord de l'étape en cours,
@@ -352,13 +379,27 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
 
     async homeStats(now) {
       await closeStaleSessions(now)
-      const [{ states, journey }, sessions, settings] = await Promise.all([currentJourney(), repo.allSessions(), getSettings()])
+      const [{ states, journey }, sessions, settings, placements] = await Promise.all([
+        currentJourney(),
+        repo.allSessions(),
+        getSettings(),
+        repo.allPlacementLogs(),
+      ])
       const { introducible, isOpenState } = accessOf(journey)
       const introduced = new Set(states.map((s) => s.itemId))
       // Seuls les items ouverts comptent : un état verrouillé (temps, étape) n'est jamais proposé en session.
       const open = states.filter(isOpenState)
       const mastered = open.filter((s) => isMastered(s, maxLevelFor(content.itemsById.get(s.itemId)!), s.card.stability))
       const lastBackup = settings.lastBackupAt ? new Date(settings.lastBackupAt).getTime() : undefined
+      // Jauge : tous les items du contenu, ouverts ou non, comptent dans leur niveau.
+      const byItem = new Map(states.map((s) => [s.itemId, s]))
+      const levels = levelGauge(
+        content.items.map((item) => {
+          const state = byItem.get(item.id)
+          return { level: item.level, mastered: state !== undefined && isMastered(state, maxLevelFor(item), state.card.stability) }
+        }),
+        journey.stages.map((view) => ({ order: view.stage.order, done: view.state === 'done' })),
+      )
       return {
         due: open.filter((s) => new Date(s.card.dueAt).getTime() <= now.getTime()).length,
         newAvailable: introducible(introduced).length,
@@ -369,6 +410,8 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
         backupDue: sessions.some(isFinished) && (lastBackup === undefined || now.getTime() - lastBackup > BACKUP_REMINDER_MS),
         targetMin: settings.targetMin,
         stage: journey.current,
+        placementOffered: placements.length === 0 && states.length === 0 && !sessions.some(isFinished),
+        levels,
       }
     },
 
@@ -385,7 +428,7 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
         .map((s) => ({ success: s.success, reviewSuccess: s.reviewSuccess, reviewCount: s.reviewCount ?? 0 }))
       const policy = sessionPolicy(finished)
       const { targetMin } = await getSettings()
-      const { states, journey } = await currentJourney()
+      const { states, records, journey } = await currentJourney()
       const { isOpen, introducible } = accessOf(journey)
 
       const stability = new Map<string, number>()
@@ -411,13 +454,17 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
 
       const challenge = await planChallenge(states, journey, sessions)
       const durations = await referenceDurations()
+      const newItemIds = introducible(new Set(states.map((s) => s.itemId))).map((i) => i.id)
+      // Étapes validées par le test : leurs items non testés arrivent en rappel direct (spec § 5.4).
+      const placed = new Set(records.filter((r) => r.validatedByPlacement).map((r) => r.stageId))
       const composed = composeSession({
         now,
         budgetMs: budgetFor(targetMin, challenge !== undefined),
         reviews,
-        newItemIds: introducible(new Set(states.map((s) => s.itemId))).map((i) => i.id),
+        newItemIds,
         newPerSession: policy.newPerSession,
         recallExerciseOf: (itemId) => exerciseFor(content.itemsById.get(itemId)!, 1),
+        directItemIds: new Set(newItemIds.filter((id) => placed.has(content.itemsById.get(id)!.stageId))),
         weakExtras,
         durationOf: (exercise) => durations.get(exercise) ?? DEFAULT_MS[exercise],
       })
@@ -614,5 +661,52 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
       }
       return { score, best: record.best, previousBest: previous?.best, recent: recentScores(record) }
     },
+
+    async placementPlan() {
+      const { states, journey } = await currentJourney()
+      const introduced = new Set(states.map((s) => s.itemId))
+      const candidates = journey.stages
+        .filter((view) => view.state !== 'soon')
+        .map((view) => {
+          const fresh = content.items.filter((item) => item.stageId === view.stage.id && !introduced.has(item.id))
+          const tense = tenseOfStage(view.stage.order)
+          return {
+            stageId: view.stage.id,
+            words: fresh.filter((item) => item.kind !== 'verb').map((item) => item.id),
+            verbs: fresh.filter((item) => item.verb?.tense === tense).map((item) => item.id),
+          }
+        })
+      return buildPlacement(candidates, random)
+    },
+
+    async finishPlacement(played, answers, now) {
+      const { states, records, journey } = await currentJourney()
+      const done = new Set(journey.stages.filter((view) => view.state === 'done').map((view) => view.stage.id))
+      const order = journey.stages.filter((view) => view.state !== 'soon').map((view) => view.stage.id)
+      const result = placementResult(played, answers, order, done, (exercise) => DEFAULT_MS[exercise])
+      const introduced = new Set(states.map((s) => s.itemId))
+      for (const itemId of result.knownItemIds) {
+        const item = content.itemsById.get(itemId)
+        if (!item || introduced.has(itemId)) continue
+        // Déjà connu : palier 2 (1 pour une conjugaison) et une première révision Good.
+        await repo.putState({
+          itemId,
+          card: serializeCard(srs.review(srs.newCard(now), 3, now)),
+          ladder: Math.min(2, maxLevelFor(item)) as LadderLevel,
+          streakAtLevel: 0,
+          introducedAt: now.toISOString(),
+        })
+      }
+      for (const stageId of result.validatedStages) {
+        const record = records.find((r) => r.stageId === stageId)
+        await repo.putStageProgress({ ...record, stageId, validatedByPlacement: true })
+      }
+      await repo.addPlacementLog({ at: now.toISOString(), ...result })
+      return result
+    },
+
+    async skipPlacement(now) {
+      await repo.addPlacementLog({ at: now.toISOString(), stagesTested: [], knownItemIds: [], validatedStages: [] })
+    },
   }
 }
```

- [ ] **Étape 4 : vérifier**

Run : `npx tsc -p tsconfig.json && npx vitest run`
Expected : aucune erreur de typage ; 374 tests au vert.

- [ ] **Étape 5 : suivi**

`JOURNAL.md`, nouvelle entrée en tête :

```markdown
## AAAA-MM-JJ — M5c : le test et la jauge dans le moteur

- Test de positionnement : questions sur les items pas encore introduits, au temps du point de grammaire de chaque étape ; items déjà connus au palier 2 avec une première révision Good, étapes validées, test journalisé ; refus journalisé.
- Accueil : offre du test au premier lancement, jauge A1/A2 sur tout le contenu.
- Session : les nouveautés des étapes validées arrivent en rappel direct.

---
```

`A_FAIRE.md` : cocher la ligne « Tâche 3 — le test et la jauge dans le moteur » du plan M5c.

- [ ] **Étape 6 : commit**

```bash
git add src/app JOURNAL.md A_FAIRE.md
git commit -F <fichier du message>
```

Message : `M5c : le test et la jauge dans le moteur`.

---

### Tâche 4 : écran du test, offre, jauge et rappel direct

**Files :**
- Create : `src/ui/screens/PlacementScreen.tsx`, `src/ui/screens/placement.test.tsx`
- Modify : `src/ui/screens/Home.tsx`, `src/ui/App.tsx`, `src/ui/screens/SettingsScreen.tsx`, `src/ui/screens/SessionScreen.tsx`, `src/ui/theme.css`
- Modify : `JOURNAL.md`, `A_FAIRE.md`

**Interfaces :**
- Consumes : tâches 1 et 3 (`isKnown`, `shouldStop`, `Engine.placementPlan/finishPlacement/skipPlacement`, `HomeStats.placementOffered`, `HomeStats.levels`, `expandFailedDirect`) ; `ExerciseCard` avec `practice={false}` ; `useVoice`.
- Produces :
  - `PlacementScreen({ engine, onDone, speech?, now? })` : présentation, questions étape par étape, arrêt anticipé, résultat ; « Plus tard » et « Quitter » reviennent sans rien enregistrer.
  - `Home` : props `onPlacement`, `onSkipPlacement` ; carte d'offre ; jauge « A1 : x % » / « A2 : y % ».
  - `App` : écran `{ name: 'placement'; from: 'home' | 'settings' }`.
  - `SettingsScreen` : prop `onPlacement?`, section « Test de positionnement » (« Refaire le test »).
  - `SessionScreen` : rappel direct raté → `expandFailedDirect`.

- [ ] **Étape 1 : écrire les tests**

`src/ui/screens/placement.test.tsx` :

```tsx
import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine, type Engine } from '../../app/engine'
import { loadContent } from '../../content'
import { conjugated } from '../../content/verbs'
import type { PlacementStage } from '../../placement/placement'
import type { SessionStep } from '../../session/compose'
import { createSrs } from '../../srs/scheduler'
import { openDb } from '../../storage/db'
import { createRepo, type Repo } from '../../storage/repo'
import { App } from '../App'
import { SessionScreen } from './SessionScreen'

let counter = 0
async function makeEngine(): Promise<{ engine: Engine; repo: Repo }> {
  const repo = createRepo(openDb(`test-placement-${Date.now()}-${counter++}`))
  return { engine: createEngine({ content: loadContent(), repo, srs: await createSrs(), random: () => 0.4 }), repo }
}
const t0 = new Date('2026-12-01T09:00:00Z')

/** Bonne réponse à une question du test. */
function answerOf(engine: Engine, question: PlacementStage['questions'][number]): string {
  const item = engine.content.itemsById.get(question.itemId)!
  if (question.exercise === 'word') return item.es
  const verb = engine.content.verbsById.get(item.verb!.verbId)!
  return conjugated(verb, item.verb!.tense, question.person!).form
}

/** Répond à la carte affichée au clavier, puis passe à la suivante. */
async function answer(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(await screen.findByLabelText('Ta réponse en espagnol'), `${text}{Enter}`)
  await user.click(await screen.findByRole('button', { name: 'Continuer' }))
}

describe('accueil — premier lancement', () => {
  it('propose le test ; « Non merci » le retire, la jauge reste affichée', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    render(<App engine={engine} />)
    expect(await screen.findByRole('heading', { name: 'Tu connais déjà un peu d’espagnol ?' })).toBeInTheDocument()
    expect(screen.getByText('A1 : 0 %')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Niveau A2 maîtrisé' })).toHaveAttribute('aria-valuenow', '0')
    await user.click(screen.getByRole('button', { name: 'Non merci, je commence à Madrid' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Tu connais déjà un peu d’espagnol ?' })).not.toBeInTheDocument())
    expect(screen.getByText('A1 : 0 %')).toBeInTheDocument()
  })
})

describe('test de positionnement', () => {
  it('tout juste : mots rangés, Madrid et Tolède validées, l’accueil le montre', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const plan = await engine.placementPlan()
    const fixed: Engine = { ...engine, placementPlan: async () => plan }
    render(<App engine={fixed} />)
    await user.click(await screen.findByRole('button', { name: 'Faire le test' }))
    await user.click(await screen.findByRole('button', { name: 'Commencer le test' }))
    expect(await screen.findByText('Étape 1 · Madrid — question 1 sur 6')).toBeInTheDocument()
    for (const stage of plan) for (const question of stage.questions) await answer(user, answerOf(engine, question))
    expect(await screen.findByRole('heading', { name: 'Test terminé' })).toBeInTheDocument()
    expect(screen.getByText('12 mots déjà connus : rangés dans tes révisions.')).toBeInTheDocument()
    expect(screen.getByText(/Étapes validées : Madrid, Toledo\./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour à l’accueil' }))
    expect(await screen.findByText('Étape réussie. La suite du voyage arrive bientôt.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Tu connais déjà un peu d’espagnol ?' })).not.toBeInTheDocument()
  })

  it('tout raté : rien n’est validé, le voyage commence à Madrid', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    render(<App engine={engine} />)
    await user.click(await screen.findByRole('button', { name: 'Faire le test' }))
    await user.click(await screen.findByRole('button', { name: 'Commencer le test' }))
    for (let i = 0; i < 12; i++) {
      await user.click(await screen.findByRole('button', { name: 'Je ne sais pas' }))
      await user.click(await screen.findByRole('button', { name: 'Continuer' }))
    }
    expect(await screen.findByText('Aucun mot n’était encore connu : le voyage commence par le début.')).toBeInTheDocument()
    expect(screen.queryByText(/Étape validée|Étapes validées/)).not.toBeInTheDocument()
    expect((await engine.journey()).current.stage.id).toBe('madrid')
  })

  it('depuis les réglages : « Refaire le test », puis retour aux réglages', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    render(<App engine={engine} />)
    await user.click(await screen.findByRole('button', { name: 'Réglages' }))
    await user.click(await screen.findByRole('button', { name: 'Refaire le test' }))
    await user.click(await screen.findByRole('button', { name: 'Plus tard' }))
    expect(await screen.findByRole('heading', { name: 'Test de positionnement' })).toBeInTheDocument()
  })

  it('plus rien à tester : le test le dit', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const empty: Engine = { ...engine, placementPlan: async () => [] }
    render(<App engine={empty} />)
    await user.click(await screen.findByRole('button', { name: 'Faire le test' }))
    expect(await screen.findByRole('heading', { name: 'Rien à tester' })).toBeInTheDocument()
  })
})

describe('rappel direct', () => {
  it('raté : la fiche de découverte s’affiche juste après', async () => {
    const user = userEvent.setup()
    const { engine } = await makeEngine()
    const started = await engine.startSession(t0)
    const steps: SessionStep[] = [
      { kind: 'exercise', itemId: 'madrid:hola', exercise: 'word', isNew: true, direct: true },
      { kind: 'exercise', itemId: 'madrid:adios', exercise: 'word', isNew: false },
    ]
    const stubbed: Engine = { ...engine, startSession: async () => ({ ...started, steps, index: 0 }) }
    render(<SessionScreen engine={stubbed} onFinish={vi.fn()} onPause={vi.fn()} now={() => t0} />)
    await user.click(await screen.findByRole('button', { name: 'Je ne sais pas' }))
    await user.click(await screen.findByRole('button', { name: 'Continuer' }))
    expect(await screen.findByRole('button', { name: 'Je l’ai dit, continuer' })).toBeInTheDocument()
  })
})
```

- [ ] **Étape 2 : vérifier qu'ils échouent**

Run : `npx vitest run src/ui/screens/placement.test.tsx`
Expected : FAIL (pas d'offre sur l'accueil, pas d'écran de test).

- [ ] **Étape 3 : écran du test**

`src/ui/screens/PlacementScreen.tsx` :

```tsx
import { useEffect, useRef, useState } from 'react'
import type { Engine } from '../../app/engine'
import { isKnown, shouldStop, type PlacementAnswer, type PlacementResult, type PlacementStage } from '../../placement/placement'
import type { RatingValue } from '../../shared/types'
import { NO_SPEECH, type Speech } from '../../speech'
import { DEFAULT_MS } from '../../srs/rating'
import { ExerciseCard, type ExerciseResult } from '../exercises/ExerciseCard'
import { useVoice } from '../useVoice'

interface Props {
  engine: Engine
  /** Test fini ou abandonné : retour à l'écran d'origine. */
  onDone: () => void
  speech?: Speech
  now?: () => Date
}

type Phase =
  | { name: 'loading' }
  | { name: 'intro' }
  /** Plus rien à tester : tous les items disponibles sont déjà introduits. */
  | { name: 'empty' }
  | { name: 'question'; stage: number; question: number }
  | { name: 'saving' }
  | { name: 'result'; result: PlacementResult }
  | { name: 'error' }

const currentDate = () => new Date()
const defaultMs = (exercise: PlacementAnswer['exercise']) => DEFAULT_MS[exercise]
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/**
 * Test de positionnement (spec § 5.4) : quelques questions par étape, dans l'ordre du voyage,
 * sans chrono visible. Il s'arrête après deux étapes ratées d'affilée.
 */
export function PlacementScreen({ engine, onDone, speech = NO_SPEECH, now = currentDate }: Props) {
  const [phase, setPhase] = useState<Phase>({ name: 'loading' })
  const [plan, setPlan] = useState<PlacementStage[]>([])
  const answers = useRef<PlacementAnswer[]>([])
  const finishing = useRef(false)
  const voice = useVoice(engine, speech)

  useEffect(() => {
    let active = true
    engine.placementPlan().then(
      (stages) => {
        if (!active) return
        setPlan(stages)
        setPhase(stages.length > 0 ? { name: 'intro' } : { name: 'empty' })
      },
      () => active && setPhase({ name: 'error' }),
    )
    return () => {
      active = false
    }
  }, [engine])

  const finish = async (played: PlacementStage[]) => {
    if (finishing.current) return
    finishing.current = true
    setPhase({ name: 'saving' })
    try {
      setPhase({ name: 'result', result: await engine.finishPlacement(played, answers.current, now()) })
    } catch {
      setPhase({ name: 'error' })
    }
  }

  const total = plan.reduce((sum, stage) => sum + stage.questions.length, 0)
  const asked = phase.name === 'question' ? plan.slice(0, phase.stage).reduce((sum, s) => sum + s.questions.length, 0) + phase.question : 0
  const cityOf = (stageId: string) => engine.content.stages.find((stage) => stage.id === stageId)?.city ?? stageId

  if (phase.name === 'loading' || !voice.loaded) {
    return (
      <main className="screen">
        <p className="muted">Préparation du test…</p>
      </main>
    )
  }

  if (phase.name === 'question') {
    const stage = plan[phase.stage]
    const question = stage.questions[phase.question]
    const item = engine.content.itemsById.get(question.itemId)!
    const verb = item.verb ? engine.content.verbsById.get(item.verb.verbId) : undefined
    const info = engine.content.stages.find((s) => s.id === stage.stageId)

    const onCheck = async (result: ExerciseResult): Promise<RatingValue> => {
      const answer: PlacementAnswer = { itemId: question.itemId, exercise: question.exercise, ...result }
      answers.current.push(answer)
      if (isKnown(answer, defaultMs)) return 3
      return result.outcome === 'wrong' || result.outcome === 'skipped' ? 1 : 2
    }

    const onNext = () => {
      if (phase.question + 1 < stage.questions.length) {
        setPhase({ ...phase, question: phase.question + 1 })
        return
      }
      const played = plan.slice(0, phase.stage + 1)
      const known = new Set(answers.current.filter((answer) => isKnown(answer, defaultMs)).map((answer) => answer.itemId))
      if (phase.stage + 1 >= plan.length || shouldStop(played, known)) void finish(played)
      else setPhase({ name: 'question', stage: phase.stage + 1, question: 0 })
    }

    return (
      <main className="screen">
        <div className="session-top">
          <div className="progress" role="progressbar" aria-label="Questions" aria-valuemin={0} aria-valuemax={total} aria-valuenow={asked}>
            <div style={{ width: `${(asked / total) * 100}%` }} />
          </div>
          <button type="button" className="btn btn-ghost" onClick={onDone}>
            Quitter
          </button>
        </div>
        <p className="muted">
          Étape {info?.order} · {info?.city} — question {phase.question + 1} sur {stage.questions.length}
        </p>
        <ExerciseCard
          key={`${phase.stage}-${phase.question}`}
          item={item}
          exercise={question.exercise}
          verb={verb}
          person={question.person}
          onCheck={onCheck}
          onNext={onNext}
          listen={voice.listen}
          startWithKeyboard={voice.voiceBlocked}
          onVoiceFailure={voice.onVoiceFailure}
          say={voice.say}
          practice={false}
        />
      </main>
    )
  }

  return (
    <main className="screen">
      {phase.name === 'intro' && (
        <section className="card stack">
          <span className="eyebrow">Test de positionnement</span>
          <h1>Tu connais déjà un peu d’espagnol ?</h1>
          <p>
            Quelques mots et une conjugaison par étape, dans l’ordre du voyage. Ce que tu sais déjà est rangé dans tes révisions, et
            les étapes que tu maîtrises s’ouvrent sans passer par leur scène.
          </p>
          <p className="muted">Environ 5 minutes, sans chrono. Le test s’arrête de lui-même quand il devient trop difficile.</p>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={() => setPhase({ name: 'question', stage: 0, question: 0 })}>
            Commencer le test
          </button>
          <button type="button" className="btn btn-ghost" onClick={onDone}>
            Plus tard
          </button>
        </section>
      )}

      {phase.name === 'empty' && (
        <section className="card stack">
          <span className="eyebrow">Test de positionnement</span>
          <h1>Rien à tester</h1>
          <p>Tous les mots disponibles sont déjà dans tes révisions.</p>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            Retour
          </button>
        </section>
      )}

      {phase.name === 'saving' && <p className="muted">Enregistrement…</p>}

      {phase.name === 'result' && (
        <section className="card stack" aria-labelledby="placement-result">
          <span className="eyebrow">Test de positionnement</span>
          <h1 id="placement-result">Test terminé</h1>
          <p role="status">
            {phase.result.knownItemIds.length > 0
              ? `${plural(phase.result.knownItemIds.length, 'mot')} déjà ${phase.result.knownItemIds.length > 1 ? 'connus' : 'connu'} : rangés dans tes révisions.`
              : 'Aucun mot n’était encore connu : le voyage commence par le début.'}
          </p>
          {phase.result.validatedStages.length > 0 && (
            <p>
              {phase.result.validatedStages.length > 1 ? 'Étapes validées' : 'Étape validée'} :{' '}
              {phase.result.validatedStages.map(cityOf).join(', ')}. Leurs autres mots arriveront directement en rappel.
            </p>
          )}
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            Retour à l’accueil
          </button>
        </section>
      )}

      {phase.name === 'error' && (
        <section className="card stack" role="alert">
          <span className="eyebrow">Test de positionnement</span>
          <h1>Test non enregistré</h1>
          <p>Le test n’a pas pu être préparé ou enregistré. Réessaie dans un instant.</p>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
            Retour à l’accueil
          </button>
        </section>
      )}
    </main>
  )
}
```

- [ ] **Étape 4 : accueil, navigation, réglages, session**

Dans `src/ui/screens/Home.tsx` :

```diff
@@ -11,6 +11,10 @@ interface Props {
   onMap: () => void
   /** Scène de l'étape en cours, quand elle est disponible. */
   onScene: () => void
+  /** Test de positionnement, proposé au premier lancement. */
+  onPlacement: () => void
+  /** Test refusé : on commence à Madrid. */
+  onSkipPlacement: () => void
   updateAvailable: boolean
   onUpdate: () => void
   /** Faux si la progression n'est gardée qu'en mémoire (IndexedDB indisponible). */
@@ -19,7 +23,20 @@ interface Props {
 
 const days = (n: number) => `${n} jour${n > 1 ? 's' : ''}`
 
-export function Home({ stats, failed, onRetry, onStart, onSettings, onMap, onScene, updateAvailable, onUpdate, persistent }: Props) {
+export function Home({
+  stats,
+  failed,
+  onRetry,
+  onStart,
+  onSettings,
+  onMap,
+  onScene,
+  onPlacement,
+  onSkipPlacement,
+  updateAvailable,
+  onUpdate,
+  persistent,
+}: Props) {
   // L'étape en cours vient de la progression : rien n'est affiché avant de la connaître.
   const current = stats?.stage
   return (
@@ -68,6 +85,19 @@ export function Home({ stats, failed, onRetry, onStart, onSettings, onMap, onSce
         </div>
       )}
 
+      {stats?.placementOffered && (
+        <section className="card stack" aria-labelledby="placement-offer">
+          <h2 id="placement-offer">Tu connais déjà un peu d’espagnol ?</h2>
+          <p>Un test d’environ 5 minutes range les mots que tu connais déjà et ouvre les étapes que tu maîtrises.</p>
+          <button type="button" className="btn btn-primary btn-block" onClick={onPlacement}>
+            Faire le test
+          </button>
+          <button type="button" className="btn btn-ghost" onClick={onSkipPlacement}>
+            Non merci, je commence à Madrid
+          </button>
+        </section>
+      )}
+
       <section className="postcard">
         {current ? (
           <>
@@ -111,6 +141,25 @@ export function Home({ stats, failed, onRetry, onStart, onSettings, onMap, onSce
         </div>
       </section>
 
+      {stats && (
+        <section className="levels" aria-label="Niveau">
+          {(['A1', 'A2'] as const).map((level) => {
+            const percent = Math.round(stats.levels[level].ratio * 100)
+            return (
+              <div className="level" key={level}>
+                <span className="level-name">
+                  {level} : {percent} %
+                </span>
+                <div className="level-bar" role="progressbar" aria-label={`Niveau ${level} maîtrisé`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
+                  <div style={{ width: `${percent}%` }} />
+                </div>
+                {stats.levels[level].reached && <span className="level-reached">atteint</span>}
+              </div>
+            )
+          })}
+        </section>
+      )}
+
       {stats !== null && stats.streak > 0 && <p className="streak">Série : {days(stats.streak)} d’affilée</p>}
 
       <button type="button" className="btn btn-primary btn-block" onClick={onStart} disabled={stats === null}>
```

Dans `src/ui/App.tsx` :

```diff
@@ -4,6 +4,7 @@ import { NO_SPEECH, type Speech } from '../speech'
 import { DoneScreen } from './screens/DoneScreen'
 import { Home } from './screens/Home'
 import { MapScreen } from './screens/MapScreen'
+import { PlacementScreen } from './screens/PlacementScreen'
 import { SceneScreen } from './screens/SceneScreen'
 import { SessionScreen } from './screens/SessionScreen'
 import { SettingsScreen } from './screens/SettingsScreen'
@@ -15,6 +16,8 @@ type Screen =
   | { name: 'settings' }
   | { name: 'map' }
   | { name: 'scene'; stageId: string }
+  /** `from` : écran où revenir après le test. */
+  | { name: 'placement'; from: 'home' | 'settings' }
 
 interface Props {
   engine: Engine
@@ -61,7 +64,18 @@ export function App({ engine, persistent = true, updateAvailable = false, onUpda
     return <DoneScreen summary={screen.summary} onHome={home} />
   }
   if (screen.name === 'settings') {
-    return <SettingsScreen engine={engine} speech={speech} onBack={home} />
+    return (
+      <SettingsScreen
+        engine={engine}
+        speech={speech}
+        onBack={home}
+        onPlacement={() => setScreen({ name: 'placement', from: 'settings' })}
+      />
+    )
+  }
+  if (screen.name === 'placement') {
+    const back = screen.from === 'settings' ? () => setScreen({ name: 'settings' }) : home
+    return <PlacementScreen engine={engine} speech={speech} onDone={back} />
   }
   if (screen.name === 'map') {
     return <MapScreen engine={engine} onBack={home} onScene={(stageId) => setScreen({ name: 'scene', stageId })} />
@@ -78,6 +92,14 @@ export function App({ engine, persistent = true, updateAvailable = false, onUpda
       onSettings={() => setScreen({ name: 'settings' })}
       onMap={() => setScreen({ name: 'map' })}
       onScene={() => stats && setScreen({ name: 'scene', stageId: stats.stage.stage.id })}
+      onPlacement={() => setScreen({ name: 'placement', from: 'home' })}
+      onSkipPlacement={() => {
+        // En cas d'échec, l'offre reste affichée : rien n'est perdu.
+        void engine.skipPlacement(new Date()).then(
+          () => setAttempt((n) => n + 1),
+          () => {},
+        )
+      }}
       updateAvailable={updateAvailable}
       onUpdate={onUpdate}
       persistent={persistent}
```

Dans `src/ui/screens/SettingsScreen.tsx` :

```diff
@@ -8,6 +8,8 @@ import { downloadText } from '../download'
 interface Props {
   engine: Engine
   onBack: () => void
+  /** Refaire le test de positionnement. */
+  onPlacement?: () => void
   /** Reconnaissance et synthèse vocales (absentes par défaut). */
   speech?: Speech
   now?: () => Date
@@ -28,7 +30,7 @@ const formatDate = (iso: string) =>
   new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
 const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`
 
-export function SettingsScreen({ engine, onBack, speech = NO_SPEECH, now = currentDate, download = downloadText }: Props) {
+export function SettingsScreen({ engine, onBack, onPlacement, speech = NO_SPEECH, now = currentDate, download = downloadText }: Props) {
   const [settings, setSettings] = useState<Settings | null>(null)
   const [message, setMessage] = useState<string | null>(null)
   const [error, setError] = useState<string | null>(null)
@@ -212,6 +214,16 @@ export function SettingsScreen({ engine, onBack, speech = NO_SPEECH, now = curre
         )}
       </section>
 
+      {onPlacement && (
+        <section className="card stack">
+          <h2>Test de positionnement</h2>
+          <p className="muted">Il ne porte que sur les mots que tu n’as pas encore vus.</p>
+          <button type="button" className="btn btn-block" onClick={onPlacement}>
+            Refaire le test
+          </button>
+        </section>
+      )}
+
       <section className="card stack">
         <h2>Sauvegarde</h2>
         <p className="muted">
```

Dans `src/ui/screens/SessionScreen.tsx` :

```diff
@@ -1,6 +1,6 @@
 import { useEffect, useRef, useState } from 'react'
 import type { Engine, SessionSummary } from '../../app/engine'
-import { reinsertLater, type SessionStep } from '../../session/compose'
+import { expandFailedDirect, reinsertLater, type SessionStep } from '../../session/compose'
 import { NO_SPEECH, type Speech } from '../../speech'
 import { ChallengeStep } from '../challenges/ChallengeStep'
 import { DiscoverCard } from '../exercises/DiscoverCard'
@@ -222,7 +222,11 @@ export function SessionScreen({ engine, onFinish, onPause, speech = NO_SPEECH, n
           now(),
         )
         let steps = session.steps
-        if (rating === 1 && step.kind === 'exercise' && !reinserted.current.has(step.itemId)) {
+        if (rating === 1 && step.kind === 'exercise' && step.direct) {
+          // Rappel direct raté : la fiche de découverte, puis le parcours normal (spec § 5.4).
+          reinserted.current.add(step.itemId)
+          steps = expandFailedDirect(steps, index, step)
+        } else if (rating === 1 && step.kind === 'exercise' && !reinserted.current.has(step.itemId)) {
           reinserted.current.add(step.itemId)
           steps = reinsertLater(steps, index, step)
         }
```

- [ ] **Étape 5 : styles**

À la fin de `src/ui/theme.css` :

```diff
@@ -693,3 +693,38 @@ label.btn {
     display: none;
   }
 }
+
+/* Jauge de niveau (M5c) */
+.levels {
+  display: grid;
+  gap: 8px;
+}
+
+.level {
+  display: grid;
+  grid-template-columns: 7.5rem 1fr auto;
+  align-items: center;
+  gap: 10px;
+  font-variant-numeric: tabular-nums;
+}
+
+.level-name {
+  font-weight: 600;
+}
+
+.level-bar {
+  height: 8px;
+  background: var(--paper-deep);
+  border-radius: 99px;
+  overflow: hidden;
+}
+
+.level-bar > div {
+  height: 100%;
+  background: var(--azulejo);
+}
+
+.level-reached {
+  color: var(--ok);
+  font-weight: 700;
+}
```

- [ ] **Étape 6 : vérifier**

Run : `npx tsc -p tsconfig.json && npx vitest run && npx vite build`
Expected : aucune erreur de typage ; 380 tests au vert ; build réussi.

- [ ] **Étape 7 : suivi**

`JOURNAL.md`, nouvelle entrée en tête :

```markdown
## AAAA-MM-JJ — M5c : écran du test, offre et jauge

- Écran du test de positionnement : présentation, questions étape par étape sur la carte d'exercice, arrêt anticipé, résultat (mots déjà connus, étapes validées).
- Accueil : offre du test au premier lancement (« Non merci » la retire), jauge A1/A2 ; réglages : « Refaire le test ».
- Session : un rappel direct raté affiche la fiche de découverte juste après.

---
```

`A_FAIRE.md` : cocher la ligne « Tâche 4 — écran du test, offre et jauge » du plan M5c.

- [ ] **Étape 8 : commit**

```bash
git add src/ui JOURNAL.md A_FAIRE.md
git commit -F <fichier du message>
```

Message : `M5c : écran du test, offre et jauge`.

---

### Tâche 5 : spec à jour et suivi

**Files :**
- Modify : `docs/superpowers/specs/2026-11-29-app-espagnol-design.md`, `JOURNAL.md`, `A_FAIRE.md`

- [ ] **Étape 1 : spec**

Dans `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` :

```diff
@@ -148,15 +148,15 @@ Entrées : réglages, `ItemState`, `ReviewLog`, progression du voyage, date du j
 
 ### 5.4 Calibrage initial : le test de positionnement
 
-Il est proposé au premier lancement (on peut le passer) et peut être refait depuis les réglages ; il ne porte alors que sur des items pas encore introduits.
+Il est proposé au premier lancement (on peut le passer) et peut être refait depuis les réglages ; il ne porte alors que sur des items pas encore introduits. La proposition est une carte de l'accueil, affichée tant que rien n'est introduit, qu'aucune session n'est terminée et qu'aucun test n'a été passé ni refusé ; un refus est journalisé comme un test vide. Quitter le test en cours n'enregistre rien.
 
 - **Durée** : ~5 min au plus, sans chrono visible ; le temps de réponse est mesuré.
-- **Contenu** : pour chaque étape dans l'ordre du voyage, 5 items tirés au hasard (exercice « traduction de mot ») et 1 conjugaison correspondant au point de grammaire de l'étape. Seules les étapes qui ont du contenu sont testées.
+- **Contenu** : pour chaque étape dans l'ordre du voyage, 5 items tirés au hasard (exercice « traduction de mot ») et 1 conjugaison correspondant au point de grammaire de l'étape : un verbe de l'étape, au dernier temps introduit par elle ou par une étape précédente (§ 5.7), à une personne tirée au hasard. Seules les étapes qui ont du contenu sont testées ; s'il reste moins d'items à tester, l'étape a moins de questions, et une étape sans rien à tester est sautée. Chaque question se joue sur la carte d'exercice habituelle (voix comprise), sans chrono visible.
 - **Arrêt anticipé** : le test s'arrête après 2 étapes consécutives à 2/6 ou moins.
 - **Résultats**
-  - Item juste en moins de 1,5 × la durée par défaut du § 4 → **déjà connu** : il entre directement au palier 2, et sa fiche FSRS reçoit une première révision *Good* (prochaine échéance dans quelques jours).
+  - Item juste, sans indice, en moins de 1,5 × la durée par défaut du § 4 → **déjà connu** : il entre directement au palier 2 (au palier 1 pour une conjugaison, qui n'en a qu'un), et sa fiche FSRS reçoit une première révision *Good* (prochaine échéance dans quelques jours).
   - Item faux ou lent → traité comme une nouveauté ordinaire.
-  - Étape à 5/6 ou plus, si toutes les étapes précédentes le sont aussi → **validée par le test** : débloquée, sa scène n'est pas exigée (elle reste jouable en Scène express).
+  - Étape à 5/6 ou plus (en proportion des questions posées), si toutes les étapes précédentes le sont aussi ou étaient déjà réussies → **validée par le test** : débloquée, sa scène n'est pas exigée (elle reste jouable en Scène express). Une étape non jouée (test arrêté) interrompt la chaîne.
   - Les items non testés d'une étape validée sont introduits en **rappel direct** : pas de fiche de découverte, l'item est demandé tout de suite. S'il est raté, la fiche de découverte s'affiche et l'item suit le parcours normal.
 - **Sans test** : on démarre à Madrid, tout en nouveautés ordinaires.
 
@@ -192,7 +192,7 @@ La difficulté augmente sur cinq axes, toujours déclenchés par les résultats
 | Longueur | Phrases du palier 3 : 6 mots au plus dans les étapes 1 à 4, 10 au plus ensuite. Scènes : 4 répliques (étapes 1 à 4), 5 (étapes 5 à 7), 6 (étapes 8 à 10) |
 | Rapidité | Les seuils *Easy* et *Hard* suivent la médiane personnelle (§ 5.1) : ils se resserrent à mesure que l'utilisateur va plus vite |
 
-**Jauge de niveau** (écran d'accueil) : « A1 : x % · A2 : y % ». x et y sont la part des items de ce niveau qui sont « maîtrisés » (§ 5.2), tous items confondus : socle, Anki et manuels classés A1 ou A2. Le niveau est atteint en production quand au moins 80 % des items du niveau sont maîtrisés et que les scènes des étapes correspondantes sont réussies : étapes 1 à 5 pour A1, 6 à 10 pour A2.
+**Jauge de niveau** (écran d'accueil, une barre par niveau sous les statistiques, avec la mention « atteint ») : « A1 : x % · A2 : y % ». x et y sont la part des items de ce niveau qui sont « maîtrisés » (§ 5.2), tous items confondus : socle, Anki et manuels classés A1 ou A2. Le niveau est atteint en production quand au moins 80 % des items du niveau sont maîtrisés et que les scènes des étapes correspondantes sont réussies : étapes 1 à 5 pour A1, 6 à 10 pour A2.
 
 ## 6. Le voyage (fil narratif)
 
@@ -318,7 +318,8 @@ interface SessionLog { id: string; startedAt: string; endedAt?: string; targetMi
                        plannedMs?: number;                          // durée prévue du cœur (§ 5.3, étape 7)
                        challenge?: { kind: 'burst' | 'conjugation' | 'express'; key: string; score: number } }
 type SessionStep = { kind: 'discover'; itemId: string }
-                 | { kind: 'exercise'; itemId: string; exercise: ExerciseType; isNew: boolean; person?: Person }
+                 | { kind: 'exercise'; itemId: string; exercise: ExerciseType; isNew: boolean; person?: Person;
+                     direct?: boolean }                                 // rappel direct (§ 5.4)
                  | { kind: 'challenge'; challenge: PlannedChallenge }   // toujours en dernier
 type PlannedChallenge = { kind: 'burst'; tag: string; itemIds: string[]; known: string[] }
                       | { kind: 'conjugation'; forms: { itemId: string; person: Person }[] }
@@ -328,7 +329,7 @@ interface ChallengeRecord { key: string; best: number; history: { at: string; sc
                        // clé : `burst:<thème>`, `conjugation` ou `express:<étape>` ; 50 derniers essais
 interface StageProgress { stageId: StageId; unlockedAt?: string; sceneDoneAt?: string;
                           validatedByPlacement?: boolean }
-interface PlacementLog { at: string; stagesTested: StageId[]; knownItemIds: string[];
+interface PlacementLog { id?: number; at: string; stagesTested: StageId[]; knownItemIds: string[];
                          validatedStages: StageId[] }
 interface UserItem extends Item { source: 'user'; createdAt: string }
 interface Settings { targetMin: 10 | 12 | 15;
```

- [ ] **Étape 2 : suivi**

`JOURNAL.md`, nouvelle entrée en tête :

```markdown
## AAAA-MM-JJ — M5c : spec à jour et suivi

- Spec : offre et abandon du test, choix des questions, items déjà connus, validation en chaîne (§ 5.4) ; affichage de la jauge (§ 5.7) ; `direct` et `PlacementLog.id` (§ 9).
- Suivi : M5c coché, vérification Android de M5c ajoutée.

---
```

`A_FAIRE.md` :
- retirer de « En cours » le bloc « Exécuter le plan du jalon M5c » et ses sous-lignes ;
- ajouter dans « En cours » : `- [ ] Vérifier M5c sur Chrome Android après la mise en ligne : jauge A1/A2 sur l'accueil, « Refaire le test » depuis les réglages (à la voix et au clavier), résultat du test ; ouvrir aussi l'app avec les données existantes (passage de la base en version 5)` ;
- dans les jalons, cocher **M5c — Positionnement et jauge**.

- [ ] **Étape 3 : vérifier**

Run : `npx tsc -p tsconfig.json && npx vitest run`
Expected : 380 tests au vert.

- [ ] **Étape 4 : commit**

```bash
git add docs JOURNAL.md A_FAIRE.md
git commit -F <fichier du message>
```

Message : `M5c : spec à jour et suivi`.
