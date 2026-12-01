# Plan M6 — Contenu personnel

Design : `docs/superpowers/specs/2026-12-01-m6-contenu-personnel-design.md`.

## Prototype

Le code de M6 est prototypé et au vert (423 tests, typage, build) sur la branche locale `m6-proto`, commit `0e8de49` :
scripts d'import et de fusion, étape cachée `carnet`, moteur, stockage Dexie v6, sauvegarde, écran « Mon carnet ».
Ce prototype **est** la partie code du jalon : il n'est pas retranscrit. Il passe une revue (modèle fort) puis reçoit le contenu.

Écarts par rapport au design, assumés :
- La sauvegarde garde `BACKUP_VERSION = 1` : comme pour M5, les nouvelles listes (`userItems`, `hiddenItems`) valent une liste vide quand elles manquent.
- Les scripts tournent avec Node 24 (TypeScript natif). Ils ne peuvent pas importer `validate.ts` (imports sans extension) : `scripts/lib/curated.ts` fait ses propres contrôles, la validation complète tourne dans les tests.
- Chaque mot importé reçoit une phrase à trous **et** une phrase complète (paliers 1 à 3), qu'il aille dans une étape ou dans le carnet.

## Tâche 1 — Revue du code du prototype (modèle fort)

Relire le diff `main..m6-proto` : bugs, règles de `CLAUDE.md` (modules purs, langue), dette. Corrections en une vague sur la branche.

## Tâche 2 — Curation (12 lots, modèle fort, en parallèle)

Entrées (hors dépôt) : `sources/out/entrees/lot-01.json` à `lot-12.json`, 96 candidats chacun (`guid`, `es`, `pos`, `gender`, `en`, `rank`, `inPdf`), les 1 150 premiers du Top 5000 absents du socle. Le lot `lot-000` (8 mots) sert d'exemple.
Sortie : `sources/out/lots/lot-NN.json`, un objet par candidat, dans le format de `lot-000.json`.

Consignes de curation (à donner telles quelles à chaque sous-agent) :
- Lire `sources/out/lots/lot-000.json` (exemple) et `sources/out/socle.txt` (mots déjà dans l'app, avec étape et thèmes).
- Pour chaque candidat, garder son `guid` et soit `{ "guid", "skip": true }`, soit un mot complet.
- **Écarter** (`skip`) : auxiliaires et mots-outils déjà couverts, noms propres, mots trop techniques ou rares pour un A1/A2, mots dont le sens principal est déjà dans `socle.txt` sous une autre forme, mots au sens trop flou pour une phrase simple. Viser environ 85 % de mots gardés.
- `es` : espagnol d'Espagne ; noms avec article (`la vez`, `el año`) et `gender` (`m`/`f`, cohérent avec l'article, `el agua` → `f` interdit par la validation : écrire `el agua` sans `gender`) ; adjectifs au masculin, féminin dans `accept` (`otro` → `["otra"]`) ; verbes à l'infinitif.
- `fr` : traduction française naturelle, deux sens au plus séparés par « ; ». `accept` : autres réponses espagnoles valables.
- `level` : `A1` pour le vocabulaire de base (rang < ~500 ou très concret), sinon `A2`.
- `tags` : un ou deux thèmes parmi ceux de `src/content/themes.ts` (`liens`, `actions`, `qualites`, `notions`, `maison`, `corps`, `nature`, `societe`, `sentiments`, `communication`, et les thèmes des étapes).
- `stage` : une étape du voyage seulement si le mot colle nettement à son thème (madrid accueil/hôtel, toledo famille/description, valencia restaurant, barcelona ville/transports, bilbao météo/vêtements/couleurs, santiago routine/heures, salamanca études/métiers, sevilla marché/nombres, granada loisirs/goûts, malaga voyage/santé/imprévus) ; sinon `null`. Au plus 10 mots par étape seront gardés : les plus fréquents.
- `cloze` : une phrase **originale**, courte (A1/A2), avec `___` à la place du mot ; `answer` = la forme exacte attendue (sans l'article si l'article reste dans la phrase) ; `fr` = traduction de la phrase complète.
- `sentences` : une phrase française courte à traduire, avec sa traduction espagnole et les variantes acceptables dans `accept`.
- Ne jamais copier de phrase d'un livre ni de l'export Anki. Pas de vosotros dans les phrases à trous (préférer tú/usted).
- Vérifier le JSON (`node -e "JSON.parse(require('fs').readFileSync(...))"`).

## Tâche 3 — Fusion et relecture

1. `node scripts/merge-curated.ts` dans la branche : il écrit les étapes, `carnet.json` et `sources/out/relecture.md`, et signale les rejets (doublons, genre, phrases manquantes). Corriger les lots concernés et relancer depuis des fichiers de contenu propres (`git checkout src/content/items`).
2. `npm test`, `npm run typecheck`, `npm run build`.
3. Relecture de l'espagnol et du français par un sous-agent (modèle fort) sur `relecture.md` : correctifs directs dans les fichiers de contenu.
4. Ajouter un test : le contenu complet se valide sans erreur et le carnet compte au moins 800 mots.

## Tâche 4 — Fusion locale et vérification

- Fusion `--no-ff` de la branche dans `main`, JOURNAL et A_FAIRE à jour.
- Vérification dans le navigateur intégré en taille téléphone : accueil → « Mon carnet », recherche, filtres, ajout avec phrase, modification, suppression, mise de côté ; une session montre une découverte du carnet.
- **Demander avant de pousser**, puis consigner la vérification Android de l'utilisateur.
