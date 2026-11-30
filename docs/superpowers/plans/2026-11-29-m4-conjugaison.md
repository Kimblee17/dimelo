# M4 — Conjugaison et phrases : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** ajouter les verbes et l'exercice de conjugaison, la traduction de phrase (palier 3) et la réponse en situation (palier 4) avec vérification par mots-clés et jugement par l'utilisateur quand la vérification est incertaine, plus le contenu de Madrid qui les alimente.

**Architecture :** le contenu gagne des verbes (`verbs.json`) d'où sont dérivés des items de conjugaison (un par verbe et par temps, `verb:tener:presente`), intercalés parmi les items de leur étape. Le `checker` gagne une liste de formes refusées (les autres personnes) et un module `production` (phrases, situations, mots-clés). Des modules purs choisissent la personne interrogée (`session/person`) et les temps débloqués (`progression/tenses`). Le moteur propose les conjugaisons des temps débloqués, tire la personne à la composition et compte les erreurs par personne. Côté interface, un module `task` décrit chaque exercice (consigne, réponse, vérification) et la carte d'exercice les affiche tous.

**Tech Stack :** inchangée (Vite 8.3.8, React 19.3.1, TypeScript 6.0.3, Dexie 4.4.7, ts-fsrs 6.0.0, Vitest 5.1.0, Testing Library). Aucune nouvelle dépendance.

**Spec de référence :** `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` : jalon M4 au § 15, exercices au § 4, règle 6 du § 4.1, paliers au § 5.2, personnes au § 5.1, temps débloqués au § 5.7, modèle de données au § 9. **Point de départ :** `main` après M3 (207 tests).

## Global Constraints

- Node ≥ 24 ; versions exactes des dépendances, sans `^`. Aucune dépendance ajoutée.
- Langue : interface, documentation et messages de commit **en français**. Contenu pédagogique : **espagnol d'Espagne** (vosotros), phrases originales, jamais recopiées d'un livre.
- Les modules `checker`, `srs`, `ladder`, `session`, `progression` sont **purs** : ni React, ni Dexie, ni navigateur.
- `CONTEXTE.md` ne doit **jamais** être modifié.
- **Chaque commit** ajoute une entrée datée en tête de `JOURNAL.md` (sous le premier `---`, suivie d'un `---`) et met à jour `A_FAIRE.md`.
- `sources/` n'est jamais commité.
- Chaque message de commit se termine par la ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Interface pensée pour le téléphone : largeur utile maximale de 560 px, cibles tactiles d'au moins 44 px. Pas d'emoji ni d'animation clignotante.
- Shell : Git Bash. Répertoire de travail : la racine du dépôt.
- Branche de travail : `m4-conjugaison`, créée à la tâche 1. Elle est fusionnée dans `main` après la revue finale, par le contrôleur. **Ne jamais pousser** : un envoi sur `main` redéploie le site public.
- Dates : dans les entrées de `JOURNAL.md`, remplacer `AAAA-MM-JJ` par la date du jour d'exécution.
- Écrire les fichiers avec les outils d'écriture ou d'édition de fichiers, pas avec des heredocs Bash : les apostrophes typographiques (’) cassent les heredocs dans ce shell. Message de commit : `git commit -F <fichier>` (fichier hors du dépôt, ou supprimé ensuite).
- Les diffs du plan sont unifiés, 3 lignes de contexte, fins de ligne LF ; les fichiers du dépôt peuvent être en CRLF : appliquer chaque bloc à la main (outil d'édition), à l'endroit indiqué.

## Structure des fichiers

```
src/checker/check.ts (+ test)          formes refusées (autres personnes) (tâche 1)
src/checker/production.ts (+ test)     phrases et situations : mots-clés, réponse incertaine (tâche 1)
src/checker/spoken.ts                  meilleure transcription pour toute vérification (tâche 1)
src/content/types.ts                   Tense, Person, Verb, Item.verb, Content.verbsById (tâche 2)
src/content/verbs.ts (+ test), verbs.json   verbes de Madrid et items de conjugaison (tâche 2)
src/content/validate.ts, index.ts (+ test)  validation des phrases, situations et verbes ; assemblage (tâche 2)
src/content/items/madrid.json          une phrase par item, des situations (tâche 2)
src/progression/tenses.ts (+ test)     temps débloqués par les étapes (tâche 3)
src/session/person.ts (+ test)         tirage de la personne, erreurs par personne (tâche 3)
src/ladder/ladder.ts (+ test)          items verbe : palier 1, conjugaison (tâche 3)
src/session/compose.ts (+ test)        rappels d'un nouveau verbe en conjugaison (tâche 3)
src/storage/db.ts, backup.ts (+ test)  erreurs par personne (tâche 4)
src/app/engine.ts (+ test)             conjugaisons proposées, personne tirée, erreurs comptées (tâche 4)
src/ui/exercises/task.ts (+ test)      description d'un exercice : consigne, réponse, vérification (tâche 5)
src/ui/exercises/ExerciseCard.tsx      toutes les consignes, jugement par l'utilisateur (tâche 5)
src/ui/exercises/DiscoverCard.tsx      fiche d'un nouveau verbe (tâche 5)
src/ui/screens/SessionScreen.tsx       exercice jouable, verbe et personne transmis (tâche 5)
src/ui/theme.css                       styles de la tâche 5
docs/…/2026-11-29-app-espagnol-design.md  spec à jour (tâche 6)
```

## Choix de conception (reportés dans la spec à la tâche 6)

- **Verbes** (§ 9) : `Verb` gagne `level`. Chaque verbe donne un item par temps (`verb:<id>:<temps>`, `kind: 'verb'`, tags du verbe + `<temps>` + `<temps>-irregular` ou `-regular`). Ces items sont glissés tous les 5 items de leur étape, le présent d'abord, pour que les verbes arrivent tôt.
- **Verbes de Madrid** : ser, tener, estar, llamarse, hablar, vivir, avec leurs formes au présent, au passé composé et à l'indefinido.
- **Temps débloqués** (§ 5.7) : présent avec Madrid, passé composé avec Salamanque, indefinido avec Málaga. Le voyage arrive en M5 : d'ici là, seule la première étape est débloquée, donc seul le présent est proposé.
- **Personne** (§ 5.1) : tirée à la composition de la session et enregistrée dans l'étape (une session reprise la retrouve), avec un poids 1 + 2 × erreurs. Erreurs par personne : +1 sur *Again*, −1 sinon (jamais sous 0).
- **Conjugaison** : la forme seule ou précédée d'un pronom sujet est juste ; la forme d'une autre personne du même temps est fausse même à une lettre près (« tienes » pour « tiene ») ; les vraies fautes de frappe restent tolérées. Les items verbe restent au palier 1 (un seul exercice).
- **Fiche d'un nouveau verbe** : tableau des 6 formes du temps ; l'audio lit les 6 formes.
- **Phrase** (§ 4.1, règle 6) : juste si elle correspond à une réponse acceptée ; sinon, si elle reprend au moins la moitié des mots d'un modèle, l'utilisateur se juge en voyant le modèle (« J'avais juste », « À peu près », « Raté ») ; en dessous, fausse. La spec ne prévoyait ce jugement que pour les situations.
- **Situation** : juste si elle reproduit le modèle ; sinon incertaine (jugement) si tous les groupes de mots-clés sont présents ; fausse s'il en manque, avec « Il manquait : … ». La réplique du personnage est lue à l'affichage, et un bouton « Écouter » la relit.
- **Temps de réponse** d'une réponse jugée : mesuré au moment où elle est donnée, pas après le jugement.
- **Contenu manquant** : si l'exercice prévu n'a pas de contenu (contenu modifié depuis la composition), la carte redescend vers l'exercice du palier inférieur.
- **Contenu de Madrid** : une phrase de 6 mots au plus pour chacun des 45 items, une situation pour 36 d'entre eux.
- **Données** : `ItemState.personErrors` et `SessionStep.person` sont facultatifs ; ni Dexie ni la sauvegarde ne changent de version.

---

### Tâche 1 : vérification des conjugaisons, phrases et situations (`checker`)

**Files:**
- Modify: `src/checker/check.ts`, `src/checker/checker.test.ts`, `src/checker/spoken.ts`
- Create: `src/checker/production.ts`, `src/checker/production.test.ts`
- Modify: `JOURNAL.md`, `A_FAIRE.md`

**Interfaces:**
- Produces :
  - `CheckTarget.reject?: string[]` : réponses fausses même proches de l'attendue, comparées sans accents.
  - `production.ts` : `interface ProductionResult { outcome: CheckResult['outcome'] | 'uncertain'; expected: string; missing: string[] }`, `containsKeyword(answerWords, keyword)`, `missingKeywords(input, groups): string[]`, `checkSituation(input, { keywords, modelEs }): ProductionResult`, `checkSentence(input, { es, accept }): ProductionResult`, `SENTENCE_OVERLAP = 0.5`.
  - `spoken.ts` : `interface Verdict { outcome: CheckResult['outcome'] | 'uncertain' }`, `bestSpoken<R extends Verdict>(alternatives, check: (text) => R): R & { heard: string }` ; `checkSpoken(alternatives, target)` garde sa signature et s'appuie dessus. Rang : exact < accent < article = typo < uncertain < wrong.

- [ ] **Étape 1 : créer la branche** — `git checkout main && git checkout -b m4-conjugaison`

- [ ] **Étape 2 : tests qui échouent** — ajouter à la fin de `src/checker/checker.test.ts` :

```diff
@@ -116,3 +116,24 @@ describe('hintFor', () => {
     expect(hintFor('el billete', 0)).toBe('')
   })
 })
+
+describe('checkAnswer — formes refusées (conjugaison)', () => {
+  const tiene: CheckTarget = { answers: ['tiene', 'él tiene'], reject: ['tengo', 'tienes', 'tenemos', 'tenéis', 'tienen'] }
+
+  it('une autre personne du même temps est fausse, même à une lettre près', () => {
+    expect(checkAnswer('tienes', tiene).outcome).toBe('wrong')
+    expect(checkAnswer('tienen', tiene).outcome).toBe('wrong')
+  })
+
+  it('les vraies fautes de frappe et le pronom restent acceptés', () => {
+    expect(checkAnswer('tine', tiene).outcome).toBe('typo')
+    expect(checkAnswer('él tiene', tiene).outcome).toBe('exact')
+    expect(checkAnswer('el tiene', tiene).outcome).toBe('accent')
+  })
+
+  it('comparaison sans accents : « estas » est refusé quand « está » est attendu', () => {
+    const esta: CheckTarget = { answers: ['está'], reject: ['estoy', 'estás', 'estamos', 'estáis', 'están'] }
+    expect(checkAnswer('estas', esta).outcome).toBe('wrong')
+    expect(checkAnswer('esta', esta).outcome).toBe('accent')
+  })
+})
```

Créer `src/checker/production.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { checkSentence, checkSituation, missingKeywords } from './production'
import { bestSpoken } from './spoken'

const room = {
  keywords: [['habitacion', 'cuarto'], ['dos noches']],
  modelEs: 'Una habitación para dos noches, por favor.',
}

describe('missingKeywords', () => {
  it('cherche chaque groupe de synonymes, sans accents, expressions de plusieurs mots comprises', () => {
    expect(missingKeywords('Quiero una habitación para dos noches', room.keywords)).toEqual([])
    expect(missingKeywords('Un cuarto, dos noches', room.keywords)).toEqual([])
    expect(missingKeywords('Una habitacion por favor', room.keywords)).toEqual(['dos noches'])
  })

  it('tolère une faute de frappe par mot-clé assez long', () => {
    expect(missingKeywords('una habitasion para dos noches', room.keywords)).toEqual([])
  })

  it('ne confond pas un mot-clé avec un morceau de mot', () => {
    expect(missingKeywords('dosnoches', [['dos noches']])).toEqual(['dos noches'])
  })
})

describe('checkSituation', () => {
  it('modèle reproduit : juste, avec les tolérances habituelles', () => {
    expect(checkSituation('Una habitación para dos noches, por favor', room).outcome).toBe('exact')
    expect(checkSituation('una habitacion para dos noches por favor', room).outcome).toBe('accent')
  })

  it('autre tournure avec tous les mots-clés : incertaine', () => {
    expect(checkSituation('Quiero un cuarto dos noches', room)).toEqual({ outcome: 'uncertain', expected: room.modelEs, missing: [] })
  })

  it('mot-clé absent ou réponse vide : fausse', () => {
    expect(checkSituation('Quiero una habitación', room)).toMatchObject({ outcome: 'wrong', missing: ['dos noches'] })
    expect(checkSituation('  ', room).outcome).toBe('wrong')
  })
})

describe('checkSentence', () => {
  const sentence = { es: 'Tengo una reserva.', accept: ['Tengo una reservación.'] }

  it('juste si elle correspond à une réponse acceptée', () => {
    expect(checkSentence('tengo una reserva', sentence).outcome).toBe('exact')
    expect(checkSentence('Tengo una reservación', sentence).outcome).toBe('exact')
  })

  it('autre tournure qui reprend la moitié des mots : incertaine ; sinon fausse', () => {
    expect(checkSentence('Yo tengo la reserva', sentence).outcome).toBe('uncertain')
    expect(checkSentence('Hola buenos días', sentence).outcome).toBe('wrong')
    expect(checkSentence('', sentence).outcome).toBe('wrong')
  })
})

describe('bestSpoken', () => {
  it('préfère une transcription juste, puis incertaine, à une fausse', () => {
    const check = (text: string) => checkSituation(text, room)
    expect(bestSpoken(['una sola', 'un cuarto dos noches'], check)).toMatchObject({ outcome: 'uncertain', heard: 'un cuarto dos noches' })
    expect(bestSpoken(['un cuarto 2 noches', 'una habitación para 2 noches por favor'], check)).toMatchObject({ outcome: 'exact' })
  })
})
```

- [ ] **Étape 3 : vérifier l'échec** — `npx vitest run src/checker` : FAIL (`reject` ignoré, module `./production` introuvable, `bestSpoken` absent).

- [ ] **Étape 4 : implémenter** — `src/checker/check.ts` :

```diff
@@ -9,6 +9,11 @@ export interface CheckTarget {
   answers: string[]
   /** Renseigné pour les noms : l'article devient obligatoire. */
   gender?: Gender
+  /**
+   * Réponses fausses même si elles sont proches de l'attendue (conjugaison : les autres
+   * personnes du même temps). Comparées sans accents.
+   */
+  reject?: string[]
 }
 
 export interface CheckResult {
@@ -43,6 +48,7 @@ export function checkAnswer(rawInput: string, target: CheckTarget): CheckResult
   if (answers.includes(input)) return result('exact')
 
   const bare = stripAccents(input)
+  if (target.reject?.some((r) => stripAccents(normalize(r)) === bare)) return result('wrong')
   const bareAnswers = answers.map(stripAccents)
   if (bareAnswers.includes(bare)) return result('accent')
 
```

`src/checker/spoken.ts` :

```diff
@@ -5,7 +5,12 @@ export interface SpokenResult extends CheckResult {
   heard: string
 }
 
-const RANK: Record<CheckResult['outcome'], number> = { exact: 0, accent: 1, article: 2, typo: 2, wrong: 3 }
+/** Verdict d'une vérification ; `uncertain` : l'utilisateur juge lui-même (spec § 4.1, règle 6). */
+export interface Verdict {
+  outcome: CheckResult['outcome'] | 'uncertain'
+}
+
+const RANK: Record<Verdict['outcome'], number> = { exact: 0, accent: 1, article: 2, typo: 2, uncertain: 3, wrong: 4 }
 
 /** Nombres que la reconnaissance transcrit en chiffres (« a las 10 »), écrits en lettres comme dans le contenu. */
 const NUMBERS: Record<string, string> = {
@@ -57,15 +62,20 @@ function spellNumbers(text: string): string {
 
 /**
  * Vérifie une réponse dictée (spec § 4.1, « Voix ») : chaque transcription proposée par la
- * reconnaissance passe par les mêmes règles, et la meilleure est retenue. À égalité, la
- * première (la plus probable selon le navigateur) l'emporte.
+ * reconnaissance passe par la même vérification (`check`), et la meilleure est retenue. À égalité,
+ * la première (la plus probable selon le navigateur) l'emporte.
  */
-export function checkSpoken(alternatives: string[], target: CheckTarget): SpokenResult {
-  let best: SpokenResult | null = null
+export function bestSpoken<R extends Verdict>(alternatives: string[], check: (text: string) => R): R & { heard: string } {
+  let best: (R & { heard: string }) | null = null
   for (const heard of alternatives) {
     if (heard.trim() === '') continue
-    const result = { ...checkAnswer(spellNumbers(heard), target), heard: heard.trim() }
+    const result = { ...check(spellNumbers(heard)), heard: heard.trim() }
     if (best === null || RANK[result.outcome] < RANK[best.outcome]) best = result
   }
-  return best ?? { ...checkAnswer('', target), heard: '' }
+  return best ?? { ...check(''), heard: '' }
+}
+
+/** Réponse dictée à un mot, une expression ou une phrase à trous. */
+export function checkSpoken(alternatives: string[], target: CheckTarget): SpokenResult {
+  return bestSpoken(alternatives, (text) => checkAnswer(text, target))
 }
```

Créer `src/checker/production.ts` :

```ts
import { checkAnswer, type CheckResult } from './check'
import { allowedTypos, levenshtein, normalize, stripAccents } from './normalize'

/** Résultat d'une production libre (phrase, situation) ; `uncertain` : l'utilisateur juge lui-même. */
export interface ProductionResult {
  outcome: CheckResult['outcome'] | 'uncertain'
  /** Modèle affiché après la réponse. */
  expected: string
  /** Premier mot-clé de chaque groupe absent de la réponse (situations). */
  missing: string[]
}

const wordsOf = (text: string) => stripAccents(normalize(text)).split(' ').filter((w) => w !== '')
const near = (word: string, wanted: string) => levenshtein(word, wanted) <= allowedTypos(wanted.length)

/** Le mot-clé (un ou plusieurs mots) figure-t-il dans la réponse, sans accents, fautes de frappe tolérées mot à mot ? */
export function containsKeyword(answerWords: string[], keyword: string): boolean {
  const wanted = wordsOf(keyword)
  if (wanted.length === 0) return false
  for (let start = 0; start + wanted.length <= answerWords.length; start++) {
    if (wanted.every((word, i) => near(answerWords[start + i], word))) return true
  }
  return false
}

/** Groupes de synonymes dont aucun mot-clé n'apparaît ; on renvoie le premier mot-clé de chacun. */
export function missingKeywords(input: string, groups: string[][]): string[] {
  const answerWords = wordsOf(input)
  return groups.filter((group) => !group.some((keyword) => containsKeyword(answerWords, keyword))).map((group) => group[0])
}

/**
 * Réponse en situation (spec § 4.1, règle 6) : juste si elle correspond au modèle (accents et
 * fautes de frappe tolérés comme ailleurs) ; sinon incertaine si tous les groupes de mots-clés
 * sont présents (l'utilisateur juge en voyant le modèle), fausse s'il en manque.
 */
export function checkSituation(input: string, situation: { keywords: string[][]; modelEs: string }): ProductionResult {
  const typed = checkAnswer(input, { answers: [situation.modelEs] })
  if (typed.correct) return { outcome: typed.outcome, expected: situation.modelEs, missing: [] }
  if (input.trim() === '') return { outcome: 'wrong', expected: situation.modelEs, missing: [] }
  const missing = missingKeywords(input, situation.keywords)
  return { outcome: missing.length === 0 ? 'uncertain' : 'wrong', expected: situation.modelEs, missing }
}

/** Part des mots du modèle à partir de laquelle une traduction différente est jugée par l'utilisateur. */
export const SENTENCE_OVERLAP = 0.5

/**
 * Traduction de phrase (spec § 4.1, règle 6) : juste si elle correspond à une réponse acceptée.
 * Sinon, une phrase qui reprend au moins la moitié des mots d'un modèle est incertaine (une autre
 * tournure peut être correcte) ; en dessous, elle est fausse.
 */
export function checkSentence(input: string, sentence: { es: string; accept: string[] }): ProductionResult {
  const answers = [sentence.es, ...sentence.accept]
  const typed = checkAnswer(input, { answers })
  if (typed.correct) return { outcome: typed.outcome, expected: sentence.es, missing: [] }
  const given = wordsOf(input)
  const overlap = Math.max(
    ...answers.map((answer) => {
      const model = wordsOf(answer)
      return model.filter((word) => given.some((g) => near(g, word))).length / model.length
    }),
  )
  return { outcome: given.length > 0 && overlap >= SENTENCE_OVERLAP ? 'uncertain' : 'wrong', expected: sentence.es, missing: [] }
}
```

- [ ] **Étape 5 : vérifier** — `npx vitest run src/checker` : PASS ; `npm test` et `npm run typecheck` : OK.

- [ ] **Étape 6 : suivi et commit**

`A_FAIRE.md` : inchangé (la ligne « Exécuter le plan du jalon M4 » est déjà en place), sauf découverte.

`JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M4 : vérification des conjugaisons, phrases et situations

- Conjugaison : une autre personne du même temps est refusée même à une lettre près ; les vraies fautes de frappe restent tolérées.
- Phrases et situations (`checker/production`) : mots-clés par groupes de synonymes (sans accents, fautes tolérées), réponse incertaine laissée au jugement de l'utilisateur.
- Réponses dictées : la meilleure transcription est retenue pour toute vérification.

---
```

```bash
git add src/checker JOURNAL.md A_FAIRE.md
git commit -F <fichier contenant « M4 : vérification des conjugaisons, phrases et situations », une ligne vide, puis la ligne Co-Authored-By>
```

---

### Tâche 2 : verbes et contenu de Madrid (`content`)

**Files:**
- Modify: `src/content/types.ts`, `src/content/validate.ts`, `src/content/index.ts`, `src/content/content.test.ts`, `src/app/engine.test.ts` (une ligne)
- Create: `src/content/verbs.ts`, `src/content/verbs.test.ts`, `src/content/verbs.json`
- Replace: `src/content/items/madrid.json`
- Modify: `JOURNAL.md`, `A_FAIRE.md`

**Interfaces:**
- Consumes: `missingKeywords` (tâche 1).
- Produces (tâches 3 à 5) :
  - `types.ts` : `type Tense = 'presente' | 'perfecto' | 'indefinido'`, `type Person = 0 | 1 | 2 | 3 | 4 | 5`, `type Forms`, `interface Verb { id; infinitive; fr; irregular; level; stageId; tags; forms: Record<Tense, Forms> }`, `Item.verb?: { verbId; tense }`, `Content.verbsById: Map<string, Verb>`.
  - `verbs.ts` : `TENSES`, `TENSE_LABELS` (« présent », « passé composé », « passé simple (indefinido) »), `PERSONS` (libellé et pronoms acceptés), `PERSON_COUNT`, `verbItemId`, `verbItems(verb): Item[]`, `conjugated(verb, tense, person): { form; pronouns }`, `VERB_EVERY = 5`, `interleave(items, verbs, every?)`.
  - `validate.ts` : validation de `sentences` et `situations`, `validateVerb(raw)`, `validateVerbs(raws)`.
  - `index.ts` : `buildContent(stages, rawItems, rawVerbs = [])`.

Note : le moteur exclut encore les items `kind: 'verb'` des nouveautés (il les proposera à la tâche 4). Le test « statistiques de l'accueil » de `src/app/engine.test.ts` compte tous les items : il faut l'adapter (étape 4).

- [ ] **Étape 1 : tests qui échouent** — `src/content/content.test.ts` :

```diff
@@ -1,8 +1,10 @@
 import { describe, expect, it } from 'vitest'
-import { validateItem, validateItems } from './validate'
+import { validateItem, validateItems, validateVerb } from './validate'
+import { missingKeywords } from '../checker/production'
 import { buildContent, loadContent } from './index'
 import stagesJson from './stages.json'
 import madridJson from './items/madrid.json'
+import verbsJson from './verbs.json'
 import type { Stage } from './types'
 
 const valid = {
@@ -48,13 +50,13 @@ describe('validateItems', () => {
 
 describe('contenu livré', () => {
   it('ne contient aucune erreur', () => {
-    const { errors } = buildContent(stagesJson as Stage[], [...madridJson])
+    const { errors } = buildContent(stagesJson as Stage[], [...madridJson], [...verbsJson])
     expect(errors).toEqual([])
   })
 
   it("contient au moins 40 items pour l'étape Madrid, tous avec une phrase à trous", () => {
     const content = loadContent()
-    const madrid = content.items.filter((i) => i.stageId === 'madrid')
+    const madrid = content.items.filter((i) => i.stageId === 'madrid' && i.kind !== 'verb')
     expect(madrid.length).toBeGreaterThanOrEqual(40)
     expect(madrid.every((i) => (i.cloze?.length ?? 0) > 0)).toBe(true)
     expect(content.itemsById.get('madrid:el-billete')?.fr).toBe('le billet')
@@ -65,3 +67,82 @@ describe('contenu livré', () => {
     expect(errors[0]).toMatch(/étape inconnue/)
   })
 })
+
+describe('validateItem — phrases et situations', () => {
+  const sentences = [{ fr: 'Tu as le billet ?', es: '¿Tienes el billete?', accept: [] }]
+  const situations = [{ promptEs: '¿Qué desea?', promptFr: 'Demande ton billet.', keywords: [['billete']], modelEs: 'Mi billete, por favor.' }]
+
+  it('accepte des phrases et situations complètes', () => {
+    expect(validateItem({ ...valid, sentences, situations })).toBeNull()
+  })
+
+  it('refuse une phrase sans accept, une situation sans mots-clés ou avec un groupe vide', () => {
+    expect(validateItem({ ...valid, sentences: [{ fr: 'x', es: 'y' }] })).toMatch(/sentences.accept/)
+    expect(validateItem({ ...valid, situations: [{ ...situations[0], keywords: [] }] })).toMatch(/mots-clés/)
+    expect(validateItem({ ...valid, situations: [{ ...situations[0], keywords: [[]] }] })).toMatch(/mots-clés/)
+    expect(validateItem({ ...valid, situations: [{ ...situations[0], modelEs: '' }] })).toMatch(/situation incomplète/)
+  })
+
+  it('refuse une liste cloze.accept qui n’est pas une liste', () => {
+    const cloze = [{ es: '¿Tienes el ___?', fr: 'Tu as le billet ?', answer: 'billete', accept: 'billete' }]
+    expect(validateItem({ ...valid, cloze })).toMatch(/cloze.accept/)
+  })
+})
+
+describe('validateVerb', () => {
+  const verb = {
+    id: 'vivir',
+    infinitive: 'vivir',
+    fr: 'habiter',
+    irregular: false,
+    level: 'A1',
+    stageId: 'madrid',
+    tags: ['verbes'],
+    forms: {
+      presente: ['vivo', 'vives', 'vive', 'vivimos', 'vivís', 'viven'],
+      perfecto: ['he vivido', 'has vivido', 'ha vivido', 'hemos vivido', 'habéis vivido', 'han vivido'],
+      indefinido: ['viví', 'viviste', 'vivió', 'vivimos', 'vivisteis', 'vivieron'],
+    },
+  }
+
+  it('accepte un verbe complet, refuse un temps incomplet', () => {
+    expect(validateVerb(verb)).toBeNull()
+    expect(validateVerb({ ...verb, forms: { ...verb.forms, perfecto: ['he vivido'] } })).toMatch(/6 formes au perfecto/)
+    expect(validateVerb({ ...verb, irregular: 'non' })).toMatch(/irregular/)
+  })
+})
+
+describe('contenu livré — M4', () => {
+  const content = loadContent()
+
+  it('les verbes de Madrid donnent un item de conjugaison par temps, intercalés dans l’étape', () => {
+    expect(content.verbsById.size).toBeGreaterThanOrEqual(6)
+    expect(content.itemsById.get('verb:ser:presente')).toMatchObject({ kind: 'verb', es: 'ser', verb: { verbId: 'ser', tense: 'presente' } })
+    const ids = content.items.map((i) => i.id)
+    expect(ids.indexOf('verb:ser:presente')).toBe(5)
+    expect(ids.indexOf('verb:ser:presente')).toBeLessThan(ids.indexOf('verb:ser:perfecto'))
+  })
+
+  it('chaque situation contient ses propres mots-clés dans son modèle', () => {
+    for (const item of content.items) {
+      for (const situation of item.situations ?? []) {
+        expect(missingKeywords(situation.modelEs, situation.keywords), `${item.id} : ${situation.modelEs}`).toEqual([])
+      }
+    }
+  })
+
+  it('phrases de 6 mots au plus dans les étapes 1 à 4 (spec § 5.7)', () => {
+    const early = new Set(content.stages.filter((s) => s.order <= 4).map((s) => s.id))
+    for (const item of content.items.filter((i) => early.has(i.stageId))) {
+      for (const sentence of item.sentences ?? []) {
+        expect(sentence.es.split(/\s+/).length, `${item.id} : ${sentence.es}`).toBeLessThanOrEqual(6)
+      }
+    }
+  })
+
+  it('au moins 40 items de Madrid ont une phrase et 30 une situation', () => {
+    const madrid = content.items.filter((i) => i.stageId === 'madrid' && i.kind !== 'verb')
+    expect(madrid.filter((i) => i.sentences?.length).length).toBeGreaterThanOrEqual(40)
+    expect(madrid.filter((i) => i.situations?.length).length).toBeGreaterThanOrEqual(30)
+  })
+})
```

Créer `src/content/verbs.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import type { Item, Verb } from './types'
import { conjugated, interleave, verbItems } from './verbs'

const tener: Verb = {
  id: 'tener',
  infinitive: 'tener',
  fr: 'avoir',
  irregular: true,
  level: 'A1',
  stageId: 'madrid',
  tags: ['verbes'],
  forms: {
    presente: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'],
    perfecto: ['he tenido', 'has tenido', 'ha tenido', 'hemos tenido', 'habéis tenido', 'han tenido'],
    indefinido: ['tuve', 'tuviste', 'tuvo', 'tuvimos', 'tuvisteis', 'tuvieron'],
  },
}

describe('verbItems', () => {
  it('un item par temps, avec les tags du temps et de la régularité', () => {
    const items = verbItems(tener)
    expect(items.map((i) => i.id)).toEqual(['verb:tener:presente', 'verb:tener:perfecto', 'verb:tener:indefinido'])
    expect(items[0]).toMatchObject({
      kind: 'verb',
      es: 'tener',
      fr: 'avoir — présent',
      stageId: 'madrid',
      tags: ['verbes', 'presente', 'presente-irregular'],
      verb: { verbId: 'tener', tense: 'presente' },
    })
  })
})

describe('conjugated', () => {
  it('donne la forme et les pronoms acceptés', () => {
    expect(conjugated(tener, 'presente', 3)).toEqual({ form: 'tenemos', pronouns: ['nosotros', 'nosotras'] })
    expect(conjugated(tener, 'indefinido', 2)).toEqual({ form: 'tuvo', pronouns: ['él', 'ella', 'usted'] })
  })
})

describe('interleave', () => {
  const word = (n: number) => ({ id: `w${n}` }) as Item
  const verb = (n: number) => ({ id: `v${n}` }) as Item

  it('glisse un verbe tous les N items, puis ajoute les verbes restants', () => {
    const ids = interleave([1, 2, 3, 4, 5].map(word), [1, 2, 3].map(verb), 2).map((i) => i.id)
    expect(ids).toEqual(['w1', 'w2', 'v1', 'w3', 'w4', 'v2', 'w5', 'v3'])
  })
})
```

- [ ] **Étape 2 : vérifier l'échec** — `npx vitest run src/content` : FAIL.

- [ ] **Étape 3 : implémenter** — `src/content/types.ts` :

```diff
@@ -24,6 +24,25 @@ export interface Situation {
   modelEs: string
 }
 
+/** Temps verbaux de la v1, dans l'ordre où le voyage les introduit (spec § 5.7). */
+export type Tense = 'presente' | 'perfecto' | 'indefinido'
+
+/** Les 6 personnes : yo, tú, él/ella/usted, nosotros, vosotros, ellos/ellas/ustedes. */
+export type Person = 0 | 1 | 2 | 3 | 4 | 5
+
+export type Forms = [string, string, string, string, string, string]
+
+export interface Verb {
+  id: string
+  infinitive: string
+  fr: string
+  irregular: boolean
+  level: Level
+  stageId: StageId
+  tags: string[]
+  forms: Record<Tense, Forms>
+}
+
 export interface Item {
   id: string
   kind: 'word' | 'phrase' | 'verb'
@@ -38,6 +57,8 @@ export interface Item {
   sentences?: Sentence[]
   situations?: Situation[]
   source: 'core' | 'anki' | 'pdf' | 'user'
+  /** Items de conjugaison : un couple (verbe, temps), par exemple `verb:tener:presente` (spec § 5.1). */
+  verb?: { verbId: string; tense: Tense }
 }
 
 export interface Stage {
@@ -52,4 +73,5 @@ export interface Content {
   stages: Stage[]
   items: Item[]
   itemsById: Map<string, Item>
+  verbsById: Map<string, Verb>
 }
```

Créer `src/content/verbs.ts` :

```ts
import type { Item, Person, Tense, Verb } from './types'

export const TENSES: Tense[] = ['presente', 'perfecto', 'indefinido']

export const TENSE_LABELS: Record<Tense, string> = {
  presente: 'présent',
  perfecto: 'passé composé',
  indefinido: 'passé simple (indefinido)',
}

/** Libellé affiché et pronoms acceptés devant la forme, pour chaque personne. */
export const PERSONS: { label: string; pronouns: string[] }[] = [
  { label: 'yo', pronouns: ['yo'] },
  { label: 'tú', pronouns: ['tú'] },
  { label: 'él / ella / usted', pronouns: ['él', 'ella', 'usted'] },
  { label: 'nosotros', pronouns: ['nosotros', 'nosotras'] },
  { label: 'vosotros', pronouns: ['vosotros', 'vosotras'] },
  { label: 'ellos / ellas / ustedes', pronouns: ['ellos', 'ellas', 'ustedes'] },
]

export const PERSON_COUNT = PERSONS.length

/** Identifiant de l'item de conjugaison d'un verbe à un temps. */
export const verbItemId = (verbId: string, tense: Tense) => `verb:${verbId}:${tense}`

/** Un item de conjugaison par couple (verbe, temps) (spec § 5.1). */
export function verbItems(verb: Verb): Item[] {
  return TENSES.map((tense) => ({
    id: verbItemId(verb.id, tense),
    kind: 'verb',
    es: verb.infinitive,
    fr: `${verb.fr} — ${TENSE_LABELS[tense]}`,
    accept: [],
    level: verb.level,
    stageId: verb.stageId,
    tags: [...verb.tags, tense, `${tense}-${verb.irregular ? 'irregular' : 'regular'}`],
    source: 'core',
    verb: { verbId: verb.id, tense },
  }))
}

/** Forme attendue et pronoms acceptés devant elle. */
export function conjugated(verb: Verb, tense: Tense, person: Person): { form: string; pronouns: string[] } {
  return { form: verb.forms[tense][person], pronouns: PERSONS[person].pronouns }
}

/** Un item de conjugaison est glissé tous les VERB_EVERY items de son étape. */
export const VERB_EVERY = 5

/**
 * Intercale les items de conjugaison parmi les autres items d'une même étape, pour que les
 * verbes arrivent tôt dans le voyage plutôt qu'après tout le vocabulaire de l'étape.
 */
export function interleave(items: Item[], verbs: Item[], every = VERB_EVERY): Item[] {
  const result: Item[] = []
  let next = 0
  items.forEach((item, index) => {
    result.push(item)
    if ((index + 1) % every === 0 && next < verbs.length) result.push(verbs[next++])
  })
  return [...result, ...verbs.slice(next)]
}
```

Créer `src/content/verbs.json` (formes vérifiées, espagnol d'Espagne) :

```json
[
  { "id": "ser", "infinitive": "ser", "fr": "être (identité, origine)", "irregular": true, "level": "A1", "stageId": "madrid", "tags": ["verbes"],
    "forms": {
      "presente": ["soy", "eres", "es", "somos", "sois", "son"],
      "perfecto": ["he sido", "has sido", "ha sido", "hemos sido", "habéis sido", "han sido"],
      "indefinido": ["fui", "fuiste", "fue", "fuimos", "fuisteis", "fueron"] } },
  { "id": "tener", "infinitive": "tener", "fr": "avoir", "irregular": true, "level": "A1", "stageId": "madrid", "tags": ["verbes"],
    "forms": {
      "presente": ["tengo", "tienes", "tiene", "tenemos", "tenéis", "tienen"],
      "perfecto": ["he tenido", "has tenido", "ha tenido", "hemos tenido", "habéis tenido", "han tenido"],
      "indefinido": ["tuve", "tuviste", "tuvo", "tuvimos", "tuvisteis", "tuvieron"] } },
  { "id": "estar", "infinitive": "estar", "fr": "être (lieu, état)", "irregular": true, "level": "A1", "stageId": "madrid", "tags": ["verbes"],
    "forms": {
      "presente": ["estoy", "estás", "está", "estamos", "estáis", "están"],
      "perfecto": ["he estado", "has estado", "ha estado", "hemos estado", "habéis estado", "han estado"],
      "indefinido": ["estuve", "estuviste", "estuvo", "estuvimos", "estuvisteis", "estuvieron"] } },
  { "id": "llamarse", "infinitive": "llamarse", "fr": "s'appeler", "irregular": false, "level": "A1", "stageId": "madrid", "tags": ["verbes", "pronominaux"],
    "forms": {
      "presente": ["me llamo", "te llamas", "se llama", "nos llamamos", "os llamáis", "se llaman"],
      "perfecto": ["me he llamado", "te has llamado", "se ha llamado", "nos hemos llamado", "os habéis llamado", "se han llamado"],
      "indefinido": ["me llamé", "te llamaste", "se llamó", "nos llamamos", "os llamasteis", "se llamaron"] } },
  { "id": "hablar", "infinitive": "hablar", "fr": "parler", "irregular": false, "level": "A1", "stageId": "madrid", "tags": ["verbes"],
    "forms": {
      "presente": ["hablo", "hablas", "habla", "hablamos", "habláis", "hablan"],
      "perfecto": ["he hablado", "has hablado", "ha hablado", "hemos hablado", "habéis hablado", "han hablado"],
      "indefinido": ["hablé", "hablaste", "habló", "hablamos", "hablasteis", "hablaron"] } },
  { "id": "vivir", "infinitive": "vivir", "fr": "habiter, vivre", "irregular": false, "level": "A1", "stageId": "madrid", "tags": ["verbes"],
    "forms": {
      "presente": ["vivo", "vives", "vive", "vivimos", "vivís", "viven"],
      "perfecto": ["he vivido", "has vivido", "ha vivido", "hemos vivido", "habéis vivido", "han vivido"],
      "indefinido": ["viví", "viviste", "vivió", "vivimos", "vivisteis", "vivieron"] } }
]
```

`src/content/validate.ts` :

```diff
@@ -1,4 +1,5 @@
-import type { Item } from './types'
+import type { Item, Verb } from './types'
+import { TENSES } from './verbs'
 
 export interface ValidationResult {
   items: Item[]
@@ -39,9 +40,67 @@ export function validateItem(raw: unknown): string | null {
       if (c.accept !== undefined && !isTextList(c.accept)) return `${id} : cloze.accept doit être une liste`
     }
   }
+  if (r.sentences !== undefined) {
+    if (!Array.isArray(r.sentences)) return `${id} : sentences doit être une liste`
+    for (const s of r.sentences as Record<string, unknown>[]) {
+      if (!isText(s?.es) || !isText(s?.fr)) return `${id} : phrase incomplète`
+      if (!isTextList(s.accept)) return `${id} : sentences.accept doit être une liste`
+    }
+  }
+  if (r.situations !== undefined) {
+    if (!Array.isArray(r.situations)) return `${id} : situations doit être une liste`
+    for (const s of r.situations as Record<string, unknown>[]) {
+      if (!isText(s?.promptEs) || !isText(s?.promptFr) || !isText(s?.modelEs)) return `${id} : situation incomplète`
+      const groups = s.keywords
+      if (!Array.isArray(groups) || groups.length === 0 || !groups.every((g) => isTextList(g) && g.length > 0 && g.every(isText))) {
+        return `${id} : situation sans mots-clés`
+      }
+    }
+  }
+  return null
+}
+
+/** Renvoie un message d'erreur, ou null si le verbe est valide (6 formes par temps). */
+export function validateVerb(raw: unknown): string | null {
+  if (typeof raw !== 'object' || raw === null) return 'verbe qui n’est pas un objet'
+  const r = raw as Record<string, unknown>
+  if (!isText(r.id)) return 'verbe sans id'
+  const id = r.id
+  if (!isText(r.infinitive) || !isText(r.fr)) return `${id} : infinitif ou fr manquant`
+  if (typeof r.irregular !== 'boolean') return `${id} : irregular invalide`
+  if (r.level !== 'A1' && r.level !== 'A2') return `${id} : level invalide`
+  if (!isText(r.stageId)) return `${id} : stageId manquant`
+  if (!isTextList(r.tags)) return `${id} : tags doit être une liste`
+  const forms = r.forms as Record<string, unknown> | undefined
+  if (typeof forms !== 'object' || forms === null) return `${id} : formes manquantes`
+  for (const tense of TENSES) {
+    const list = forms[tense]
+    if (!isTextList(list) || list.length !== 6 || !list.every(isText)) return `${id} : il faut 6 formes au ${tense}`
+  }
   return null
 }
 
+export function validateVerbs(raws: unknown[]): { verbs: Verb[]; errors: string[] } {
+  const verbs: Verb[] = []
+  const errors: string[] = []
+  const seen = new Set<string>()
+  for (const raw of raws) {
+    const error = validateVerb(raw)
+    if (error) {
+      errors.push(error)
+      continue
+    }
+    const verb = raw as Verb
+    if (seen.has(verb.id)) {
+      errors.push(`${verb.id} : verbe en double`)
+      continue
+    }
+    seen.add(verb.id)
+    verbs.push(verb)
+  }
+  return { verbs, errors }
+}
+
 export function validateItems(raws: unknown[]): ValidationResult {
   const items: Item[] = []
   const errors: string[] = []
```

`src/content/index.ts` :

```diff
@@ -1,27 +1,50 @@
 import stagesJson from './stages.json'
 import madridJson from './items/madrid.json'
-import { validateItems } from './validate'
-import type { Content, Stage } from './types'
+import verbsJson from './verbs.json'
+import { validateItems, validateVerbs } from './validate'
+import { interleave, TENSES, verbItems } from './verbs'
+import type { Content, Item, Stage } from './types'
 
-export function buildContent(stages: Stage[], rawItems: unknown[]): { content: Content; errors: string[] } {
+/**
+ * Valide et assemble le contenu. Les items de conjugaison (un par verbe et par temps) sont
+ * intercalés parmi les items de leur étape, dans l'ordre des étapes.
+ */
+export function buildContent(stages: Stage[], rawItems: unknown[], rawVerbs: unknown[] = []): { content: Content; errors: string[] } {
   const { items, errors } = validateItems(rawItems)
+  const validated = validateVerbs(rawVerbs)
+  errors.push(...validated.errors)
   const order = new Map(stages.map((s) => [s.id, s.order]))
-  const known = items.filter((item) => {
-    if (order.has(item.stageId)) return true
-    errors.push(`${item.id} : étape inconnue "${item.stageId}"`)
+  const known = <T extends { id: string; stageId: string }>(entry: T) => {
+    if (order.has(entry.stageId)) return true
+    errors.push(`${entry.id} : étape inconnue "${entry.stageId}"`)
     return false
-  })
-  // Tri stable : ordre des étapes, puis ordre des fichiers.
-  known.sort((a, b) => (order.get(a.stageId) ?? 0) - (order.get(b.stageId) ?? 0))
+  }
+  const verbs = validated.verbs.filter(known)
+  const words = items.filter(known)
   const sortedStages = [...stages].sort((a, b) => a.order - b.order)
+  const ordered: Item[] = sortedStages.flatMap((stage) =>
+    interleave(
+      words.filter((item) => item.stageId === stage.id),
+      // Les temps dans l'ordre du voyage : tous les verbes au présent d'abord (tri stable).
+      verbs
+        .filter((verb) => verb.stageId === stage.id)
+        .flatMap(verbItems)
+        .sort((a, b) => TENSES.indexOf(a.verb!.tense) - TENSES.indexOf(b.verb!.tense)),
+    ),
+  )
   return {
-    content: { stages: sortedStages, items: known, itemsById: new Map(known.map((i) => [i.id, i])) },
+    content: {
+      stages: sortedStages,
+      items: ordered,
+      itemsById: new Map(ordered.map((i) => [i.id, i])),
+      verbsById: new Map(verbs.map((v) => [v.id, v])),
+    },
     errors,
   }
 }
 
 export function loadContent(): Content {
-  const { content, errors } = buildContent(stagesJson as Stage[], [...madridJson])
+  const { content, errors } = buildContent(stagesJson as Stage[], [...madridJson], [...verbsJson])
   for (const error of errors) console.warn(`[contenu] ${error}`)
   return content
 }
```

Remplacer `src/content/items/madrid.json` par ce contenu (les lignes existantes sont inchangées, seuls `sentences` et `situations` s'ajoutent ; fin de ligne LF) :

```json
[
  { "id": "madrid:hola", "kind": "phrase", "es": "hola", "fr": "salut / bonjour", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "¡___! Me llamo Ana.", "fr": "Salut ! Je m'appelle Ana.", "answer": "hola" }],
    "sentences": [{ "fr": "Salut, je suis Marta.", "es": "Hola, soy Marta.", "accept": ["Hola, me llamo Marta."] }],
    "situations": [{ "promptEs": "¡Hola! ¿Qué tal?", "promptFr": "Salue-la et dis que ça va très bien.", "keywords": [["hola"], ["bien"]], "modelEs": "¡Hola! Muy bien, gracias." }] },
  { "id": "madrid:buenos-dias", "kind": "phrase", "es": "buenos días", "fr": "bonjour (le matin)", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "___, señora. ¿Cómo está?", "fr": "Bonjour, madame. Comment allez-vous ?", "answer": "buenos días" }],
    "sentences": [{ "fr": "Bonjour, monsieur Pérez.", "es": "Buenos días, señor Pérez.", "accept": [] }],
    "situations": [{ "promptEs": "Buenos días, ¿qué desea?", "promptFr": "Dis bonjour (c'est le matin) et demande un café.", "keywords": [["buenos dias"], ["cafe"]], "modelEs": "Buenos días, un café, por favor." }] },
  { "id": "madrid:buenas-tardes", "kind": "phrase", "es": "buenas tardes", "fr": "bon après-midi / bonsoir (avant la nuit)", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "___, ¿tiene una habitación libre?", "fr": "Bonsoir, vous avez une chambre libre ?", "answer": "buenas tardes" }],
    "sentences": [{ "fr": "Bonsoir, Ana. Ça va ?", "es": "Buenas tardes, Ana. ¿Qué tal?", "accept": [] }],
    "situations": [{ "promptEs": "Buenas tardes, ¿en qué puedo ayudarle?", "promptFr": "Dis bonsoir (il fait encore jour) et dis que tu as une réservation.", "keywords": [["buenas tardes"], ["reserva"]], "modelEs": "Buenas tardes, tengo una reserva." }] },
  { "id": "madrid:buenas-noches", "kind": "phrase", "es": "buenas noches", "fr": "bonne nuit / bonsoir (tard)", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "Me voy a dormir. ¡___!", "fr": "Je vais dormir. Bonne nuit !", "answer": "buenas noches" }],
    "sentences": [{ "fr": "Bonne nuit, à demain.", "es": "Buenas noches, hasta mañana.", "accept": [] }],
    "situations": [{ "promptEs": "Me voy a la cama.", "promptFr": "Souhaite-lui bonne nuit.", "keywords": [["buenas noches"]], "modelEs": "¡Buenas noches!" }] },
  { "id": "madrid:adios", "kind": "phrase", "es": "adiós", "fr": "au revoir", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "___, ¡hasta mañana!", "fr": "Au revoir, à demain !", "answer": "adiós" }],
    "sentences": [{ "fr": "Au revoir et merci.", "es": "Adiós y gracias.", "accept": [] }],
    "situations": [{ "promptEs": "Bueno, me voy. ¡Hasta mañana!", "promptFr": "Dis-lui au revoir.", "keywords": [["adios", "hasta luego", "hasta manana"]], "modelEs": "¡Adiós!" }] },
  { "id": "madrid:hasta-luego", "kind": "phrase", "es": "hasta luego", "fr": "à plus tard / à tout à l'heure", "accept": ["hasta pronto"], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "Me voy. ¡___!", "fr": "J'y vais. À plus tard !", "answer": "hasta luego", "accept": ["hasta pronto"] }],
    "sentences": [{ "fr": "À plus tard, Pablo.", "es": "Hasta luego, Pablo.", "accept": [] }] },
  { "id": "madrid:por-favor", "kind": "phrase", "es": "por favor", "fr": "s'il vous plaît / s'il te plaît", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "Un café, ___.", "fr": "Un café, s'il vous plaît.", "answer": "por favor" }],
    "sentences": [{ "fr": "Un billet, s'il vous plaît.", "es": "Un billete, por favor.", "accept": [] }],
    "situations": [{ "promptEs": "¿Qué va a tomar?", "promptFr": "Commande un café, poliment.", "keywords": [["cafe"], ["por favor"]], "modelEs": "Un café, por favor." }] },
  { "id": "madrid:gracias", "kind": "phrase", "es": "gracias", "fr": "merci", "accept": ["muchas gracias"], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "Muchas ___, es usted muy amable.", "fr": "Merci beaucoup, vous êtes très aimable.", "answer": "gracias" }],
    "sentences": [{ "fr": "Merci beaucoup, madame.", "es": "Muchas gracias, señora.", "accept": [] }],
    "situations": [{ "promptEs": "Aquí tiene su llave.", "promptFr": "Remercie-la.", "keywords": [["gracias"]], "modelEs": "Muchas gracias." }] },
  { "id": "madrid:de-nada", "kind": "phrase", "es": "de nada", "fr": "de rien", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "—Gracias. —___.", "fr": "— Merci. — De rien.", "answer": "de nada" }],
    "sentences": [{ "fr": "De rien, Pedro.", "es": "De nada, Pedro.", "accept": [] }],
    "situations": [{ "promptEs": "¡Muchas gracias por todo!", "promptFr": "Réponds-lui « de rien ».", "keywords": [["de nada"]], "modelEs": "De nada." }] },
  { "id": "madrid:perdone", "kind": "phrase", "es": "perdone", "fr": "pardon / excusez-moi (vouvoiement)", "accept": ["perdón", "disculpe"], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "___, ¿dónde está la salida?", "fr": "Excusez-moi, où est la sortie ?", "answer": "perdone", "accept": ["perdón", "disculpe"] }],
    "sentences": [{ "fr": "Pardon, où est la gare ?", "es": "Perdone, ¿dónde está la estación?", "accept": [] }],
    "situations": [{ "promptEs": "Sí, dígame.", "promptFr": "Excuse-toi poliment et demande où est la sortie.", "keywords": [["perdone", "perdon", "disculpe"], ["donde"], ["salida"]], "modelEs": "Perdone, ¿dónde está la salida?" }] },
  { "id": "madrid:lo-siento", "kind": "phrase", "es": "lo siento", "fr": "je suis désolé(e)", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "___, no hablo bien español.", "fr": "Je suis désolé, je ne parle pas bien espagnol.", "answer": "lo siento" }],
    "sentences": [{ "fr": "Je suis désolé, je ne sais pas.", "es": "Lo siento, no lo sé.", "accept": [] }],
    "situations": [{ "promptEs": "¿Habla usted alemán?", "promptFr": "Excuse-toi : tu ne parles pas allemand.", "keywords": [["lo siento", "perdone", "perdon"], ["no"]], "modelEs": "Lo siento, no hablo alemán." }] },
  { "id": "madrid:me-llamo", "kind": "phrase", "es": "me llamo", "fr": "je m'appelle", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "Hola, ___ Pablo.", "fr": "Salut, je m'appelle Pablo.", "answer": "me llamo" }],
    "sentences": [{ "fr": "Je m'appelle Julie.", "es": "Me llamo Julie.", "accept": ["Soy Julie."] }],
    "situations": [{ "promptEs": "¿Cómo te llamas?", "promptFr": "Dis-lui que tu t'appelles Julie.", "keywords": [["me llamo", "soy"], ["julie"]], "modelEs": "Me llamo Julie." }] },
  { "id": "madrid:como-te-llamas", "kind": "phrase", "es": "¿cómo te llamas?", "fr": "comment tu t'appelles ?", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation", "questions"], "source": "core",
    "cloze": [{ "es": "Hola, yo soy Lucía. ¿___?", "fr": "Salut, moi c'est Lucía. Comment tu t'appelles ?", "answer": "cómo te llamas" }],
    "sentences": [{ "fr": "Et toi, comment tu t'appelles ?", "es": "¿Y tú, cómo te llamas?", "accept": ["Y tú, ¿cómo te llamas?"] }],
    "situations": [{ "promptEs": "Hola, bienvenido a Madrid.", "promptFr": "Demande-lui comment il s'appelle.", "keywords": [["como te llamas", "como se llama"]], "modelEs": "¿Cómo te llamas?" }] },
  { "id": "madrid:encantado", "kind": "phrase", "es": "encantado", "fr": "enchanté(e)", "accept": ["encantada", "mucho gusto"], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "—Me llamo Carmen. —___, yo soy Marc.", "fr": "— Je m'appelle Carmen. — Enchanté, moi c'est Marc.", "answer": "encantado", "accept": ["encantada", "mucho gusto"] }],
    "sentences": [{ "fr": "Enchanté, je suis Marc.", "es": "Encantado, soy Marc.", "accept": ["Encantado, me llamo Marc."] }],
    "situations": [{ "promptEs": "Te presento a mi amiga Lucía.", "promptFr": "Dis que tu es enchanté(e).", "keywords": [["encantado", "encantada", "mucho gusto"]], "modelEs": "Encantado." }] },
  { "id": "madrid:que-tal", "kind": "phrase", "es": "¿qué tal?", "fr": "ça va ? / comment ça va ?", "accept": ["¿cómo estás?"], "level": "A1", "stageId": "madrid", "tags": ["salutations", "questions"], "source": "core",
    "cloze": [{ "es": "Hola, Juan, ¿___?", "fr": "Salut Juan, ça va ?", "answer": "qué tal", "accept": ["cómo estás"] }],
    "sentences": [{ "fr": "Salut Juan, ça va ?", "es": "Hola, Juan, ¿qué tal?", "accept": [] }],
    "situations": [{ "promptEs": "¡Hola! ¡Cuánto tiempo!", "promptFr": "Demande-lui comment ça va.", "keywords": [["que tal", "como estas"]], "modelEs": "¿Qué tal?" }] },
  { "id": "madrid:muy-bien", "kind": "phrase", "es": "muy bien", "fr": "très bien", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "—¿Qué tal? —___, gracias.", "fr": "— Ça va ? — Très bien, merci.", "answer": "muy bien" }],
    "sentences": [{ "fr": "Très bien, et toi ?", "es": "Muy bien, ¿y tú?", "accept": [] }],
    "situations": [{ "promptEs": "¿Qué tal estás?", "promptFr": "Dis que tu vas très bien, merci.", "keywords": [["muy bien"], ["gracias"]], "modelEs": "Muy bien, gracias." }] },
  { "id": "madrid:soy-frances", "kind": "phrase", "es": "soy francés", "fr": "je suis français(e)", "accept": ["soy francesa"], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "___ y vivo en Lyon.", "fr": "Je suis français et j'habite à Lyon.", "answer": "soy francés", "accept": ["soy francesa"] }],
    "sentences": [{ "fr": "Je suis français, de Lyon.", "es": "Soy francés, de Lyon.", "accept": ["Soy francesa, de Lyon."] }],
    "situations": [{ "promptEs": "¿De dónde eres?", "promptFr": "Dis que tu es français(e).", "keywords": [["frances", "francesa", "de francia"]], "modelEs": "Soy francés." }] },
  { "id": "madrid:vivo-en", "kind": "phrase", "es": "vivo en", "fr": "j'habite à", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "___ París, ¿y tú?", "fr": "J'habite à Paris, et toi ?", "answer": "vivo en" }],
    "sentences": [{ "fr": "J'habite à Paris.", "es": "Vivo en París.", "accept": [] }],
    "situations": [{ "promptEs": "¿Dónde vives?", "promptFr": "Dis que tu habites à Lyon.", "keywords": [["vivo"], ["lyon"]], "modelEs": "Vivo en Lyon." }] },
  { "id": "madrid:estoy-de-vacaciones", "kind": "phrase", "es": "estoy de vacaciones", "fr": "je suis en vacances", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "No trabajo esta semana, ___.", "fr": "Je ne travaille pas cette semaine, je suis en vacances.", "answer": "estoy de vacaciones" }],
    "sentences": [{ "fr": "Je suis en vacances à Madrid.", "es": "Estoy de vacaciones en Madrid.", "accept": [] }],
    "situations": [{ "promptEs": "¿Estás aquí por trabajo?", "promptFr": "Réponds que non : tu es en vacances.", "keywords": [["no"], ["vacaciones"]], "modelEs": "No, estoy de vacaciones." }] },
  { "id": "madrid:donde-esta", "kind": "phrase", "es": "¿dónde está?", "fr": "où est… ?", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["questions", "ville"], "source": "core",
    "cloze": [{ "es": "¿___ la estación?", "fr": "Où est la gare ?", "answer": "dónde está" }],
    "sentences": [{ "fr": "Où est l'hôtel ?", "es": "¿Dónde está el hotel?", "accept": [] }],
    "situations": [{ "promptEs": "Hola, ¿necesitas ayuda?", "promptFr": "Demande où est la gare.", "keywords": [["donde"], ["estacion"]], "modelEs": "¿Dónde está la estación?" }] },
  { "id": "madrid:cuanto-cuesta", "kind": "phrase", "es": "¿cuánto cuesta?", "fr": "combien ça coûte ?", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["questions"], "source": "core",
    "cloze": [{ "es": "¿___ el taxi al centro?", "fr": "Combien coûte le taxi pour le centre-ville ?", "answer": "cuánto cuesta" }],
    "sentences": [{ "fr": "Combien coûte le billet ?", "es": "¿Cuánto cuesta el billete?", "accept": [] }],
    "situations": [{ "promptEs": "Este billete es para Toledo.", "promptFr": "Demande combien il coûte.", "keywords": [["cuanto"]], "modelEs": "¿Cuánto cuesta?" }] },
  { "id": "madrid:el-aeropuerto", "kind": "word", "es": "el aeropuerto", "fr": "l'aéroport", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "Llego al ___ a las diez.", "fr": "J'arrive à l'aéroport à dix heures.", "answer": "aeropuerto" }],
    "sentences": [{ "fr": "Je vais à l'aéroport.", "es": "Voy al aeropuerto.", "accept": [] }],
    "situations": [{ "promptEs": "¿Adónde le llevo?", "promptFr": "Dis au chauffeur : à l'aéroport, s'il vous plaît.", "keywords": [["aeropuerto"]], "modelEs": "Al aeropuerto, por favor." }] },
  { "id": "madrid:el-avion", "kind": "word", "es": "el avión", "fr": "l'avion", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "El ___ sale a las ocho.", "fr": "L'avion part à huit heures.", "answer": "avión" }],
    "sentences": [{ "fr": "L'avion arrive tard.", "es": "El avión llega tarde.", "accept": [] }] },
  { "id": "madrid:el-billete", "kind": "word", "es": "el billete", "fr": "le billet", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "¿Tienes el ___ de avión?", "fr": "Tu as le billet d'avion ?", "answer": "billete" }],
    "sentences": [{ "fr": "J'ai le billet.", "es": "Tengo el billete.", "accept": [] }],
    "situations": [{ "promptEs": "Su billete, por favor.", "promptFr": "Tends-lui ton billet : « voici le billet ».", "keywords": [["aqui tiene", "aqui esta", "tenga"], ["billete"]], "modelEs": "Aquí tiene el billete." }] },
  { "id": "madrid:el-pasaporte", "kind": "word", "es": "el pasaporte", "fr": "le passeport", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "Aquí tiene mi ___.", "fr": "Voici mon passeport.", "answer": "pasaporte" }],
    "sentences": [{ "fr": "Voici mon passeport.", "es": "Aquí tiene mi pasaporte.", "accept": ["Aquí está mi pasaporte."] }],
    "situations": [{ "promptEs": "Pasaporte, por favor.", "promptFr": "Donne ton passeport : « voici mon passeport ».", "keywords": [["aqui tiene", "aqui esta", "tenga"]], "modelEs": "Aquí tiene mi pasaporte." }] },
  { "id": "madrid:la-maleta", "kind": "word", "es": "la maleta", "fr": "la valise", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "Mi ___ es azul.", "fr": "Ma valise est bleue.", "answer": "maleta" }],
    "sentences": [{ "fr": "Ma valise est rouge.", "es": "Mi maleta es roja.", "accept": [] }],
    "situations": [{ "promptEs": "¿Puedo ayudarle?", "promptFr": "Dis que tu ne trouves pas ta valise.", "keywords": [["no"], ["maleta"]], "modelEs": "No encuentro mi maleta." }] },
  { "id": "madrid:el-equipaje", "kind": "word", "es": "el equipaje", "fr": "les bagages", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "¿Dónde recojo el ___?", "fr": "Où est-ce que je récupère les bagages ?", "answer": "equipaje" }],
    "sentences": [{ "fr": "Où sont les bagages ?", "es": "¿Dónde está el equipaje?", "accept": [] }] },
  { "id": "madrid:la-salida", "kind": "word", "es": "la salida", "fr": "la sortie", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport", "ville"], "source": "core",
    "cloze": [{ "es": "La ___ está a la izquierda.", "fr": "La sortie est à gauche.", "answer": "salida" }],
    "sentences": [{ "fr": "La sortie est là-bas.", "es": "La salida está allí.", "accept": ["La salida está ahí."] }] },
  { "id": "madrid:el-taxi", "kind": "word", "es": "el taxi", "fr": "le taxi", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["transports"], "source": "core",
    "cloze": [{ "es": "Tomo un ___ hasta el hotel.", "fr": "Je prends un taxi jusqu'à l'hôtel.", "answer": "taxi" }],
    "sentences": [{ "fr": "Je prends un taxi.", "es": "Tomo un taxi.", "accept": ["Cojo un taxi."] }],
    "situations": [{ "promptEs": "¿Cómo vas al hotel?", "promptFr": "Dis que tu prends un taxi.", "keywords": [["taxi"]], "modelEs": "Tomo un taxi." }] },
  { "id": "madrid:el-tren", "kind": "word", "es": "el tren", "fr": "le train", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["transports"], "source": "core",
    "cloze": [{ "es": "Voy a Toledo en ___.", "fr": "Je vais à Tolède en train.", "answer": "tren" }],
    "sentences": [{ "fr": "Le train part à huit heures.", "es": "El tren sale a las ocho.", "accept": [] }],
    "situations": [{ "promptEs": "¿Cómo vas a Toledo?", "promptFr": "Dis que tu y vas en train.", "keywords": [["tren"]], "modelEs": "Voy en tren." }] },
  { "id": "madrid:la-estacion", "kind": "word", "es": "la estación", "fr": "la gare", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["transports", "ville"], "source": "core",
    "cloze": [{ "es": "El tren sale de la ___ de Atocha.", "fr": "Le train part de la gare d'Atocha.", "answer": "estación" }],
    "sentences": [{ "fr": "La gare est tout près.", "es": "La estación está muy cerca.", "accept": ["La estación está cerca."] }] },
  { "id": "madrid:el-hotel", "kind": "word", "es": "el hotel", "fr": "l'hôtel", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "El ___ está en el centro.", "fr": "L'hôtel est dans le centre.", "answer": "hotel" }],
    "sentences": [{ "fr": "L'hôtel est dans le centre.", "es": "El hotel está en el centro.", "accept": [] }],
    "situations": [{ "promptEs": "¿Dónde duermes esta noche?", "promptFr": "Dis que tu dors à l'hôtel Sol.", "keywords": [["hotel"]], "modelEs": "En el hotel Sol." }] },
  { "id": "madrid:la-habitacion", "kind": "word", "es": "la habitación", "fr": "la chambre (d'hôtel)", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Quiero una ___ doble.", "fr": "Je voudrais une chambre double.", "answer": "habitación" }],
    "sentences": [{ "fr": "Je veux une chambre double.", "es": "Quiero una habitación doble.", "accept": [] }],
    "situations": [{ "promptEs": "Buenas tardes, ¿qué desea?", "promptFr": "Demande une chambre pour deux nuits.", "keywords": [["habitacion"], ["dos noches"]], "modelEs": "Una habitación para dos noches, por favor." }] },
  { "id": "madrid:la-reserva", "kind": "word", "es": "la reserva", "fr": "la réservation", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Tengo una ___ a nombre de Martin.", "fr": "J'ai une réservation au nom de Martin.", "answer": "reserva" }],
    "sentences": [{ "fr": "J'ai une réservation.", "es": "Tengo una reserva.", "accept": [] }],
    "situations": [{ "promptEs": "¿A nombre de quién?", "promptFr": "Dis que la réservation est au nom de Martin.", "keywords": [["martin"]], "modelEs": "A nombre de Martin." }] },
  { "id": "madrid:la-llave", "kind": "word", "es": "la llave", "fr": "la clé", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Aquí tiene la ___ de la habitación.", "fr": "Voici la clé de la chambre.", "answer": "llave" }],
    "sentences": [{ "fr": "Voici la clé.", "es": "Aquí tiene la llave.", "accept": ["Aquí está la llave."] }],
    "situations": [{ "promptEs": "¿Qué necesita?", "promptFr": "Demande la clé de la chambre.", "keywords": [["llave"]], "modelEs": "La llave de la habitación, por favor." }] },
  { "id": "madrid:la-noche", "kind": "word", "es": "la noche", "fr": "la nuit", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel", "temps"], "source": "core",
    "cloze": [{ "es": "Una habitación para dos ___, por favor.", "fr": "Une chambre pour deux nuits, s'il vous plaît.", "answer": "noches" }],
    "sentences": [{ "fr": "Deux nuits, s'il vous plaît.", "es": "Dos noches, por favor.", "accept": [] }] },
  { "id": "madrid:el-desayuno", "kind": "word", "es": "el desayuno", "fr": "le petit-déjeuner", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "¿El ___ está incluido?", "fr": "Le petit-déjeuner est-il inclus ?", "answer": "desayuno" }],
    "sentences": [{ "fr": "Le petit-déjeuner est à huit heures.", "es": "El desayuno es a las ocho.", "accept": [] }],
    "situations": [{ "promptEs": "¿Alguna pregunta?", "promptFr": "Demande si le petit-déjeuner est compris.", "keywords": [["desayuno"], ["incluido"]], "modelEs": "¿El desayuno está incluido?" }] },
  { "id": "madrid:la-recepcion", "kind": "word", "es": "la recepción", "fr": "la réception", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Pregunta en la ___.", "fr": "Demande à la réception.", "answer": "recepción" }],
    "sentences": [{ "fr": "La réception est ouverte.", "es": "La recepción está abierta.", "accept": [] }] },
  { "id": "madrid:el-ascensor", "kind": "word", "es": "el ascensor", "fr": "l'ascenseur", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "El ___ está a la derecha.", "fr": "L'ascenseur est à droite.", "answer": "ascensor" }],
    "sentences": [{ "fr": "L'ascenseur ne marche pas.", "es": "El ascensor no funciona.", "accept": [] }],
    "situations": [{ "promptEs": "¿Necesita algo más?", "promptFr": "Demande où est l'ascenseur.", "keywords": [["donde"], ["ascensor"]], "modelEs": "¿Dónde está el ascensor?" }] },
  { "id": "madrid:el-bano", "kind": "word", "es": "el baño", "fr": "les toilettes / la salle de bain", "gender": "m", "accept": ["el aseo", "los servicios"], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Perdone, ¿dónde está el ___?", "fr": "Excusez-moi, où sont les toilettes ?", "answer": "baño", "accept": ["aseo"] }],
    "sentences": [{ "fr": "Les toilettes sont à droite.", "es": "El baño está a la derecha.", "accept": [] }],
    "situations": [{ "promptEs": "¿Qué busca?", "promptFr": "Dis que tu cherches les toilettes.", "keywords": [["bano", "servicio", "aseo"]], "modelEs": "Busco el baño." }] },
  { "id": "madrid:la-calle", "kind": "word", "es": "la calle", "fr": "la rue", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["ville"], "source": "core",
    "cloze": [{ "es": "El hotel está en la ___ Mayor.", "fr": "L'hôtel est rue Mayor.", "answer": "calle" }],
    "sentences": [{ "fr": "J'habite dans cette rue.", "es": "Vivo en esta calle.", "accept": [] }] },
  { "id": "madrid:el-centro", "kind": "word", "es": "el centro", "fr": "le centre-ville", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["ville"], "source": "core",
    "cloze": [{ "es": "¿Cómo voy al ___?", "fr": "Comment je vais au centre-ville ?", "answer": "centro" }],
    "sentences": [{ "fr": "Je vais au centre-ville.", "es": "Voy al centro.", "accept": [] }],
    "situations": [{ "promptEs": "¿Adónde vas?", "promptFr": "Dis que tu vas au centre-ville.", "keywords": [["centro"]], "modelEs": "Voy al centro." }] },
  { "id": "madrid:el-nombre", "kind": "word", "es": "el nombre", "fr": "le prénom / le nom", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "¿Cuál es su ___?", "fr": "Quel est votre nom ?", "answer": "nombre" }],
    "sentences": [{ "fr": "Quel est ton prénom ?", "es": "¿Cuál es tu nombre?", "accept": [] }] },
  { "id": "madrid:el-apellido", "kind": "word", "es": "el apellido", "fr": "le nom de famille", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "Mi ___ es Dupont.", "fr": "Mon nom de famille est Dupont.", "answer": "apellido" }],
    "sentences": [{ "fr": "Mon nom de famille est Martin.", "es": "Mi apellido es Martin.", "accept": [] }],
    "situations": [{ "promptEs": "¿Y su apellido?", "promptFr": "Dis que ton nom de famille est Martin.", "keywords": [["martin"]], "modelEs": "Mi apellido es Martin." }] },
  { "id": "madrid:la-tarjeta", "kind": "word", "es": "la tarjeta", "fr": "la carte (bancaire)", "gender": "f", "accept": ["la tarjeta de crédito"], "level": "A1", "stageId": "madrid", "tags": ["argent"], "source": "core",
    "cloze": [{ "es": "¿Puedo pagar con ___?", "fr": "Je peux payer par carte ?", "answer": "tarjeta" }],
    "sentences": [{ "fr": "Je paie par carte.", "es": "Pago con tarjeta.", "accept": [] }],
    "situations": [{ "promptEs": "¿Cómo quiere pagar?", "promptFr": "Dis que tu paies par carte.", "keywords": [["tarjeta"]], "modelEs": "Con tarjeta, por favor." }] }
]
```

- [ ] **Étape 4 : adapter le test de l'accueil** — dans `src/app/engine.test.ts`, test « statistiques de l’accueil », remplacer la ligne `    const total = engine.content.items.length` par ces deux lignes :

```ts
    // Les items de conjugaison arrivent dans les sessions avec le moteur (tâche 4).
    const total = engine.content.items.filter((i) => i.kind !== 'verb').length
```

- [ ] **Étape 5 : vérifier** — `npm test` : tout passe ; `npm run typecheck` : OK.

- [ ] **Étape 6 : suivi et commit**

`JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M4 : verbes et contenu de Madrid

- Verbes (`content/verbs.json`) : ser, tener, estar, llamarse, hablar, vivir, au présent, au passé composé et à l'indefinido. Chaque verbe donne un item de conjugaison par temps, glissé tous les 5 items de son étape.
- Validation des phrases, des situations et des verbes (6 formes par temps).
- Madrid : une phrase à traduire pour chacun des 45 items, une situation pour 36 d'entre eux.

---
```

```bash
git add src/content src/app/engine.test.ts JOURNAL.md A_FAIRE.md
git commit -F <fichier : « M4 : verbes et contenu de Madrid », ligne vide, ligne Co-Authored-By>
```

---

### Tâche 3 : temps débloqués, personne, paliers et rappels (logique pure)

**Files:**
- Create: `src/progression/tenses.ts`, `src/progression/tenses.test.ts`, `src/session/person.ts`, `src/session/person.test.ts`
- Modify: `src/ladder/ladder.ts`, `src/ladder/ladder.test.ts`, `src/session/compose.ts`, `src/session/compose.test.ts`, `JOURNAL.md`, `A_FAIRE.md`

**Interfaces:**
- Consumes: `Tense`, `Person`, `StageId`, `Item.verb` (tâche 2).
- Produces (tâches 4 et 5) :
  - `progression/tenses.ts` : `TENSE_STAGE`, `unlockedTenses(unlockedStages: ReadonlySet<StageId>): Set<Tense>`.
  - `session/person.ts` : `pickPerson(errors, random): Person`, `updatePersonErrors(errors, person, failed): number[]`.
  - `ladder.ts` : `maxLevelFor` vaut 1 pour un item verbe ; `exerciseFor(item, level): ExerciseType` (conjugaison pour un verbe, sinon l'exercice du palier). `exerciseForLevel` reste.
  - `compose.ts` : `SessionStep` d'exercice gagne `person?: Person` ; `ComposeInput.recallExerciseOf?: (itemId) => ExerciseType` (« word » par défaut) donne l'exercice des 2 rappels d'une nouveauté, et le coût d'une découverte suit sa durée.

- [ ] **Étape 1 : tests qui échouent** — créer `src/progression/tenses.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { unlockedTenses } from './tenses'

describe('unlockedTenses', () => {
  it('Madrid débloque le présent ; Salamanque le passé composé ; Málaga l’indefinido', () => {
    expect([...unlockedTenses(new Set(['madrid']))]).toEqual(['presente'])
    expect([...unlockedTenses(new Set(['madrid', 'toledo', 'salamanca']))]).toEqual(['presente', 'perfecto'])
    expect([...unlockedTenses(new Set(['madrid', 'salamanca', 'malaga']))]).toEqual(['presente', 'perfecto', 'indefinido'])
  })

  it('aucune étape débloquée : aucun temps', () => {
    expect(unlockedTenses(new Set()).size).toBe(0)
  })
})
```

Créer `src/session/person.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { pickPerson, updatePersonErrors } from './person'

/** Tirage fixe : `value` dans [0, 1[. */
const fixed = (value: number) => () => value

describe('pickPerson', () => {
  it('sans erreur, les 6 personnes sont équiprobables', () => {
    expect(pickPerson(undefined, fixed(0))).toBe(0)
    expect(pickPerson(undefined, fixed(0.5))).toBe(3)
    expect(pickPerson([0, 0, 0, 0, 0, 0], fixed(0.99))).toBe(5)
  })

  it('favorise les personnes ratées : poids 1 + 2 × erreurs', () => {
    // Poids [1, 1, 7, 1, 1, 1] sur 12 : la personne 2 couvre [2/12, 9/12[.
    const errors = [0, 0, 3, 0, 0, 0]
    expect(pickPerson(errors, fixed(2 / 12))).toBe(2)
    expect(pickPerson(errors, fixed(8.9 / 12))).toBe(2)
    expect(pickPerson(errors, fixed(9 / 12))).toBe(3)
  })
})

describe('updatePersonErrors', () => {
  it('+1 sur un échec, −1 sur une réussite, jamais sous 0', () => {
    expect(updatePersonErrors(undefined, 2, true)).toEqual([0, 0, 1, 0, 0, 0])
    expect(updatePersonErrors([0, 0, 1, 0, 0, 0], 2, false)).toEqual([0, 0, 0, 0, 0, 0])
    expect(updatePersonErrors([0, 0, 0, 0, 0, 0], 4, false)).toEqual([0, 0, 0, 0, 0, 0])
  })
})
```

`src/ladder/ladder.test.ts` :

```diff
@@ -1,6 +1,6 @@
 import { describe, expect, it } from 'vitest'
 import type { Item } from '../content/types'
-import { applyRating, askedLevel, exerciseForLevel, isMastered, levelOfExercise, maxLevelFor } from './ladder'
+import { applyRating, askedLevel, exerciseFor, exerciseForLevel, isMastered, levelOfExercise, maxLevelFor } from './ladder'
 
 function makeItem(overrides: Partial<Item> = {}): Item {
   return {
@@ -108,3 +108,13 @@ describe('applyRating sans montée', () => {
     expect(applyRating({ ladder: 3, streakAtLevel: 1 }, 1, 4, false)).toEqual({ ladder: 2, streakAtLevel: 0 })
   })
 })
+
+describe('items verbe', () => {
+  const verbItem = makeItem({ id: 'verb:ser:presente', kind: 'verb', es: 'ser', gender: undefined, verb: { verbId: 'ser', tense: 'presente' } })
+
+  it('palier maximum 1 et toujours la conjugaison', () => {
+    expect(maxLevelFor(verbItem)).toBe(1)
+    expect(exerciseFor(verbItem, 1)).toBe('conjugation')
+    expect(exerciseFor(makeItem({ cloze, sentences }), 3)).toBe('sentence')
+  })
+})
```

`src/session/compose.test.ts` :

```diff
@@ -174,3 +174,15 @@ describe('composeSession — points faibles', () => {
     expect(steps.map((s) => s.itemId)).toEqual(['faible', 'bientot'])
   })
 })
+
+describe('composeSession — rappels de conjugaison', () => {
+  it('les rappels d’un nouveau verbe sont des conjugaisons, et leur coût suit cette durée', () => {
+    const { steps } = composeSession(
+      input({ newItemIds: ['verb:ser:presente', 'w1'], recallExerciseOf: (id) => (id.startsWith('verb:') ? 'conjugation' : 'word') }),
+    )
+    const recalls = steps.filter((s) => s.kind === 'exercise' && s.itemId === 'verb:ser:presente')
+    expect(recalls).toHaveLength(2)
+    expect(recalls.every((s) => s.kind === 'exercise' && s.exercise === 'conjugation')).toBe(true)
+    expect(steps.filter((s) => s.kind === 'exercise' && s.itemId === 'w1').every((s) => s.kind === 'exercise' && s.exercise === 'word')).toBe(true)
+  })
+})
```

- [ ] **Étape 2 : vérifier l'échec** — `npx vitest run src/progression src/session src/ladder` : FAIL.

- [ ] **Étape 3 : implémenter** — créer `src/progression/tenses.ts` :

```ts
import type { StageId, Tense } from '../content/types'

/** Étape du voyage qui introduit chaque temps (spec § 6). */
export const TENSE_STAGE: Record<Tense, StageId> = {
  presente: 'madrid',
  perfecto: 'salamanca',
  indefinido: 'malaga',
}

/** Une conjugaison n'est demandée que si son temps a été introduit par une étape débloquée (spec § 5.7). */
export function unlockedTenses(unlockedStages: ReadonlySet<StageId>): Set<Tense> {
  const tenses = Object.keys(TENSE_STAGE) as Tense[]
  return new Set(tenses.filter((tense) => unlockedStages.has(TENSE_STAGE[tense])))
}
```

Créer `src/session/person.ts` :

```ts
import type { Person } from '../content/types'

/** Poids d'une personne ratée `n` fois : 1 + 2n (spec § 5.1, « en favorisant celles qui ont été le plus ratées »). */
const weight = (errors: number) => 1 + 2 * Math.max(0, errors)

/** Tire une personne au hasard (`random` dans [0, 1[), en favorisant les plus ratées. */
export function pickPerson(errors: readonly number[] | undefined, random: () => number): Person {
  const weights = Array.from({ length: 6 }, (_, person) => weight(errors?.[person] ?? 0))
  let draw = random() * weights.reduce((sum, w) => sum + w, 0)
  for (let person = 0; person < 6; person++) {
    draw -= weights[person]
    if (draw < 0) return person as Person
  }
  return 5
}

/** Compte des erreurs par personne après une réponse : +1 si ratée, −1 (sans descendre sous 0) si réussie. */
export function updatePersonErrors(errors: readonly number[] | undefined, person: Person, failed: boolean): number[] {
  const next = Array.from({ length: 6 }, (_, p) => errors?.[p] ?? 0)
  next[person] = failed ? next[person] + 1 : Math.max(0, next[person] - 1)
  return next
}
```

`src/ladder/ladder.ts` :

```diff
@@ -19,7 +19,8 @@ const MASTERED_STABILITY_DAYS = 21
 
 /** Dernier palier pour lequel l'item a du contenu, sans trou (spec § 5.2). */
 export function maxLevelFor(item: Item): LadderLevel {
-  if (!item.cloze?.length) return 1
+  // Les items verbe n'ont qu'un exercice, la conjugaison (spec § 5.2).
+  if (item.kind === 'verb' || !item.cloze?.length) return 1
   if (!item.sentences?.length) return 2
   if (!item.situations?.length) return 3
   return 4
@@ -29,6 +30,11 @@ export function exerciseForLevel(level: LadderLevel): ExerciseType {
   return EXERCISE_BY_LEVEL[level]
 }
 
+/** Exercice d'un item à un palier : un item verbe est toujours interrogé en conjugaison. */
+export function exerciseFor(item: Item, level: LadderLevel): ExerciseType {
+  return item.kind === 'verb' ? 'conjugation' : EXERCISE_BY_LEVEL[level]
+}
+
 /** Palier d'un type d'exercice ; `undefined` pour les exercices hors paliers (conjugaison, rafale). */
 export function levelOfExercise(exercise: ExerciseType): LadderLevel | undefined {
   const levels: LadderLevel[] = [1, 2, 3, 4]
```

`src/session/compose.ts` :

```diff
@@ -1,3 +1,4 @@
+import type { Person } from '../content/types'
 import type { ExerciseType } from '../shared/types'
 
 export const DEFAULT_TARGET_MIN = 12
@@ -19,7 +20,7 @@ export function budgetFor(targetMin: number): number {
 
 export type SessionStep =
   | { kind: 'discover'; itemId: string }
-  | { kind: 'exercise'; itemId: string; exercise: ExerciseType; isNew: boolean }
+  | { kind: 'exercise'; itemId: string; exercise: ExerciseType; isNew: boolean; person?: Person }
 
 export type ExerciseStep = Extract<SessionStep, { kind: 'exercise' }>
 
@@ -38,6 +39,8 @@ export interface ComposeInput {
   /** Items jamais introduits, dans l'ordre d'introduction souhaité. */
   newItemIds: string[]
   newPerSession: number
+  /** Exercice des rappels d'une nouveauté : « mot » par défaut, conjugaison pour un verbe. */
+  recallExerciseOf?: (itemId: string) => ExerciseType
   /** Items des points faibles, même non dus, les moins stables d'abord (spec § 5.3, étape 4). */
   weakExtras?: ReviewCandidate[]
   durationOf: (exercise: ExerciseType) => number
@@ -52,6 +55,7 @@ export interface ComposedSession {
 
 interface PendingRecall {
   itemId: string
+  exercise: ExerciseType
   readyAt: number
   left: number
 }
@@ -61,6 +65,7 @@ const byDueDate = (a: ReviewCandidate, b: ReviewCandidate) => a.dueAt.getTime()
 
 export function composeSession(input: ComposeInput): ComposedSession {
   const { now, budgetMs, durationOf } = input
+  const recallOf = input.recallExerciseOf ?? (() => 'word')
   const nowMs = now.getTime()
   const selected: ReviewCandidate[] = []
   const chosen = new Set<string>()
@@ -82,8 +87,8 @@ export function composeSession(input: ComposeInput): ComposedSession {
   // 2. Nouveautés, seulement si aucune révision due n'a été reportée.
   const newIds: string[] = []
   if (dueIndex === due.length) {
-    const cost = DISCOVERY_COST * durationOf('word')
     for (const id of input.newItemIds) {
+      const cost = DISCOVERY_COST * durationOf(recallOf(id))
       if (newIds.length >= input.newPerSession || used + cost > budgetMs) break
       newIds.push(id)
       used += cost
@@ -106,7 +111,7 @@ export function composeSession(input: ComposeInput): ComposedSession {
     for (const review of soon) if (!tryAdd(review, budgetMs)) break
   }
 
-  const steps = orderSteps(selected, newIds, WARMUP_SHARE * budgetMs, durationOf)
+  const steps = orderSteps(selected, newIds, WARMUP_SHARE * budgetMs, durationOf, recallOf)
   return { steps, plannedMs: used, newCount: newIds.length, deferredReviews }
 }
 
@@ -131,6 +136,7 @@ function orderSteps(
   newIds: string[],
   warmupMs: number,
   durationOf: (exercise: ExerciseType) => number,
+  recallOf: (itemId: string) => ExerciseType,
 ): SessionStep[] {
   const steps: SessionStep[] = []
   const queue = [...reviews]
@@ -148,7 +154,7 @@ function orderSteps(
   const pending: PendingRecall[] = []
   const placeRecall = (recall: PendingRecall) => {
     const position = steps.length
-    steps.push({ kind: 'exercise', itemId: recall.itemId, exercise: 'word', isNew: true })
+    steps.push({ kind: 'exercise', itemId: recall.itemId, exercise: recall.exercise, isNew: true })
     recall.left -= 1
     if (recall.left === 0) pending.splice(pending.indexOf(recall), 1)
     else recall.readyAt = position + NEW_ITEM_GAP + 1
@@ -164,7 +170,7 @@ function orderSteps(
     } else if (fresh.length > 0 && (queue.length === 0 || position % 2 === 0)) {
       const itemId = fresh.shift()!
       steps.push({ kind: 'discover', itemId })
-      pending.push({ itemId, readyAt: position + NEW_ITEM_GAP + 1, left: 2 })
+      pending.push({ itemId, exercise: recallOf(itemId), readyAt: position + NEW_ITEM_GAP + 1, left: 2 })
     } else if (queue.length > 0) {
       steps.push(reviewStep(takeNextReview(queue, steps)))
     } else {
```

- [ ] **Étape 4 : vérifier** — `npm test` : tout passe ; `npm run typecheck` : OK.

- [ ] **Étape 5 : suivi et commit**

`JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M4 : temps, personnes, paliers et rappels

- `progression/tenses` : présent avec Madrid, passé composé avec Salamanque, indefinido avec Málaga.
- `session/person` : personne tirée au hasard, les plus ratées plus souvent (poids 1 + 2 × erreurs) ; erreurs +1 sur un échec, −1 sinon.
- Paliers : un item verbe reste au palier 1 et se travaille en conjugaison. Composeur : les rappels d'un nouveau verbe sont des conjugaisons.

---
```

```bash
git add src/progression src/session src/ladder JOURNAL.md A_FAIRE.md
git commit -F <fichier : « M4 : temps, personnes, paliers et rappels », ligne vide, ligne Co-Authored-By>
```

---

### Tâche 4 : conjugaisons dans le moteur et le stockage

**Files:**
- Modify: `src/storage/db.ts`, `src/storage/backup.ts`, `src/storage/backup.test.ts`, `src/app/engine.ts`, `src/app/engine.test.ts`, `JOURNAL.md`, `A_FAIRE.md`

**Interfaces:**
- Consumes: tâches 2 et 3.
- Produces (tâche 5) :
  - `ItemStateRow.personErrors?: number[]` ; la sauvegarde accepte ce champ (6 nombres ≥ 0) et refuse sinon l'état.
  - `EngineDeps.random?: () => number` (défaut `Math.random`) ; `AnswerInput.person?: Person`.
  - Le moteur propose les items de conjugaison des temps débloqués (seule la première étape l'est, voyage en M5), interroge un item verbe en `conjugation`, tire `person` pour chaque étape de conjugaison à la composition, et met à jour `personErrors` quand une conjugaison avec `person` est notée.

Note : tant que la tâche 5 n'est pas faite, l'écran de session joue une étape de conjugaison comme un exercice « mot ». C'est attendu.

- [ ] **Étape 1 : tests qui échouent** — `src/storage/backup.test.ts` :

```diff
@@ -74,3 +74,13 @@ describe('sauvegarde', () => {
     expect(parseBackup(withChange((b) => (b.settings = null))).settings).toBeNull()
   })
 })
+
+describe('sauvegarde — erreurs par personne (M4)', () => {
+  it('accepte des erreurs par personne valides, refuse une liste qui n’a pas 6 nombres positifs', () => {
+    const withErrors = (personErrors: unknown) =>
+      withChange((b) => ((b.itemStates as Record<string, unknown>[])[0].personErrors = personErrors))
+    expect(parseBackup(withErrors([0, 1, 0, 2, 0, 0])).itemStates[0].personErrors).toEqual([0, 1, 0, 2, 0, 0])
+    expect(() => parseBackup(withErrors([0, 1]))).toThrow('état n° 1 invalide')
+    expect(() => parseBackup(withErrors([0, -1, 0, 0, 0, 0]))).toThrow('état n° 1 invalide')
+  })
+})
```

`src/app/engine.test.ts` (le premier bloc remplace les deux lignes posées à la tâche 2) :

```diff
@@ -10,10 +10,10 @@ const t0 = new Date('2026-12-01T09:00:00Z')
 const at = (seconds: number) => new Date(t0.getTime() + seconds * 1000)
 const days = (n: number) => n * 86_400
 
-async function setup() {
+async function setup(random?: () => number) {
   const repo = createRepo(openDb(`test-engine-${Date.now()}-${counter++}`))
   let ids = 0
-  const engine = createEngine({ content: loadContent(), repo, srs: await createSrs(), newId: () => `session-${ids++}` })
+  const engine = createEngine({ content: loadContent(), repo, srs: await createSrs(), newId: () => `session-${ids++}`, random })
   return { engine, repo }
 }
 
@@ -183,8 +183,8 @@ describe('engine — bilan et accueil', () => {
 
   it('statistiques de l’accueil', async () => {
     const { engine } = await setup()
-    // Les items de conjugaison arrivent dans les sessions avec le moteur (tâche 4).
-    const total = engine.content.items.filter((i) => i.kind !== 'verb').length
+    // Les conjugaisons au passé composé et à l'indefinido attendent leur étape (M5).
+    const total = engine.content.items.filter((i) => !i.verb || i.verb.tense === 'presente').length
     expect(await engine.homeStats(t0)).toEqual({
       due: 0,
       newAvailable: total,
@@ -258,3 +258,39 @@ describe('engine — réglages et sauvegarde', () => {
     expect((await target.engine.homeStats(at(120))).introduced).toBe(1)
   })
 })
+
+describe('engine — conjugaison (M4)', () => {
+  it('seuls les temps débloqués sont proposés : le présent, avec Madrid', async () => {
+    const { engine } = await setup()
+    const open = engine.content.items.filter((i) => !i.verb || i.verb.tense === 'presente').length
+    expect((await engine.homeStats(t0)).newAvailable).toBe(open)
+    expect(engine.content.itemsById.has('verb:ser:perfecto')).toBe(true)
+  })
+
+  it('une conjugaison due est interrogée en conjugaison, avec une personne tirée et enregistrée dans l’étape', async () => {
+    const { engine } = await setup(() => 0.5)
+    await engine.discover('verb:tener:presente', t0)
+    const { steps } = await engine.startSession(at(days(3)))
+    const step = steps.find((s) => s.itemId === 'verb:tener:presente')
+    expect(step).toMatchObject({ kind: 'exercise', exercise: 'conjugation', person: 3 })
+  })
+
+  it('une conjugaison ratée compte une erreur pour sa personne, une réussie en retire une', async () => {
+    const { engine, repo } = await setup()
+    await engine.discover('verb:tener:presente', t0)
+    const conjugation = { itemId: 'verb:tener:presente', exercise: 'conjugation' as const, person: 2 as const }
+    await engine.answer(answer({ ...conjugation, outcome: 'wrong' }), at(10))
+    expect((await repo.getState('verb:tener:presente'))?.personErrors).toEqual([0, 0, 1, 0, 0, 0])
+    await engine.answer(answer({ ...conjugation, outcome: 'exact', ms: 3000 }), at(20))
+    expect((await repo.getState('verb:tener:presente'))?.personErrors).toEqual([0, 0, 0, 0, 0, 0])
+  })
+
+  it('un item verbe reste au palier 1 (pas d’autre exercice que la conjugaison)', async () => {
+    const { engine, repo } = await setup()
+    await engine.discover('verb:ser:presente', t0)
+    for (const seconds of [10, 20, 30]) {
+      await engine.answer(answer({ itemId: 'verb:ser:presente', exercise: 'conjugation', person: 0, ms: 3000 }), at(seconds))
+    }
+    expect((await repo.getState('verb:ser:presente'))?.ladder).toBe(1)
+  })
+})
```

- [ ] **Étape 2 : vérifier l'échec** — `npx vitest run src/storage/backup.test.ts src/app/engine.test.ts` : FAIL.

- [ ] **Étape 3 : implémenter** — `src/storage/db.ts` :

```diff
@@ -11,6 +11,8 @@ export interface ItemStateRow {
   ladder: LadderLevel
   streakAtLevel: number
   introducedAt: string
+  /** Items de conjugaison : erreurs par personne, pour interroger plus souvent les plus ratées. */
+  personErrors?: number[]
 }
 
 export interface ReviewLogRow {
```

`src/storage/backup.ts` :

```diff
@@ -29,6 +29,7 @@ const isTargetMin = (value: unknown) => value === 10 || value === 12 || value ==
 const isTtsRate = (value: unknown) => value === 0.7 || value === 0.9 || value === 1.1
 const isOptional = (value: unknown, isValid: (value: unknown) => boolean) => value === undefined || isValid(value)
 const isBoolean = (value: unknown) => typeof value === 'boolean'
+const isPersonErrors = (value: unknown) => Array.isArray(value) && value.length === 6 && value.every((n) => isNumber(n) && n >= 0)
 
 /** Réglages : les champs vocaux (M3) sont facultatifs, pour lire les sauvegardes de M2. */
 const isSettings = (value: unknown) =>
@@ -61,7 +62,12 @@ export function parseBackup(text: string): Backup {
   }
   if (!isString(raw.exportedAt)) throw new BackupError('Sauvegarde endommagée : date d’export manquante.')
   checkRows(raw.itemStates, 'liste des états', 'état', (row) =>
-    isString(row.itemId) && isObject(row.card) && isString(row.card.dueAt) && isRating(row.ladder) && isString(row.introducedAt),
+    isString(row.itemId) &&
+    isObject(row.card) &&
+    isString(row.card.dueAt) &&
+    isRating(row.ladder) &&
+    isString(row.introducedAt) &&
+    isOptional(row.personErrors, isPersonErrors),
   )
   checkRows(raw.reviewLogs, 'liste des réponses', 'réponse', (row) =>
     isString(row.itemId) && isString(row.sessionId) && isString(row.at) && isRating(row.rating) && isNumber(row.ms),
```

`src/app/engine.ts` :

```diff
@@ -1,15 +1,17 @@
-import type { Content } from '../content/types'
+import type { Content, Item, Person } from '../content/types'
 import {
   applyRating,
   askedLevel,
-  exerciseForLevel,
+  exerciseFor,
   isMastered,
   levelOfExercise,
   maxLevelFor,
   type LadderLevel,
 } from '../ladder/ladder'
 import { dayStreak, localDay } from '../progression/streak'
+import { unlockedTenses } from '../progression/tenses'
 import { budgetFor, composeSession, DEFAULT_TARGET_MIN, type ReviewCandidate, type SessionStep } from '../session/compose'
+import { pickPerson, updatePersonErrors } from '../session/person'
 import { sessionPolicy, type FinishedSession } from '../session/policy'
 import { weakTags } from '../session/weak'
 import { deduceRating, DEFAULT_MS, referenceMs } from '../srs/rating'
@@ -27,6 +29,8 @@ export interface AnswerInput {
   ms: number
   hint: HintLevel
   input: InputMode
+  /** Conjugaison : personne interrogée. */
+  person?: Person
 }
 
 export interface SummaryItem {
@@ -108,6 +112,8 @@ export interface EngineDeps {
   repo: Repo
   srs: Srs
   newId?: () => string
+  /** Hasard dans [0, 1[ (tirage des personnes de conjugaison), injectable pour les tests. */
+  random?: () => number
 }
 
 const TIMED_EXERCISES: ExerciseType[] = ['word', 'cloze', 'conjugation', 'sentence', 'situation']
@@ -121,9 +127,12 @@ const DISCOVERY_MS = DEFAULT_MS.word
 
 const isFinished = (s: SessionLogRow) => s.endedAt !== undefined && s.done > 0
 
-export function createEngine({ content, repo, srs, newId = () => crypto.randomUUID() }: EngineDeps): Engine {
-  const introducible = (introduced: Set<string>) =>
-    content.items.filter((item) => item.kind !== 'verb' && !introduced.has(item.id))
+export function createEngine({ content, repo, srs, newId = () => crypto.randomUUID(), random = Math.random }: EngineDeps): Engine {
+  // Le voyage (M5) débloquera les étapes suivantes ; d'ici là, seule la première est ouverte.
+  const tenses = unlockedTenses(new Set(content.stages.slice(0, 1).map((stage) => stage.id)))
+  /** Une conjugaison n'est proposée que si son temps est débloqué (spec § 5.7). */
+  const isOpen = (item: Item) => item.verb === undefined || tenses.has(item.verb.tense)
+  const introducible = (introduced: Set<string>) => content.items.filter((item) => isOpen(item) && !introduced.has(item.id))
 
   const isOpenToday = (s: SessionLogRow, now: Date) =>
     s.endedAt === undefined &&
@@ -234,12 +243,13 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
       const stability = new Map<string, number>()
       const reviews: ReviewCandidate[] = states.flatMap((s) => {
         const item = content.itemsById.get(s.itemId)
-        if (!item) return []
+        if (!item || !isOpen(item)) return []
         const card = deserializeCard(s.card)
         stability.set(s.itemId, card.stability)
         const level = askedLevel(s.ladder, maxLevelFor(item), policy)
-        return [{ itemId: s.itemId, dueAt: card.dueAt, retrievability: srs.retrievability(card, now), exercise: exerciseForLevel(level) }]
+        return [{ itemId: s.itemId, dueAt: card.dueAt, retrievability: srs.retrievability(card, now), exercise: exerciseFor(item, level) }]
       })
+      const personErrors = new Map(states.map((s) => [s.itemId, s.personErrors]))
 
       const weak = weakTags(
         (await repo.recentReviews(WEAK_HISTORY)).flatMap((r) => {
@@ -252,15 +262,23 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
         .sort((a, b) => stability.get(a.itemId)! - stability.get(b.itemId)!)
 
       const durations = await referenceDurations()
-      const { steps, newCount } = composeSession({
+      const composed = composeSession({
         now,
         budgetMs: budgetFor(targetMin),
         reviews,
         newItemIds: introducible(new Set(states.map((s) => s.itemId))).map((i) => i.id),
         newPerSession: policy.newPerSession,
+        recallExerciseOf: (itemId) => exerciseFor(content.itemsById.get(itemId)!, 1),
         weakExtras,
         durationOf: (exercise) => durations.get(exercise) ?? DEFAULT_MS[exercise],
       })
+      const { newCount } = composed
+      // Chaque conjugaison porte sa personne, tirée maintenant : une session reprise la retrouve.
+      const steps = composed.steps.map((step) =>
+        step.kind === 'exercise' && step.exercise === 'conjugation'
+          ? { ...step, person: pickPerson(personErrors.get(step.itemId), random) }
+          : step,
+      )
       const sessionId = newId()
       await repo.putSession({
         id: sessionId,
@@ -317,7 +335,11 @@ export function createEngine({ content, repo, srs, newId = () => crypto.randomUU
       const exerciseLevel = levelOfExercise(input.exercise)
       const canClimb = exerciseLevel === undefined || exerciseLevel >= state.ladder
       const ladder = applyRating(state, rating, maxLevelFor(item), canClimb)
-      await repo.putState({ ...state, ...ladder, card: serializeCard(card) })
+      const personErrors =
+        input.exercise === 'conjugation' && input.person !== undefined
+          ? { personErrors: updatePersonErrors(state.personErrors, input.person, rating === 1) }
+          : {}
+      await repo.putState({ ...state, ...ladder, ...personErrors, card: serializeCard(card) })
       await repo.addReview({
         itemId: input.itemId,
         sessionId: input.sessionId,
```

- [ ] **Étape 4 : vérifier** — `npm test` : tout passe ; `npm run typecheck` : OK.

- [ ] **Étape 5 : suivi et commit**

`JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M4 : conjugaisons dans le moteur

- Le moteur propose les conjugaisons des temps débloqués (le présent tant que seule Madrid est ouverte), tire la personne à la composition de la session et compte les erreurs par personne.
- Stockage et sauvegarde : erreurs par personne (facultatives, aucune migration).

---
```

```bash
git add src/storage src/app JOURNAL.md A_FAIRE.md
git commit -F <fichier : « M4 : conjugaisons dans le moteur », ligne vide, ligne Co-Authored-By>
```

---

### Tâche 5 : cartes de conjugaison, de phrase et de situation

**Files:**
- Create: `src/ui/exercises/task.ts`, `src/ui/exercises/task.test.ts`
- Replace: `src/ui/exercises/ExerciseCard.tsx`, `src/ui/exercises/DiscoverCard.tsx`
- Modify: `src/ui/screens/SessionScreen.tsx`, `src/ui/theme.css`, `src/ui/exercises/exercises.test.tsx`, `JOURNAL.md`, `A_FAIRE.md`

**Interfaces:**
- Consumes: tâches 1 à 4 (`bestSpoken`, `checkSentence`, `checkSituation`, `conjugated`, `PERSONS`, `TENSE_LABELS`, `Verb`, `Person`, `SessionStep.person`, `AnswerInput.person`).
- Produces :
  - `task.ts` : `type CardExercise = Exclude<ExerciseType, 'burst'>`, `type Prompt`, `interface TaskVerdict`, `interface Task`, `playableExercise(item, exercise, verb?)`, `buildTask(item, exercise, { verb?, person?, variant })`.
  - `ExerciseCard` : la prop `clozeIndex` devient `variant` (phrase à trous, phrase ou situation) ; nouvelles props `verb?` et `person?` ; `exercise` accepte tout `ExerciseType`. `CardExercise` reste exporté par `ExerciseCard`.
  - `DiscoverCard` : prop `verb?`.

Notes de conception :
- La carte construit son exercice une fois (`useState(() => buildTask(...))`).
- Réponse incertaine : la carte affiche « Ta réponse diffère du modèle », la réponse donnée, le modèle et trois boutons ; `onCheck` n'est appelé qu'après le choix, avec le temps mesuré au moment de la réponse.
- `SessionScreen` calcule l'exercice jouable avec `playableExercise` (c'est lui qui est enregistré) et transmet `verb` et `person`.

- [ ] **Étape 1 : tests qui échouent** — créer `src/ui/exercises/task.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { loadContent } from '../../content'
import { buildTask, playableExercise } from './task'

const content = loadContent()
const item = (id: string) => content.itemsById.get(id)!
const tener = content.verbsById.get('tener')!

describe('playableExercise', () => {
  it('redescend vers l’exercice disponible quand le contenu manque', () => {
    const plain = { ...item('madrid:el-billete'), situations: undefined, sentences: undefined }
    expect(playableExercise(item('madrid:el-billete'), 'situation')).toBe('situation')
    expect(playableExercise({ ...item('madrid:el-billete'), situations: undefined }, 'situation')).toBe('sentence')
    expect(playableExercise(plain, 'sentence')).toBe('cloze')
    expect(playableExercise({ ...plain, cloze: undefined }, 'cloze')).toBe('word')
    expect(playableExercise(item('verb:tener:presente'), 'conjugation')).toBe('word')
    expect(playableExercise(item('verb:tener:presente'), 'conjugation', tener)).toBe('conjugation')
  })
})

describe('buildTask — conjugaison', () => {
  const task = buildTask(item('verb:tener:presente'), 'conjugation', { verb: tener, person: 3, variant: 0 })

  it('consigne et réponse', () => {
    expect(task.prompt).toEqual({ kind: 'conjugation', infinitive: 'tener', person: 'nosotros', tense: 'présent', fr: 'avoir' })
    expect(task.answer).toBe('tenemos')
  })

  it('la forme seule ou avec son pronom est juste ; une autre personne est fausse', () => {
    expect(task.check('tenemos').outcome).toBe('exact')
    expect(task.check('nosotras tenemos').outcome).toBe('exact')
    expect(task.check('tenéis').outcome).toBe('wrong')
    expect(task.check('nosotros tienen').outcome).toBe('wrong')
    expect(task.check('tenemo').outcome).toBe('typo')
  })

  it('à l’oral, la meilleure transcription est retenue', () => {
    expect(task.checkSpoken(['tenéis', 'tenemos'])).toMatchObject({ outcome: 'exact', heard: 'tenemos' })
  })
})

describe('buildTask — phrase et situation', () => {
  it('phrase : consigne en français, modèle espagnol, tournure proche jugée par l’utilisateur', () => {
    const task = buildTask(item('madrid:la-reserva'), 'sentence', { variant: 0 })
    expect(task.prompt).toEqual({ kind: 'sentence', fr: "J'ai une réservation." })
    expect(task.answer).toBe('Tengo una reserva.')
    expect(task.check('tengo una reserva').outcome).toBe('exact')
    expect(task.check('Yo tengo la reserva').outcome).toBe('uncertain')
  })

  it('situation : réplique lue à l’affichage, mots-clés manquants signalés', () => {
    const task = buildTask(item('madrid:la-habitacion'), 'situation', { variant: 0 })
    expect(task.spokenPrompt).toBe('Buenas tardes, ¿qué desea?')
    expect(task.check('Quiero una habitación doble para dos noches')).toMatchObject({ outcome: 'uncertain' })
    expect(task.check('Quiero una habitación')).toMatchObject({ outcome: 'wrong', missing: ['dos noches'] })
  })
})
```

`src/ui/exercises/exercises.test.tsx` (le renommage `clozeIndex` → `variant` porte sur 3 appels existants) :

```diff
@@ -1,6 +1,7 @@
 import { describe, expect, it, vi, type Mock } from 'vitest'
 import { cleanup, render, screen, waitFor } from '@testing-library/react'
 import userEvent from '@testing-library/user-event'
+import { loadContent } from '../../content'
 import type { Item } from '../../content/types'
 import type { RatingValue } from '../../shared/types'
 import { SpeechError, type Listening, type SpeechFailure } from '../../speech'
@@ -123,7 +124,7 @@ describe('ExerciseCard — mot', () => {
 
 describe('ExerciseCard — phrase à trous', () => {
   it('affiche la phrase, attend le mot seul, montre la phrase complète', async () => {
-    const { onCheck, input } = renderCard({ exercise: 'cloze', clozeIndex: 0 })
+    const { onCheck, input } = renderCard({ exercise: 'cloze', variant: 0 })
     expect(screen.getByText('Tu as le billet d’avion ?')).toBeInTheDocument()
     await userEvent.type(input, 'billete{Enter}')
     expect(onCheck.mock.calls[0][0].outcome).toBe('exact')
@@ -131,7 +132,7 @@ describe('ExerciseCard — phrase à trous', () => {
   })
 
   it('l’indice vient du mot manquant, sans article', async () => {
-    renderCard({ exercise: 'cloze', clozeIndex: 0 })
+    renderCard({ exercise: 'cloze', variant: 0 })
     await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
     expect(screen.getByText('Indice : b…')).toBeInTheDocument()
   })
@@ -139,7 +140,7 @@ describe('ExerciseCard — phrase à trous', () => {
 
 describe('ExerciseCard — phrase à trous entière', () => {
   it('la phrase entière est acceptée aussi', async () => {
-    const { onCheck, input } = renderCard({ exercise: 'cloze', clozeIndex: 0 })
+    const { onCheck, input } = renderCard({ exercise: 'cloze', variant: 0 })
     await userEvent.type(input, 'Tienes el billete de avion{Enter}')
     expect(onCheck.mock.calls[0][0].outcome).toBe('accent')
   })
@@ -238,7 +239,7 @@ describe('ExerciseCard — voix', () => {
   })
 
   it('phrase à trous dictée en entier : acceptée', async () => {
-    const { voice, onCheck } = renderVoiceCard({ exercise: 'cloze', clozeIndex: 0 })
+    const { voice, onCheck } = renderVoiceCard({ exercise: 'cloze', variant: 0 })
     await userEvent.click(screen.getByRole('button', { name: 'Parler' }))
     voice.hear('¿Tienes el billete de avión?')
     expect(await screen.findByText('¡Correcto!')).toBeInTheDocument()
@@ -336,3 +337,68 @@ describe('DiscoverCard', () => {
     expect(say).toHaveBeenCalledTimes(2)
   })
 })
+
+describe('ExerciseCard — conjugaison, phrase, situation (M4)', () => {
+  const content = loadContent()
+  const tener = content.verbsById.get('tener')!
+
+  it('conjugaison : consigne avec la personne et le temps ; une autre personne est fausse', async () => {
+    const onCheck = rated(1)
+    render(
+      <ExerciseCard item={content.itemsById.get('verb:tener:presente')!} exercise="conjugation" verb={tener} person={1} onCheck={onCheck} onNext={vi.fn()} />,
+    )
+    expect(screen.getByText('Conjugue')).toBeInTheDocument()
+    expect(screen.getByText('tú')).toBeInTheDocument()
+    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'tiene{Enter}')
+    expect(onCheck.mock.calls[0][0].outcome).toBe('wrong')
+    expect(await screen.findByRole('status')).toHaveTextContent('Réponse : tienes')
+  })
+
+  it('phrase proche du modèle : l’utilisateur se juge, avec le temps de sa réponse', async () => {
+    const onCheck = rated(3)
+    render(
+      <ExerciseCard item={content.itemsById.get('madrid:la-reserva')!} exercise="sentence" variant={0} onCheck={onCheck} onNext={vi.fn()} clock={fakeClock()} />,
+    )
+    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'Yo tengo la reserva{Enter}')
+    const judge = screen.getByRole('group', { name: 'Juge ta réponse' })
+    expect(judge).toHaveTextContent('Modèle : Tengo una reserva.')
+    expect(onCheck).not.toHaveBeenCalled()
+    await userEvent.click(screen.getByRole('button', { name: 'J’avais juste' }))
+    expect(onCheck).toHaveBeenCalledWith({ outcome: 'self-good', ms: 3000, hint: 0, input: 'keyboard' })
+    expect(await screen.findByText('¡Correcto!')).toBeInTheDocument()
+  })
+
+  it('« À peu près » et « Raté » donnent self-hard et wrong', async () => {
+    const onCheck = rated(2)
+    render(<ExerciseCard item={content.itemsById.get('madrid:la-reserva')!} exercise="sentence" variant={0} onCheck={onCheck} onNext={vi.fn()} />)
+    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'Yo tengo la reserva{Enter}')
+    await userEvent.click(screen.getByRole('button', { name: 'À peu près' }))
+    expect(onCheck.mock.calls[0][0].outcome).toBe('self-hard')
+    expect(await screen.findByRole('status')).toHaveTextContent('À peu près : elle reviendra bientôt.')
+    cleanup()
+    const failed = rated(1)
+    render(<ExerciseCard item={content.itemsById.get('madrid:la-reserva')!} exercise="sentence" variant={0} onCheck={failed} onNext={vi.fn()} />)
+    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'Yo tengo la reserva{Enter}')
+    await userEvent.click(screen.getByRole('button', { name: 'Raté' }))
+    expect(failed.mock.calls[0][0].outcome).toBe('wrong')
+  })
+
+  it('situation : réplique lue à l’affichage ; mot-clé manquant signalé', async () => {
+    const say = vi.fn()
+    render(
+      <ExerciseCard item={content.itemsById.get('madrid:la-habitacion')!} exercise="situation" variant={0} say={say} onCheck={rated(1)} onNext={vi.fn()} />,
+    )
+    expect(screen.getByText('« Buenas tardes, ¿qué desea? »')).toBeInTheDocument()
+    expect(say).toHaveBeenCalledWith('Buenas tardes, ¿qué desea?')
+    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'Quiero una habitación{Enter}')
+    expect(await screen.findByRole('status')).toHaveTextContent('Il manquait : « dos noches ».')
+  })
+
+  it('fiche de découverte d’un verbe : tableau de conjugaison, les 6 formes lues', () => {
+    const say = vi.fn()
+    render(<DiscoverCard item={content.itemsById.get('verb:tener:presente')!} verb={tener} say={say} onDone={vi.fn()} />)
+    expect(screen.getByText('Nouveau verbe')).toBeInTheDocument()
+    expect(screen.getByRole('table')).toHaveTextContent('nosotrostenemos')
+    expect(say).toHaveBeenCalledWith('tengo, tienes, tiene, tenemos, tenéis, tienen')
+  })
+})
```

- [ ] **Étape 2 : vérifier l'échec** — `npx vitest run src/ui/exercises` : FAIL.

- [ ] **Étape 3 : implémenter** — créer `src/ui/exercises/task.ts` :

```ts
import { checkAnswer, type CheckTarget } from '../../checker/check'
import { normalize, stripAccents } from '../../checker/normalize'
import { checkSentence, checkSituation } from '../../checker/production'
import { bestSpoken, type Verdict } from '../../checker/spoken'
import { fillBlank } from '../../content/fill'
import type { Item, Person, Verb } from '../../content/types'
import { conjugated, PERSONS, TENSE_LABELS } from '../../content/verbs'
import type { ExerciseType } from '../../shared/types'

export type CardExercise = Exclude<ExerciseType, 'burst'>

/** Ce que la carte affiche avant la réponse. */
export type Prompt =
  | { kind: 'word'; fr: string; withArticle: boolean }
  | { kind: 'cloze'; before: string; after: string; fr: string }
  | { kind: 'conjugation'; infinitive: string; person: string; tense: string; fr: string }
  | { kind: 'sentence'; fr: string }
  | { kind: 'situation'; npc: string; instruction: string }

/** Verdict d'une réponse, avec les mots-clés manquants pour une situation. */
export interface TaskVerdict extends Verdict {
  missing?: string[]
}

/** Un exercice prêt à jouer : consigne, réponse attendue et vérification. */
export interface Task {
  exercise: CardExercise
  prompt: Prompt
  /** Réponse attendue, affichée et lue après la réponse. */
  answer: string
  /** Texte dont l'indice révèle les premières lettres. */
  hintSource: string
  /** Texte lu dès l'affichage (réplique du personnage d'une situation). */
  spokenPrompt?: string
  check(input: string): TaskVerdict
  checkSpoken(alternatives: string[]): TaskVerdict & { heard: string }
}

export interface TaskOptions {
  /** Verbe de l'item, pour une conjugaison. */
  verb?: Verb
  /** Personne interrogée, pour une conjugaison. */
  person?: Person
  /** Phrase à trous, phrase ou situation à utiliser parmi celles de l'item. */
  variant: number
}

const pick = <T>(list: T[], variant: number): T => list[Math.abs(Math.trunc(variant)) % list.length]

/**
 * Exercice réellement jouable pour cet item : si le contenu manque (contenu modifié depuis la
 * composition de la session), on redescend vers l'exercice du palier inférieur.
 */
export function playableExercise(item: Item, exercise: ExerciseType, verb?: Verb): CardExercise {
  if (exercise === 'conjugation' && verb) return 'conjugation'
  if (exercise === 'situation' && item.situations?.length) return 'situation'
  if ((exercise === 'situation' || exercise === 'sentence') && item.sentences?.length) return 'sentence'
  if (exercise !== 'word' && exercise !== 'conjugation' && item.cloze?.length) return 'cloze'
  return 'word'
}

/** Vérification fondée sur une cible (mot, phrase à trous, conjugaison). */
function targetChecks(target: CheckTarget): Pick<Task, 'check' | 'checkSpoken'> {
  return {
    check: (input) => checkAnswer(input, target),
    checkSpoken: (alternatives) => bestSpoken(alternatives, (text) => checkAnswer(text, target)),
  }
}

/** Formes du même temps aux autres personnes, seules ou précédées d'un pronom : elles sont fausses. */
function otherPersons(verb: Verb, tense: keyof Verb['forms'], form: string): string[] {
  const bare = (text: string) => stripAccents(normalize(text))
  const pronouns = PERSONS.flatMap((p) => p.pronouns)
  return verb.forms[tense]
    .filter((other) => bare(other) !== bare(form))
    .flatMap((other) => [other, ...pronouns.map((pronoun) => `${pronoun} ${other}`)])
}

export function buildTask(item: Item, requested: ExerciseType, { verb, person = 0, variant }: TaskOptions): Task {
  const exercise = playableExercise(item, requested, verb)

  if (exercise === 'conjugation') {
    const tense = item.verb!.tense
    const { form, pronouns } = conjugated(verb!, tense, person)
    return {
      exercise,
      prompt: { kind: 'conjugation', infinitive: verb!.infinitive, person: PERSONS[person].label, tense: TENSE_LABELS[tense], fr: verb!.fr },
      answer: form,
      hintSource: form,
      ...targetChecks({
        answers: [form, ...pronouns.map((pronoun) => `${pronoun} ${form}`)],
        reject: otherPersons(verb!, tense, form),
      }),
    }
  }

  if (exercise === 'situation') {
    const situation = pick(item.situations!, variant)
    const check = (input: string) => checkSituation(input, situation)
    return {
      exercise,
      prompt: { kind: 'situation', npc: situation.promptEs, instruction: situation.promptFr },
      answer: situation.modelEs,
      hintSource: situation.modelEs,
      spokenPrompt: situation.promptEs,
      check,
      checkSpoken: (alternatives) => bestSpoken(alternatives, check),
    }
  }

  if (exercise === 'sentence') {
    const sentence = pick(item.sentences!, variant)
    const check = (input: string) => checkSentence(input, sentence)
    return {
      exercise,
      prompt: { kind: 'sentence', fr: sentence.fr },
      answer: sentence.es,
      hintSource: sentence.es,
      check,
      checkSpoken: (alternatives) => bestSpoken(alternatives, check),
    }
  }

  if (exercise === 'cloze') {
    const cloze = pick(item.cloze!, variant)
    const answers = [cloze.answer, ...(cloze.accept ?? [])]
    const [before, after] = cloze.es.split('___')
    return {
      exercise,
      prompt: { kind: 'cloze', before, after, fr: cloze.fr },
      answer: fillBlank(cloze.es, cloze.answer),
      hintSource: cloze.answer,
      // La phrase entière est acceptée aussi (utile à l'oral).
      ...targetChecks({ answers: [...answers, ...answers.map((answer) => fillBlank(cloze.es, answer))] }),
    }
  }

  return {
    exercise,
    prompt: { kind: 'word', fr: item.fr, withArticle: item.gender !== undefined },
    answer: item.es,
    hintSource: item.es,
    ...targetChecks({ answers: [item.es, ...item.accept], gender: item.gender }),
  }
}
```

Remplacer `src/ui/exercises/ExerciseCard.tsx` par :

```tsx
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { hintFor } from '../../checker/hint'
import type { Item, Person, Verb } from '../../content/types'
import type { ExerciseType, HintLevel, InputMode, Outcome, RatingValue } from '../../shared/types'
import { SpeechError, type Listening, type SpeechFailure } from '../../speech'
import { AccentBar } from '../components/AccentBar'
import { buildTask, type Prompt, type TaskVerdict } from './task'

export type { CardExercise } from './task'

export interface ExerciseResult {
  outcome: Outcome
  ms: number
  hint: HintLevel
  input: InputMode
}

interface Props {
  item: Item
  /** Exercice demandé ; la carte redescend d'un palier si le contenu manque. */
  exercise: ExerciseType
  /** Enregistre la réponse et renvoie la note attribuée, qui décide du message affiché. */
  onCheck: (result: ExerciseResult) => Promise<RatingValue>
  /** Passe à l'étape suivante. */
  onNext: () => void
  /** Délai après lequel le bouton d'indice est mis en avant (rampe, session allégée). */
  nudgeHintAfterMs?: number
  /** Démarre une écoute ; absent si la réponse à voix haute est désactivée ou impossible. */
  listen?: () => Listening
  /** Démarre au clavier même si `listen` est fourni (la voix a échoué durablement dans la session). */
  startWithKeyboard?: boolean
  /** Signale chaque repli sur le clavier (hors abandon). */
  onVoiceFailure?: (reason: SpeechFailure) => void
  /** Prononce un texte espagnol ; absent si l'audio est désactivé ou sans voix es-ES. */
  say?: (text: string) => void
  /** Conjugaison : verbe de l'item et personne interrogée. */
  verb?: Verb
  person?: Person
  /** Phrase à trous, phrase ou situation à utiliser ; tirée au hasard si absent. */
  variant?: number
  /** Horloge en millisecondes (injectable pour les tests). */
  clock?: () => number
}

const TITLES: Record<RatingValue, string> = {
  4: '¡Perfecto!',
  3: '¡Correcto!',
  2: 'Juste, mais à revoir',
  1: 'Pas tout à fait…',
}

/** Pourquoi on repasse au clavier (spec § 12). La préférence vocale reste activée. */
const FALLBACK: Record<Exclude<SpeechFailure, 'aborted'>, string> = {
  denied: 'Micro non autorisé : réponds au clavier. Tu peux l’autoriser dans les réglages du navigateur.',
  'no-mic': 'Aucun micro détecté : réponds au clavier.',
  network: 'La reconnaissance vocale a besoin d’internet : réponds au clavier.',
  silence: 'Je n’ai rien entendu : réponds au clavier, ou réessaie.',
  unavailable: 'Reconnaissance vocale indisponible : réponds au clavier.',
}

/** Pourquoi une réponse juste est notée Hard (spec § 5.1). */
function hardReason(result: ExerciseResult): string {
  if (result.outcome === 'typo') return result.input === 'voice' ? 'Attention à la prononciation.' : 'Attention à l’orthographe.'
  if (result.outcome === 'article') return 'Attention à l’article.'
  if (result.outcome === 'self-hard') return 'À peu près : elle reviendra bientôt.'
  if (result.hint > 0) return 'Trouvé avec un indice : il reviendra bientôt.'
  return 'Un peu lent : il reviendra bientôt.'
}

function remark(result: ExerciseResult, rating: RatingValue, missing: string[]): string | undefined {
  if (rating === 2) return hardReason(result)
  if (result.outcome === 'accent') return 'Attention aux accents.'
  if (result.outcome === 'skipped') return 'Voici la réponse. Elle reviendra un peu plus loin.'
  if (missing.length > 0) return `Il manquait : ${missing.map((word) => `« ${word} »`).join(', ')}.`
  return undefined
}

const TONE: Record<RatingValue, string> = { 4: 'ok', 3: 'ok', 2: 'warn', 1: 'ko' }

const failureOf = (error: unknown): SpeechFailure => (error instanceof SpeechError ? error.reason : 'unavailable')

function MicIcon() {
  return (
    <svg className="mic-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.93V21h2v-3.07A7 7 0 0 0 19 11h-2Z"
      />
    </svg>
  )
}

/** Consigne de l'exercice. */
function PromptView({ prompt, say }: { prompt: Prompt; say?: (text: string) => void }) {
  switch (prompt.kind) {
    case 'cloze':
      return (
        <div>
          <span className="eyebrow">Complète la phrase</span>
          <p className="prompt prompt-es" lang="es">
            {prompt.before}
            <span className="blank" aria-label="mot manquant" />
            {prompt.after}
          </p>
          <p className="muted">{prompt.fr}</p>
        </div>
      )
    case 'conjugation':
      return (
        <div>
          <span className="eyebrow">Conjugue</span>
          <p className="prompt prompt-es" lang="es">
            {prompt.infinitive}
          </p>
          <p className="conj-person">
            <strong lang="es">{prompt.person}</strong> · {prompt.tense}
          </p>
          <p className="muted">{prompt.fr}</p>
        </div>
      )
    case 'sentence':
      return (
        <div>
          <span className="eyebrow">Traduis la phrase</span>
          <p className="prompt">{prompt.fr}</p>
        </div>
      )
    case 'situation':
      return (
        <div className="stack-tight">
          <span className="eyebrow">Réponds</span>
          <div className="npc">
            <p lang="es">« {prompt.npc} »</p>
            {say && (
              <button type="button" className="btn btn-ghost" onClick={() => say(prompt.npc)}>
                Écouter
              </button>
            )}
          </div>
          <p className="prompt prompt-instruction">{prompt.instruction}</p>
        </div>
      )
    default:
      return (
        <div>
          <span className="eyebrow">Dis-le en espagnol</span>
          <p className="prompt">{prompt.fr}</p>
          {prompt.withArticle && <p className="muted">avec l’article (el / la)</p>}
        </div>
      )
  }
}

export function ExerciseCard({
  item,
  exercise,
  onCheck,
  onNext,
  nudgeHintAfterMs,
  listen,
  startWithKeyboard = false,
  onVoiceFailure,
  say,
  verb,
  person,
  variant,
  clock = () => performance.now(),
}: Props) {
  const [task] = useState(() => buildTask(item, exercise, { verb, person, variant: variant ?? Math.floor(Math.random() * 1000) }))

  const [startedAt] = useState(() => clock())
  /** Temps perdu en écoutes ratées, retiré du temps de réponse. */
  const lostMs = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const [value, setValue] = useState('')
  const [hint, setHint] = useState<HintLevel>(0)
  const [result, setResult] = useState<ExerciseResult | null>(null)
  const [rating, setRating] = useState<RatingValue | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [nudge, setNudge] = useState(false)
  const [mode, setMode] = useState<InputMode>(listen && !startWithKeyboard ? 'voice' : 'keyboard')
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  /** Réponse incertaine (phrase, situation) : l'utilisateur se juge en voyant le modèle (spec § 4.1, règle 6). */
  const [judging, setJudging] = useState<{ ms: number; input: InputMode; given: string } | null>(null)
  const [missing, setMissing] = useState<string[]>([])
  const listeningRef = useRef<Listening | null>(null)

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

  // Quitter la carte arrête l'écoute en cours.
  useEffect(() => () => listeningRef.current?.cancel(), [])

  // Une situation fait entendre la réplique du personnage dès l'affichage, ou dès que l'audio est prêt.
  const canSay = say !== undefined
  useEffect(() => {
    if (canSay && task.spokenPrompt) say(task.spokenPrompt)
  }, [canSay, task])

  const elapsed = () => Math.max(0, Math.round(clock() - startedAt - lostMs.current))

  const finish = (outcome: Outcome, input: InputMode, ms = elapsed()) => {
    if (result) return
    const answered: ExerciseResult = { outcome, ms, hint, input }
    setJudging(null)
    setResult(answered)
    say?.(task.answer)
    onCheck(answered).then(setRating, () => setSaveFailed(true))
  }

  /** Réponse vérifiée : notée tout de suite, ou soumise au jugement de l'utilisateur si elle est incertaine. */
  const answerWith = (verdict: TaskVerdict, input: InputMode, given: string) => {
    if (result || judging) return
    setMissing(verdict.missing ?? [])
    if (verdict.outcome === 'uncertain') setJudging({ ms: elapsed(), input, given })
    else finish(verdict.outcome, input)
  }
  // Le résultat de l'écoute arrive plus tard : il doit voir l'état à jour (indice utilisé, réponse déjà donnée).
  const answerRef = useRef(answerWith)
  answerRef.current = answerWith

  const stopListening = () => {
    listeningRef.current?.cancel()
    listeningRef.current = null
    setListening(false)
  }

  const fallBack = (reason: SpeechFailure) => {
    if (reason === 'aborted') return
    setNotice(FALLBACK[reason])
    setMode('keyboard')
    onVoiceFailure?.(reason)
  }

  const startListening = () => {
    if (!listen || listeningRef.current) return
    const listenedAt = clock()
    /** Une écoute ratée (hors abandon, qui n'est pas un échec subi) ne compte pas dans le temps de réponse. */
    const failed = (reason: SpeechFailure) => {
      if (reason !== 'aborted') lostMs.current += clock() - listenedAt
      fallBack(reason)
    }
    let session: Listening
    try {
      session = listen()
    } catch (error) {
      failed(failureOf(error))
      return
    }
    listeningRef.current = session
    setListening(true)
    session.result.then(
      (alternatives) => {
        if (listeningRef.current !== session) return
        listeningRef.current = null
        setListening(false)
        const spoken = task.checkSpoken(alternatives)
        if (spoken.heard === '') return failed('silence')
        setHeard(spoken.heard)
        answerRef.current(spoken, 'voice', spoken.heard)
      },
      (error: unknown) => {
        if (listeningRef.current !== session) return
        listeningRef.current = null
        setListening(false)
        failed(failureOf(error))
      },
    )
  }

  const switchMode = (next: InputMode) => {
    stopListening()
    setNotice(null)
    setMode(next)
  }

  const skip = () => {
    stopListening()
    finish('skipped', mode)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (value.trim() === '') return
    answerWith(task.check(value), 'keyboard', value)
  }

  const insert = (character: string) => {
    const input = inputRef.current
    const start = input?.selectionStart ?? value.length
    const end = input?.selectionEnd ?? value.length
    caret.current = start + character.length
    setValue(value.slice(0, start) + character + value.slice(end))
    input?.focus()
  }

  const showNudge = nudge && hint === 0
  const answering = result === null && judging === null

  const hintLine = hint > 0 && <p className="hint">Indice : {hintFor(task.hintSource, hint)}</p>
  const helpRow = (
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
      <button type="button" className="btn" onClick={skip}>
        Je ne sais pas
      </button>
    </div>
  )

  return (
    <section className="card stack">
      <PromptView prompt={task.prompt} say={say} />

      {answering && mode === 'voice' && listen && (
        <div className="stack">
          <button
            type="button"
            className={listening ? 'btn btn-block btn-mic btn-listening' : 'btn btn-primary btn-block btn-mic'}
            aria-pressed={listening}
            autoFocus
            onClick={listening ? () => listeningRef.current?.stop() : startListening}
          >
            <MicIcon />
            {listening ? 'J’écoute… touche quand tu as fini' : 'Parler'}
          </button>
          {hintLine}
          {helpRow}
          <button type="button" className="btn btn-ghost" onClick={() => switchMode('keyboard')}>
            Répondre au clavier
          </button>
        </div>
      )}

      {answering && mode === 'keyboard' && (
        <form className="stack" onSubmit={submit}>
          {notice && (
            <p className="voice-notice" role="status">
              {notice}
            </p>
          )}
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
          {hintLine}
          <button type="submit" className="btn btn-primary btn-block" disabled={value.trim() === ''}>
            Valider
          </button>
          {helpRow}
          {listen && (
            <button type="button" className="btn btn-ghost" onClick={() => switchMode('voice')}>
              Répondre à voix haute
            </button>
          )}
        </form>
      )}

      {judging && (
        <div className="stack" role="group" aria-label="Juge ta réponse">
          <div className="feedback pending">
            <strong>Ta réponse diffère du modèle</strong>
            <p>
              Ta réponse : « <span lang="es">{judging.given}</span> »
            </p>
            <p>
              Modèle : <strong lang="es">{task.answer}</strong>
            </p>
            <p>Avais-tu juste ?</p>
          </div>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={() => finish('self-good', judging.input, judging.ms)}>
            J’avais juste
          </button>
          <div className="row">
            <button type="button" className="btn" onClick={() => finish('self-hard', judging.input, judging.ms)}>
              À peu près
            </button>
            <button type="button" className="btn" onClick={() => finish('wrong', judging.input, judging.ms)}>
              Raté
            </button>
          </div>
        </div>
      )}

      {result !== null && (
        <div className="stack">
          <div className={`feedback ${rating ? TONE[rating] : 'pending'}`} role="status" aria-live="polite">
            {rating && <strong>{TITLES[rating]}</strong>}
            {rating && remark(result, rating, missing) && <p>{remark(result, rating, missing)}</p>}
            {saveFailed && <p>Réponse non enregistrée : elle ne comptera pas.</p>}
            {heard !== null && (
              <p>
                Entendu : « <span lang="es">{heard}</span> »
              </p>
            )}
            <p>
              Réponse : <strong lang="es">{task.answer}</strong>
            </p>
          </div>
          <div className="row">
            {say && (
              <button type="button" className="btn" onClick={() => say(task.answer)}>
                Écouter
              </button>
            )}
            <button
              ref={continueRef}
              type="button"
              className="btn btn-primary"
              disabled={rating === null && !saveFailed}
              onClick={onNext}
            >
              Continuer
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
```

Remplacer `src/ui/exercises/DiscoverCard.tsx` par :

```tsx
import { useEffect } from 'react'
import { fillBlank } from '../../content/fill'
import type { Item, Verb } from '../../content/types'
import { PERSONS, TENSE_LABELS } from '../../content/verbs'

interface Props {
  item: Item
  onDone: () => void
  /** Prononce un texte espagnol ; absent si l'audio est désactivé ou sans voix es-ES. */
  say?: (text: string) => void
  /** Verbe d'un item de conjugaison : la fiche montre sa conjugaison au temps de l'item. */
  verb?: Verb
}

export function DiscoverCard({ item, onDone, say, verb }: Props) {
  const example = item.cloze?.[0]
  const forms = item.verb && verb ? verb.forms[item.verb.tense] : undefined
  // Pour un verbe, on entend les 6 formes à la suite.
  const spoken = forms ? forms.join(', ') : item.es

  // La fiche fait entendre le mot dès son affichage (spec § 3), ou dès que l'audio est prêt.
  const canSay = say !== undefined
  useEffect(() => {
    if (canSay) say(spoken)
  }, [item.id, canSay])

  return (
    <section className="card stack">
      <span className="eyebrow">{forms ? 'Nouveau verbe' : 'Nouveau'}</span>
      <p className="prompt">{forms && verb ? verb.fr : item.fr}</p>
      <p className="spanish" lang="es">
        {item.es}
      </p>
      {forms && item.verb && (
        <table className="conj-table">
          <caption>{TENSE_LABELS[item.verb.tense]}</caption>
          <tbody>
            {forms.map((form, person) => (
              <tr key={person}>
                <th scope="row" lang="es">
                  {PERSONS[person].label}
                </th>
                <td lang="es">{form}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {example && (
        <p>
          <span lang="es">{fillBlank(example.es, example.answer)}</span>
          <br />
          <span className="muted">{example.fr}</span>
        </p>
      )}
      <p className="muted">Dis-le à voix haute deux ou trois fois, puis continue.</p>
      {say && (
        <button type="button" className="btn btn-block" onClick={() => say(spoken)}>
          Écouter
        </button>
      )}
      <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onDone}>
        Je l’ai dit, continuer
      </button>
    </section>
  )
}
```

`src/ui/screens/SessionScreen.tsx` :

```diff
@@ -4,6 +4,7 @@ import { reinsertLater, type SessionStep } from '../../session/compose'
 import { NO_SPEECH, type Speech, type SpeechFailure } from '../../speech'
 import { DiscoverCard } from '../exercises/DiscoverCard'
 import { ExerciseCard, type CardExercise, type ExerciseResult } from '../exercises/ExerciseCard'
+import { playableExercise } from '../exercises/task'
 
 interface Props {
   engine: Engine
@@ -184,7 +185,7 @@ export function SessionScreen({ engine, onFinish, onPause, speech = NO_SPEECH, n
     track(
       (async () => {
         const rating = await engine.answer(
-          { sessionId: session.id, itemId: step.itemId, exercise, ...result },
+          { sessionId: session.id, itemId: step.itemId, exercise, ...result, person: step.kind === 'exercise' ? step.person : undefined },
           now(),
         )
         let steps = session.steps
@@ -197,7 +198,9 @@ export function SessionScreen({ engine, onFinish, onPause, speech = NO_SPEECH, n
       })(),
     )
 
-  const exercise: CardExercise = step.kind === 'exercise' && step.exercise === 'cloze' && item.cloze?.length ? 'cloze' : 'word'
+  const verb = item.verb ? engine.content.verbsById.get(item.verb.verbId) : undefined
+  // Exercice jouable : celui de l'étape, ou celui du palier inférieur si le contenu manque.
+  const exercise: CardExercise = step.kind === 'exercise' ? playableExercise(item, step.exercise, verb) : 'word'
   const say = audioRate === null ? undefined : (text: string) => speech.speaker.speak(text, audioRate)
   // On coupe la lecture avant d'écouter : le micro ne doit pas entendre l'app.
   const listen = voice
@@ -221,12 +224,14 @@ export function SessionScreen({ engine, onFinish, onPause, speech = NO_SPEECH, n
         </button>
       </div>
       {step.kind === 'discover' ? (
-        <DiscoverCard key={index} item={item} onDone={onDiscovered} say={say} />
+        <DiscoverCard key={index} item={item} onDone={onDiscovered} say={say} verb={verb} />
       ) : (
         <ExerciseCard
           key={index}
           item={item}
           exercise={exercise}
+          verb={verb}
+          person={step.kind === 'exercise' ? step.person : undefined}
           onCheck={onCheck(exercise)}
           onNext={() => void moveOn()}
           nudgeHintAfterMs={session.nudgeHint ? NUDGE_MS : undefined}
```

`src/ui/theme.css` (ajout en fin de fichier) :

```diff
@@ -424,3 +424,57 @@ label.btn {
 .toggle:has(input:disabled) {
   color: var(--ink-soft);
 }
+
+/* Conjugaison, situations, jugement d'une réponse */
+.conj-person {
+  margin: 4px 0 0;
+  font-size: 1.1rem;
+}
+
+.conj-table {
+  border-collapse: collapse;
+  width: 100%;
+}
+
+.conj-table caption {
+  text-align: left;
+  color: var(--ink-soft);
+  padding-bottom: 6px;
+}
+
+.conj-table th,
+.conj-table td {
+  text-align: left;
+  padding: 6px 0;
+  border-bottom: 1px solid var(--line);
+}
+
+.conj-table th {
+  font-weight: 400;
+  color: var(--ink-soft);
+  width: 45%;
+}
+
+.conj-table td {
+  font-weight: 600;
+}
+
+.npc {
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+  gap: 8px;
+  padding: 10px 14px;
+  border-radius: 12px;
+  background: var(--paper-deep);
+  font-family: var(--font-title);
+  font-size: 1.2rem;
+}
+
+.npc p {
+  margin: 0;
+}
+
+.prompt-instruction {
+  font-size: 1.1rem;
+}
```

- [ ] **Étape 4 : vérifier** — `npm test` : PASS (27 fichiers, 253 tests) ; `npm run typecheck` et `npm run build` : OK.

- [ ] **Étape 5 : suivi et commit**

`JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M4 : cartes de conjugaison, de phrase et de situation

- Conjugaison : infinitif, personne et temps ; forme seule ou avec son pronom. Fiche d'un nouveau verbe : tableau des 6 formes, lues à voix haute.
- Phrase à traduire et réponse en situation (réplique du personnage lue à l'affichage) ; quand la réponse diffère du modèle sans être fausse, l'utilisateur se juge : « J'avais juste », « À peu près » ou « Raté ». Mots-clés manquants signalés.
- Un exercice sans contenu redescend vers celui du palier inférieur.

---
```

```bash
git add src/ui JOURNAL.md A_FAIRE.md
git commit -F <fichier : « M4 : cartes de conjugaison, de phrase et de situation », ligne vide, ligne Co-Authored-By>
```

---

### Tâche 6 : spec à jour et suivi

**Files:**
- Modify: `docs/superpowers/specs/2026-11-29-app-espagnol-design.md`, `A_FAIRE.md`, `JOURNAL.md`

- [ ] **Étape 1 : spec** — appliquer ces changements, sans toucher au reste :

1. § 4.1, règle 6 : remplacer le paragraphe qui commence par `6. **Phrases (types 4 et 5)**` par :

```markdown
6. **Phrases (types 4 et 5)** : sans IA, on compare la phrase normalisée aux réponses acceptées (tolérance « typo » appliquée mot par mot). Pour le type 4, une phrase différente qui reprend au moins la moitié des mots d'un modèle est jugée incertaine. Pour le type 5, on vérifie les **mots-clés attendus** : une liste de groupes de synonymes, dont chaque groupe doit être présent (sans accents, fautes de frappe tolérées) ; s'il en manque, la réponse est fausse et les mots manquants sont signalés. Si la vérification est incertaine (type 4 proche du modèle, ou type 5 avec tous les mots-clés mais une phrase différente du modèle), l'app affiche la réponse donnée et le modèle et demande : « J'avais juste » (→ *Good*), « À peu près » (→ *Hard*) ou « Raté » (→ *Again*). Le temps de réponse est celui de la réponse, pas du jugement.
```

2. § 4.1, ajouter juste après la règle 6 une ligne :

```markdown
**Conjugaison** : la forme seule ou précédée d'un pronom sujet est acceptée ; la forme d'une autre personne du même temps est fausse, même à une lettre près.
```

3. § 5.1, remplacer la puce qui commence par `- Chaque item a sa propre fiche FSRS.` par :

```markdown
- Chaque item a sa propre fiche FSRS. Pour les verbes, un item = un couple (verbe, temps), par exemple `verb:tener:presente`. La personne de chaque exercice est tirée à la composition de la session (une session reprise la retrouve), avec un poids 1 + 2 × erreurs : une conjugaison ratée ajoute une erreur à sa personne, une conjugaison réussie en retire une.
```

4. § 9, dans `interface Verb`, remplacer `irregular: boolean; stageId: StageId; tags: string[];` par `irregular: boolean; level: 'A1' | 'A2'; stageId: StageId; tags: string[];`, et dans `interface Item`, ajouter après la ligne `source: …` :

```ts
  verb?: { verbId: string; tense: 'presente' | 'perfecto' | 'indefinido' };   // items de conjugaison
```

5. § 10, à la fin du point 1 (**Socle**), ajouter : ` Les items de conjugaison sont dérivés des verbes (un par temps) et glissés tous les 5 items de leur étape.`

6. § 15, remplacer la ligne du jalon 4 par :

```markdown
4. **M4, conjugaison et phrases** : verbes (ser, tener, estar, llamarse, hablar, vivir pour Madrid), exercices de type conjugaison, phrase et situation, vérification par mots-clés et jugement par l'utilisateur, contenu de Madrid pour les paliers 3 et 4. Seul le présent est proposé tant que le voyage (M5) n'ouvre pas d'autres étapes.
```

- [ ] **Étape 2 : `A_FAIRE.md`**
  - Retirer la ligne « Exécuter le plan du jalon M4 (…) » de « En cours ».
  - Ajouter en tête de « En cours » : `- [ ] Vérifier M4 sur Chrome Android après la mise en ligne : nouveau verbe (tableau, audio), conjugaison au clavier et à la voix, phrase à traduire, situation (réplique lue), jugement « J'avais juste / À peu près / Raté » ; noter si la reconnaissance vocale gêne pour les phrases longues`
  - Cocher le jalon M4 : `- [x] **M4 — Conjugaison et phrases** : verbes, exercices de type conjugaison, phrase et situation, vérification par mots-clés`
  - Dans « Dette technique relevée en M1 », ligne **content**, retirer `valider `sentences` et `situations` (pour M4)` (c'est fait) ; si la ligne n'a plus rien d'autre que le test de `cloze.accept`, retirer aussi ce point (le test existe désormais).
  - Ajouter une section `## Dette technique relevée en M4` (après celle de M3) avec :
    - `- **content** : verbes de Madrid seulement ; les autres étapes apporteront leurs verbes (M5)`
    - `- **checker** : le seuil de 50 % des mots pour juger une phrase « incertaine » est à confirmer à l'usage`
- [ ] **Étape 3 : `JOURNAL.md`**

```markdown
## AAAA-MM-JJ — M4 : spec à jour et suivi

- Spec : règle 6 et conjugaison (§ 4.1), personne tirée et erreurs par personne (§ 5.1), `Verb.level` et `Item.verb` (§ 9), items de conjugaison dérivés des verbes (§ 10), jalon M4 (§ 15).
- Suivi : vérification Android de M4 et dette technique relevée en M4 ajoutées à `A_FAIRE.md`.

---
```

- [ ] **Étape 4 : vérifier puis commit** — `npm test` et `npm run typecheck` : OK ; `git diff --stat main` ne montre ni `CONTEXTE.md` ni `sources/`.

```bash
git add docs/superpowers/specs/2026-11-29-app-espagnol-design.md A_FAIRE.md JOURNAL.md
git commit -F <fichier : « M4 : spec à jour et suivi », ligne vide, ligne Co-Authored-By>
```
