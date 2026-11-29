# Évolutions à réaliser

Feuille de route, mise à jour à chaque commit. Les éléments terminés passent dans `JOURNAL.md`.
Le détail de chaque jalon est dans `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` (§ 15).

## En cours

- [ ] Exécuter le plan du jalon M1 (`docs/superpowers/plans/2026-11-29-m1-socle-jouable.md`) : tâches 1 (initialisation), 2 (contenu Madrid), 3 (vérification des réponses), 4 (révision FSRS et note), 5 (paliers de maîtrise), 6 (composeur de session), 7 (stockage), 8 (moteur), 9 (composants d'exercice) et 10 (écrans) faites
- [ ] Vérifier à la main l'application servie en vue téléphone (375 × 812) : accueil, session (découvertes, « Entrée », exercice « hola »), bilan. Non fait par l'agent, qui n'a pas de navigateur
- [ ] Traiter les 4 vulnérabilités modérées de `npm audit` (`glob` transitif via `workbox-build`, dépendance de build de vite-plugin-pwa) ; `npm audit fix --force` ferait régresser vite-plugin-pwa en 1.1.0, à éviter

## Jalons v1

- [ ] **M1 — Socle jouable** : projet Vite/React/TS/PWA, contenu de l'étape Madrid, vérification des réponses, exercices de type mot et phrase à trous, FSRS, paliers 1-2, session simple, stockage, déploiement sur GitHub Pages
- [ ] **M2 — Adaptatif complet** : paliers, composeur de session, découverte et rappels, points faibles, rampe de démarrage, sessions allégées, bilan, série de jours, sauvegarde JSON
- [ ] **M3 — Voix** : reconnaissance et synthèse vocales es-ES, repli clavier
- [ ] **M4 — Conjugaison et phrases** : verbes, exercices de type conjugaison, phrase et situation
- [ ] **M5 — Voyage et défis** : carte, 10 étapes de contenu, scènes, déverrouillage, Rafale, Conjugaison, Scène express, test de positionnement, jauge de niveau A1/A2
- [ ] **M6 — Contenu personnel** : import Anki et PDF, curation, « Mon carnet », ajout manuel de mots
- [ ] **M7 — Mode IA** : réglages, conversation, correction fine, retour vers le SRS

## À fournir par l'utilisateur

- [ ] Exports des decks Anki d'espagnol (`.apkg` ou `.txt`) → `sources/anki/` (nécessaire pour M6)
- [ ] Livres PDF éventuels → `sources/pdf/` (nécessaire pour M6)

## Idées hors v1

- Saison 2 du voyage pour viser le B1 : imparfait face à l'indefinido, futur simple, conditionnel, pronoms compléments, donner son avis, bases du subjonctif
- Synchronisation multi-appareils (backend, par exemple Supabase)
- XP, niveaux et badges
- Import `.apkg` directement dans l'app
- Variantes latino-américaines
- Notifications de rappel quotidien
