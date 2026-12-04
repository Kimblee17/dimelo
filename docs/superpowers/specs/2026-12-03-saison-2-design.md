# Saison 2 : la nouvelle vie (B1), design

Complète la spec principale (§ 1, § 2, § 6, § 15). Validé avec l'utilisateur le 2026-12-03.

## Décisions

- **Dix étapes**, comme la saison 1 : environ 40 items, une scène et une mission IA par étape.
- **Fil narratif « s'installer en Espagne »** : après le voyage de la saison 1, on revient vivre en Espagne (logement, voisins, travail, souvenirs, projets, avis, souhaits).
- **Suite linéaire du voyage** : les étapes 11 à 20 s'ajoutent à `stages.json` à la suite de Málaga. Le déverrouillage linéaire existant ouvre donc la saison 2 quand la scène de Málaga est réussie ou que Málaga est validée par le test. On écarte l'option de deux voyages séparés avec un sélecteur de saison : elle coûte plus cher et n'apporte rien tant qu'il n'y a pas de saison 3.
- **Test de positionnement limité à la saison 1** : il ne propose ni ne valide aucune étape de la saison 2.
- **Pas de nouveau type d'exercice** : les exercices existants (mot, phrase à trous, traduction de phrase, situation, scène) suffisent. Quatre temps rejoignent les cartes de conjugaison. L'opposition imparfait/indefinido se travaille par les phrases à trous et les situations.
- **Une mission IA par étape**, au niveau B1.

## 1. Les étapes

| # | id | Étape | Thème | Grammaire mise en avant | Temps débloqué |
|---|---|---|---|---|---|
| 11 | `zaragoza` | Zaragoza, buscar piso | Logement, pièces, meubles, comparer des appartements | Comparatifs et superlatifs ; pronoms COD (lo, la, los, las) | — |
| 12 | `cordoba` | Córdoba, los vecinos | Voisinage, petits services, problèmes dans l'immeuble | Pronoms COI, doubles pronoms (se lo, me lo) | — |
| 13 | `oviedo` | Oviedo, cuando era niño | Enfance, souvenirs, habitudes passées | Imparfait (réguliers ; ser, ir, ver) | `imperfecto` |
| 14 | `cadiz` | Cádiz, una anécdota | Raconter une histoire, un imprévu | Imparfait face à l'indefinido (cadre ou action) | — |
| 15 | `valladolid` | Valladolid, en la oficina | Travail, collègues, consignes, courriels | Impératif affirmatif (tú, usted), avec pronoms (dímelo) | — |
| 16 | `pamplona` | Pamplona, fiestas y planes | Fêtes, projets, prévisions | Futur simple | `futuro` |
| 17 | `donostia` | San Sebastián, opiniones | Actualité, culture, débats | Donner son avis : creo que, me parece que, estoy de acuerdo, en mi opinión | — |
| 18 | `palma` | Palma, si pudiera… | Envies, politesse, hypothèses simples | Conditionnel (me gustaría, podría, yo que tú…) | `condicional` |
| 19 | `santander` | Santander, consejos | Santé, bien-être, conseils | Subjonctif présent après es importante que, te recomiendo que, quiero que | `subjuntivo` |
| 20 | `tenerife` | Tenerife, mi nueva vida | Bilan, sentiments, souhaits | Subjonctif après espero que, ojalá, cuando + subjonctif (cuando tenga tiempo) ; révision du récit | — |

- Les villes de la saison 2 ne reprennent aucune ville de la saison 1. San Sebastián a l'id `donostia` pour éviter la confusion avec `santiago`.
- Les items de la saison 2 ont le niveau `B1` ; leurs phrases à traduire ont 14 mots au plus (10 à partir de l'étape 5 en saison 1). Les scènes ont 6 répliques et demandent des phrases plus longues que la saison 1. Les règles de réussite ne changent pas (au plus une réplique ratée).
- Les tags de thème nouveaux (`logement`, `voisins`, `enfance`, `recit-passe`, `bureau`, `fetes`, `opinion`, `souhaits`, `sante-conseils`, `sentiments`…) reçoivent un nom dans `THEME_LABELS` pour la rafale.

## 2. Modèle de données

- **`Stage`** gagne `season: 1 | 2`. Les étapes 1 à 10 passent à `season: 1`, les étapes 11 à 20 à `season: 2`. La validation vérifie que les ordres se suivent et que la saison ne redescend jamais.
- **`Level`** devient `'A1' | 'A2' | 'B1'`.
- **`Tense`** devient `'presente' | 'perfecto' | 'indefinido' | 'imperfecto' | 'futuro' | 'condicional' | 'subjuntivo'` (subjonctif présent). `TENSES` suit cet ordre, qui est aussi celui du tri des cartes de conjugaison.
- **`verbs.json`** : chacun des 60 verbes reçoit les quatre nouveaux temps, et la validation exige six formes pour chacun des sept temps. Les formes sont calculées par `scripts/add-tenses.ts` (qui ne remplace jamais un temps déjà présent), puis relues. On ajoute deux verbes B1 par étape de la saison 2 (Zaragoza : alquilar, mudarse ; Córdoba : prestar, devolver ; les suivants se choisissent avec leur étape, par exemple recordar, soler, enfadarse, celebrar, opinar, preocuparse, sentirse, cuidar, conseguir, echar de menos). Les verbes pronominaux s'écrivent avec le pronom à chaque forme (me mudo), comme `levantarse` en saison 1. Décision de M9 : un verbe défectif (soler, sans futur ni conditionnel courants) n'entre pas dans `verbs.json` ; il se travaille comme expression (« solía + infinitif » à Oviedo). Une locution (« echar de menos ») se conjugue sur son premier mot.
- **Niveau des cartes de conjugaison** : une carte d'un temps de la saison 2 est de niveau B1, même pour un verbe A1 (`verb:ser:imperfecto`). Sans cela, les 240 nouvelles cartes feraient chuter les jauges A1 et A2.
- **Verbe B1 et mot importé** : beaucoup de verbes B1 existent déjà comme mots importés (carnet ou étapes de la saison 1). Le verbe peut partager son infinitif avec un mot importé : la carte de vocabulaire garde sa progression, les cartes de conjugaison s'y ajoutent.
- **`TENSE_STAGE`** : imperfecto → `oviedo`, futuro → `pamplona`, condicional → `palma`, subjuntivo → `santander`. Un verbe de la saison 1 n'est demandé à un nouveau temps qu'une fois l'étape de ce temps débloquée (règle existante du § 5.7).
- **Pas de migration Dexie** : la progression est indexée par l'id d'étape et d'item. Les nouveaux items de verbes (`verb:ser:imperfecto`…) naissent comme les autres à leur première rencontre.

## 3. Moteur et interface

- **Voyage** (`journey`) : aucune règle ne change. L'étape 11 se déverrouille par la scène de Málaga ou sa validation par le test, comme n'importe quelle étape suivante.
- **Carte** : deux sections titrées, « Saison 1 : le voyage » et « Saison 2 : la nouvelle vie ». Tant que Málaga n'est pas réussie, la section de la saison 2 montre son titre et une phrase (« S'ouvre quand tu as réussi Málaga »), sans la liste des étapes verrouillées. Elle se déplie dès que Málaga est réussie, même si Zaragoza n'a pas encore de contenu.
- **Accueil** : un message court annonce la saison 2 tant que l'étape 11 est débloquée et qu'aucun de ses items n'a encore été vu. Comme `placementOffered`, c'est un état calculé, sans rien de plus en base.
- **Jauge de niveau** : `LEVEL_STAGES` gagne `B1: [11, 20]`. L'accueil n'affiche B1 qu'une fois l'étape 11 débloquée, pour ne pas décourager pendant la saison 1.
- **Test de positionnement** : `placementPlan` ne prend que les étapes de `season: 1`.
- **Défis** : rafale, conjugaison et scène express incluent la saison 2 sans changement de règles, puisque leurs conditions d'accès portent sur les acquis.
- **Mode IA** : les prompts (`ai/prompts.ts`) reçoivent le niveau de l'étape. Une mission de la saison 2 annonce un apprenant de niveau B1, avec des répliques plus longues et l'usage des temps de l'étape. Les prompts de correction fine utilisent le niveau de l'item jugé. Le module reste pur.

## 4. Contenu

- Même pipeline que les étapes 3 à 10 : écrire le JSON de l'étape, ses tests de contenu, relire l'espagnol (espagnol d'Espagne, vouvoiement par usted quand la situation l'exige) par un sous-agent fort. Aucune phrase copiée des livres de `sources/`.
- Chaque étape garde la répartition de la saison 1 : mots et expressions, phrases à trous (`cloze`), traductions de phrases, situations. La grammaire de l'étape est présente dans au moins la moitié des phrases à trous et des situations.
- Les missions de la saison 2 suivent le format de M7 (2 ou 3 sous-objectifs). Leurs sous-objectifs appellent la grammaire de l'étape (par exemple à Oviedo : « Raconter ce que tu faisais le dimanche quand tu étais petit »).

## 5. Tests

- Validation : saisons ordonnées, sept temps par verbe, niveaux autorisés, chaque étape de la saison 2 a une scène et une mission.
- `progression/tenses` : déblocage des quatre nouveaux temps à leur étape.
- `progression/level` : jauge B1.
- `placement` : aucune étape de la saison 2 dans le plan.
- Interface : la carte affiche les deux sections, et la saison 2 reste repliée tant que Málaga n'est pas réussie.
- Prompts : le niveau B1 apparaît pour une mission de la saison 2.

## 6. Livraison

- **M8, moteur et premières étapes** : `season`, `B1`, les quatre temps sur les 60 verbes, `TENSE_STAGE`, carte en deux sections, annonce de la saison 2, jauge B1, test limité à la saison 1, niveau dans les prompts, étapes 11 et 12 complètes (items, scène, mission, verbes et thèmes associés). Les étapes 13 à 20 sont déclarées dans `stages.json` sans contenu : elles s'affichent « Bientôt », comme le prévoit le § 6.
- **M9, contenu** : étapes 13 à 20 avec leurs verbes, scènes, missions et thèmes. Contenu seul, livrable par lots de deux étapes.
- Chaque livraison suit la méthode habituelle (prototype, plan, sous-agents, revue, vérification en taille téléphone) et ne part en ligne qu'après un « oui » explicite de l'utilisateur, puis sa vérification sur Android.
