# M8 — Saison 2 : moteur et premières étapes, plan d'exécution

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** livrer le moteur de la saison 2 (saisons, niveau B1, quatre nouveaux temps, carte en deux saisons, annonce, test limité à la saison 1, prompts par niveau) et le contenu complet des étapes 11 (Zaragoza) et 12 (Córdoba).

**Architecture :** comme pour M7, le moteur est déjà prototypé et testé sur la branche locale `m8-proto` (commit `170f7c6`, worktree du scratchpad). Le plan ne retranscrit pas ce code : il fait écrire le contenu des deux étapes (le prototype n'a que 2 items par étape, pour faire tourner les tests), le fait relire, applique une vague de correctifs, puis fusionne en `--no-ff` sur `main`.

**Tech Stack :** React 19, TypeScript, Dexie 4 (base en version 7, inchangée), Vitest et Testing Library, Node 24 pour `scripts/`.

## Global Constraints

- Design de référence : `docs/superpowers/specs/2026-12-03-saison-2-design.md` ; spec principale § 5.7, § 6.
- Modules purs (`progression`, `journey`, `placement`, `ai/prompts`…) : ni React, ni Dexie, ni navigateur.
- Contenu : espagnol d'Espagne ; aucune phrase copiée des livres de `sources/` ; aucun genre supposé pour l'apprenant (« bienvenido/a », « cansado/a » à éviter dans les répliques qui s'adressent à lui).
- Mots-clés des situations et des scènes écrits sans accents (`"mas barato"`, `"proximo mes"`), comme dans le reste du contenu ; chaque modèle contient ses propres mots-clés.
- Pas de migration Dexie : la progression reste indexée par l'id d'item et d'étape.
- Langue : français (code, commentaires, interface, commits).
- Messages de commit écrits avec l'outil Write (les heredocs cassent sur les apostrophes typographiques).
- Ne jamais pousser sans un « oui » explicite de l'utilisateur.
- Commandes : `npm test`, `npm run typecheck`, `npm run build`.

## Contenu du prototype (`git diff main m8-proto`)

| Fichier | Rôle |
|---|---|
| `src/content/types.ts` | `Level` gagne `B1` (et la liste `LEVELS`) ; `Tense` gagne `imperfecto`, `futuro`, `condicional`, `subjuntivo` (subjonctif présent) ; `Stage.season: 1 \| 2` |
| `src/content/verbs.ts` | `TENSES` à 7 temps, `B1_TENSES`, libellés ; les cartes des temps de la saison 2 sont de niveau B1 quel que soit le verbe (sinon la jauge A1/A2 chuterait) |
| `src/content/validate.ts`, `index.ts` | Niveaux autorisés par `LEVELS`, 6 formes pour chacun des 7 temps, `validateStages` (ordres sans trou, saison qui ne redescend pas) |
| `src/content/stages.json` | `season` sur chaque étape ; étapes 11 à 20 déclarées (`zaragoza`, `cordoba`, `oviedo`, `cadiz`, `valladolid`, `pamplona`, `donostia`, `palma`, `santander`, `tenerife`) |
| `src/content/verbs.json` | Les 60 verbes aux 7 temps ; 4 verbes B1 : `alquilar`, `mudarse` (Zaragoza), `prestar`, `devolver` (Córdoba) |
| `scripts/lib/tenses.ts`, `scripts/add-tenses.ts` | Générateur des 4 temps de la saison 2 (irréguliers, diphtongues, e → i, orthographe, pronominaux) ; le script ne remplace jamais un temps présent. Usage : `node scripts/add-tenses.ts` |
| `src/progression/tenses.ts`, `level.ts` | `TENSE_STAGE` : imperfecto → oviedo, futuro → pamplona, condicional → palma, subjuntivo → santander ; jauge `B1: [11, 20]` |
| `src/app/engine.ts` | `HomeStats.season2Open`, `season2Announce` (calculés, rien en base) ; test de positionnement limité à la saison 1 |
| `src/ai/prompts.ts`, `client.ts`, `types.ts`, `ui/exercises/ExerciseCard.tsx` | `learnerLevel(stage)`, `debriefSystem(setup)`, `judgeSystem(request)` ; `JudgeRequest.level` ; répliques plus longues en B1 |
| `src/ui/screens/MapScreen.tsx`, `theme.css` | Carte en deux sections ; la saison 2 se déplie quand Málaga est réussie ; composant `StageCard` ; titres d'étape en `h3` |
| `src/ui/screens/Home.tsx` | Annonce « Saison 2 : la nouvelle vie », jauge B1 une fois la saison 2 ouverte |
| `src/content/scenes.json`, `missions.json` | Scènes `zaragoza:piso` et `cordoba:vecino` (6 répliques), missions d'Andrés (agent immobilier, « usted ») et de Pilar (voisine) |
| `src/content/items/zaragoza.json`, `cordoba.json` | **Provisoires** : 2 items par étape, à remplacer (Tasks 1 et 2) |
| `src/content/carnet.test.ts` | Un verbe B1 peut partager son infinitif avec un mot importé (beaucoup de verbes B1 sont déjà dans le carnet : compartir, recordar, conseguir, prestar, devolver…) |
| Tests | 490 tests au vert (dont `scripts/lib/tenses.test.ts`), typage et build au vert |

Constats du prototype, déjà intégrés : un mot provisoire « el vecino » doublait un mot du carnet (le test des doublons l'attrape) ; après le test de positionnement, Zaragoza devient l'étape en cours et fournit les premières nouveautés (spec § 5.3).

---

### Task 1 : contenu de Zaragoza (sous-agent, modèle fort)

**Files :**
- Modify: `src/content/items/zaragoza.json` (remplacer les 2 items provisoires)
- Modify: `src/content/themes.ts` (noms des nouveaux tags)
- Modify: `src/content/content.test.ts` (tests de la saison 2)
- Lecture : `src/content/items/malaga.json` (format), `src/content/scenes.json` et `missions.json` (scène et mission de Zaragoza, déjà écrites)

**Interfaces :**
- Consomme : type `Item` (`src/content/types.ts`), `missingKeywords` (`src/checker/production.ts`), `THEME_LABELS`.
- Produit : au moins 40 items `zaragoza:*` de niveau `B1`.

- [ ] **Step 1 : écrire les tests de la saison 2** dans `src/content/content.test.ts`, dans le `describe('contenu livré — voyage (M5a)')` :

```ts
  it('saison 2 : chaque étape qui a du contenu a 40 items B1 avec phrase à trous et phrase, 30 situations, 2 verbes, une mission', () => {
    const stages = content.stages.filter((s) => s.season === 2 && content.items.some((i) => i.stageId === s.id))
    expect(stages.map((s) => s.id)).toContain('zaragoza')
    for (const stage of stages) {
      const items = content.items.filter((i) => i.stageId === stage.id && i.kind !== 'verb')
      expect(items.length, stage.id).toBeGreaterThanOrEqual(40)
      expect(items.every((i) => i.level === 'B1' && i.cloze?.length && i.sentences?.length), stage.id).toBe(true)
      expect(items.filter((i) => i.situations?.length).length, stage.id).toBeGreaterThanOrEqual(30)
      expect([...content.verbsById.values()].filter((v) => v.stageId === stage.id), stage.id).toHaveLength(2)
      expect(content.missionsByStage.has(stage.id), stage.id).toBe(true)
    }
  })
```

  et modifier le test « phrases de 10 mots au plus à partir de l'étape 5 » pour que la limite soit de 14 mots en saison 2 :

```ts
  it('phrases de 10 mots au plus à partir de l’étape 5, 14 en saison 2 (spec § 5.7, saison 2 § 1)', () => {
    for (const stage of content.stages.filter((s) => s.order > 4)) {
      const max = stage.season === 2 ? 14 : 10
      for (const item of content.items.filter((i) => i.stageId === stage.id)) {
        for (const sentence of item.sentences ?? []) {
          expect(sentence.es.split(/\s+/).length, `${item.id} : ${sentence.es}`).toBeLessThanOrEqual(max)
        }
      }
    }
  })
```

- [ ] **Step 2 : lancer** `npm test -- src/content/content.test.ts` : le nouveau test échoue (2 items seulement).
- [ ] **Step 3 : écrire les items.** Thème : logement, pièces, meubles, équipements, quartier, loyer, comparer des appartements. Grammaire : comparatifs et superlatifs (más… que, menos… que, tan… como, el más…, mejor, peor, mayor, menor), pronoms COD (lo, la, los, las). Règles :
  - au moins 40 items (mots avec article et `gender`, expressions en `kind: "phrase"`), tous `level: "B1"`, `source: "core"`, ids `zaragoza:<es-sans-accents-en-kebab>` ;
  - chaque item : une phrase à trous (`cloze`, réponse = l'item ou la forme de grammaire visée), une phrase à traduire (`sentences`, 14 mots au plus), et au moins 30 items avec une `situation` (question en espagnol, consigne en français, mots-clés sans accents, modèle qui contient ses mots-clés) ;
  - au moins la moitié des phrases à trous et des situations emploient un comparatif, un superlatif ou un pronom COD ;
  - tags pris dans `logement`, `meubles`, `comparer`, `quartier` ; chaque tag nouveau reçoit son nom dans `THEME_LABELS` (`meubles: 'Les meubles'`, `comparer: 'Comparer'`, `quartier: 'Le quartier'` ; `logement` existe déjà dans le prototype) ;
  - aucun `es` déjà présent ailleurs dans `src/content/items/` (le test `carnet.test.ts` « aucun mot importé ne double un mot du socle » le vérifie) ; vérifier avant d'écrire avec `node -e` sur tous les fichiers d'items ;
  - réponses alternatives naturelles dans `accept` (par exemple « el piso » et « el apartamento »).
- [ ] **Step 4 : lancer** `npm test -- src/content src/app` puis `npm test` : tout au vert. Si le test « étapes validées : leurs items non testés arrivent en rappel direct » ou un test d'interface casse, c'est un vrai problème de contenu (doublon, mot-clé manquant) : corriger le contenu, pas le test.
- [ ] **Step 5 : committer** sur `m8-proto` : « Contenu de Zaragoza (saison 2) ».

### Task 2 : contenu de Córdoba (sous-agent, modèle fort)

**Files :**
- Modify: `src/content/items/cordoba.json` (remplacer les 2 items provisoires)
- Modify: `src/content/themes.ts`

**Interfaces :** comme la Task 1 ; le test de la saison 2 couvre Córdoba dès qu'elle a du contenu.

- [ ] **Step 1 : vérifier** que le test de la saison 2 échoue sur Córdoba : `npm test -- src/content/content.test.ts`.
- [ ] **Step 2 : écrire les items.** Thème : voisinage, immeuble (rellano, ascensor, portero, buzón, comunidad de vecinos), petits services, prêter et rendre, bruit, se plaindre poliment. Grammaire : pronoms COI (me, te, le, nos, os, les) et doubles pronoms (me lo, te la, se lo, se los…, y compris à l'infinitif : « voy a decírselo »). Mêmes règles qu'à la Task 1 (40 items B1, 30 situations, phrases de 14 mots au plus, la moitié des phrases à trous et situations sur la grammaire de l'étape, pas de doublon). Tags pris dans `voisins`, `immeuble`, `services` ; noms dans `THEME_LABELS` (`immeuble: 'L’immeuble'`, `services: 'Rendre service'` ; `voisins` existe déjà).
- [ ] **Step 3 : lancer** `npm test` : tout au vert.
- [ ] **Step 4 : committer** sur `m8-proto` : « Contenu de Córdoba (saison 2) ».

### Task 3 : relecture de l'espagnol (sous-agent, modèle fort)

**Files :** `src/content/items/zaragoza.json`, `cordoba.json`, les scènes et missions `zaragoza:*` et `cordoba:*`, les 4 nouveaux temps de `src/content/verbs.json`, `src/ai/prompts.ts` (consigne B1).

- [ ] **Step 1 : relire les items, scènes et missions** : espagnol d'Espagne naturel au niveau B1, grammaire de l'étape bien employée (comparatifs, COD ; COI, doubles pronoms, enclise), traductions françaises fidèles, consignes de situation sans ambiguïté, mots-clés qui acceptent les réponses naturelles (ajouter des variantes plutôt que d'exiger une tournure), registre (« tú » ou « usted ») constant dans chaque scène et mission, aucun genre supposé pour l'apprenant.
- [ ] **Step 2 : relire les conjugaisons** des 64 verbes aux 4 nouveaux temps, en priorité les irréguliers (`irregular: true`), les verbes en -car, -gar, -zar, -ger, les diphtongues et les pronominaux. Corriger à la main dans `verbs.json` (le générateur ne remplace jamais un temps présent) et, si l'erreur vient d'une règle, corriger aussi `scripts/lib/tenses.ts` et son test.
- [ ] **Step 3 : relire** la consigne B1 de `src/ai/prompts.ts` (`replyStyle`) : claire, compatible avec le schéma JSON de la réplique.
- [ ] **Step 4 : appliquer** les corrections, lancer `npm test`, committer sur `m8-proto` : « Relecture de l’espagnol de M8 ».

### Task 4 : revue du code du prototype (sous-agent, modèle fort)

**Files :** lecture seule de `git diff main m8-proto` ; écrit `sources/out/revue-m8.md` (jamais commité).

- [ ] **Step 1 : lancer la revue** avec ce mandat : correction, cas limites, accessibilité, règles du projet (`CLAUDE.md`), cohérence avec le design de la saison 2. Points à examiner en priorité :
  - `engine.ts` : `season2Announce` quand l'utilisateur a mis de côté (« hidden ») tous les mots vus de Zaragoza ; `tenseOfStage` et le test de positionnement avec 20 étapes ; `finishPlacement` qui ne valide jamais une étape de la saison 2.
  - Cartes de conjugaison des temps de la saison 2 rattachées à l'étape du verbe (par exemple `verb:ser:imperfecto` à Madrid) : ordre d'arrivée des nouveautés une fois Oviedo débloquée ; poids des 256 nouvelles cartes dans les sessions (à observer, pas à changer sans mesure).
  - `MapScreen` : titres `h2` de saison puis `h3` d'étape ; message « S’ouvre quand tu as réussi Málaga. » ; focus et `aria-current`.
  - `Home` : place de l'annonce par rapport à l'offre du test et au rappel de sauvegarde ; jauge B1 sur petit écran.
  - Sauvegarde (`backup.ts`) : mots du carnet de niveau B1 acceptés ; une sauvegarde faite avant M8 se restaure.
  - `scripts/add-tenses.ts` : mise en forme identique au fichier, idempotence.
- [ ] **Step 2 : trier** chaque remarque : correctif (Task 5), dette (`docs/dette-technique.md`, section M8) ou rejet motivé.

### Task 5 : vague de correctifs

**Files :** ceux visés par les remarques retenues aux Tasks 3 et 4, avec leurs tests.

- [ ] **Step 1 : pour chaque remarque retenue**, écrire d'abord un test qui échoue, puis corriger.
- [ ] **Step 2 : lancer** `npm run typecheck`, `npm test`, `npm run build` : tout au vert.
- [ ] **Step 3 : committer** sur `m8-proto` (message écrit avec l'outil Write).

### Task 6 : fusion sur `main`

- [ ] **Step 1 :** `git merge --no-ff m8-proto` depuis `main`.
- [ ] **Step 2 :** mettre à jour `JOURNAL.md` (entrée « Fusion de M8 » et ligne M8 du résumé), `A_FAIRE.md` (M8 en attente de vérification Android), `docs/dette-technique.md` (section M8), `CLAUDE.md` (état : 20 étapes dont 12 avec contenu, 7 temps, 64 verbes, niveau B1, `scripts/add-tenses.ts`, nombre de tests).
- [ ] **Step 3 :** relancer `npm test`, `npm run typecheck`, `npm run build` sur `main`.
- [ ] **Step 4 :** retirer le worktree (`git worktree remove --force` : son `node_modules` est une copie) et la branche `m8-proto`.

### Task 7 : vérification et mise en ligne

- [ ] **Step 1 :** navigateur intégré en 375 × 812, `npm run dev` : accueil au départ (pas de B1 ni d'annonce), carte (saison 2 repliée) ; puis, avec une base où le test de positionnement valide toute la saison 1 : annonce, jauge B1, carte dépliée (Zaragoza en cours, Córdoba verrouillée, la suite « Bientôt »), une session avec des mots de Zaragoza, la scène de Zaragoza.
- [ ] **Step 2 :** build sous sous-chemin vérifiée avec PowerShell (`$env:BASE_PATH='/dimelo/'; npm run build`).
- [ ] **Step 3 :** **demander à l'utilisateur avant de pousser.**
- [ ] **Step 4 :** vérification par l'utilisateur sur Android (progression existante conservée, carte, accueil ; saison 2 visible seulement après Málaga). Consigner le résultat dans `JOURNAL.md` et `A_FAIRE.md`, et redemander avant de pousser ce commit.
