# Dímelo — consignes de développement

App PWA (React + TypeScript) d'entraînement à la production orale et écrite en espagnol, pour un francophone A1/A2 sur Android (Chrome). En ligne sur GitHub Pages (`Kimblee17/dimelo`).

## Règles

- `CONTEXTE.md` est **figé** : ne jamais le modifier.
- À **chaque commit**, mettre à jour `JOURNAL.md` (nouvelle entrée datée en tête, sous le résumé) et `A_FAIRE.md` (cocher ou retirer ce qui est fait, ajouter ce qui est découvert). La dette technique relevée en revue va dans `docs/dette-technique.md`.
- Design de référence : `docs/superpowers/specs/2026-11-29-app-espagnol-design.md`.
- Langue du projet : français (commits, docs, interface). Contenu pédagogique : espagnol d'Espagne.
- `sources/` contient les fichiers personnels de l'utilisateur (decks Anki, PDF) : jamais commité. Ne jamais copier de phrases des livres telles quelles dans le contenu.
- Les modules de logique (`checker`, `srs`, `ladder`, `session`, `challenges`, `journey`, `placement`, `progression`, `mission`, et `ai/parse`, `ai/prompts`, `ai/cost`) restent purs : ils ne dépendent ni de React, ni de Dexie, ni du navigateur.
- **Ne jamais pousser sans un « oui » explicite de l'utilisateur** : un push sur `main` redéploie le site public.

## Reprendre le projet (lire ceci d'abord)

**État au 2026-12-04** : jalons M1 à M6 terminés, en ligne et vérifiés sur Android (10 étapes de voyage, 60 verbes, 959 mots importés). M7 (mode IA ; design `docs/superpowers/specs/2026-12-01-m7-mode-ia-design.md`) en ligne et vérifié sur Android. **Saison 2 (B1)** (design `docs/superpowers/specs/2026-12-03-saison-2-design.md`) : M8 (moteur, étapes 11-12) en ligne et vérifié sur Android ; M9 (contenu des étapes 13 à 20) en ligne et vérifié sur Android : saison 2 complète. 20 étapes avec contenu, 7 temps, 80 verbes, niveau B1. **M10 (redesign)** (design `docs/superpowers/specs/2026-12-04-redesign-design.md`) fusionné sur `main`, à mettre en ligne et vérifier sur Android. 565 tests.

**Quoi lire, dans l'ordre, et seulement si utile** :
1. `A_FAIRE.md` (court) : prochaine étape et tâches ouvertes.
2. Les premières entrées de `JOURNAL.md` (résumé par jalon en tête).
3. La spec, **par section** (`grep -n '^##'` pour la table des matières) : § 5 moteur, § 6 voyage, § 7 défis, § 8 architecture, § 9 modèle de données, § 10 pipeline de contenu, § 11 IA, § 15 jalons.

**À ne pas lire sauf besoin précis** (très coûteux) : `docs/superpowers/plans/*` (90 à 160 Ko chacun, plans déjà exécutés), `docs/journal/*` (archives), `docs/dette-technique.md` (seulement la section du module touché), `sources/anki/*.txt` (19 Mo : `head` uniquement), `package-lock.json`, `dist/`.

### Commandes

- `npm test` (vitest), `npm run typecheck`, `npm run build`, `npm run dev`.
- Déploiement : automatique par GitHub Actions (`.github/workflows/deploy.yml`) à chaque push sur `main`, sous le sous-chemin `/dimelo/`.

### Carte du code (`src/`)

- `content/` : contenu pédagogique en JSON (`stages.json` : 20 étapes, champ `season` 1 ou 2 ; `items/<étape>.json`, `items/carnet.json` pour « Mon carnet », `verbs.json`, `scenes.json`, `stages.json`), thèmes de rafale (`themes.ts`), validation (`validate.ts`), phrases à trous (`fill.ts`), carnet et mots de l'utilisateur (`carnet.ts`), normalisation (`normalize.ts`).
- Logique pure : `checker/` (vérification des réponses), `srs/` (FSRS), `ladder/` (paliers 1-4), `session/` (composeur), `challenges/` (défis), `journey/` (voyage), `placement/` (test de positionnement), `progression/` (série, jauge).
- `storage/` : Dexie/IndexedDB (base en version 7 ; table `secrets` pour la clé API, hors sauvegarde), sauvegarde JSON. `speech/` : voix du navigateur.
- `ai/` : client Claude (SDK chargé à la demande), prompts, lecture des sorties, coût, fausse IA (`?ia=fausse` en dev). `mission/` : déroulé des conversations et retour vers le SRS (pur). Missions dans `content/missions.json`.
- `app/engine.ts` : orchestre logique et stockage pour l'interface ; `app/bootstrap.ts`.
- `ui/` : `screens/` (Today, Journey, Session, Scene, Placement, Settings, Done, Carnet, Conversation), `exercises/`, `challenges/`, `components/` (TabBar, ScreenHeader, Icon : icônes Tabler importées une à une), `map/` (`spain.ts` généré, `geometry.ts` pur, `SpainMap.tsx`), `navigation.ts` (pur) et `useNavigation.tsx` (historique du navigateur : bouton retour d'Android, couches, intercepteur), `announcements.ts`, `theme.css` (charte cal / azafrán / rojo, Nunito ; `theme.test.ts` vérifie les contrastes).
- `scripts/` (hors `src/`, Node 24) : `import-anki.ts`, `extract-pdf.ts`, `merge-curated.ts`, `build-map.ts` (régénère `src/ui/map/spain.ts` depuis `stages.json` : à relancer si une ville change), `add-tenses.ts` (complète `verbs.json` avec les 4 temps de la saison 2, sans jamais remplacer un temps présent ; échoue sur un verbe hors règles, à écrire à la main ; relire chaque nouveau verbe) ; sorties et lots curés dans `sources/out/` (jamais commités).

### Méthode de travail par jalon

1. Prototyper tout le jalon dans un worktree git du scratchpad jusqu'à tests, typage et build au vert.
2. Écrire le plan dans `docs/superpowers/plans/`, le committer sur `main` avec JOURNAL/A_FAIRE.
3. Exécuter par sous-agents sur une branche (modèle économique pour la transcription, modèle fort pour contenu, UI et revue finale), une vague de correctifs, fusion locale en `--no-ff`.
4. Vérifier dans le navigateur intégré en taille téléphone, **demander avant de pousser**, puis consigner la vérification Android de l'utilisateur (et redemander avant de pousser ce commit).

Pour du contenu seul (comme les étapes 3 à 10) : écrire le contenu et ses tests, relecture de l'espagnol, même règle de push.

### Pièges connus

- Écrire messages de commit et scripts avec l'outil Write : les heredocs Bash cassent sur les apostrophes typographiques.
- Vérifier une build sous sous-chemin avec PowerShell, pas Git Bash (MSYS réécrit `BASE_PATH`).
- Pas de `.gitattributes` : avertissements CRLF sous Windows, sans gravité.
- Tests d'interface : attendre que le bouton soit actif (`readyButton`) avant de cliquer, sinon la CI (plus lente) échoue.
- `npm audit fix --force` ferait régresser vite-plugin-pwa : à éviter.
