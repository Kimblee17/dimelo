# Évolutions à réaliser

Feuille de route, mise à jour à chaque commit. Les éléments terminés passent dans `JOURNAL.md`.
Le détail de chaque jalon est dans `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` (§ 15).
La dette technique relevée en revue est dans `docs/dette-technique.md` (à lire seulement quand on touche le module concerné).

## Prochaine étape

Tous les jalons de la v1 (M1 à M7) sont livrés et vérifiés sur Android. Saison 2 (B1) en cours : design validé (`docs/superpowers/specs/2026-12-03-saison-2-design.md`). M8 fusionné sur `main` (494 tests au vert). Prochaine étape : vérification en taille téléphone, mise en ligne (après accord), vérification Android ; puis M9, en commençant par la dette du générateur de conjugaisons (`docs/dette-technique.md`, section M8).

## Saison 2 (B1)

- [x] Design validé
- [ ] **M8 — Moteur et premières étapes** (fusionné, en attente de mise en ligne et de vérification Android) : champ `season`, niveau B1, 4 nouveaux temps sur les 60 verbes, carte en deux sections, annonce, jauge B1, test limité à la saison 1, niveau dans les prompts, étapes 11 (Zaragoza) et 12 (Córdoba)
- [ ] **M9 — Contenu** : étapes 13 à 20, verbes B1, scènes, missions, thèmes (par lots de deux). D'abord : générateur qui échoue sur les verbes hors règles (echar de menos, reír, averiguar, oler) et décision sur les verbes défectifs (soler)

## En cours

- [ ] Traiter les 4 vulnérabilités modérées de `npm audit` (`glob` transitif via `workbox-build`, dépendance de build de vite-plugin-pwa) ; `npm audit fix --force` ferait régresser vite-plugin-pwa en 1.1.0, à éviter

## Jalons v1

- [x] **M1 — Socle jouable**
- [x] **M2 — Adaptatif complet**
- [x] **M3 — Voix**
- [x] **M4 — Conjugaison et phrases**
- [x] **M5 — Voyage et défis** (M5a voyage, M5b défis, M5c positionnement et jauge, contenu des 10 étapes)
- [x] **M6 — Contenu personnel**
- [ ] Relire à l'usage les mots du carnet (`sources/out/relecture.md`, régénéré par `node scripts/merge-curated.ts`) et signaler les traductions ou phrases à revoir
- [x] **M7 — Mode IA**

## Fourni par l'utilisateur (pour M6)

- [x] Export Anki : `sources/anki/Tous les paquets.txt` (~19 Mo, **ne jamais l'afficher en entier** : lire quelques lignes avec `head`)
- [x] PDF : `sources/pdf/Devenir-un-expert-en-espagnol.pdf`, `sources/pdf/Parler-espagnol-en-5-minutes-par-jour_-c_est-malin.pdf` (lire par pages ciblées ; ne jamais en recopier de phrases)

## Idées hors v1

- Synchronisation multi-appareils (backend, par exemple Supabase)
- XP, niveaux et badges
- Import `.apkg` directement dans l'app
- Variantes latino-américaines
- Notifications de rappel quotidien
