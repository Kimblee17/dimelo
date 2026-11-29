# M1 — Socle jouable : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** livrer une PWA « Dímelo » installable sur Android, qui propose chaque jour une session adaptative de ~12 minutes (découvertes, exercices « mot » et « phrase à trous », révision espacée FSRS) sur le vocabulaire de l'étape Madrid.

**Architecture :** une application React 100 % côté navigateur. La logique pédagogique vit dans des modules TypeScript purs et testés : `checker`, `srs`, `ladder` et `session`. Un module `app/engine` les assemble avec le stockage IndexedDB (Dexie). L'interface React se contente d'afficher les étapes fournies par le moteur et de lui transmettre les réponses. Le contenu est fourni en JSON versionné et validé au chargement.

**Tech Stack :** Vite 8.3.8, React 19.3.1, TypeScript 6.0.3, vite-plugin-pwa 2.0.0, Dexie 4.4.7, ts-fsrs 6.0.0, Vitest 5.1.0 + jsdom + Testing Library + fake-indexeddb.

**Spec de référence :** `docs/superpowers/specs/2026-11-29-app-espagnol-design.md`, jalon M1 au § 15.

## Global Constraints

- Node ≥ 24 (exigé par ts-fsrs 6) ; la CI tourne en Node 24.
- Versions exactes des dépendances : celles du `package.json` de la tâche 1, sans `^`.
- Langue : interface, documentation et messages de commit **en français**. Contenu pédagogique : **espagnol d'Espagne**.
- Les modules `checker`, `srs`, `ladder` et `session` sont **purs** : ils ne dépendent ni de React, ni de Dexie, ni du navigateur. `srs` peut dépendre de `ts-fsrs`.
- `CONTEXTE.md` ne doit **jamais** être modifié.
- **Chaque commit** ajoute une entrée datée en tête de `JOURNAL.md` et met à jour `A_FAIRE.md`.
- `sources/` n'est jamais commité. Aucune phrase de livre n'est recopiée telle quelle dans le contenu.
- Chaque message de commit se termine par la ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Interface pensée pour le téléphone : largeur utile maximale de 560 px, cibles tactiles d'au moins 44 px.
- Shell : Git Bash (les commandes ci-dessous sont en syntaxe bash). Répertoire de travail : la racine du dépôt.
- Branche de travail : `m1-socle-jouable`, créée à la tâche 1 et fusionnée dans `main` à la tâche 11.

## Structure des fichiers

```
package.json, tsconfig.json, vite.config.ts, index.html     configuration (tâche 1)
public/icon.svg + icônes PNG générées                        icônes PWA (tâche 1)
.github/workflows/deploy.yml                                 déploiement GitHub Pages (tâche 11)
src/
  test-setup.ts, setup.test.tsx       environnement de test (tâche 1)
  shared/types.ts                     types transverses : exercices, résultats, notes (tâche 3)
  content/                            types, validation, chargement, données JSON (tâche 2)
    types.ts, validate.ts, index.ts, stages.json, items/madrid.json, content.test.ts
  checker/                            vérification des réponses (tâche 3)
    normalize.ts, check.ts, hint.ts, checker.test.ts
  srs/                                adaptateur FSRS et calcul de la note (tâche 4)
    scheduler.ts, scheduler.test.ts, rating.ts, rating.test.ts
  ladder/                             paliers de maîtrise (tâche 5)
    ladder.ts, ladder.test.ts
  session/                            composeur de session (tâche 6)
    compose.ts, compose.test.ts
  storage/                            base IndexedDB et accès aux données (tâche 7)
    db.ts, repo.ts, repo.test.ts
  app/                                moteur qui assemble le tout (tâche 8)
    engine.ts, engine.test.ts, bootstrap.ts
  ui/                                 interface React (tâches 9 et 10)
    theme.css, App.tsx, App.test.tsx
    components/AccentBar.tsx
    exercises/ExerciseCard.tsx, exercises/DiscoverCard.tsx, exercises/exercises.test.tsx
    screens/Home.tsx, screens/SessionScreen.tsx, screens/DoneScreen.tsx
  pwa.ts, main.tsx                    point d'entrée et mises à jour PWA (tâche 10)
```

## Écarts assumés par rapport à la spec (à reporter dans la spec pendant l'exécution)

- **Paliers dans M1** : le module `ladder` (spec § 5.2) passe de M2 à M1, car le choix entre les exercices « mot » et « phrase à trous » en dépend. Il est limité de fait aux paliers 1 et 2 : le contenu M1 n'a ni phrases ni situations. La tâche 5 met à jour la spec (§ 15) et `A_FAIRE.md`.
- **`Cloze.accept`** : une phrase à trous peut accepter plusieurs réponses (par exemple *encantado / encantada*). La tâche 2 l'ajoute au modèle de données de la spec (§ 9).
- **Remplissage du composeur** : quand des révisions dues ont été reportées, le temps restant sert d'abord à ces révisions, avant les items dus dans les 24 h. La spec (§ 5.3, étapes 2 et 5) le laissait implicite ; la tâche 6 le précise.
- **Hors M1** : la durée cible reste fixée à 12 min (pas encore d'écran de réglages), et le défi final, la voix, la reprise d'une session interrompue et le bandeau « IndexedDB indisponible » sont laissés pour plus tard. Ces points sont listés dans `A_FAIRE.md` à la tâche 11.

---

### Tâche 1 : initialisation du projet

**Files :**
- Create : `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `public/icon.svg`, `src/main.tsx` (version provisoire), `src/test-setup.ts`, `src/setup.test.tsx`
- Generate : `public/favicon.ico`, `public/apple-touch-icon-180x180.png`, `public/pwa-64x64.png`, `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/maskable-icon-512x512.png`
- Modify : `JOURNAL.md`

**Interfaces :**
- Produces : les scripts npm `dev`, `build`, `preview`, `test`, `typecheck` et `icons` ; l'environnement de test (jsdom, jest-dom, IndexedDB simulé, nettoyage du DOM après chaque test) ; la variable d'environnement `BASE_PATH`, lue par `vite.config.ts`.

- [ ] **Étape 1 : créer la branche de travail**

```bash
git checkout -b m1-socle-jouable
```

- [ ] **Étape 2 : écrire `package.json`**

```json
{
  "name": "dimelo",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "engines": {
    "node": ">=24"
  },
  "scripts": {
    "dev": "vite",
    "build": "tsc -p tsconfig.json && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc -p tsconfig.json",
    "icons": "pwa-assets-generator --preset minimal-2023 public/icon.svg"
  },
  "dependencies": {
    "dexie": "4.4.7",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "ts-fsrs": "6.0.0"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/jest-dom": "8.0.0",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.13",
    "@types/node": "24.19.4",
    "@types/react": "19.3.3",
    "@types/react-dom": "19.3.0",
    "@vite-pwa/assets-generator": "2.0.0",
    "@vitejs/plugin-react": "6.3.0",
    "fake-indexeddb": "6.2.8",
    "jsdom": "31.0.1",
    "typescript": "6.0.3",
    "vite": "8.3.8",
    "vite-plugin-pwa": "2.0.0",
    "vitest": "5.1.0",
    "workbox-window": "7.4.1"
  }
}
```

- [ ] **Étape 3 : écrire `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["vite/client", "vite-plugin-pwa/client", "@testing-library/jest-dom/vitest", "node"]
  },
  "include": ["src", "vite.config.ts"]
}
```

- [ ] **Étape 4 : écrire `vite.config.ts`**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // GitHub Pages sert l'app sous /<nom-du-dépôt>/ : la GitHub Action fournit BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Dímelo — espagnol parlé',
        short_name: 'Dímelo',
        description: 'Dix minutes par jour pour parler espagnol',
        lang: 'fr',
        start_url: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fbf3e4',
        theme_color: '#c4572e',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
})
```

- [ ] **Étape 5 : écrire `index.html`**

```html
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#c4572e" />
    <meta name="description" content="Entraînement quotidien à l'espagnol parlé" />
    <link rel="icon" href="/favicon.ico" sizes="48x48" />
    <link rel="icon" href="/icon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon-180x180.png" />
    <title>Dímelo</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Étape 6 : écrire l'icône `public/icon.svg`** (une bulle de dialogue avec « ¡ ! »)

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#c4572e"/>
  <path d="M136 132h240a40 40 0 0 1 40 40v136a40 40 0 0 1-40 40H232l-72 56v-56h-24a40 40 0 0 1-40-40V172a40 40 0 0 1 40-40z" fill="#fbf3e4"/>
  <circle cx="216" cy="182" r="16" fill="#1f5f8b"/>
  <rect x="202" y="210" width="28" height="104" rx="14" fill="#1f5f8b"/>
  <rect x="282" y="166" width="28" height="104" rx="14" fill="#1f5f8b"/>
  <circle cx="296" cy="298" r="16" fill="#1f5f8b"/>
</svg>
```

- [ ] **Étape 7 : écrire l'environnement de test `src/test-setup.ts`**

```ts
import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => cleanup())
```

- [ ] **Étape 8 : écrire le test de l'environnement `src/setup.test.tsx`**

```tsx
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'

describe('environnement de test', () => {
  it('rend du React dans jsdom', () => {
    render(<h1>Dímelo</h1>)
    expect(screen.getByRole('heading')).toHaveTextContent('Dímelo')
  })

  it('fournit une base IndexedDB simulée', () => {
    expect(globalThis.indexedDB).toBeDefined()
  })
})
```

- [ ] **Étape 9 : écrire le point d'entrée provisoire `src/main.tsx`** (il sera remplacé à la tâche 10)

```tsx
import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')!).render(<h1>Dímelo</h1>)
```

- [ ] **Étape 10 : installer les dépendances et générer les icônes**

```bash
npm install
npm run icons
ls public
```

Attendu : `public/` contient `apple-touch-icon-180x180.png`, `favicon.ico`, `icon.svg`, `maskable-icon-512x512.png`, `pwa-192x192.png`, `pwa-512x512.png` et `pwa-64x64.png`.

- [ ] **Étape 11 : vérifier les tests, le typage et le build**

```bash
npm test
npm run build
```

Attendu : `Tests  2 passed (2)`, puis un build qui se termine par `files generated` et liste `dist/sw.js`.

- [ ] **Étape 12 : mettre à jour les fichiers de suivi**

En tête de `JOURNAL.md`, sous la ligne `---`, ajouter (date du jour au format AAAA-MM-JJ) :

```markdown
## AAAA-MM-JJ — M1 : initialisation du projet

- Projet Vite + React + TypeScript, PWA installable (vite-plugin-pwa), icônes générées.
- Environnement de test : Vitest, jsdom, Testing Library, IndexedDB simulé.
```

- [ ] **Étape 13 : commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html public src JOURNAL.md
git commit -F - <<'EOF'
M1 : initialisation du projet Vite/React/TS et de la PWA

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 2 : contenu, validation et étape Madrid

**Files :**
- Create : `src/content/types.ts`, `src/content/validate.ts`, `src/content/index.ts`, `src/content/stages.json`, `src/content/items/madrid.json`, `src/content/content.test.ts`
- Modify : `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` (§ 9, type `Item`), `JOURNAL.md`, `A_FAIRE.md`

**Interfaces :**
- Produces :
  - types `Item`, `Cloze`, `Stage`, `Content`, `Gender`, `Level`, `StageId` (`src/content/types.ts`) ;
  - `validateItem(raw: unknown): string | null` ;
  - `validateItems(raws: unknown[]): { items: Item[]; errors: string[] }` ;
  - `buildContent(stages: Stage[], rawItems: unknown[]): { content: Content; errors: string[] }` ;
  - `loadContent(): Content`, avec les items triés par étape puis dans l'ordre du fichier.

- [ ] **Étape 1 : écrire les types `src/content/types.ts`**

```ts
export type StageId = string
export type Level = 'A1' | 'A2'
export type Gender = 'm' | 'f'

export interface Cloze {
  /** Phrase espagnole contenant "___" à la place de la réponse. */
  es: string
  /** Traduction française de la phrase complète. */
  fr: string
  answer: string
  accept?: string[]
}

export interface Sentence {
  fr: string
  es: string
  accept: string[]
}

export interface Situation {
  promptEs: string
  promptFr: string
  keywords: string[][]
  modelEs: string
}

export interface Item {
  id: string
  kind: 'word' | 'phrase' | 'verb'
  es: string
  fr: string
  accept: string[]
  gender?: Gender
  level: Level
  stageId: StageId
  tags: string[]
  cloze?: Cloze[]
  sentences?: Sentence[]
  situations?: Situation[]
  source: 'core' | 'anki' | 'pdf' | 'user'
}

export interface Stage {
  id: StageId
  order: number
  city: string
  title: string
  theme: string
}

export interface Content {
  stages: Stage[]
  items: Item[]
  itemsById: Map<string, Item>
}
```

- [ ] **Étape 2 : écrire `src/content/stages.json`**

```json
[
  {
    "id": "madrid",
    "order": 1,
    "city": "Madrid",
    "title": "La llegada",
    "theme": "Salutations, se présenter, aéroport, hôtel"
  }
]
```

- [ ] **Étape 3 : écrire le test qui échoue `src/content/content.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { validateItem, validateItems } from './validate'
import { buildContent, loadContent } from './index'
import stagesJson from './stages.json'
import madridJson from './items/madrid.json'
import type { Stage } from './types'

const valid = {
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
  cloze: [{ es: '¿Tienes el ___?', fr: 'Tu as le billet ?', answer: 'billete' }],
}

describe('validateItem', () => {
  it('accepte un item complet', () => {
    expect(validateItem(valid)).toBeNull()
  })

  it('refuse un item sans traduction', () => {
    expect(validateItem({ ...valid, fr: '' })).toMatch(/es ou fr manquant/)
  })

  it('refuse un article qui ne correspond pas au genre', () => {
    expect(validateItem({ ...valid, gender: 'f' })).toMatch(/article/)
  })

  it('refuse une phrase à trous sans "___"', () => {
    const cloze = [{ es: '¿Tienes el billete?', fr: 'Tu as le billet ?', answer: 'billete' }]
    expect(validateItem({ ...valid, cloze })).toMatch(/___/)
  })
})

describe('validateItems', () => {
  it('écarte les doublons et les items invalides', () => {
    const { items, errors } = validateItems([valid, valid, { ...valid, id: 'x', level: 'C2' }])
    expect(items).toHaveLength(1)
    expect(errors).toHaveLength(2)
  })
})

describe('contenu livré', () => {
  it('ne contient aucune erreur', () => {
    const { errors } = buildContent(stagesJson as Stage[], [...madridJson])
    expect(errors).toEqual([])
  })

  it("contient au moins 40 items pour l'étape Madrid, tous avec une phrase à trous", () => {
    const content = loadContent()
    const madrid = content.items.filter((i) => i.stageId === 'madrid')
    expect(madrid.length).toBeGreaterThanOrEqual(40)
    expect(madrid.every((i) => (i.cloze?.length ?? 0) > 0)).toBe(true)
    expect(content.itemsById.get('madrid:el-billete')?.fr).toBe('le billet')
  })

  it('signale les items rattachés à une étape inconnue', () => {
    const { errors } = buildContent(stagesJson as Stage[], [{ ...valid, stageId: 'atlantide' }])
    expect(errors[0]).toMatch(/étape inconnue/)
  })
})
```

- [ ] **Étape 4 : lancer le test pour vérifier qu'il échoue**

Run : `npx vitest run src/content`
Attendu : FAIL, `Failed to resolve import "./validate"`.

- [ ] **Étape 5 : écrire `src/content/validate.ts`**

```ts
import type { Item } from './types'

export interface ValidationResult {
  items: Item[]
  errors: string[]
}

const KINDS = ['word', 'phrase', 'verb']
const SOURCES = ['core', 'anki', 'pdf', 'user']

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const isTextList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === 'string')

/** Renvoie un message d'erreur, ou null si l'item est valide. */
export function validateItem(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return 'item qui n’est pas un objet'
  const r = raw as Record<string, unknown>
  if (!isText(r.id)) return 'id manquant'
  const id = r.id
  if (!KINDS.includes(r.kind as string)) return `${id} : kind invalide`
  if (!isText(r.es) || !isText(r.fr)) return `${id} : es ou fr manquant`
  if (!isTextList(r.accept)) return `${id} : accept doit être une liste`
  if (r.level !== 'A1' && r.level !== 'A2') return `${id} : level invalide`
  if (!isText(r.stageId)) return `${id} : stageId manquant`
  if (!isTextList(r.tags)) return `${id} : tags doit être une liste`
  if (!SOURCES.includes(r.source as string)) return `${id} : source invalide`
  if (r.gender !== undefined) {
    if (r.gender !== 'm' && r.gender !== 'f') return `${id} : gender invalide`
    const article = r.es.split(' ')[0].toLowerCase()
    const expected = r.gender === 'm' ? ['el', 'los'] : ['la', 'las']
    if (!expected.includes(article)) return `${id} : l’article ne correspond pas au genre`
  }
  if (r.cloze !== undefined) {
    if (!Array.isArray(r.cloze)) return `${id} : cloze doit être une liste`
    for (const c of r.cloze as Record<string, unknown>[]) {
      if (!isText(c?.es) || !isText(c?.fr) || !isText(c?.answer)) return `${id} : cloze incomplet`
      if (!c.es.includes('___')) return `${id} : cloze sans "___"`
      if (c.accept !== undefined && !isTextList(c.accept)) return `${id} : cloze.accept doit être une liste`
    }
  }
  return null
}

export function validateItems(raws: unknown[]): ValidationResult {
  const items: Item[] = []
  const errors: string[] = []
  const seen = new Set<string>()
  for (const raw of raws) {
    const error = validateItem(raw)
    if (error) {
      errors.push(error)
      continue
    }
    const item = raw as Item
    if (seen.has(item.id)) {
      errors.push(`${item.id} : id en double`)
      continue
    }
    seen.add(item.id)
    items.push(item)
  }
  return { items, errors }
}
```

- [ ] **Étape 6 : écrire `src/content/index.ts`**

```ts
import stagesJson from './stages.json'
import madridJson from './items/madrid.json'
import { validateItems } from './validate'
import type { Content, Stage } from './types'

export function buildContent(stages: Stage[], rawItems: unknown[]): { content: Content; errors: string[] } {
  const { items, errors } = validateItems(rawItems)
  const order = new Map(stages.map((s) => [s.id, s.order]))
  const known = items.filter((item) => {
    if (order.has(item.stageId)) return true
    errors.push(`${item.id} : étape inconnue "${item.stageId}"`)
    return false
  })
  // Tri stable : ordre des étapes, puis ordre des fichiers.
  known.sort((a, b) => (order.get(a.stageId) ?? 0) - (order.get(b.stageId) ?? 0))
  const sortedStages = [...stages].sort((a, b) => a.order - b.order)
  return {
    content: { stages: sortedStages, items: known, itemsById: new Map(known.map((i) => [i.id, i])) },
    errors,
  }
}

export function loadContent(): Content {
  const { content, errors } = buildContent(stagesJson as Stage[], [...madridJson])
  for (const error of errors) console.warn(`[contenu] ${error}`)
  return content
}
```

- [ ] **Étape 7 : écrire le contenu `src/content/items/madrid.json`**

Il s'agit de 45 items de niveau A1, tous rédigés pour ce projet. L'ordre du fichier est l'ordre d'introduction : les salutations d'abord, puis l'aéroport et l'hôtel.

```json
[
  { "id": "madrid:hola", "kind": "phrase", "es": "hola", "fr": "salut / bonjour", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "¡___! Me llamo Ana.", "fr": "Salut ! Je m'appelle Ana.", "answer": "hola" }] },
  { "id": "madrid:buenos-dias", "kind": "phrase", "es": "buenos días", "fr": "bonjour (le matin)", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "___, señora. ¿Cómo está?", "fr": "Bonjour, madame. Comment allez-vous ?", "answer": "buenos días" }] },
  { "id": "madrid:buenas-tardes", "kind": "phrase", "es": "buenas tardes", "fr": "bon après-midi / bonsoir (avant la nuit)", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "___, ¿tiene una habitación libre?", "fr": "Bonsoir, vous avez une chambre libre ?", "answer": "buenas tardes" }] },
  { "id": "madrid:buenas-noches", "kind": "phrase", "es": "buenas noches", "fr": "bonne nuit / bonsoir (tard)", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "Me voy a dormir. ¡___!", "fr": "Je vais dormir. Bonne nuit !", "answer": "buenas noches" }] },
  { "id": "madrid:adios", "kind": "phrase", "es": "adiós", "fr": "au revoir", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "___, ¡hasta mañana!", "fr": "Au revoir, à demain !", "answer": "adiós" }] },
  { "id": "madrid:hasta-luego", "kind": "phrase", "es": "hasta luego", "fr": "à plus tard / à tout à l'heure", "accept": ["hasta pronto"], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "Me voy. ¡___!", "fr": "J'y vais. À plus tard !", "answer": "hasta luego", "accept": ["hasta pronto"] }] },
  { "id": "madrid:por-favor", "kind": "phrase", "es": "por favor", "fr": "s'il vous plaît / s'il te plaît", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "Un café, ___.", "fr": "Un café, s'il vous plaît.", "answer": "por favor" }] },
  { "id": "madrid:gracias", "kind": "phrase", "es": "gracias", "fr": "merci", "accept": ["muchas gracias"], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "Muchas ___, es usted muy amable.", "fr": "Merci beaucoup, vous êtes très aimable.", "answer": "gracias" }] },
  { "id": "madrid:de-nada", "kind": "phrase", "es": "de nada", "fr": "de rien", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "—Gracias. —___.", "fr": "— Merci. — De rien.", "answer": "de nada" }] },
  { "id": "madrid:perdone", "kind": "phrase", "es": "perdone", "fr": "pardon / excusez-moi (vouvoiement)", "accept": ["perdón", "disculpe"], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "___, ¿dónde está la salida?", "fr": "Excusez-moi, où est la sortie ?", "answer": "perdone", "accept": ["perdón", "disculpe"] }] },
  { "id": "madrid:lo-siento", "kind": "phrase", "es": "lo siento", "fr": "je suis désolé(e)", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["politesse"], "source": "core",
    "cloze": [{ "es": "___, no hablo bien español.", "fr": "Je suis désolé, je ne parle pas bien espagnol.", "answer": "lo siento" }] },
  { "id": "madrid:me-llamo", "kind": "phrase", "es": "me llamo", "fr": "je m'appelle", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "Hola, ___ Pablo.", "fr": "Salut, je m'appelle Pablo.", "answer": "me llamo" }] },
  { "id": "madrid:como-te-llamas", "kind": "phrase", "es": "¿cómo te llamas?", "fr": "comment tu t'appelles ?", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation", "questions"], "source": "core",
    "cloze": [{ "es": "Hola, yo soy Lucía. ¿___?", "fr": "Salut, moi c'est Lucía. Comment tu t'appelles ?", "answer": "cómo te llamas" }] },
  { "id": "madrid:encantado", "kind": "phrase", "es": "encantado", "fr": "enchanté(e)", "accept": ["encantada", "mucho gusto"], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "—Me llamo Carmen. —___, yo soy Marc.", "fr": "— Je m'appelle Carmen. — Enchanté, moi c'est Marc.", "answer": "encantado", "accept": ["encantada", "mucho gusto"] }] },
  { "id": "madrid:que-tal", "kind": "phrase", "es": "¿qué tal?", "fr": "ça va ? / comment ça va ?", "accept": ["¿cómo estás?"], "level": "A1", "stageId": "madrid", "tags": ["salutations", "questions"], "source": "core",
    "cloze": [{ "es": "Hola, Juan, ¿___?", "fr": "Salut Juan, ça va ?", "answer": "qué tal", "accept": ["cómo estás"] }] },
  { "id": "madrid:muy-bien", "kind": "phrase", "es": "muy bien", "fr": "très bien", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["salutations"], "source": "core",
    "cloze": [{ "es": "—¿Qué tal? —___, gracias.", "fr": "— Ça va ? — Très bien, merci.", "answer": "muy bien" }] },
  { "id": "madrid:soy-frances", "kind": "phrase", "es": "soy francés", "fr": "je suis français(e)", "accept": ["soy francesa"], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "___ y vivo en Lyon.", "fr": "Je suis français et j'habite à Lyon.", "answer": "soy francés", "accept": ["soy francesa"] }] },
  { "id": "madrid:vivo-en", "kind": "phrase", "es": "vivo en", "fr": "j'habite à", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "___ París, ¿y tú?", "fr": "J'habite à Paris, et toi ?", "answer": "vivo en" }] },
  { "id": "madrid:estoy-de-vacaciones", "kind": "phrase", "es": "estoy de vacaciones", "fr": "je suis en vacances", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "No trabajo esta semana, ___.", "fr": "Je ne travaille pas cette semaine, je suis en vacances.", "answer": "estoy de vacaciones" }] },
  { "id": "madrid:donde-esta", "kind": "phrase", "es": "¿dónde está?", "fr": "où est… ?", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["questions", "ville"], "source": "core",
    "cloze": [{ "es": "¿___ la estación?", "fr": "Où est la gare ?", "answer": "dónde está" }] },
  { "id": "madrid:cuanto-cuesta", "kind": "phrase", "es": "¿cuánto cuesta?", "fr": "combien ça coûte ?", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["questions"], "source": "core",
    "cloze": [{ "es": "¿___ el taxi al centro?", "fr": "Combien coûte le taxi pour le centre-ville ?", "answer": "cuánto cuesta" }] },
  { "id": "madrid:el-aeropuerto", "kind": "word", "es": "el aeropuerto", "fr": "l'aéroport", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "Llego al ___ a las diez.", "fr": "J'arrive à l'aéroport à dix heures.", "answer": "aeropuerto" }] },
  { "id": "madrid:el-avion", "kind": "word", "es": "el avión", "fr": "l'avion", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "El ___ sale a las ocho.", "fr": "L'avion part à huit heures.", "answer": "avión" }] },
  { "id": "madrid:el-billete", "kind": "word", "es": "el billete", "fr": "le billet", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "¿Tienes el ___ de avión?", "fr": "Tu as le billet d'avion ?", "answer": "billete" }] },
  { "id": "madrid:el-pasaporte", "kind": "word", "es": "el pasaporte", "fr": "le passeport", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "Aquí tiene mi ___.", "fr": "Voici mon passeport.", "answer": "pasaporte" }] },
  { "id": "madrid:la-maleta", "kind": "word", "es": "la maleta", "fr": "la valise", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "Mi ___ es azul.", "fr": "Ma valise est bleue.", "answer": "maleta" }] },
  { "id": "madrid:el-equipaje", "kind": "word", "es": "el equipaje", "fr": "les bagages", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport"], "source": "core",
    "cloze": [{ "es": "¿Dónde recojo el ___?", "fr": "Où est-ce que je récupère les bagages ?", "answer": "equipaje" }] },
  { "id": "madrid:la-salida", "kind": "word", "es": "la salida", "fr": "la sortie", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["aeroport", "ville"], "source": "core",
    "cloze": [{ "es": "La ___ está a la izquierda.", "fr": "La sortie est à gauche.", "answer": "salida" }] },
  { "id": "madrid:el-taxi", "kind": "word", "es": "el taxi", "fr": "le taxi", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["transports"], "source": "core",
    "cloze": [{ "es": "Tomo un ___ hasta el hotel.", "fr": "Je prends un taxi jusqu'à l'hôtel.", "answer": "taxi" }] },
  { "id": "madrid:el-tren", "kind": "word", "es": "el tren", "fr": "le train", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["transports"], "source": "core",
    "cloze": [{ "es": "Voy a Toledo en ___.", "fr": "Je vais à Tolède en train.", "answer": "tren" }] },
  { "id": "madrid:la-estacion", "kind": "word", "es": "la estación", "fr": "la gare", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["transports", "ville"], "source": "core",
    "cloze": [{ "es": "El tren sale de la ___ de Atocha.", "fr": "Le train part de la gare d'Atocha.", "answer": "estación" }] },
  { "id": "madrid:el-hotel", "kind": "word", "es": "el hotel", "fr": "l'hôtel", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "El ___ está en el centro.", "fr": "L'hôtel est dans le centre.", "answer": "hotel" }] },
  { "id": "madrid:la-habitacion", "kind": "word", "es": "la habitación", "fr": "la chambre (d'hôtel)", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Quiero una ___ doble.", "fr": "Je voudrais une chambre double.", "answer": "habitación" }] },
  { "id": "madrid:la-reserva", "kind": "word", "es": "la reserva", "fr": "la réservation", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Tengo una ___ a nombre de Martin.", "fr": "J'ai une réservation au nom de Martin.", "answer": "reserva" }] },
  { "id": "madrid:la-llave", "kind": "word", "es": "la llave", "fr": "la clé", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Aquí tiene la ___ de la habitación.", "fr": "Voici la clé de la chambre.", "answer": "llave" }] },
  { "id": "madrid:la-noche", "kind": "word", "es": "la noche", "fr": "la nuit", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel", "temps"], "source": "core",
    "cloze": [{ "es": "Una habitación para dos ___, por favor.", "fr": "Une chambre pour deux nuits, s'il vous plaît.", "answer": "noches" }] },
  { "id": "madrid:el-desayuno", "kind": "word", "es": "el desayuno", "fr": "le petit-déjeuner", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "¿El ___ está incluido?", "fr": "Le petit-déjeuner est-il inclus ?", "answer": "desayuno" }] },
  { "id": "madrid:la-recepcion", "kind": "word", "es": "la recepción", "fr": "la réception", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Pregunta en la ___.", "fr": "Demande à la réception.", "answer": "recepción" }] },
  { "id": "madrid:el-ascensor", "kind": "word", "es": "el ascensor", "fr": "l'ascenseur", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "El ___ está a la derecha.", "fr": "L'ascenseur est à droite.", "answer": "ascensor" }] },
  { "id": "madrid:el-bano", "kind": "word", "es": "el baño", "fr": "les toilettes / la salle de bain", "gender": "m", "accept": ["el aseo", "los servicios"], "level": "A1", "stageId": "madrid", "tags": ["hotel"], "source": "core",
    "cloze": [{ "es": "Perdone, ¿dónde está el ___?", "fr": "Excusez-moi, où sont les toilettes ?", "answer": "baño", "accept": ["aseo"] }] },
  { "id": "madrid:la-calle", "kind": "word", "es": "la calle", "fr": "la rue", "gender": "f", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["ville"], "source": "core",
    "cloze": [{ "es": "El hotel está en la ___ Mayor.", "fr": "L'hôtel est rue Mayor.", "answer": "calle" }] },
  { "id": "madrid:el-centro", "kind": "word", "es": "el centro", "fr": "le centre-ville", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["ville"], "source": "core",
    "cloze": [{ "es": "¿Cómo voy al ___?", "fr": "Comment je vais au centre-ville ?", "answer": "centro" }] },
  { "id": "madrid:el-nombre", "kind": "word", "es": "el nombre", "fr": "le prénom / le nom", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "¿Cuál es su ___?", "fr": "Quel est votre nom ?", "answer": "nombre" }] },
  { "id": "madrid:el-apellido", "kind": "word", "es": "el apellido", "fr": "le nom de famille", "gender": "m", "accept": [], "level": "A1", "stageId": "madrid", "tags": ["presentation"], "source": "core",
    "cloze": [{ "es": "Mi ___ es Dupont.", "fr": "Mon nom de famille est Dupont.", "answer": "apellido" }] },
  { "id": "madrid:la-tarjeta", "kind": "word", "es": "la tarjeta", "fr": "la carte (bancaire)", "gender": "f", "accept": ["la tarjeta de crédito"], "level": "A1", "stageId": "madrid", "tags": ["argent"], "source": "core",
    "cloze": [{ "es": "¿Puedo pagar con ___?", "fr": "Je peux payer par carte ?", "answer": "tarjeta" }] }
]
```

- [ ] **Étape 8 : lancer les tests**

Run : `npx vitest run src/content`
Attendu : PASS, `Tests  8 passed (8)`.

- [ ] **Étape 9 : reporter `Cloze.accept` dans la spec**

Dans `docs/superpowers/specs/2026-11-29-app-espagnol-design.md`, § 9, remplacer la ligne :

```
  cloze?: { es: string; fr: string; answer: string }[];   // es contient "___"
```

par :

```
  cloze?: { es: string; fr: string; answer: string; accept?: string[] }[];   // es contient "___"
```

- [ ] **Étape 10 : fichiers de suivi et commit**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : contenu de l'étape Madrid

- Modèle de contenu, validation au chargement (items invalides ignorés et signalés).
- Étape Madrid : 45 items A1 (salutations, présentations, aéroport, hôtel), chacun avec une phrase à trous.
- Spec § 9 : une phrase à trous peut accepter plusieurs réponses (`accept`).
```

```bash
git add src/content docs/superpowers/specs/2026-11-29-app-espagnol-design.md JOURNAL.md
git commit -F - <<'EOF'
M1 : modèle de contenu, validation et étape Madrid

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 3 : vérification des réponses (`checker`)

**Files :**
- Create : `src/shared/types.ts`, `src/checker/normalize.ts`, `src/checker/check.ts`, `src/checker/hint.ts`, `src/checker/checker.test.ts`
- Modify : `JOURNAL.md`

**Interfaces :**
- Consumes : `Gender` (`src/content/types.ts`).
- Produces :
  - `src/shared/types.ts` : `ExerciseType`, `Outcome`, `RatingValue` (1 à 4), `HintLevel` (0 à 2), `InputMode` ;
  - `normalize(text)`, `stripAccents(text)`, `levenshtein(a, b)`, `allowedTypos(length)` ;
  - `checkAnswer(rawInput: string, target: CheckTarget): CheckResult`, avec `CheckTarget = { answers: string[]; gender?: Gender }` et `CheckResult = { outcome: CheckOutcome; correct: boolean; expected: string }`, où `CheckOutcome` vaut `'exact' | 'accent' | 'typo' | 'article' | 'wrong'` ;
  - `ARTICLES: Set<string>` ;
  - `hintFor(answer: string, level: HintLevel): string`.

- [ ] **Étape 1 : écrire `src/shared/types.ts`**

```ts
export type ExerciseType = 'word' | 'cloze' | 'conjugation' | 'sentence' | 'situation' | 'burst'

export type Outcome =
  | 'exact'
  | 'accent'
  | 'typo'
  | 'article'
  | 'wrong'
  | 'skipped'
  | 'self-good'
  | 'self-hard'

/** 1 = Again, 2 = Hard, 3 = Good, 4 = Easy (valeurs de ts-fsrs). */
export type RatingValue = 1 | 2 | 3 | 4

export type HintLevel = 0 | 1 | 2

export type InputMode = 'keyboard' | 'voice'
```

- [ ] **Étape 2 : écrire le test qui échoue `src/checker/checker.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { allowedTypos, levenshtein, normalize, stripAccents } from './normalize'
import { checkAnswer, type CheckTarget } from './check'
import { hintFor } from './hint'

describe('normalize', () => {
  it('met en minuscules, retire la ponctuation et les espaces superflus', () => {
    expect(normalize('  ¿Cómo  te LLAMAS? ')).toBe('cómo te llamas')
  })
})

describe('stripAccents', () => {
  it('retire accents, tréma et tilde', () => {
    expect(stripAccents('habitación año pingüino')).toBe('habitacion ano pinguino')
  })
})

describe('levenshtein', () => {
  it('compte les modifications nécessaires', () => {
    expect(levenshtein('maleta', 'maleta')).toBe(0)
    expect(levenshtein('maleta', 'malta')).toBe(1)
    expect(levenshtein('aropurto', 'aeropuerto')).toBe(2)
    expect(levenshtein('', 'abc')).toBe(3)
  })
})

describe('allowedTypos', () => {
  it('dépend de la longueur du mot', () => {
    expect(allowedTypos(4)).toBe(0)
    expect(allowedTypos(5)).toBe(1)
    expect(allowedTypos(8)).toBe(1)
    expect(allowedTypos(9)).toBe(2)
  })
})

describe('checkAnswer', () => {
  const billete: CheckTarget = { answers: ['el billete'], gender: 'm' }

  it('réponse exacte, casse ignorée', () => {
    expect(checkAnswer('El billete', billete)).toEqual({ outcome: 'exact', correct: true, expected: 'el billete' })
  })

  it('accepte les alternatives', () => {
    expect(checkAnswer('disculpe', { answers: ['perdone', 'perdón', 'disculpe'] }).outcome).toBe('exact')
  })

  it('accent manquant : juste mais signalé', () => {
    const r = checkAnswer('la habitacion', { answers: ['la habitación'], gender: 'f' })
    expect(r.outcome).toBe('accent')
    expect(r.correct).toBe(true)
    expect(r.expected).toBe('la habitación')
  })

  it('ñ ↔ n compte comme un accent', () => {
    expect(checkAnswer('el bano', { answers: ['el baño'], gender: 'm' }).outcome).toBe('accent')
  })

  it('une faute de frappe sur un mot de 5 à 8 lettres', () => {
    expect(checkAnswer('el bilete', billete).outcome).toBe('typo')
  })

  it('aucune faute tolérée sur un mot de moins de 5 lettres', () => {
    expect(checkAnswer('el tuxi', { answers: ['el taxi'], gender: 'm' }).outcome).toBe('wrong')
  })

  it('deux fautes tolérées à partir de 9 lettres', () => {
    expect(checkAnswer('el aropurto', { answers: ['el aeropuerto'], gender: 'm' }).outcome).toBe('typo')
  })

  it('article manquant', () => {
    expect(checkAnswer('billete', billete).outcome).toBe('article')
  })

  it('mauvais article', () => {
    expect(checkAnswer('la billete', billete).outcome).toBe('article')
  })

  it("pas de contrôle d'article sans genre", () => {
    expect(checkAnswer('billete', { answers: ['billete'] }).outcome).toBe('exact')
  })

  it('ponctuation ignorée des deux côtés', () => {
    expect(checkAnswer('cómo te llamas', { answers: ['¿cómo te llamas?'] }).outcome).toBe('exact')
  })

  it('réponse vide = fausse', () => {
    expect(checkAnswer('   ', billete).correct).toBe(false)
  })

  it('mauvais mot', () => {
    expect(checkAnswer('el tren', billete)).toEqual({ outcome: 'wrong', correct: false, expected: 'el billete' })
  })
})

describe('hintFor', () => {
  it("garde l'article et dévoile les premières lettres", () => {
    expect(hintFor('el billete', 1)).toBe('el b…')
    expect(hintFor('el billete', 2)).toBe('el bi…')
  })

  it('sans article', () => {
    expect(hintFor('buenos días', 1)).toBe('b…')
  })

  it('niveau 0 = aucun indice', () => {
    expect(hintFor('el billete', 0)).toBe('')
  })
})
```

- [ ] **Étape 3 : lancer le test pour vérifier qu'il échoue**

Run : `npx vitest run src/checker`
Attendu : FAIL, `Failed to resolve import "./normalize"`.

- [ ] **Étape 4 : écrire `src/checker/normalize.ts`**

```ts
const PUNCTUATION = /[¿¡.,!?;:"«»…()—–-]/g

/** Minuscules, ponctuation retirée, espaces normalisés. Les accents sont conservés. */
export function normalize(text: string): string {
  return text.toLowerCase().replace(PUNCTUATION, ' ').replace(/\s+/g, ' ').trim()
}

/** Retire accents, tréma et tilde (ñ → n). */
export function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
    }
    previous = current
  }
  return previous[b.length]
}

/** Fautes de frappe tolérées selon la longueur du mot attendu (spec § 4.1). */
export function allowedTypos(length: number): number {
  if (length >= 9) return 2
  if (length >= 5) return 1
  return 0
}
```

- [ ] **Étape 5 : écrire `src/checker/check.ts`**

```ts
import type { Gender } from '../content/types'
import type { Outcome } from '../shared/types'
import { allowedTypos, levenshtein, normalize, stripAccents } from './normalize'

export type CheckOutcome = Extract<Outcome, 'exact' | 'accent' | 'typo' | 'article' | 'wrong'>

export interface CheckTarget {
  /** Réponse principale en premier, puis les alternatives acceptées. */
  answers: string[]
  /** Renseigné pour les noms : l'article devient obligatoire. */
  gender?: Gender
}

export interface CheckResult {
  outcome: CheckOutcome
  correct: boolean
  expected: string
}

export const ARTICLES = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas'])

function splitArticle(text: string): { article: string | null; rest: string } {
  const [first, ...rest] = text.split(' ')
  if (rest.length > 0 && ARTICLES.has(first)) return { article: first, rest: rest.join(' ') }
  return { article: null, rest: text }
}

/** Même nombre de mots, et chaque mot à une distance tolérée du mot attendu. */
function closeEnough(input: string, target: string): boolean {
  const a = input.split(' ')
  const b = target.split(' ')
  if (a.length !== b.length) return false
  return a.every((word, i) => levenshtein(word, b[i]) <= allowedTypos(b[i].length))
}

export function checkAnswer(rawInput: string, target: CheckTarget): CheckResult {
  const expected = target.answers[0]
  const result = (outcome: CheckOutcome): CheckResult => ({ outcome, correct: outcome !== 'wrong', expected })

  const input = normalize(rawInput)
  if (input === '') return result('wrong')
  const answers = target.answers.map(normalize)
  if (answers.includes(input)) return result('exact')

  const bare = stripAccents(input)
  const bareAnswers = answers.map(stripAccents)
  if (bareAnswers.includes(bare)) return result('accent')

  if (target.gender) {
    const given = splitArticle(bare)
    for (const answer of bareAnswers) {
      const wanted = splitArticle(answer)
      if (wanted.article && given.article !== wanted.article && closeEnough(given.rest, wanted.rest)) {
        return result('article')
      }
    }
  }

  if (bareAnswers.some((answer) => closeEnough(bare, answer))) return result('typo')
  return result('wrong')
}
```

- [ ] **Étape 6 : écrire `src/checker/hint.ts`**

```ts
import type { HintLevel } from '../shared/types'
import { ARTICLES } from './check'

/** Indice : l'article éventuel, puis les `level` premières lettres du mot suivant. */
export function hintFor(answer: string, level: HintLevel): string {
  if (level === 0) return ''
  const words = answer.split(' ')
  const start = words.length > 1 && ARTICLES.has(words[0].toLowerCase()) ? 1 : 0
  const shown = `${words[start].slice(0, level)}…`
  return [...words.slice(0, start), shown].join(' ')
}
```

- [ ] **Étape 7 : lancer les tests**

Run : `npx vitest run src/checker`
Attendu : PASS, `Tests  20 passed (20)`.

- [ ] **Étape 8 : fichiers de suivi et commit**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : vérification des réponses

- Normalisation (casse, ponctuation), tolérance aux accents et au ñ, fautes de frappe selon la longueur du mot, article obligatoire pour les noms, réponses alternatives.
- Indices progressifs (article puis premières lettres).
```

```bash
git add src/shared src/checker JOURNAL.md
git commit -F - <<'EOF'
M1 : vérification des réponses (accents, fautes de frappe, articles, indices)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 4 : révision espacée FSRS et calcul de la note (`srs`)

**Files :**
- Create : `src/srs/scheduler.ts`, `src/srs/scheduler.test.ts`, `src/srs/rating.ts`, `src/srs/rating.test.ts`
- Modify : `JOURNAL.md`

**Interfaces :**
- Consumes : `ExerciseType`, `HintLevel`, `Outcome` et `RatingValue` (`src/shared/types.ts`).
- Produces :
  - `FsrsCard` (carte de ts-fsrs, dates en `Date`) et `SerializedCard` (mêmes champs, `dueAt: string`, `lastReviewAt: string | null`) ;
  - `interface Srs { newCard(now: Date): FsrsCard; review(card: FsrsCard, rating: RatingValue, now: Date): FsrsCard; retrievability(card: FsrsCard, now: Date): number }` ;
  - `createSrs(): Promise<Srs>`, `serializeCard(card)` et `deserializeCard(card)` ;
  - `DEFAULT_MS: Record<ExerciseType, number>`, `medianOf(values)`, `referenceMs(exercise, recentCorrectMs)` et `deduceRating({ outcome, ms, hint, referenceMs }): RatingValue`.
- À savoir sur ts-fsrs 6 : `DefaultScheduler()` est **asynchrone**. Les champs de date d'une carte s'appellent `dueAt` et `lastReviewAt`, et `stability` est exprimé en jours. Une carte relue depuis du JSON doit retrouver de vrais objets `Date`, sinon `review()` lève l'erreur « Expected valid Date fields ».

- [ ] **Étape 1 : écrire les tests qui échouent**

`src/srs/scheduler.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { createSrs, deserializeCard, serializeCard } from './scheduler'

const now = new Date('2026-12-01T09:00:00Z')
const days = (n: number) => new Date(now.getTime() + n * 86_400_000)

describe('srs', () => {
  it("une carte neuve est due tout de suite et n'a aucune probabilité de rappel", async () => {
    const srs = await createSrs()
    const card = srs.newCard(now)
    expect(card.dueAt.getTime()).toBe(now.getTime())
    expect(srs.retrievability(card, now)).toBe(0)
  })

  it('une bonne réponse repousse la prochaine échéance de plus d’un jour', async () => {
    const srs = await createSrs()
    const card = srs.review(srs.newCard(now), 3, now)
    expect(card.dueAt.getTime()).toBeGreaterThan(days(1).getTime())
  })

  it('la probabilité de rappel baisse avec le temps', async () => {
    const srs = await createSrs()
    const card = srs.review(srs.newCard(now), 3, now)
    expect(srs.retrievability(card, days(1))).toBeGreaterThan(srs.retrievability(card, days(30)))
  })

  it('survit à un aller-retour JSON', async () => {
    const srs = await createSrs()
    const card = srs.review(srs.newCard(now), 3, now)
    const restored = deserializeCard(JSON.parse(JSON.stringify(serializeCard(card))))
    expect(restored.dueAt).toEqual(card.dueAt)
    const again = srs.review(restored, 1, days(10))
    expect(again.lapses).toBe(1)
  })
})
```

`src/srs/rating.test.ts` :

```ts
import { describe, expect, it } from 'vitest'
import { deduceRating, DEFAULT_MS, medianOf, referenceMs } from './rating'

describe('medianOf', () => {
  it('nombre impair et pair de valeurs', () => {
    expect(medianOf([5, 1, 3])).toBe(3)
    expect(medianOf([4, 1, 3, 2])).toBe(2.5)
  })
})

describe('referenceMs', () => {
  it('durée par défaut tant qu’il y a moins de 10 réponses', () => {
    expect(referenceMs('word', [1000, 2000, 3000])).toBe(DEFAULT_MS.word)
  })

  it('médiane des 20 réponses les plus récentes seulement', () => {
    const recent = [...Array(20).fill(2000), ...Array(5).fill(90_000)]
    expect(referenceMs('word', recent)).toBe(2000)
  })
})

describe('deduceRating', () => {
  const base = { ms: 5000, hint: 0 as const, referenceMs: 8000 }

  it('faux ou « je ne sais pas » → Again', () => {
    expect(deduceRating({ ...base, outcome: 'wrong' })).toBe(1)
    expect(deduceRating({ ...base, outcome: 'skipped' })).toBe(1)
  })

  it('juste avec indice, faute de frappe ou article → Hard', () => {
    expect(deduceRating({ ...base, outcome: 'exact', hint: 1 })).toBe(2)
    expect(deduceRating({ ...base, outcome: 'typo' })).toBe(2)
    expect(deduceRating({ ...base, outcome: 'article' })).toBe(2)
    expect(deduceRating({ ...base, outcome: 'self-hard' })).toBe(2)
  })

  it('juste mais lent (> 1,5 × la référence) → Hard', () => {
    expect(deduceRating({ ...base, outcome: 'exact', ms: 12_001 })).toBe(2)
  })

  it('juste et rapide (< 0,6 × la référence) → Easy', () => {
    expect(deduceRating({ ...base, outcome: 'exact', ms: 4000 })).toBe(4)
    expect(deduceRating({ ...base, outcome: 'accent', ms: 4000 })).toBe(4)
  })

  it('juste dans un temps normal → Good', () => {
    expect(deduceRating({ ...base, outcome: 'exact', ms: 6000 })).toBe(3)
    expect(deduceRating({ ...base, outcome: 'self-good', ms: 1000 })).toBe(3)
  })
})
```

- [ ] **Étape 2 : lancer les tests pour vérifier qu'ils échouent**

Run : `npx vitest run src/srs`
Attendu : FAIL, `Failed to resolve import "./scheduler"` et `"./rating"`.

- [ ] **Étape 3 : écrire `src/srs/scheduler.ts`**

```ts
import { DefaultScheduler, type DefaultSchedulerCard, type Grade } from 'ts-fsrs'
import type { RatingValue } from '../shared/types'

export type FsrsCard = DefaultSchedulerCard

/** Carte FSRS stockable en JSON / IndexedDB (dates en ISO). */
export type SerializedCard = Omit<FsrsCard, 'dueAt' | 'lastReviewAt'> & {
  dueAt: string
  lastReviewAt: string | null
}

export interface Srs {
  newCard(now: Date): FsrsCard
  review(card: FsrsCard, rating: RatingValue, now: Date): FsrsCard
  /** Probabilité de rappel entre 0 et 1 (0 pour une carte jamais révisée). */
  retrievability(card: FsrsCard, now: Date): number
}

export async function createSrs(): Promise<Srs> {
  const scheduler = await DefaultScheduler({ desiredRetention: 0.9, enableFuzz: false })
  return {
    newCard: (now) => scheduler.newCard({ now }),
    review: (card, rating, now) => scheduler.review({ card, grade: rating as Grade, now }).card,
    retrievability: (card, now) => {
      if (!card.lastReviewAt) return 0
      const elapsedDays = scheduler.chrono.difference(card.lastReviewAt, now)
      return scheduler.model.forgettingCurve(card, elapsedDays)
    },
  }
}

export function serializeCard(card: FsrsCard): SerializedCard {
  return {
    ...card,
    dueAt: card.dueAt.toISOString(),
    lastReviewAt: card.lastReviewAt ? card.lastReviewAt.toISOString() : null,
  }
}

export function deserializeCard(card: SerializedCard): FsrsCard {
  return {
    ...card,
    dueAt: new Date(card.dueAt),
    lastReviewAt: card.lastReviewAt ? new Date(card.lastReviewAt) : null,
  } as FsrsCard
}
```

- [ ] **Étape 4 : écrire `src/srs/rating.ts`**

```ts
import type { ExerciseType, HintLevel, Outcome, RatingValue } from '../shared/types'

/** Durées par défaut d'un exercice, en millisecondes (spec § 4). */
export const DEFAULT_MS: Record<ExerciseType, number> = {
  word: 8_000,
  cloze: 10_000,
  conjugation: 7_000,
  sentence: 25_000,
  situation: 30_000,
  burst: 45_000,
}

const MIN_SAMPLES = 10
const WINDOW = 20

export function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

/**
 * Temps de référence d'un type d'exercice : médiane des 20 dernières réponses justes
 * (les plus récentes en premier), ou la durée par défaut s'il y en a moins de 10.
 */
export function referenceMs(exercise: ExerciseType, recentCorrectMs: number[]): number {
  if (recentCorrectMs.length < MIN_SAMPLES) return DEFAULT_MS[exercise]
  return medianOf(recentCorrectMs.slice(0, WINDOW))
}

export interface RatingInput {
  outcome: Outcome
  ms: number
  hint: HintLevel
  referenceMs: number
}

/** Note FSRS déduite automatiquement de la réponse (spec § 5.1). */
export function deduceRating({ outcome, ms, hint, referenceMs }: RatingInput): RatingValue {
  if (outcome === 'wrong' || outcome === 'skipped') return 1
  if (outcome === 'self-hard' || outcome === 'typo' || outcome === 'article' || hint > 0) return 2
  if (ms > 1.5 * referenceMs) return 2
  if (outcome === 'self-good') return 3
  if (ms < 0.6 * referenceMs) return 4
  return 3
}
```

- [ ] **Étape 5 : lancer les tests**

Run : `npx vitest run src/srs`
Attendu : PASS, `Tests  12 passed (12)`.

- [ ] **Étape 6 : fichiers de suivi et commit**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : révision espacée FSRS

- Adaptateur ts-fsrs 6 (rétention visée 0,90) : nouvelle carte, révision, probabilité de rappel, sérialisation JSON.
- Note déduite automatiquement de la réponse, du temps (médiane personnelle par type d'exercice) et des indices.
```

```bash
git add src/srs JOURNAL.md
git commit -F - <<'EOF'
M1 : révision espacée FSRS et note déduite automatiquement

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 5 : paliers de maîtrise (`ladder`)

**Files :**
- Create : `src/ladder/ladder.ts`, `src/ladder/ladder.test.ts`
- Modify : `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` (§ 15), `A_FAIRE.md`, `JOURNAL.md`

**Interfaces :**
- Consumes : `Item` (`src/content/types.ts`) ; `ExerciseType` et `RatingValue` (`src/shared/types.ts`).
- Produces :
  - `LadderLevel = 1 | 2 | 3 | 4` et `LadderState = { ladder: LadderLevel; streakAtLevel: number }` ;
  - `maxLevelFor(item): LadderLevel`, `exerciseForLevel(level): ExerciseType` ;
  - `applyRating(state, rating, maxLevel): LadderState` ;
  - `isMastered(state, maxLevel, stabilityDays): boolean`.

- [ ] **Étape 1 : écrire le test qui échoue `src/ladder/ladder.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import type { Item } from '../content/types'
import { applyRating, exerciseForLevel, isMastered, maxLevelFor } from './ladder'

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
```

- [ ] **Étape 2 : lancer le test pour vérifier qu'il échoue**

Run : `npx vitest run src/ladder`
Attendu : FAIL, `Failed to resolve import "./ladder"`.

- [ ] **Étape 3 : écrire `src/ladder/ladder.ts`**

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

/** Montée après 2 Good/Easy consécutifs, descente sur Again, Hard remet la série à zéro. */
export function applyRating(state: LadderState, rating: RatingValue, maxLevel: LadderLevel): LadderState {
  if (rating === 1) {
    return { ladder: Math.max(1, state.ladder - 1) as LadderLevel, streakAtLevel: 0 }
  }
  if (rating === 2) return { ladder: state.ladder, streakAtLevel: 0 }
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

- [ ] **Étape 4 : lancer les tests**

Run : `npx vitest run src/ladder`
Attendu : PASS, `Tests  7 passed (7)`.

- [ ] **Étape 5 : reporter le déplacement des paliers dans la spec et la feuille de route**

Dans la spec, § 15, remplacer le début de la ligne M1 :

```
1. **M1, socle jouable** : projet Vite/React/TS/PWA, contenu de l'étape Madrid, `checker`, exercices de type mot et phrase à trous, FSRS, session simple,
```

par :

```
1. **M1, socle jouable** : projet Vite/React/TS/PWA, contenu de l'étape Madrid, `checker`, exercices de type mot et phrase à trous, FSRS, paliers (1 et 2), session simple,
```

Dans `A_FAIRE.md`, ligne M1, remplacer « FSRS, session simple » par « FSRS, paliers 1-2, session simple ».

- [ ] **Étape 6 : fichiers de suivi et commit**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : paliers de maîtrise

- Échelle de 4 paliers (mot → phrase à trous → phrase → situation), plafonnée au contenu disponible ; montée après 2 bonnes réponses, descente sur un échec.
- Les paliers passent de M2 à M1, car ils servent à choisir l'exercice (spec § 15 mise à jour).
```

```bash
git add src/ladder docs/superpowers/specs/2026-11-29-app-espagnol-design.md A_FAIRE.md JOURNAL.md
git commit -F - <<'EOF'
M1 : paliers de maîtrise (montée, descente, plafond, maîtrisé)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 6 : composeur de session (`session`)

**Files :**
- Create : `src/session/compose.ts`, `src/session/compose.test.ts`
- Modify : `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` (§ 5.3), `JOURNAL.md`

**Interfaces :**
- Consumes : `ExerciseType` (`src/shared/types.ts`) ; `DEFAULT_MS` (`src/srs/rating.ts`, dans les tests seulement).
- Produces :
  - `DEFAULT_TARGET_MIN = 12`, `NEW_PER_SESSION = 6`, `NEW_ITEM_GAP = 3` et `REINSERT_GAP = 4` ;
  - `SessionStep = { kind: 'discover'; itemId } | { kind: 'exercise'; itemId; exercise: ExerciseType; isNew: boolean }`, et `ExerciseStep` pour la variante `exercise` ;
  - `ReviewCandidate = { itemId; dueAt: Date; retrievability: number; exercise: ExerciseType }` ;
  - `composeSession(input: ComposeInput): ComposedSession`, avec `ComposeInput = { now, budgetMs, reviews, newItemIds, newPerSession, durationOf }` et `ComposedSession = { steps, plannedMs, newCount, deferredReviews }` ;
  - `reinsertLater(steps, currentIndex, step): SessionStep[]`.

- [ ] **Étape 1 : écrire le test qui échoue `src/session/compose.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { DEFAULT_MS } from '../srs/rating'
import type { ExerciseType } from '../shared/types'
import {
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
})

describe('reinsertLater', () => {
  it('réinsère l’exercice 4 étapes plus loin, ou à la fin', () => {
    const steps: SessionStep[] = ids('s', 6).map((id) => ({ kind: 'exercise', itemId: id, exercise: 'word', isNew: false }))
    const failed = { kind: 'exercise' as const, itemId: 'x', exercise: 'word' as const, isNew: false }
    expect(reinsertLater(steps, 1, failed).map((s) => s.itemId)).toEqual(['s0', 's1', 's2', 's3', 's4', 'x', 's5'])
    expect(reinsertLater(steps, 4, failed).map((s) => s.itemId)).toEqual(['s0', 's1', 's2', 's3', 's4', 's5', 'x'])
  })
})
```

- [ ] **Étape 2 : lancer le test pour vérifier qu'il échoue**

Run : `npx vitest run src/session`
Attendu : FAIL, `Failed to resolve import "./compose"`.

- [ ] **Étape 3 : écrire `src/session/compose.ts`**

Algorithme (spec § 5.3, version M1) :
1. Les révisions dues sont triées de la plus fragile à la plus solide et ajoutées jusqu'à 70 % du budget.
2. Les nouveautés (6 au plus, chacune comptée comme 3 exercices « mot ») ne sont ajoutées que si aucune révision due n'a été reportée.
3. Le temps restant sert d'abord aux révisions reportées, puis aux items dus dans les 24 h.
4. Ordonnancement : un échauffement (15 % du budget) avec les révisions les plus fragiles, puis le cœur. Dans le cœur, les découvertes ont lieu aux positions paires ; chaque nouvel item est rappelé 2 fois, avec au moins 3 étapes entre deux occurrences ; on évite de répéter le même type d'exercice. Quand il ne reste que des nouveautés, toutes les découvertes passent d'abord, ce qui espace mieux les rappels.

```ts
import type { ExerciseType } from '../shared/types'

export const DEFAULT_TARGET_MIN = 12
export const NEW_PER_SESSION = 6
/** Nombre minimal d'étapes entre deux occurrences d'un nouvel item. */
export const NEW_ITEM_GAP = 3
/** Une découverte coûte l'équivalent de 3 exercices « mot » (fiche + 2 rappels). */
const DISCOVERY_COST = 3
const REVIEW_SHARE = 0.7
const WARMUP_SHARE = 0.15
const DAY_MS = 86_400_000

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
  let used = 0
  const tryAdd = (review: ReviewCandidate, limit: number): boolean => {
    const cost = durationOf(review.exercise)
    if (used + cost > limit) return false
    selected.push(review)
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
  }

  // 3. Remplissage : d'abord les révisions reportées, puis celles dues dans les 24 h.
  while (dueIndex < due.length && tryAdd(due[dueIndex], budgetMs)) dueIndex++
  const deferredReviews = due.length - dueIndex
  if (deferredReviews === 0) {
    const soon = input.reviews
      .filter((r) => r.dueAt.getTime() > nowMs && r.dueAt.getTime() <= nowMs + DAY_MS)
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
      // Plus rien d'autre à placer : on rapproche le rappel le plus proche.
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

- [ ] **Étape 4 : lancer les tests**

Run : `npx vitest run src/session`
Attendu : PASS, `Tests  8 passed (8)`.

- [ ] **Étape 5 : préciser la spec (§ 5.3)**

Dans la spec, § 5.3, remplacer la phrase de l'étape 2 :

```
Les révisions qui ne rentrent pas sont reportées : en cas de retard (jours manqués), la charge est ainsi lissée sur plusieurs jours.
```

par :

```
S'il en reste, elles reprennent le temps libre à l'étape 5 ; celles qui ne rentrent toujours pas sont reportées. En cas de retard (jours manqués), la charge est ainsi lissée sur plusieurs jours.
```

Puis remplacer l'étape 5 :

```
5. **Remplissage** : s'il reste du temps, on ajoute des items dus demain.
```

par :

```
5. **Remplissage** : s'il reste du temps, on ajoute d'abord les révisions dues encore en attente, puis les items dus dans les 24 h.
```

- [ ] **Étape 6 : fichiers de suivi et commit**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : composeur de session

- Budget de 12 min : révisions dues les plus fragiles d'abord (jusqu'à 70 %), 6 nouveautés si rien n'est reporté, puis remplissage.
- Échauffement, découvertes rappelées 2 fois et espacées d'au moins 3 étapes, alternance des types d'exercice, réinsertion d'un exercice raté.
- Spec § 5.3 : règle de remplissage précisée.
```

```bash
git add src/session docs/superpowers/specs/2026-11-29-app-espagnol-design.md JOURNAL.md
git commit -F - <<'EOF'
M1 : composeur de session (budget, nouveautés, espacement des rappels)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 7 : stockage IndexedDB (`storage`)

**Files :**
- Create : `src/storage/db.ts`, `src/storage/repo.ts`, `src/storage/repo.test.ts`
- Modify : `JOURNAL.md`

**Interfaces :**
- Consumes : `LadderLevel` (`src/ladder/ladder.ts`) ; `SerializedCard`, `createSrs` et `serializeCard` (`src/srs/scheduler.ts`) ; les types de `src/shared/types.ts`.
- Produces :
  - `ItemStateRow`, `ReviewLogRow`, `SessionLogRow` et `DimeloDb` ;
  - `openDb(name = 'dimelo'): DimeloDb` ;
  - `interface Repo { allStates(); getState(itemId); putState(row); addReview(row); recentCorrectMs(exercise, limit = 20); reviewsOfSession(sessionId); putSession(row); getSession(id) }` ;
  - `createRepo(db): Repo`.

- [ ] **Étape 1 : écrire le test qui échoue `src/storage/repo.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { openDb, type ReviewLogRow } from './db'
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
```

- [ ] **Étape 2 : lancer le test pour vérifier qu'il échoue**

Run : `npx vitest run src/storage`
Attendu : FAIL, `Failed to resolve import "./db"`.

- [ ] **Étape 3 : écrire `src/storage/db.ts`**

```ts
import Dexie, { type EntityTable } from 'dexie'
import type { LadderLevel } from '../ladder/ladder'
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
  mode: 'ramp' | 'light' | 'normal'
  planned: number
  done: number
  success: number
  reviewSuccess: number
  newCount: number
}

export type DimeloDb = Dexie & {
  itemStates: EntityTable<ItemStateRow, 'itemId'>
  reviewLogs: EntityTable<ReviewLogRow, 'id'>
  sessionLogs: EntityTable<SessionLogRow, 'id'>
}

export function openDb(name = 'dimelo'): DimeloDb {
  const db = new Dexie(name) as DimeloDb
  db.version(1).stores({
    itemStates: 'itemId',
    reviewLogs: '++id, itemId, sessionId, exercise, at',
    sessionLogs: 'id, startedAt',
  })
  return db
}
```

- [ ] **Étape 4 : écrire `src/storage/repo.ts`**

```ts
import type { ExerciseType } from '../shared/types'
import type { DimeloDb, ItemStateRow, ReviewLogRow, SessionLogRow } from './db'

export interface Repo {
  allStates(): Promise<ItemStateRow[]>
  getState(itemId: string): Promise<ItemStateRow | undefined>
  putState(row: ItemStateRow): Promise<void>
  addReview(row: Omit<ReviewLogRow, 'id'>): Promise<void>
  /** Temps (ms) des dernières réponses justes à ce type d'exercice, les plus récentes en premier. */
  recentCorrectMs(exercise: ExerciseType, limit?: number): Promise<number[]>
  reviewsOfSession(sessionId: string): Promise<ReviewLogRow[]>
  putSession(row: SessionLogRow): Promise<void>
  getSession(id: string): Promise<SessionLogRow | undefined>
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
    reviewsOfSession: (sessionId) => db.reviewLogs.where('sessionId').equals(sessionId).toArray(),
    putSession: async (row) => {
      await db.sessionLogs.put(row)
    },
    getSession: (id) => db.sessionLogs.get(id),
  }
}
```

- [ ] **Étape 5 : lancer les tests**

Run : `npx vitest run src/storage`
Attendu : PASS, `Tests  3 passed (3)`.

- [ ] **Étape 6 : fichiers de suivi et commit**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : stockage local

- Base IndexedDB (Dexie) : état de chaque item, journal des réponses, journal des sessions.
- Accès aux données : temps des dernières réponses justes par type d'exercice, réponses d'une session.
```

```bash
git add src/storage JOURNAL.md
git commit -F - <<'EOF'
M1 : stockage IndexedDB (états, réponses, sessions)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 8 : moteur d'application (`app/engine`)

**Files :**
- Create : `src/app/engine.ts`, `src/app/engine.test.ts`, `src/app/bootstrap.ts`
- Modify : `JOURNAL.md`

**Interfaces :**
- Consumes : tout ce qui précède. `loadContent()` ; `createSrs()`, `serializeCard()` et `deserializeCard()` ; `deduceRating()`, `referenceMs()` et `DEFAULT_MS` ; `applyRating()`, `exerciseForLevel()`, `isMastered()` et `maxLevelFor()` ; `composeSession()`, `DEFAULT_TARGET_MIN` et `NEW_PER_SESSION` ; `openDb()` et `createRepo()`.
- Produces :
  - `AnswerInput = { sessionId; itemId; exercise: ExerciseType; outcome: Outcome; ms: number; hint: HintLevel; input: InputMode }` ;
  - `SessionSummary = { done; correct; successRate; newCount; durationMs }` ;
  - `HomeStats = { due; newAvailable; introduced; mastered }` ;
  - `interface Engine { readonly content: Content; homeStats(now); startSession(now): Promise<{ sessionId; steps: SessionStep[] }>; discover(itemId, now); answer(input, now): Promise<RatingValue>; finishSession(sessionId, now): Promise<SessionSummary> }` ;
  - `createEngine({ content, repo, srs, targetMin?, newId? }): Engine` ;
  - `createAppEngine(): Promise<Engine>` (`bootstrap.ts`).

- [ ] **Étape 1 : écrire le test qui échoue `src/app/engine.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { createEngine, type AnswerInput } from './engine'

let counter = 0
const t0 = new Date('2026-12-01T09:00:00Z')
const at = (seconds: number) => new Date(t0.getTime() + seconds * 1000)

async function setup() {
  const repo = createRepo(openDb(`test-engine-${Date.now()}-${counter++}`))
  let ids = 0
  const engine = createEngine({ content: loadContent(), repo, srs: await createSrs(), newId: () => `session-${ids++}` })
  return { engine, repo }
}

const answer = (overrides: Partial<AnswerInput>): AnswerInput => ({
  sessionId: 'session-0',
  itemId: 'madrid:el-billete',
  exercise: 'word',
  outcome: 'exact',
  ms: 5000,
  hint: 0,
  input: 'keyboard',
  ...overrides,
})

describe('engine', () => {
  it('première session : 6 découvertes, session enregistrée', async () => {
    const { engine, repo } = await setup()
    const { sessionId, steps } = await engine.startSession(t0)
    expect(sessionId).toBe('session-0')
    expect(steps.filter((s) => s.kind === 'discover')).toHaveLength(6)
    expect(steps[0]).toEqual({ kind: 'discover', itemId: 'madrid:hola' })
    expect((await repo.getSession('session-0'))?.planned).toBe(12)
  })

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
    await engine.startSession(t0)
    await engine.discover('madrid:el-billete', t0)
    expect(await engine.answer(answer({ ms: 5000 }), at(10))).toBe(3)
    expect(await engine.answer(answer({ ms: 2000 }), at(60))).toBe(4)
    const state = await repo.getState('madrid:el-billete')
    expect(state?.ladder).toBe(2)
    expect(new Date(state!.card.dueAt).getTime()).toBeGreaterThan(at(60).getTime())
    expect(await repo.reviewsOfSession('session-0')).toHaveLength(2)
    expect((await repo.getSession('session-0'))?.done).toBe(2)
  })

  it('une mauvaise réponse vaut Again', async () => {
    const { engine } = await setup()
    await engine.discover('madrid:el-billete', t0)
    expect(await engine.answer(answer({ outcome: 'wrong' }), at(10))).toBe(1)
  })

  it('bilan de fin de session', async () => {
    const { engine, repo } = await setup()
    const { sessionId } = await engine.startSession(t0)
    await engine.discover('madrid:hola', at(1))
    await engine.answer(answer({ itemId: 'madrid:hola', ms: 5000 }), at(10))
    await engine.answer(answer({ itemId: 'madrid:hola', outcome: 'wrong' }), at(20))
    const summary = await engine.finishSession(sessionId, at(120))
    expect(summary).toEqual({ done: 2, correct: 1, successRate: 0.5, newCount: 1, durationMs: 120_000 })
    expect((await repo.getSession(sessionId))?.endedAt).toBe(at(120).toISOString())
  })

  it('statistiques de l’accueil', async () => {
    const { engine } = await setup()
    const total = engine.content.items.length
    expect(await engine.homeStats(t0)).toEqual({ due: 0, newAvailable: total, introduced: 0, mastered: 0 })
    await engine.discover('madrid:hola', t0)
    expect(await engine.homeStats(t0)).toEqual({ due: 1, newAvailable: total - 1, introduced: 1, mastered: 0 })
  })

  it('la session suivante propose les items découverts en révision', async () => {
    const { engine } = await setup()
    await engine.discover('madrid:hola', t0)
    await engine.answer(answer({ itemId: 'madrid:hola', outcome: 'wrong' }), at(10))
    const { steps } = await engine.startSession(at(3600))
    expect(steps[0]).toEqual({ kind: 'exercise', itemId: 'madrid:hola', exercise: 'word', isNew: false })
  })
})
```

- [ ] **Étape 2 : lancer le test pour vérifier qu'il échoue**

Run : `npx vitest run src/app`
Attendu : FAIL, `Failed to resolve import "./engine"`.

- [ ] **Étape 3 : écrire `src/app/engine.ts`**

```ts
import type { Content } from '../content/types'
import { applyRating, exerciseForLevel, isMastered, maxLevelFor, type LadderLevel } from '../ladder/ladder'
import {
  composeSession,
  DEFAULT_TARGET_MIN,
  NEW_PER_SESSION,
  type ReviewCandidate,
  type SessionStep,
} from '../session/compose'
import { deduceRating, DEFAULT_MS, referenceMs } from '../srs/rating'
import { deserializeCard, serializeCard, type Srs } from '../srs/scheduler'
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

export interface SessionSummary {
  done: number
  correct: number
  successRate: number
  newCount: number
  durationMs: number
}

export interface HomeStats {
  due: number
  newAvailable: number
  introduced: number
  mastered: number
}

export interface Engine {
  readonly content: Content
  homeStats(now: Date): Promise<HomeStats>
  startSession(now: Date): Promise<{ sessionId: string; steps: SessionStep[] }>
  discover(itemId: string, now: Date): Promise<void>
  answer(input: AnswerInput, now: Date): Promise<RatingValue>
  finishSession(sessionId: string, now: Date): Promise<SessionSummary>
}

export interface EngineDeps {
  content: Content
  repo: Repo
  srs: Srs
  targetMin?: 10 | 12 | 15
  newId?: () => string
}

const TIMED_EXERCISES: ExerciseType[] = ['word', 'cloze', 'conjugation', 'sentence', 'situation']

export function createEngine({
  content,
  repo,
  srs,
  targetMin = DEFAULT_TARGET_MIN,
  newId = () => crypto.randomUUID(),
}: EngineDeps): Engine {
  const introducible = (introduced: Set<string>) =>
    content.items.filter((item) => item.kind !== 'verb' && !introduced.has(item.id))

  async function referenceDurations(): Promise<Map<ExerciseType, number>> {
    const entries = await Promise.all(
      TIMED_EXERCISES.map(async (exercise) => [exercise, referenceMs(exercise, await repo.recentCorrectMs(exercise))] as const),
    )
    return new Map(entries)
  }

  return {
    content,

    async homeStats(now) {
      const states = await repo.allStates()
      const introduced = new Set(states.map((s) => s.itemId))
      const mastered = states.filter((s) => {
        const item = content.itemsById.get(s.itemId)
        return item !== undefined && isMastered(s, maxLevelFor(item), s.card.stability)
      })
      return {
        due: states.filter((s) => new Date(s.card.dueAt).getTime() <= now.getTime()).length,
        newAvailable: introducible(introduced).length,
        introduced: introduced.size,
        mastered: mastered.length,
      }
    },

    async startSession(now) {
      const states = await repo.allStates()
      const reviews: ReviewCandidate[] = states.flatMap((s) => {
        const item = content.itemsById.get(s.itemId)
        if (!item) return []
        const card = deserializeCard(s.card)
        const level = Math.min(s.ladder, maxLevelFor(item)) as LadderLevel
        return [{ itemId: s.itemId, dueAt: card.dueAt, retrievability: srs.retrievability(card, now), exercise: exerciseForLevel(level) }]
      })
      const durations = await referenceDurations()
      const { steps, newCount } = composeSession({
        now,
        budgetMs: targetMin * 60_000,
        reviews,
        newItemIds: introducible(new Set(states.map((s) => s.itemId))).map((i) => i.id),
        newPerSession: NEW_PER_SESSION,
        durationOf: (exercise) => durations.get(exercise) ?? DEFAULT_MS[exercise],
      })
      const sessionId = newId()
      await repo.putSession({
        id: sessionId,
        startedAt: now.toISOString(),
        targetMin,
        mode: 'normal',
        planned: steps.filter((s) => s.kind === 'exercise').length,
        done: 0,
        success: 0,
        reviewSuccess: 0,
        newCount,
      })
      return { sessionId, steps }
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
      const rating = deduceRating({
        outcome: input.outcome,
        ms: input.ms,
        hint: input.hint,
        referenceMs: referenceMs(input.exercise, await repo.recentCorrectMs(input.exercise)),
      })
      const card = srs.review(deserializeCard(state.card), rating, now)
      const ladder = applyRating(state, rating, maxLevelFor(item))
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
      const session = await repo.getSession(input.sessionId)
      if (session) await repo.putSession({ ...session, done: session.done + 1 })
      return rating
    },

    async finishSession(sessionId, now) {
      const session = await repo.getSession(sessionId)
      const startedAt = session?.startedAt ?? now.toISOString()
      const reviews = await repo.reviewsOfSession(sessionId)
      const itemIds = [...new Set(reviews.map((r) => r.itemId))]
      const states = await Promise.all(itemIds.map((id) => repo.getState(id)))
      const newIds = new Set(states.filter((s) => s !== undefined && s.introducedAt >= startedAt).map((s) => s!.itemId))
      const correct = reviews.filter((r) => r.rating >= 3).length
      const old = reviews.filter((r) => !newIds.has(r.itemId))
      const successRate = reviews.length > 0 ? correct / reviews.length : 0
      // Sans révision dans la session, on ne pénalise pas : taux de 1.
      const reviewSuccess = old.length > 0 ? old.filter((r) => r.rating >= 3).length / old.length : 1
      if (session) {
        await repo.putSession({
          ...session,
          endedAt: now.toISOString(),
          done: reviews.length,
          success: successRate,
          reviewSuccess,
          newCount: newIds.size,
        })
      }
      return {
        done: reviews.length,
        correct,
        successRate,
        newCount: newIds.size,
        durationMs: now.getTime() - new Date(startedAt).getTime(),
      }
    },
  }
}
```

- [ ] **Étape 4 : écrire `src/app/bootstrap.ts`**

```ts
import { loadContent } from '../content'
import { createSrs } from '../srs/scheduler'
import { openDb } from '../storage/db'
import { createRepo } from '../storage/repo'
import { createEngine, type Engine } from './engine'

export async function createAppEngine(): Promise<Engine> {
  const srs = await createSrs()
  return createEngine({ content: loadContent(), repo: createRepo(openDb()), srs })
}
```

- [ ] **Étape 5 : lancer toute la suite et le typage**

```bash
npm test
npm run typecheck
```

Attendu : `Tests  67 passed (67)`, puis aucune erreur de typage.

- [ ] **Étape 6 : fichiers de suivi et commit**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : moteur d'application

- Assemble contenu, FSRS, paliers, composeur et stockage : démarrage d'une session, découverte, réponse notée, bilan, statistiques de l'accueil.
```

```bash
git add src/app JOURNAL.md
git commit -F - <<'EOF'
M1 : moteur d'application (session, réponses, bilan, statistiques)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 9 : composants d'exercice (interface)

**Files :**
- Create : `src/ui/theme.css`, `src/ui/components/AccentBar.tsx`, `src/ui/exercises/ExerciseCard.tsx`, `src/ui/exercises/DiscoverCard.tsx`, `src/ui/exercises/exercises.test.tsx`
- Modify : `JOURNAL.md`

**Interfaces :**
- Consumes : `checkAnswer()`, `CheckTarget` et `hintFor()` ; `Item` ; `HintLevel` et `Outcome`.
- Produces :
  - `CardExercise = 'word' | 'cloze'` et `ExerciseResult = { outcome: Outcome; ms: number; hint: HintLevel }` ;
  - `<ExerciseCard item exercise onDone clozeIndex? clock? />` : `onDone(result)` est appelé quand on clique sur « Continuer » après le retour ;
  - `<DiscoverCard item onDone />` ;
  - `<AccentBar onInsert />`.

- [ ] **Étape 1 : écrire le test qui échoue `src/ui/exercises/exercises.test.tsx`**

```tsx
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Item } from '../../content/types'
import { ExerciseCard } from './ExerciseCard'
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
  return () => times.shift() ?? 4000
}

describe('ExerciseCard — mot', () => {
  it('réponse juste : retour positif, puis résultat transmis', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={billete} exercise="word" onDone={onDone} clock={fakeClock()} />)
    expect(screen.getByText('le billet')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'el billete{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('¡Correcto!')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone).toHaveBeenCalledWith({ outcome: 'exact', ms: 3000, hint: 0 })
  })

  it('accent oublié : juste, avec la remarque et la bonne orthographe', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={habitacion} exercise="word" onDone={onDone} />)
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'la habitacion{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('Attention aux accents.')
    expect(screen.getByRole('status')).toHaveTextContent('la habitación')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone.mock.calls[0][0].outcome).toBe('accent')
  })

  it('indice : article puis premières lettres, niveau transmis', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={billete} exercise="word" onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Indice' }))
    expect(screen.getByText('Indice : el b…')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'el billete{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone.mock.calls[0][0].hint).toBe(1)
  })

  it('« Je ne sais pas » : affiche la réponse et transmet skipped', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={billete} exercise="word" onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
    expect(screen.getByRole('status')).toHaveTextContent('Pas tout à fait')
    expect(screen.getByRole('status')).toHaveTextContent('el billete')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone.mock.calls[0][0].outcome).toBe('skipped')
  })

  it('les touches d’accent s’insèrent dans la réponse', async () => {
    render(<ExerciseCard item={habitacion} exercise="word" onDone={vi.fn()} />)
    const input = screen.getByLabelText('Ta réponse en espagnol')
    await userEvent.type(input, 'la habitaci')
    await userEvent.click(screen.getByRole('button', { name: 'ó' }))
    await userEvent.type(input, 'n')
    expect(input).toHaveValue('la habitación')
  })
})

describe('ExerciseCard — phrase à trous', () => {
  it('affiche la phrase, attend le mot seul, montre la phrase complète', async () => {
    const onDone = vi.fn()
    render(<ExerciseCard item={billete} exercise="cloze" clozeIndex={0} onDone={onDone} />)
    expect(screen.getByText('Tu as le billet d’avion ?')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ta réponse en espagnol'), 'billete{Enter}')
    expect(screen.getByRole('status')).toHaveTextContent('¿Tienes el billete de avión?')
    await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(onDone.mock.calls[0][0].outcome).toBe('exact')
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

- [ ] **Étape 2 : lancer le test pour vérifier qu'il échoue**

Run : `npx vitest run src/ui`
Attendu : FAIL, `Failed to resolve import "./ExerciseCard"`.

- [ ] **Étape 3 : écrire le thème `src/ui/theme.css`** (carnet de voyage : papier, terracotta, ocre, bleu azulejo)

```css
:root {
  --paper: #fbf3e4;
  --paper-deep: #f3e3c7;
  --card: #fffaf1;
  --ink: #2b2118;
  --ink-soft: #6b5a4a;
  --line: #e2cfae;
  --terracotta: #c4572e;
  --terracotta-deep: #9e4322;
  --ochre: #d9a441;
  --azulejo: #1f5f8b;
  --ok: #2f7d4f;
  --ok-soft: #e3f1e6;
  --ko: #b3261e;
  --ko-soft: #f8e1df;
  --radius: 16px;
  --shadow: 0 1px 0 rgba(43, 33, 24, 0.08), 0 10px 30px rgba(43, 33, 24, 0.08);
  --font-title: Georgia, 'Times New Roman', serif;
  --font-body: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color: var(--ink);
  background: var(--paper);
  font-family: var(--font-body);
  font-size: 17px;
  line-height: 1.45;
  -webkit-text-size-adjust: 100%;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100dvh;
  background: var(--paper);
}

#root {
  max-width: 560px;
  margin: 0 auto;
  padding: 16px 16px 32px;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

h1,
h2 {
  font-family: var(--font-title);
  font-weight: 700;
  margin: 0;
}

.screen {
  display: flex;
  flex-direction: column;
  gap: 16px;
  flex: 1;
}

.card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: 20px;
}

.eyebrow {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--terracotta-deep);
}

.muted {
  color: var(--ink-soft);
}

.btn {
  appearance: none;
  border: 0;
  border-radius: 12px;
  min-height: 48px;
  padding: 12px 18px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  background: var(--paper-deep);
  color: var(--ink);
}

.btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.btn-primary {
  background: var(--terracotta);
  color: #fff;
}

.btn-primary:active {
  background: var(--terracotta-deep);
}

.btn-ghost {
  background: transparent;
  color: var(--ink-soft);
}

.btn-block {
  width: 100%;
}

.row {
  display: flex;
  gap: 8px;
}

.row > .btn {
  flex: 1;
}

/* Accueil */
.postcard {
  background: linear-gradient(135deg, var(--azulejo), #2d7bb0);
  color: #fff;
  border-radius: var(--radius);
  padding: 20px;
  box-shadow: var(--shadow);
}

.postcard .eyebrow {
  color: #ffe2a8;
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.stat {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 8px;
  text-align: center;
}

.stat strong {
  display: block;
  font-size: 1.5rem;
  font-family: var(--font-title);
}

.stat span {
  font-size: 0.8rem;
  color: var(--ink-soft);
}

.banner {
  background: #fff3d6;
  border: 1px solid var(--ochre);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

/* Session */
.progress {
  height: 8px;
  background: var(--paper-deep);
  border-radius: 99px;
  overflow: hidden;
}

.progress > div {
  height: 100%;
  background: var(--ochre);
  transition: width 0.3s ease;
}

.session-top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.session-top .progress {
  flex: 1;
}

.prompt {
  font-family: var(--font-title);
  font-size: 1.6rem;
  margin: 4px 0 0;
}

.prompt-es {
  font-size: 1.35rem;
}

.blank {
  display: inline-block;
  min-width: 3.5em;
  border-bottom: 2px solid var(--terracotta);
}

.answer-input {
  width: 100%;
  min-height: 52px;
  border: 2px solid var(--line);
  border-radius: 12px;
  padding: 10px 14px;
  font: inherit;
  font-size: 1.2rem;
  background: #fff;
  color: var(--ink);
}

.answer-input:focus {
  outline: none;
  border-color: var(--azulejo);
}

.accent-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.accent-bar button {
  min-width: 44px;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--card);
  font: inherit;
  font-size: 1.1rem;
  cursor: pointer;
}

.hint {
  color: var(--azulejo);
  font-weight: 600;
}

.feedback {
  border-radius: 12px;
  padding: 14px;
}

.feedback.ok {
  background: var(--ok-soft);
  color: var(--ok);
}

.feedback.ko {
  background: var(--ko-soft);
  color: var(--ko);
}

.feedback p {
  margin: 4px 0 0;
  color: var(--ink);
}

.spanish {
  font-family: var(--font-title);
  font-size: 2rem;
  color: var(--terracotta-deep);
  margin: 8px 0;
}

.stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
```

- [ ] **Étape 4 : écrire `src/ui/components/AccentBar.tsx`**

```tsx
const CHARACTERS = ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡']

export function AccentBar({ onInsert }: { onInsert: (character: string) => void }) {
  return (
    <div className="accent-bar" aria-label="Caractères espagnols">
      {CHARACTERS.map((character) => (
        <button
          key={character}
          type="button"
          // Garde le focus (et le clavier mobile) sur le champ de réponse.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onInsert(character)}
        >
          {character}
        </button>
      ))}
    </div>
  )
}
```

- [ ] **Étape 5 : écrire `src/ui/exercises/ExerciseCard.tsx`**

```tsx
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { checkAnswer, type CheckTarget } from '../../checker/check'
import { hintFor } from '../../checker/hint'
import type { Item } from '../../content/types'
import type { HintLevel, Outcome } from '../../shared/types'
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
  onDone: (result: ExerciseResult) => void
  /** Phrase à trous à utiliser ; tirée au hasard si absent. */
  clozeIndex?: number
  /** Horloge en millisecondes (injectable pour les tests). */
  clock?: () => number
}

const REMARKS: Partial<Record<Outcome, string>> = {
  accent: 'Attention aux accents.',
  typo: 'Presque ! Attention à l’orthographe.',
  article: 'Attention à l’article.',
}

const isCorrect = (outcome: Outcome) => outcome !== 'wrong' && outcome !== 'skipped'

export function ExerciseCard({ item, exercise, onDone, clozeIndex, clock = () => performance.now() }: Props) {
  const [index] = useState(() => clozeIndex ?? Math.floor(Math.random() * (item.cloze?.length ?? 1)))
  const cloze = exercise === 'cloze' ? item.cloze?.[index] : undefined
  const target: CheckTarget = cloze
    ? { answers: [cloze.answer, ...(cloze.accept ?? [])] }
    : { answers: [item.es, ...item.accept], gender: item.gender }
  const fullAnswer = cloze ? cloze.es.replace('___', cloze.answer) : item.es

  const startedAt = useRef(clock())
  const inputRef = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  const [value, setValue] = useState('')
  const [hint, setHint] = useState<HintLevel>(0)
  const [result, setResult] = useState<ExerciseResult | null>(null)

  useLayoutEffect(() => {
    if (caret.current === null) return
    inputRef.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value])

  const finish = (outcome: Outcome) => setResult({ outcome, ms: Math.round(clock() - startedAt.current), hint })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (result || value.trim() === '') return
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

  return (
    <section className="card stack" aria-live="polite">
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
            <button type="button" className="btn" disabled={hint >= 2} onClick={() => setHint((hint + 1) as HintLevel)}>
              Indice
            </button>
            <button type="button" className="btn" onClick={() => finish('skipped')}>
              Je ne sais pas
            </button>
          </div>
        </form>
      ) : (
        <div className="stack">
          <div className={`feedback ${isCorrect(result.outcome) ? 'ok' : 'ko'}`} role="status">
            <strong>{isCorrect(result.outcome) ? '¡Correcto!' : 'Pas tout à fait…'}</strong>
            {REMARKS[result.outcome] && <p>{REMARKS[result.outcome]}</p>}
            <p lang="es">
              Réponse : <strong>{fullAnswer}</strong>
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-block" autoFocus onClick={() => onDone(result)}>
            Continuer
          </button>
        </div>
      )}
    </section>
  )
}
```

- [ ] **Étape 6 : écrire `src/ui/exercises/DiscoverCard.tsx`**

```tsx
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
          <span lang="es">{example.es.replace('___', example.answer)}</span>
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

- [ ] **Étape 7 : lancer les tests**

Run : `npx vitest run src/ui`
Attendu : PASS, `Tests  7 passed (7)`.

- [ ] **Étape 8 : fichiers de suivi et commit**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : exercices à l'écran

- Fiche de découverte, exercice « mot » et « phrase à trous » : saisie, barre d'accents (á é í ó ú ñ ü ¿ ¡), indice, « Je ne sais pas », retour immédiat avec la bonne réponse.
- Thème « carnet de voyage » pensé pour le téléphone.
```

```bash
git add src/ui JOURNAL.md
git commit -F - <<'EOF'
M1 : composants d'exercice (découverte, mot, phrase à trous)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 10 : écrans, application et mise à jour PWA

**Files :**
- Create : `src/ui/screens/Home.tsx`, `src/ui/screens/SessionScreen.tsx`, `src/ui/screens/DoneScreen.tsx`, `src/ui/App.tsx`, `src/ui/App.test.tsx`, `src/pwa.ts`
- Modify : `src/main.tsx` (remplacé entièrement), `JOURNAL.md`

**Interfaces :**
- Consumes : `Engine`, `HomeStats` et `SessionSummary` ; `createAppEngine()` ; `reinsertLater()`, `SessionStep` et `DEFAULT_TARGET_MIN` ; `ExerciseCard`, `DiscoverCard`, `CardExercise` et `ExerciseResult`.
- Produces :
  - `<App engine updateAvailable? onUpdate? />` ;
  - `onUpdateAvailable(listener): () => void` et `applyUpdate(): void` (`src/pwa.ts`).

- [ ] **Étape 1 : écrire le test qui échoue `src/ui/App.test.tsx`**

```tsx
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createEngine } from '../app/engine'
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

describe('App', () => {
  it('accueil → session (découverte puis rappel) → bilan → accueil', async () => {
    const user = userEvent.setup()
    render(<App engine={await makeEngine()} />)

    expect(await screen.findByText('Madrid — La llegada')).toBeInTheDocument()
    const start = screen.getByRole('button', { name: 'Commencer la session' })
    await waitFor(() => expect(start).toBeEnabled())
    await user.click(start)

    // Première étape : découverte de « hola ».
    expect(await screen.findByText('Nouveau')).toBeInTheDocument()
    expect(screen.getByText('hola')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /continuer/ }))

    // Deuxième étape : une autre découverte (pas encore de révision).
    expect(await screen.findByText('Nouveau')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Quitter' }))
    expect(await screen.findByText('Session terminée')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retour à l’accueil' }))
    expect(await screen.findByText('Madrid — La llegada')).toBeInTheDocument()
    // « hola » a été découvert : il compte comme mot vu.
    await waitFor(() => expect(screen.getByText('mots vus').previousSibling).toHaveTextContent('1'))
  })

  it('affiche la bannière de mise à jour quand une version est prête', async () => {
    render(<App engine={await makeEngine()} updateAvailable onUpdate={() => {}} />)
    expect(await screen.findByText('Une nouvelle version est disponible.')).toBeInTheDocument()
  })
})
```

- [ ] **Étape 2 : lancer le test pour vérifier qu'il échoue**

Run : `npx vitest run src/ui/App.test.tsx`
Attendu : FAIL, `Failed to resolve import "./App"`.

- [ ] **Étape 3 : écrire `src/ui/screens/Home.tsx`**

```tsx
import type { HomeStats } from '../../app/engine'
import type { Stage } from '../../content/types'

interface Props {
  stage: Stage
  stats: HomeStats | null
  targetMin: number
  onStart: () => void
  updateAvailable: boolean
  onUpdate: () => void
}

export function Home({ stage, stats, targetMin, onStart, updateAvailable, onUpdate }: Props) {
  return (
    <main className="screen">
      <header>
        <span className="eyebrow">Dímelo</span>
        <h1>¡Hola!</h1>
        <p className="muted">Ta session du jour : environ {targetMin} minutes.</p>
      </header>

      {updateAvailable && (
        <div className="banner" role="status">
          <span>Une nouvelle version est disponible.</span>
          <button type="button" className="btn" onClick={onUpdate}>
            Mettre à jour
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

      <button type="button" className="btn btn-primary btn-block" onClick={onStart} disabled={stats === null}>
        Commencer la session
      </button>
    </main>
  )
}
```

- [ ] **Étape 4 : écrire `src/ui/screens/SessionScreen.tsx`**

Un exercice noté *Again* est réinséré une seule fois, 4 étapes plus loin. On s'écarte ici légèrement de la spec, qui ne le prévoit que pour « Je ne sais pas » : la règle couvre aussi les mauvaises réponses.

```tsx
import { useEffect, useRef, useState } from 'react'
import type { Engine, SessionSummary } from '../../app/engine'
import { reinsertLater, type SessionStep } from '../../session/compose'
import { DiscoverCard } from '../exercises/DiscoverCard'
import { ExerciseCard, type CardExercise, type ExerciseResult } from '../exercises/ExerciseCard'

interface Props {
  engine: Engine
  onFinish: (summary: SessionSummary) => void
  now?: () => Date
}

interface RunningSession {
  id: string
  steps: SessionStep[]
}

export function SessionScreen({ engine, onFinish, now = () => new Date() }: Props) {
  const [session, setSession] = useState<RunningSession | null>(null)
  const [index, setIndex] = useState(0)
  const busy = useRef(false)
  const started = useRef(false)
  const reinserted = useRef(new Set<string>())

  useEffect(() => {
    if (started.current) return
    started.current = true
    void engine.startSession(now()).then(({ sessionId, steps }) => setSession({ id: sessionId, steps }))
  }, [engine, now])

  if (session === null) {
    return (
      <main className="screen">
        <p className="muted">Préparation de la session…</p>
      </main>
    )
  }

  const finish = async () => onFinish(await engine.finishSession(session.id, now()))

  /** Passe à l'étape suivante, ou termine la session. Empêche les doubles clics. */
  const advance = async (work: () => Promise<SessionStep[]>) => {
    if (busy.current) return
    busy.current = true
    try {
      const steps = await work()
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
          <button type="button" className="btn btn-primary" onClick={() => void finish()}>
            Retour
          </button>
        </section>
      </main>
    )
  }

  const step = session.steps[index]
  const item = engine.content.itemsById.get(step.itemId)!
  const total = session.steps.length

  const onDiscovered = () =>
    advance(async () => {
      await engine.discover(step.itemId, now())
      return session.steps
    })

  const onAnswered = (exercise: CardExercise, result: ExerciseResult) =>
    advance(async () => {
      const rating = await engine.answer(
        { sessionId: session.id, itemId: step.itemId, exercise, ...result, input: 'keyboard' },
        now(),
      )
      if (rating === 1 && step.kind === 'exercise' && !reinserted.current.has(step.itemId)) {
        reinserted.current.add(step.itemId)
        return reinsertLater(session.steps, index, step)
      }
      return session.steps
    })

  const exercise: CardExercise = step.kind === 'exercise' && step.exercise === 'cloze' && item.cloze?.length ? 'cloze' : 'word'

  return (
    <main className="screen">
      <div className="session-top">
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
          <div style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => void finish()}>
          Quitter
        </button>
      </div>
      {step.kind === 'discover' ? (
        <DiscoverCard key={index} item={item} onDone={() => void onDiscovered()} />
      ) : (
        <ExerciseCard key={index} item={item} exercise={exercise} onDone={(result) => void onAnswered(exercise, result)} />
      )}
    </main>
  )
}
```

- [ ] **Étape 5 : écrire `src/ui/screens/DoneScreen.tsx`**

```tsx
import type { SessionSummary } from '../../app/engine'

export function DoneScreen({ summary, onHome }: { summary: SessionSummary; onHome: () => void }) {
  const percent = Math.round(summary.successRate * 100)
  const minutes = Math.max(1, Math.round(summary.durationMs / 60_000))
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
        <p className="muted">{minutes} min d’entraînement. ¡Hasta mañana!</p>
        <button type="button" className="btn btn-primary btn-block" autoFocus onClick={onHome}>
          Retour à l’accueil
        </button>
      </section>
    </main>
  )
}
```

- [ ] **Étape 6 : écrire `src/ui/App.tsx`**

```tsx
import { useEffect, useState } from 'react'
import type { Engine, HomeStats, SessionSummary } from '../app/engine'
import { DEFAULT_TARGET_MIN } from '../session/compose'
import { DoneScreen } from './screens/DoneScreen'
import { Home } from './screens/Home'
import { SessionScreen } from './screens/SessionScreen'

type Screen = { name: 'home' } | { name: 'session' } | { name: 'done'; summary: SessionSummary }

interface Props {
  engine: Engine
  updateAvailable?: boolean
  onUpdate?: () => void
}

export function App({ engine, updateAvailable = false, onUpdate = () => {} }: Props) {
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [stats, setStats] = useState<HomeStats | null>(null)

  useEffect(() => {
    if (screen.name !== 'home') return
    let active = true
    setStats(null)
    void engine.homeStats(new Date()).then((value) => {
      if (active) setStats(value)
    })
    return () => {
      active = false
    }
  }, [engine, screen.name])

  if (screen.name === 'session') {
    return <SessionScreen engine={engine} onFinish={(summary) => setScreen({ name: 'done', summary })} />
  }
  if (screen.name === 'done') {
    return <DoneScreen summary={screen.summary} onHome={() => setScreen({ name: 'home' })} />
  }
  return (
    <Home
      stage={engine.content.stages[0]}
      stats={stats}
      targetMin={DEFAULT_TARGET_MIN}
      onStart={() => setScreen({ name: 'session' })}
      updateAvailable={updateAvailable}
      onUpdate={onUpdate}
    />
  )
}
```

- [ ] **Étape 7 : lancer le test de l'application**

Run : `npx vitest run src/ui/App.test.tsx`
Attendu : PASS, `Tests  2 passed (2)`.

- [ ] **Étape 8 : écrire `src/pwa.ts`**

```ts
import { registerSW } from 'virtual:pwa-register'

type Listener = (available: boolean) => void

let available = false
const listeners = new Set<Listener>()

// La nouvelle version n'est jamais appliquée d'office : l'accueil propose de l'installer.
const updateServiceWorker = registerSW({
  onNeedRefresh() {
    available = true
    for (const listener of listeners) listener(true)
  },
})

export function onUpdateAvailable(listener: Listener): () => void {
  listeners.add(listener)
  listener(available)
  return () => {
    listeners.delete(listener)
  }
}

export function applyUpdate(): void {
  void updateServiceWorker(true)
}
```

- [ ] **Étape 9 : remplacer entièrement `src/main.tsx`**

```tsx
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createAppEngine } from './app/bootstrap'
import type { Engine } from './app/engine'
import { applyUpdate, onUpdateAvailable } from './pwa'
import { App } from './ui/App'
import './ui/theme.css'

function Root() {
  const [engine, setEngine] = useState<Engine | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [updateAvailable, setUpdateAvailable] = useState(false)

  useEffect(() => {
    createAppEngine().then(setEngine, (reason: unknown) => setError(String(reason)))
  }, [])
  useEffect(() => onUpdateAvailable(setUpdateAvailable), [])

  if (error) {
    return (
      <main className="screen">
        <p>Impossible de démarrer l’application : {error}</p>
      </main>
    )
  }
  if (!engine) {
    return (
      <main className="screen">
        <p className="muted">Chargement…</p>
      </main>
    )
  }
  return <App engine={engine} updateAvailable={updateAvailable} onUpdate={applyUpdate} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
```

- [ ] **Étape 10 : suite complète, typage et build**

```bash
npm test
npm run build
```

Attendu : `Tests  76 passed (76)` ; le build se termine par `files generated`.

- [ ] **Étape 11 : vérification manuelle dans le navigateur (vue mobile)**

```bash
npm run preview -- --port 4317 --strictPort
```

Ouvrir `http://localhost:4317` en vue téléphone (375 × 812) et vérifier :
- l'accueil affiche « Madrid — La llegada », les compteurs à 0 et « Commencer la session » ;
- la première étape est la découverte de « hola », et « Entrée » passe à la suivante ;
- après 4 découvertes, l'exercice « salut / bonjour » apparaît : taper `hola` puis « Entrée » affiche « ¡Correcto! » ;
- « Quitter » mène au bilan, et « Retour à l'accueil » affiche les mots vus.

Arrêter ensuite le serveur d'aperçu (Ctrl+C).

- [ ] **Étape 12 : fichiers de suivi et commit**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : application jouable

- Écrans accueil (étape en cours, compteurs), session (barre de progression, découvertes, exercices, réinsertion d'un exercice raté) et bilan.
- Mise à jour de la PWA proposée sur l'accueil, jamais appliquée en pleine session.
```

```bash
git add src JOURNAL.md
git commit -F - <<'EOF'
M1 : écrans accueil, session et bilan ; mise à jour PWA

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Tâche 11 : déploiement sur GitHub Pages et vérification sur Android

**Files :**
- Create : `.github/workflows/deploy.yml`
- Modify : `JOURNAL.md`, `A_FAIRE.md`

**Interfaces :**
- Consumes : le script `npm run build` et la variable `BASE_PATH` (tâche 1).
- Produces : l'URL publique de l'app, `https://<compte>.github.io/<dépôt>/`.

- [ ] **Étape 1 : écrire `.github/workflows/deploy.yml`**

```yaml
name: Déploiement GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
        env:
          BASE_PATH: /${{ github.event.repository.name }}/
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Étape 2 : vérifier que le build fonctionne sous un sous-chemin**

```bash
BASE_PATH=/dimelo/ npm run build
grep -o '"start_url":"[^"]*"' dist/manifest.webmanifest
grep -o 'src="/dimelo/[^"]*"' dist/index.html | head -1
```

Note : sous Git Bash, MSYS réécrit `BASE_PATH=/dimelo/` (même avec `MSYS_NO_PATHCONV`) ; faire cette vérification dans PowerShell (`$env:BASE_PATH='/dimelo/'; npm run build`). La CI sous Linux n'est pas concernée.

Attendu : `"start_url":"."` et un script chargé depuis `/dimelo/assets/…`. Reconstruire ensuite sans sous-chemin avec `npm run build`.

- [ ] **Étape 3 : mettre à jour les fichiers de suivi**

En tête de `JOURNAL.md` :

```markdown
## AAAA-MM-JJ — M1 : déploiement

- GitHub Action : tests, build sous `/<dépôt>/` et publication sur GitHub Pages à chaque push sur `main`.
- Jalon M1 terminé : l'app est jouable sur téléphone.
```

Dans `A_FAIRE.md` :
- section « En cours » : remplacer la ligne « Exécuter le plan du jalon M1 … » par `- [ ] Plan d'implémentation du jalon M2` ;
- cocher la ligne M1 (`- [x] **M1 — Socle jouable** …`) ;
- sous la ligne M2, ajouter ces sous-points :

```markdown
  - Réglage de la durée cible (10 / 12 / 15 min) — fixée à 12 min en M1
  - Reprise d'une session interrompue le même jour
  - Bandeau d'avertissement si IndexedDB est indisponible (navigation privée)
```

- [ ] **Étape 4 : commit, puis fusion dans `main`**

```bash
git add .github JOURNAL.md A_FAIRE.md
git commit -F - <<'EOF'
M1 : déploiement automatique sur GitHub Pages

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
git checkout main
git merge --no-ff m1-socle-jouable -m "Fusion du jalon M1 (socle jouable)"
```

- [ ] **Étape 5 : publier sur GitHub — DEMANDER L'ACCORD DE L'UTILISATEUR D'ABORD**

Cette étape publie le code sur un dépôt public. Avant de l'exécuter, demander à l'utilisateur :
- s'il est d'accord pour créer un dépôt **public** nommé `dimelo` sur son compte GitHub (requis pour GitHub Pages gratuit) ;
- ou s'il préfère un autre nom.

Avec son accord, vérifier `gh auth status`, puis :

```bash
gh repo create dimelo --public --source . --remote origin --push
gh api -X POST "repos/{owner}/dimelo/pages" -f build_type=workflow
gh workflow run "Déploiement GitHub Pages"
gh run watch
```

Attendu : le workflow se termine en succès, et `gh api "repos/{owner}/dimelo/pages" --jq .html_url` donne l'URL de l'app.

- [ ] **Étape 6 : vérification sur le téléphone Android (par l'utilisateur)**

Communiquer l'URL à l'utilisateur et lui demander de vérifier, sur Chrome Android :
1. l'app s'ouvre et une session démarre ;
2. menu ⋮ → « Installer l'application » : l'icône Dímelo apparaît sur l'écran d'accueil ;
3. l'app installée s'ouvre en plein écran, sans barre d'adresse ;
4. en mode avion, l'app s'ouvre toujours et une session fonctionne ;
5. le clavier ne se ferme pas quand on tape sur une touche d'accent.

Noter les retours dans `A_FAIRE.md` (section « En cours ») et faire un commit séparé si des corrections sont nécessaires.
