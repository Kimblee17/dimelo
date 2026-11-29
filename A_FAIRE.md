# Évolutions à réaliser

Feuille de route, mise à jour à chaque commit. Les éléments terminés passent dans `JOURNAL.md`.
Le détail de chaque jalon est dans `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` (§ 15).

## En cours

- [ ] Plan d'implémentation du jalon M2
- [ ] Vérifier sur Chrome Android, à l'adresse https://kimblee17.github.io/dimelo/ (la vue téléphone 375 px a été vérifiée le 2026-11-29 : accueil, exercice, remarque sur les accents, bilan, aucune erreur console) :
  - l'app s'ouvre et une session démarre ;
  - menu ⋮ → « Installer l'application » : l'icône Dímelo apparaît sur l'écran d'accueil ;
  - l'app installée s'ouvre en plein écran, sans barre d'adresse ;
  - en mode avion, l'app s'ouvre toujours et une session fonctionne ;
  - le clavier ne se ferme pas quand on tape sur une touche d'accent ;
  - noter les retours ici
- [ ] Traiter les 4 vulnérabilités modérées de `npm audit` (`glob` transitif via `workbox-build`, dépendance de build de vite-plugin-pwa) ; `npm audit fix --force` ferait régresser vite-plugin-pwa en 1.1.0, à éviter

## Jalons v1

- [x] **M1 — Socle jouable** : projet Vite/React/TS/PWA, contenu de l'étape Madrid, vérification des réponses, exercices de type mot et phrase à trous, FSRS, paliers 1-2, session simple, stockage, déploiement sur GitHub Pages
- [ ] **M2 — Adaptatif complet** : paliers 3-4, composeur de session, découverte et rappels, points faibles, rampe de démarrage, sessions allégées, bilan, série de jours, sauvegarde JSON
  - Réglage de la durée cible (10 / 12 / 15 min) — fixée à 12 min en M1
  - Reprise d'une session interrompue le même jour
  - Bandeau d'avertissement si IndexedDB est indisponible (navigation privée)
  - UX : « ¡Correcto! » s'affiche aussi pour une réponse lente, avec indice, avec une faute de frappe ou une erreur d'article, alors que ces réponses sont notées « Difficile » et ne comptent pas dans « % de réussite » ; harmoniser le libellé (« juste, mais… ») ou renommer la statistique
- [ ] **M3 — Voix** : reconnaissance et synthèse vocales es-ES, repli clavier
- [ ] **M4 — Conjugaison et phrases** : verbes, exercices de type conjugaison, phrase et situation
- [ ] **M5 — Voyage et défis** : carte, 10 étapes de contenu, scènes, déverrouillage, Rafale, Conjugaison, Scène express, test de positionnement, jauge de niveau A1/A2
- [ ] **M6 — Contenu personnel** : import Anki et PDF, curation, « Mon carnet », ajout manuel de mots
- [ ] **M7 — Mode IA** : réglages, conversation, correction fine, retour vers le SRS

## À fournir par l'utilisateur

- [ ] Exports des decks Anki d'espagnol (`.apkg` ou `.txt`) → `sources/anki/` (nécessaire pour M6)
- [ ] Livres PDF éventuels → `sources/pdf/` (nécessaire pour M6)

## Dette technique relevée en M1

- **outillage** : pas de `.gitattributes` (avertissements CRLF sous Windows) ; vérifier la build sous sous-chemin avec PowerShell plutôt que Git Bash (MSYS réécrit `BASE_PATH`) ; la CI signale que les actions GitHub du déploiement ciblent Node 20 (obsolète, forcé en Node 24) : passer à leurs versions suivantes quand elles sortent
- **content** : pas de test pour la validation de `cloze.accept` ; valider `sentences` et `situations` (pour M4)
- **checker** : la regex de ponctuation ne couvre pas les apostrophes ni les guillemets typographiques ; les tests d'article devraient vérifier aussi `correct` et `expected`
- **srs** : borner la retrievability quand `now` < `lastReviewAt` ; tester qu'un « self-good » lent donne « Difficile »
- **ladder** : `applyRating` ne borne pas un palier supérieur à `maxLevel`
- **session** : l'alternance des types n'est pas tentée dans l'échauffement ni pour les rappels prêts ; le remplissage des items dus sous 24 h s'arrête au premier qui ne tient pas ; formulation ambiguë de l'étape 3 du § 5.3 ; contrat d'appel de `ComposeInput` non documenté (identifiants en double, NaN, durées ≤ 0)
- **storage** : helper partagé `isCorrect(outcome)` (trois copies) ; tests pour `skipped` et pour l'écrasement par `putState` ; index `[exercise+at]` (Dexie v2)
- **engine** : `newCount` écrasé si on quitte tôt ; `answer()` sans transaction ; `homeStats` compte les items retirés du contenu ; tests manquants (≥ 10 échantillons, `mastered` > 0, item inconnu, plafond du palier)
- **ui** : initialisation paresseuse de `useRef(clock())` ; aria-live, role et aria-label ; le bouton Indice prend le focus et ferme le clavier mobile (à vérifier sur Android) ; tests de typo, d'article et du contrat cloze ; le test App n'atteint pas le rappel (spec § 12) ; `startSession` et `homeStats` sans `.catch` (écran bloqué, à traiter avec le bandeau IndexedDB) ; la barre de progression recule après une réinsertion

## Idées hors v1

- Saison 2 du voyage pour viser le B1 : imparfait face à l'indefinido, futur simple, conditionnel, pronoms compléments, donner son avis, bases du subjonctif
- Synchronisation multi-appareils (backend, par exemple Supabase)
- XP, niveaux et badges
- Import `.apkg` directement dans l'app
- Variantes latino-américaines
- Notifications de rappel quotidien
