# M6 — Contenu personnel : design

Complète la spec principale (§ 9, § 10, § 15). Validé avec l'utilisateur le 2026-12-01.

## Constat sur les sources

- `sources/anki/Tous les paquets.txt` : ~45 000 notes, **aucune en français** (anglais ou allemand). Le paquet le plus utile est « Essential Spanish Vocabulary Top 5000 » : mot espagnol avec nature et genre (`(nf)`, `(nm)`, `(v)`, `(adj)`…), traduction anglaise, rang de fréquence (champ 8).
- Les deux PDF sont des livres pour francophones : ils ne servent qu'à repérer le vocabulaire prioritaire.

## Décisions

- **Volume** : ~1 000 mots nouveaux, les plus fréquents du Top 5000 absents du socle (environ le top 1 600).
- **Placement mixte** : jusqu'à ~10 mots par étape quand le thème colle (ils reçoivent phrase à trous **et** phrase complète, comme le socle) ; le reste dans l'étape spéciale `carnet` (« Mon carnet »).
- **Traductions françaises** rédigées pendant la curation ; phrases d'exemple originales ; rien n'est copié des livres.

## 1. Scripts (`scripts/`, exécutés avec Node 24, qui lit le TypeScript directement)

- `import-anki.ts` : lit l'export texte (en-têtes `#separator`, `#guid column`…), garde le Top 5000, retire HTML, `&nbsp;` et `[sound:…]`, sépare mot et nature (`duda (nf)` → `duda`, `nf`), écarte les mots déjà présents dans `src/content/` (comparaison sans article ni accents, minuscules) et les outils grammaticaux (articles, prépositions, conjonctions, pronoms), trie par rang, écrit `sources/out/candidats.json` (`{ guid, es, pos, gender?, en, rank, inPdf }`).
- `extract-pdf.ts` : extrait le texte des PDF avec `pdftotext` (fourni par Git pour Windows ; message clair s'il manque, pas de nouvelle dépendance), en tire l'ensemble des mots espagnols normalisés, écrit `sources/out/pdf-mots.json` ; `import-anki.ts` s'en sert pour le champ `inPdf` (priorité à rang égal par tranche).
- La logique de parsing vit dans `scripts/lib/` en fonctions pures testées sur un extrait fictif.

## 2. Curation

Par lots d'environ 100 candidats. Pour chaque mot : `fr`, `accept`, `gender` et article dans `es` pour les noms, `level` A1/A2, `tags` (thèmes de rafale existants si possible), au moins une phrase à trous originale. Identifiant stable `anki:<guid>`, `source: 'anki'`.
Les mots classés dans une étape reçoivent aussi une phrase complète. Le reste va dans `src/content/items/carnet.json`. Un fichier de relecture lisible (espagnol / français / phrase) est produit pour l'utilisateur.

## 3. Moteur

- Étape `carnet` (`CARNET_ID` dans `src/content/carnet.ts`), **hors de `stages.json`** : absente de la carte, du voyage (`journeyOf`), du test de positionnement et de la jauge sans rien changer à ces modules.
- Ouverture : les items A1 du carnet sont toujours ouverts ; les A2 s'ouvrent quand l'étape 6 (Santiago, la première où l'A2 apparaît en nombre) est débloquée.
- Les mots de l'utilisateur sont toujours ouverts, quel que soit leur niveau : il les a ajoutés pour les apprendre.
- Composeur : au plus un tiers des nouveautés d'une session viennent du carnet **tant que le voyage a des nouveautés** ; ensuite (étape en attente de sa scène, voyage terminé) le carnet prend le relais, pour que l'apprentissage continue. Ordre : mots de l'utilisateur (plus récents d'abord), puis mots importés dans l'ordre du fichier (fréquence).
- Une session reprise retire les mots supprimés ou mis de côté pendant la pause.
- Mots mis de côté : ni nouveautés, ni révisions, ni défis.
- Les items de l'utilisateur sont fusionnés au contenu au démarrage et à chaque modification.

## 4. Stockage

Dexie version 6 : `userItems` (clé `id`, `user:<uuid>`, `UserItem` de la spec § 9) et `hiddenItems` (clé `itemId`, `hiddenAt`). Sauvegarde JSON : les deux tables sont ajoutées ; comme pour M5, la version de schéma reste 1 et une liste absente vaut une liste vide (anciennes sauvegardes lisibles).

## 5. Écran « Mon carnet »

Accès depuis l'accueil. Liste de tous les items du carnet (importés et ajoutés), recherche espagnol/français sans accents, filtre par état : nouveau, en cours, acquis, mis de côté.
- **Ajouter** : espagnol, français (obligatoires), thème facultatif choisi parmi ceux des rafales, phrase d'exemple facultative. Pas de champ niveau : le mot est toujours ouvert et le carnet ne compte pas dans la jauge (A2 enregistré par défaut). Le genre est déduit de l'article défini ; avec un article indéfini, la forme nue est acceptée. Si la phrase contient le mot, elle devient une phrase à trous (palier 2) ; sinon le mot reste au palier 1.
- **Modifier / supprimer** ses propres mots ; la suppression efface aussi la progression, après confirmation.
- **Mettre de côté / reprendre** un mot importé.

## 6. Tests

Parsing Anki et PDF sur extraits fictifs ; validation de `carnet.json` (pas de doublon avec le socle, une phrase à trous par mot, ids `anki:`) ; moteur (quota d'un tiers, ouverture A2, mots mis de côté exclus, mots utilisateur proposés) ; stockage v6 et sauvegarde ; interface (ajout, modification, suppression, mise de côté, recherche).
