# Journal des évolutions

Évolutions réalisées, de la plus récente à la plus ancienne. Une entrée par commit, ajoutée **en tête** (sous ce résumé).
Les entrées plus anciennes sont archivées dans `docs/journal/` ; ne les lire qu'en cas de besoin.

## Résumé par jalon

| Jalon | Contenu | État | Détail |
|---|---|---|---|
| M1 | Socle jouable : Vite/React/TS/PWA, Madrid, checker, FSRS, paliers 1-2, GitHub Pages | ✅ 2026-11-29 | `docs/journal/2026-11-m1-a-m5c.md` |
| M2 | Adaptatif complet : paliers 3-4, composeur, rampe, bilan, série, sauvegarde JSON | ✅ 2026-11-29 | idem |
| M3 | Voix es-ES (reconnaissance, synthèse, réglages) | ✅ 2026-11-29 | idem |
| M4 | Conjugaison, phrases, situations, mots-clés | ✅ 2026-11-30 | idem |
| M5a/b/c | Voyage (10 étapes, scènes), défis (Rafale, Conjugaison, Scène express), positionnement et jauge A1/A2 | ✅ 2026-11-30 | idem |
| Étapes 3-10 | Contenu de Valencia à Málaga (60 verbes en tout) | ✅ 2026-12-01 | ci-dessous |
| M6 | Contenu personnel : import Anki/PDF, 959 mots importés, « Mon carnet », ajout manuel | ✅ 2026-12-01 | ci-dessous |
| M7 | Mode IA : clé et dépense, conversations à mission, correction fine, retour vers le SRS | ✅ 2026-12-03 | ci-dessous |
| M8 | Saison 2 : saisons, B1, 4 nouveaux temps, carte en deux saisons, Zaragoza et Córdoba | ✅ 2026-12-04 | ci-dessous |
| M9 | Contenu des étapes 13 à 20 (Oviedo à Tenerife), générateur de conjugaisons fiabilisé | ✅ 2026-12-04 | ci-dessous |
| M10 | Redesign : charte cal / azafrán / rojo, Nunito, onglets, retour Android, carte de l'Espagne avec loupe, bilan en deux temps | ✅ 2026-12-05 | ci-dessous |

Chaque jalon a été mis en ligne puis vérifié par l'utilisateur sur Chrome Android. 565 tests au vert au dernier commit.

---

## 2026-12-05 — M10 vérifié sur Android

- Mis en ligne le 2026-12-05 (déploiement GitHub Pages réussi) et vérifié par l'utilisateur sur Chrome Android : tout fonctionne (bouton retour, clavier, vibration, police hors ligne, carte et loupe, progression conservée).

## 2026-12-04 — Fusion de M10 (redesign)

- **Revue du prototype** par un modèle fort : 0 critique, 5 importantes, 10 mineures. Corrigées : retour d'Android qui laissait une entrée d'historique en trop (bilan, formulaire du carnet), profondeur d'historique perdue au rechargement (désormais dans `history.state`), annonce masquée qui revenait au changement d'onglet (état remonté dans `App`), deux surfaces rojo sur Voyage, croix de la scène alignée sur le retour, marge de zone sûre en bas, « 1 mot », texte de la loupe ≥ 12,5 px, CSS en double, action « Voir le voyage » sur l'annonce de la saison 2.
- **Loupe réduite** (décision de l'utilisateur) : rayon 42 au lieu de 58, zoom 2 au lieu de 2,6 ; villes réussies cachées sous la loupe : 22 → 11 sur tout le voyage. Le nom de la ville passe sous l'anneau (au-dessus près du bas du cadre), sur une étiquette rojo ; toucher ce nom lance l'étape.
- Fusion `--no-ff` de `proto-m10` ; 565 tests, typage et build au vert. Dette relevée : `docs/dette-technique.md`, section M10.

## 2026-12-04 — Prototype et plan du redesign (M10)

- **Spec relue et validée par l'utilisateur**, puis mise à jour avec les écarts du prototype : libellés « Commencer / Reprendre la session » gardés, bouton d'ajout du carnet en haut, carte de session qui peut déborder d'environ 45 px en 360 × 640 quand l'offre du test s'affiche (premier lancement seulement), projection maison avec `d3-geo` (`d3-composite-projections` ne se charge pas sous Node 24), annonce et fiche gardées dans leur écran.
- **Prototype complet** sur la branche locale `proto-m10` (worktree du scratchpad, commit `73b670b`) : charte et Nunito, icônes Tabler, onglets, retour d'Android relié à l'historique (couches et intercepteur), carte de l'Espagne avec loupe, Aujourd'hui, Voyage, bilan en deux temps, vibration. 547 tests (dont contraste des 14 paires de la charte), typage et build sous `/dimelo/` au vert ; police en précache ; bundle +26 Ko. Vérifié dans le navigateur intégré en 360 × 640 et 375 × 812.
- **Plan** (`docs/superpowers/plans/2026-12-04-m10-redesign.md`) : revue du prototype par un modèle fort, vague de correctifs, fusion `--no-ff`, vérification et mise en ligne sur accord.

## 2026-12-04 — Design du redesign (M10)

- **Analyse** de l'interface en taille téléphone : bouton de session sous la ligne de flottaison, encarts empilés, navigation incohérente, retour Android qui ferme l'app, session sans compteur ni actions en bas, bilan sans sentiment d'avancée, carte en liste de fiches, deux polices.
- **Design validé** (`docs/superpowers/specs/2026-12-04-redesign-design.md`) : écran « Aujourd'hui » centré sur la session du jour, onglets Aujourd'hui · Voyage · Carnet, roue crantée pour les réglages, bouton retour qui remonte d'un écran, session avec actions et correction en bas, bilan en deux temps, carte de l'Espagne (Canaries en encadré) avec une loupe sur l'étape en cours qui la lance, Nunito partout, couleurs cal / azafrán / rojo en 60/30/10 (contrastes vérifiés).
- Aucun code modifié.

## 2026-12-04 — Une place sur trois pour les conjugaisons des étapes passées

- **Session** : nouvelle fonction pure `orderNewItems` (`session/fresh.ts`), utilisée par le moteur. L'étape en cours reste prioritaire, mais les conjugaisons des étapes passées (celles qu'ouvre un nouveau temps) prennent une place sur trois, par temps puis dans l'ordre du voyage ; le carnet garde la sienne. Vaut aussi pour la saison 1 (passé composé à Salamanca, indefinido à Málaga).
- **Effet simulé** (6 nouveautés par session, étape suivante dès la scène disponible) : environ 40 conjugaisons arrivent par étape et il en reste une cinquantaine après Tenerife, au lieu de 312 ; en contrepartie, une étape demande environ 1,7 fois plus de sessions (Oviedo : 19 au lieu de 10).
- 4 tests (510 en tout), typage et build au vert.

---

## 2026-12-04 — Mesure des conjugaisons B1 après Oviedo

- Simulation (test jetable, non commité) de la file des nouveautés avec le vrai contenu, en supposant les étapes 1 à 12 faites.
- Oviedo ouvre 51 items à elle (dont 8 conjugaisons de ses 2 verbes) et 64 cartes d'imparfait de verbes d'étapes passées. Celles-ci passent après les items de l'étape en cours : à 6 nouveautés par session, première carte à la 13e session, puis 4 par session.
- En simulant un passage d'étape dès que la scène est disponible (70 % des items au palier 2), elles n'arrivent presque jamais : environ 300 cartes B1 restent à introduire après Tenerife, quel que soit le quota (3, 6 ou 8).
- Conclusion : pas d'afflux, mais une famine. Décision à prendre (`A_FAIRE.md`). Aucun code modifié.

---

## 2026-12-04 — Reste de la dette de M8-M9

- **Moteur** : `tenseOfStage` range les temps par étape d'introduction, sans dépendre de l'ordre des clés de `TENSE_STAGE`.
- **Interface** : test qui vérifie qu'à Málaga, pendant la saison 1, l'accueil n'affiche ni l'annonce de la saison 2 ni la jauge B1. Contrôlé en forçant leur affichage : le test échoue.
- **Sauvegarde** : test d'un mot du carnet de niveau B1 qui passe par le fichier JSON, `parseBackup` puis l'import. La première version contournait `parseBackup` et ne détectait rien ; corrigée et contrôlée.
- **Contenu** : mots-clés de `zaragoza:mejor-que` (« mejor que » : « El otro es mejor » ne suffit plus) et de `cordoba:quejarse` (« hablarles », « hablarlo ») ; enviar et reunirse marqués irréguliers (envío, me reúno) ; « hacer puente » précisé en français.
- **Doublons import/étapes** : déjà couverts dans les deux sens (`merge-curated` et `carnet.test.ts`), point retiré de la dette.
- Reste ouvert : observer à l'usage les cartes de conjugaison B1 après Oviedo ; mots-clés à verbe nu insensibles à la négation (accepté).
- 506 tests, typage et build au vert.

---

## 2026-12-04 — Dette de M8-M9 vérifiée sur Android

- Mise en ligne réussie (GitHub Pages) et vérifiée par l’utilisateur sur Chrome Android : la carte s’ouvre bien sur l’étape en cours.

---

## 2026-12-04 — Dette de M8-M9 : test du rappel direct B1, carte, npm audit

- **Moteur** : test qui valide le test de positionnement, réussit Zaragoza et Córdoba (Oviedo ouvre l'imparfait), puis vérifie que les conjugaisons à l'imparfait des étapes validées arrivent par la découverte, jamais en rappel direct. Contrôlé en retirant l'exclusion de `src/session/direct.ts` : le test échoue.
- **Carte** : elle s'ouvre centrée sur l'étape en cours (sauf à Madrid, déjà en haut) ; deux tests d'interface. Vérifié dans le navigateur intégré en taille téléphone, étape 17.
- **npm audit** : les 4 vulnérabilités modérées (`glob` 11 et `minimatch` 10 sous `workbox-build`) sont réglées par un `overrides` qui impose `glob` 14.0.7 à workbox-build, sans toucher à vite-plugin-pwa 2.0.0 ; `npm audit` ne signale plus rien, la build génère toujours le service worker.
- 502 tests, typage et build au vert.

---

## 2026-12-04 — M9 vérifié sur Android

- M9 mis en ligne (déploiement GitHub Pages réussi) et vérifié par l’utilisateur sur Chrome Android : tout fonctionne. La saison 2 est complète : les 20 étapes ont leur contenu.

---

## 2026-12-04 — Fusion de M9 : contenu des étapes 13 à 20

- **Générateur de conjugaisons** (dette de M8) : locutions conjuguées sur leur premier mot (« eche de menos »), o → hue (huela, olamos), gu → gü (averigüe), accent du yo retiré à nosotros (envíe, enviemos ; reúna, reunamos), verbes en -guir (consigamos) ; échec explicite sur un infinitif accentué (reír) ou une forme « yo » inattendue ; un test redonne exactement les formes relues des 80 verbes. « soler », défectif, n'est pas un verbe conjugué : il devient l'expression « solía + infinitif ».
- **Contenu** : Oviedo (imparfait), Cádiz (imparfait et indefinido), Valladolid (impératif et enclitiques), Pamplona (futur), San Sebastián (donner son avis), Palma (conditionnel), Santander et Tenerife (subjonctif) : 359 items B1 (43 à 46 par étape, presque tous avec une situation), 8 scènes de 6 répliques, 8 missions, 16 verbes (recordar, crecer, contar, caerse, enviar, reunirse, celebrar, organizar, opinar, creer, deber, cambiar, cuidarse, sentirse, echar de menos, conseguir), 22 thèmes de rafale.
- Écrit par sous-agents (deux étapes chacun) avec un contrôle commun ; une trentaine de mots qui doublaient le carnet importé ou une autre étape ont été retirés puis remplacés ; nouveau test : aucun mot de la saison 2 ne double un autre mot du socle.
- Relecture de l'espagnol par deux sous-agents : aucune faute de langue, une erreur de fait corrigée (les gigantes de Pampelune sortent le matin), mots-clés élargis ou resserrés (groupes « no » ou « sin » seuls retirés), « me pondré » réécrit avec ponerse.
- Vérifié dans le navigateur intégré en taille téléphone : carte des 20 étapes sans « Bientôt », nouveautés de San Sebastián en session. 500 tests, typage et build au vert.

---

## 2026-12-04 — M8 vérifié sur Android

- M8 mis en ligne (déploiement GitHub Pages réussi) et vérifié par l’utilisateur sur Chrome Android : progression conservée, carte en deux saisons, accueil sans annonce ni jauge B1 pendant la saison 1. Prochaine étape : M9 (contenu des étapes 13 à 20).

---

## 2026-12-03 — Fusion de M8 : saison 2, moteur et premières étapes

- **Moteur** : champ `season` sur les étapes, niveau B1, 4 nouveaux temps (imparfait, futur, conditionnel, subjonctif présent) sur les 64 verbes, débloqués à Oviedo, Pamplona, Palma et Santander ; cartes de ces temps de niveau B1 et jamais en rappel direct après le test (`src/session/direct.ts`) ; test de positionnement limité à la saison 1 ; prompts de l'IA selon le niveau de l'étape ou de l'item.
- **Interface** : carte en deux saisons (la saison 2 se déplie quand Málaga est réussie), annonce « Saison 2 : la nouvelle vie » et jauge B1 sur l'accueil.
- **Contenu** : étapes 11 à 20 déclarées ; Zaragoza (51 items, comparatifs et COD) et Córdoba (45 items, COI et doubles pronoms) avec scènes, missions et verbes alquilar, mudarse, prestar, devolver. Générateur `scripts/add-tenses.ts` (changements de radical détectés depuis la forme « yo »).
- Revues par sous-agents : contenu de chaque étape (mots-clés élargis là où ils refusaient des réponses naturelles), relecture de l'espagnol, revue du code (2 remarques importantes corrigées : rappel direct des cartes B1, test devenu vide), revue finale (prêt à fusionner, 5 remarques mineures en dette, section M8). 494 tests au vert.

---

## 2026-12-03 — Plan de M8 et prototype

- Prototype complet du moteur de la saison 2 sur la branche locale `m8-proto` (worktree du scratchpad) : saisons, niveau B1, 4 nouveaux temps sur les 60 verbes (générateur `scripts/add-tenses.ts`), étapes 11 à 20 déclarées, carte en deux saisons, annonce et jauge B1 sur l'accueil, test de positionnement limité à la saison 1, prompts de l'IA selon le niveau, scènes, missions et verbes de Zaragoza et Córdoba. 490 tests, typage et build au vert.
- Constats reportés dans la spec : les cartes des nouveaux temps sont de niveau B1 (sinon les jauges A1/A2 chuteraient) ; beaucoup de verbes B1 existent déjà comme mots importés, un verbe B1 peut donc partager son infinitif avec un mot importé ; la carte déplie la saison 2 dès que Málaga est réussie.
- Plan `docs/superpowers/plans/2026-12-03-m8-saison-2-moteur.md` : contenu des deux étapes, relecture de l'espagnol, revue du code, correctifs, fusion, vérification.

---

## 2026-12-03 — Design de la saison 2 (B1)

- Spec `docs/superpowers/specs/2026-12-03-saison-2-design.md`, validée avec l'utilisateur : 10 étapes « s'installer en Espagne » (Zaragoza à Tenerife) à la suite du voyage, ouvertes après Málaga ; quatre temps ajoutés (imparfait, futur, conditionnel, subjonctif présent) ; niveau B1 ; test de positionnement limité à la saison 1 ; une mission IA par étape. Livraison en M8 (moteur et étapes 11-12) puis M9 (étapes 13-20).

---

## 2026-12-03 — M7 vérifié sur Android

- M7 mis en ligne (déploiement GitHub Pages réussi) et vérifié par l’utilisateur sur Chrome Android avec sa vraie clé : test de la clé, conversations, correction fine et dépense fonctionnent. M7 est terminé : tous les jalons de la v1 sont livrés.

---

## 2026-12-03 — Fusion de M7 : mode IA

- **Réglages « Mode IA »** : clé API Anthropic (table `secrets`, Dexie v7, hors sauvegarde, jamais affichée en entier), test de la clé avec détail de l’erreur de l’API, modèle Opus 5.5 (par défaut) ou Haiku 5.5, dépense estimée avec remise à zéro ; toutes les écritures de réglages passent par une file.
- **Conversations à mission** : 10 missions relues (une par étape), bouton « Parler avec … » sur la carte des étapes visitées, sous-objectifs cochés, 10 répliques au plus, « Terminer » toujours possible (annule la requête en cours), « Passer le bilan », bilan (mots bien employés, à revoir, corrections), révisions FSRS Good/Again, mission réussie marquée sur la carte.
- **Correction fine** : les réponses incertaines sont jugées par l’IA (réponses acceptées et mots-clés transmis), requête annulée au-delà de 12 s ou en quittant la carte, repli sur le jugement manuel.
- **Technique** : `src/ai/` (SDK `@anthropic-ai/sdk` 1.9.0 chargé à la première requête, sorties structurées, repli serveur sur Opus, erreurs converties : crédit épuisé, clé refusée, hors ligne…), module pur `src/mission/`, fausse IA en développement (`?ia=fausse`), absente de la build.
- Revue du code (18 remarques, 14 corrigées, le reste dans `docs/dette-technique.md`, section M7) et relecture de l’espagnol par sous-agents. 478 tests au vert.

---

## 2026-12-01 — Plan de M7 et prototype

- Prototype complet sur la branche locale `m7-proto` (458 tests, typage et build au vert) : 10 missions de conversation, Dexie en version 7 (table `secrets` hors sauvegarde), réglages « Mode IA » (clé, test, modèle Opus 5.5 ou Haiku 5.5, dépense estimée), module pur `mission/`, couche `ai/` (SDK `@anthropic-ai/sdk` 1.9.0 chargé à la demande, sorties structurées, fausse IA), écran de conversation, correction fine des réponses incertaines.
- Vérifié dans le navigateur intégré en taille téléphone avec la fausse IA ; deux bugs corrigés au passage (écran blanc dû à `scrollIntoView` dans un effet, clavier qui se fermait à chaque réplique).
- Plan : `docs/superpowers/plans/2026-12-01-m7-mode-ia.md` (revue du code, relecture de l'espagnol, correctifs, fusion, vérification, essai réel sur Android).

---

## 2026-12-01 — Design de M7 (mode IA)

- `docs/superpowers/specs/2026-12-01-m7-mode-ia-design.md`, validé avec l'utilisateur : clé Anthropic saisie dans les réglages (table `secrets`, hors sauvegarde), Opus 5.5 par défaut ou Haiku 5.5, dépense estimée ; conversation à mission (une mission écrite par étape, 2 ou 3 sous-objectifs, 10 échanges au plus, bilan et retour vers le SRS) ; correction fine automatique des réponses incertaines avec repli local ; fausse IA pour les tests et la vérification.

---

## 2026-12-01 — M6 vérifié sur Android

- M6 mis en ligne (déploiement GitHub Pages réussi) et vérifié par l'utilisateur sur Chrome Android : tout fonctionne. M6 est terminé.

---

## 2026-12-01 — Fusion de M6 : contenu personnel et « Mon carnet »

- **Scripts** (`scripts/`, Node 24) : `import-anki.ts` (4 486 candidats du Top 5000, hors mots-outils et mots du socle), `extract-pdf.ts` (liste des mots des deux PDF, aucune phrase), `merge-curated.ts` (fusion des lots curés : 10 mots au plus par étape, règles du voyage, rien n'est écrit en cas d'erreur, fichier de relecture). Fonctions pures testées dans `scripts/lib/`.
- **Contenu** : 959 mots importés (sur 1 158 candidats curés, 199 écartés), traduits en français, avec genre, niveau, thème, une phrase à trous et une phrase complète originales chacun, relus pour l'espagnol d'Espagne ; 78 dans les étapes du voyage, 881 dans `items/carnet.json`. Nouveaux thèmes : petits mots, verbes du quotidien, adjectifs, idées, maison, corps, nature, société, sentiments, parler et échanger.
- **Moteur** : étape cachée `carnet` ; au plus une nouveauté sur trois venant du carnet tant que le voyage en a ; mots A1 du carnet ouverts d'emblée, A2 à partir de Santiago ; mots de l'utilisateur toujours ouverts et prioritaires ; mots mis de côté exclus partout, y compris d'une session reprise ; jauge A1/A2 sans le carnet.
- **Stockage** : Dexie en version 6 (`userItems`, `hiddenItems`), sauvegarde compatible avec les anciennes.
- **Écran « Mon carnet »** (bouton sur l'accueil) : liste, recherche sans accents, filtres (nouveaux, en cours, acquis, de côté), ajout (phrase d'exemple → phrase à trous, genre déduit de l'article, thème parmi ceux des rafales), modification, suppression avec confirmation, mise de côté avec « Annuler ».
- Revue du code par un sous-agent : correctifs appliqués (reprise de session, genre, double tap, annulation, thèmes, fusion) ; dette dans `docs/dette-technique.md` (M6). 430 tests au vert.

---

## 2026-12-01 — Plan de M6 et prototype

- Prototype complet sur la branche locale `m6-proto` (423 tests, typage et build au vert) : scripts `import-anki.ts`, `extract-pdf.ts` et `merge-curated.ts` (Node 24, TypeScript natif), étape cachée `carnet`, moteur (mots de l'utilisateur, mise de côté, au plus une nouveauté sur trois venant du carnet, A2 à Santiago, jauge sans le carnet), Dexie v6, sauvegarde compatible, écran « Mon carnet ».
- Plan : `docs/superpowers/plans/2026-12-01-m6-contenu-personnel.md` (revue du prototype, curation de 12 lots de 96 candidats par sous-agents, fusion, relecture, vérification).
- 4 486 candidats extraits du Top 5000 (hors mots-outils et mots du socle) ; les 1 000 premiers vont jusqu'au rang ~1 270.

---

## 2026-12-01 — Design de M6 (contenu personnel)

- `docs/superpowers/specs/2026-12-01-m6-contenu-personnel-design.md`, validé avec l'utilisateur : l'export Anki n'a aucune traduction française ; on garde ~1 000 mots fréquents du Top 5000 absents du socle, traduits pendant la curation ; placement mixte (~10 mots par étape quand le thème colle, le reste dans « Mon carnet ») ; PDF lus avec `pdftotext` pour prioriser le vocabulaire seulement.
- « Mon carnet » : étape cachée hors carte, au plus un tiers des nouveautés, A2 ouvert à partir de Santiago ; écran avec liste, recherche, filtre par état, ajout manuel (phrase d'exemple facultative → phrase à trous), modification, suppression, mise de côté des mots importés. Dexie en version 6 (`userItems`, `hiddenItems`).

---

## 2026-12-01 — Fichiers de suivi allégés pour les nouvelles sessions

- `CLAUDE.md` : section « Reprendre le projet » (état, prochaine étape, commandes, carte du code, méthode de travail, pièges connus, quoi lire et ne pas lire).
- `JOURNAL.md` : résumé par jalon en tête ; entrées de M1 à M5c déplacées dans `docs/journal/2026-11-m1-a-m5c.md`.
- `A_FAIRE.md` : dette technique déplacée dans `docs/dette-technique.md` ; les sources de M6 (export Anki et deux PDF) sont déjà dans `sources/`.

---

## 2026-12-01 — Granada et Málaga vérifiées sur Android

- Contenu des étapes 9 et 10 mis en ligne (déploiement GitHub Pages réussi) et vérifié par l'utilisateur sur Chrome Android : tout fonctionne. M5 est terminé et vérifié.

---

## 2026-12-01 — Contenu des étapes 9 et 10 : Granada et Málaga, le voyage est complet

- Granada (surtout A2, loisirs et sorties) : 41 mots et expressions (loisirs, goûts avec gustar/encantar/apetecer, invitations, projets au futur proche : voy a salir, ¿qué vas a hacer?…), 28 situations ; verbes jugar, bailar, quedar, invitar, conocer, volver ; scène « Planes en Granada » (6 répliques).
- Málaga (surtout A2, raconter son voyage) : 42 mots et expressions (récit à l'indefinido : fui, estuve, hice, tuve, vi…, santé, imprévus), 24 situations ; verbes viajar, llegar, perder, olvidar, encontrar, romper ; scène « ¿Qué tal el viaje? » (6 répliques). L'indefinido s'ouvre avec cette étape.
- Les dix étapes ont maintenant leur contenu (60 verbes en tout) : M5 est terminé.
- Accueil : quand toutes les étapes sont réussies, la carte postale annonce « Voyage terminé » au lieu de « La suite du voyage arrive bientôt » (`journeyDone` dans les statistiques d'accueil).
- Nouveaux thèmes de rafale : loisirs, goûts, invitations, projets, récit, santé, imprévus.
- Tests : Granada et Málaga surtout A2, au moins 40 items et 6 verbes, réponses naturelles des scènes ; le test de positionnement demande l'indefinido pour Málaga ; carte sans étape « Bientôt » ; fin du voyage à l'accueil. 391 tests au vert.

---

## 2026-12-01 — Salamanca et Sevilla vérifiées sur Android

- Contenu des étapes 7 et 8 mis en ligne (déploiement GitHub Pages réussi) et vérifié par l'utilisateur sur Chrome Android : tout fonctionne.

---

## 2026-12-01 — Contenu des étapes 7 et 8 : Salamanca et Sevilla

- Salamanca (surtout A2, études et travail) : 42 mots et expressions (métiers, études, raconter son parcours au passé composé : he trabajado, ya, todavía no, alguna vez…), 26 situations ; verbes trabajar, estudiar, aprender, escribir, leer, ver ; scène « Una entrevista en Salamanca » (5 répliques). Le passé composé s'ouvre avec cette étape : les conjugaisons au passé composé de tous les verbes vus arrivent alors dans les révisions.
- Sevilla (surtout A2, le marché) : 46 mots et expressions (nombres de 40 à 1 000, argent, marché, quantités, démonstratifs este/esta/estos/estas/ese/esa, « ¿a cuánto está? », « póngame »…), 23 situations ; verbes pagar, vender, abrir, cerrar, dar, valer ; scène « En el mercado de Triana » (6 répliques).
- Nouveaux thèmes de rafale : métiers, études, parcours, nombres, marché, quantités, démonstratifs.
- Tests : scènes de 6 répliques à partir de l'étape 8, Salamanca et Sevilla surtout A2, au moins 40 items et 6 verbes, réponses naturelles des scènes (« Ponme un kilo », « Eso es todo », prix en chiffres), démonstratifs non confondus ; le test de positionnement demande le passé composé pour Salamanca et Sevilla ; tests de carte, d'accueil et de positionnement adaptés à huit étapes avec du contenu. 389 tests au vert.

---

## 2026-12-01 — Bilbao et Santiago vérifiées sur Android

- Contenu des étapes 5 et 6 mis en ligne (déploiement GitHub Pages réussi) et vérifié par l'utilisateur sur Chrome Android : tout fonctionne.

---

## 2026-12-01 — Contenu des étapes 5 et 6 : Bilbao et Santiago

- Bilbao (A1, la météo et les vêtements) : 41 mots et expressions (météo, vêtements, couleurs), 20 situations ; verbes llevar, comprar, necesitar, buscar, costar, probarse ; scène « De compras en Bilbao » (5 répliques).
- Santiago (surtout A2, le quotidien) : 41 mots et expressions (jours, heures, routine), 19 situations ; verbes pronominaux levantarse, despertarse, acostarse, ducharse, vestirse, et pedir ; scène « Un día en Santiago » (5 répliques).
- Les phrases à trous acceptent désormais des réponses alternatives générées (« me lo quedo », « pronto », « luego »…).
- Nouveaux thèmes de rafale : météo, vêtements, couleurs, jours, heures, routine.
- Relecture de l'espagnol : aucune faute, verbes justes aux trois temps ; réponses naturelles ajoutées, mots-clés élargis, questions reformulées pour appeler une phrase complète.
- Tests : scènes de 5 répliques et phrases de 10 mots au plus à partir de l'étape 5, Santiago surtout A2, réponses de la relecture ; tests de carte, d'accueil et de positionnement adaptés à six étapes avec du contenu. 387 tests au vert.

---

## 2026-12-01 — Valencia et Barcelona vérifiées sur Android

- Contenu des étapes 3 et 4 mis en ligne (déploiement GitHub Pages réussi après le correctif des tests) et vérifié par l'utilisateur sur Chrome Android : tout fonctionne.

---

## 2026-12-01 — Tests d'interface : attendre que « Continuer » soit actif

- Le déploiement de Valencia et Barcelona a échoué sur un test instable : sur la machine de GitHub, plus lente, le test cliquait sur « Continuer » avant que la réponse soit notée (bouton encore désactivé). Le site en ligne n'a pas changé.
- Les tests des défis, du voyage et du positionnement attendent désormais que le bouton soit actif (`readyButton`), comme le faisait déjà le test de l'app.

---

## 2026-12-01 — Contenu des étapes 3 et 4 : Valencia et Barcelona

- Valencia (le restaurant) : 44 mots et expressions (restaurant, nourriture, boissons), chacun avec phrase à trous et phrase, 36 situations ; verbes querer, poder, preferir, comer, beber, tomar ; scène « Una paella en Valencia ».
- Barcelona (la ville) : 41 mots et expressions (lieux, transports, directions), 25 situations ; verbes ir, seguir, girar, cruzar, coger, bajar ; scène « Perdido en Barcelona ».
- Nouveaux thèmes de rafale : restaurant, nourriture, boissons, lieux, directions.
- Relecture de l'espagnol : aucune faute ; réponses naturelles ajoutées aux réponses acceptées, mots-clés élargis, paella servie à midi, détails de français corrigés.
- Tests : contenu des étapes 3 et 4, réponses naturelles de la relecture ; tests de carte, d'accueil et de positionnement adaptés à quatre étapes avec du contenu. 384 tests au vert.

