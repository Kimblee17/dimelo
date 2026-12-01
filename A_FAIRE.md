# Évolutions à réaliser

Feuille de route, mise à jour à chaque commit. Les éléments terminés passent dans `JOURNAL.md`.
Le détail de chaque jalon est dans `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` (§ 15).
La dette technique relevée en revue est dans `docs/dette-technique.md` (à lire seulement quand on touche le module concerné).

## Prochaine étape

**M6 — Contenu personnel** : fusionné en local et vérifié dans le navigateur ; reste à pousser (avec l'accord de l'utilisateur) puis à vérifier sur Android. Ensuite : **M7 — Mode IA**.

## En cours

- [ ] Traiter les 4 vulnérabilités modérées de `npm audit` (`glob` transitif via `workbox-build`, dépendance de build de vite-plugin-pwa) ; `npm audit fix --force` ferait régresser vite-plugin-pwa en 1.1.0, à éviter

## Jalons v1

- [x] **M1 — Socle jouable**
- [x] **M2 — Adaptatif complet**
- [x] **M3 — Voix**
- [x] **M4 — Conjugaison et phrases**
- [x] **M5 — Voyage et défis** (M5a voyage, M5b défis, M5c positionnement et jauge, contenu des 10 étapes)
- [ ] **M6 — Contenu personnel** : import Anki et PDF, curation, « Mon carnet », ajout manuel de mots (fusionné, vérification Android à faire)
- [ ] Relire à l'usage les mots du carnet (`sources/out/relecture.md`, régénéré par `node scripts/merge-curated.ts`) et signaler les traductions ou phrases à revoir
- [ ] **M7 — Mode IA** : réglages, conversation, correction fine, retour vers le SRS

## Fourni par l'utilisateur (pour M6)

- [x] Export Anki : `sources/anki/Tous les paquets.txt` (~19 Mo, **ne jamais l'afficher en entier** : lire quelques lignes avec `head`)
- [x] PDF : `sources/pdf/Devenir-un-expert-en-espagnol.pdf`, `sources/pdf/Parler-espagnol-en-5-minutes-par-jour_-c_est-malin.pdf` (lire par pages ciblées ; ne jamais en recopier de phrases)

## Idées hors v1

- Saison 2 du voyage pour viser le B1 : imparfait face à l'indefinido, futur simple, conditionnel, pronoms compléments, donner son avis, bases du subjonctif
- Synchronisation multi-appareils (backend, par exemple Supabase)
- XP, niveaux et badges
- Import `.apkg` directement dans l'app
- Variantes latino-américaines
- Notifications de rappel quotidien
