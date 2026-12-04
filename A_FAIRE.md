# Évolutions à réaliser

Feuille de route, mise à jour à chaque commit. Les éléments terminés passent dans `JOURNAL.md`.
Le détail de chaque jalon est dans `docs/superpowers/specs/2026-11-29-app-espagnol-design.md` (§ 15).
La dette technique relevée en revue est dans `docs/dette-technique.md` (à lire seulement quand on touche le module concerné).

## Prochaine étape

Tous les jalons de la v1 (M1 à M7) sont livrés et vérifiés sur Android. Saison 2 (B1) en cours : design validé (`docs/superpowers/specs/2026-12-03-saison-2-design.md`). M8 en ligne et vérifié sur Android. M9 (étapes 13 à 20) en ligne et vérifié sur Android : la saison 2 est complète. La dette de M8-M9 est traitée ; les conjugaisons des verbes déjà vus ont désormais une place sur trois parmi les nouveautés (à vérifier sur Android). Prochaine étape : **M10, redesign « un rituel en un geste »** (design `docs/superpowers/specs/2026-12-04-redesign-design.md`), revu, corrigé et fusionné sur `main` ; à mettre en ligne (sur accord) puis à vérifier sur Android.

## Redesign (M10)

- [x] Analyse UX/UI et design (onglets, roue crantée, retour Android, carte de l'Espagne avec loupe, Nunito, couleurs 60/30/10)
- [x] Relecture de la spec par l'utilisateur
- [x] Prototype dans un worktree (`proto-m10`), puis plan `docs/superpowers/plans/2026-12-04-m10-redesign.md`
- [x] Revue du prototype et vague de correctifs (loupe réduite à la demande de l'utilisateur)
- [x] Fusion sur `main`
- [ ] Vérification en taille téléphone, mise en ligne (sur accord), vérification Android (retour, clavier, vibration, police hors ligne, loupe et étiquette de ville au nord et au sud)
- [ ] Rendre visibles les villes réussies cachées sous la loupe (11 cas, voir dette M10) : piste, une liste « Toutes les étapes » visible sous la carte
- [ ] Plus tard : la durée choisie dans les réglages s'affiche en rojo (deuxième surface rouge de l'écran), à passer en azafrán

## Saison 2 (B1)

- [x] Design validé
- [x] **M8 — Moteur et premières étapes** (en ligne, vérifié sur Android le 2026-12-04) : champ `season`, niveau B1, 4 nouveaux temps sur les 60 verbes, carte en deux sections, annonce, jauge B1, test limité à la saison 1, niveau dans les prompts, étapes 11 (Zaragoza) et 12 (Córdoba)
- [x] **M9 — Contenu** (en ligne, vérifié sur Android le 2026-12-04) : générateur de conjugaisons corrigé (locutions, oler, averiguar, enviar, conseguir ; échec explicite sur reír), soler écarté des verbes, étapes 13 à 20 (359 items, 8 scènes, 8 missions, 16 verbes, 22 thèmes)
- [x] Mesurer les cartes de conjugaison B1 qui arrivent une fois Oviedo débloquée : famine, pas afflux (`docs/dette-technique.md`, section M8)
- [x] Faire arriver les conjugaisons des verbes déjà vus : une place sur trois dans la file des nouveautés (`session/fresh.ts`)
- [ ] Vérifier sur Android l'ordre des nouveautés dès Salamanca (passé composé des verbes déjà vus) ou Málaga (indefinido) : environ une nouveauté sur trois doit être une de ces conjugaisons ; observer à l'usage si le rythme des étapes reste acceptable (environ 1,7 fois plus lent en simulation à partir d'Oviedo)

## En cours

- [ ] Retirer l'`overrides` de `glob` dans `package.json` quand workbox-build dépendra lui-même d'une version corrigée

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
