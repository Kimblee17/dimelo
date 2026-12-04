# Dette technique

Points relevés lors des revues de fin de jalon, à traiter au fil de l'eau quand on touche le module concerné. Retirer un point une fois corrigé (et le noter dans `JOURNAL.md`).

## Dette technique relevée en M1

- **outillage** : pas de `.gitattributes` (avertissements CRLF sous Windows) ; vérifier la build sous sous-chemin avec PowerShell plutôt que Git Bash (MSYS réécrit `BASE_PATH`) ; la CI signale que les actions GitHub du déploiement ciblent Node 20 (obsolète, forcé en Node 24) : passer à leurs versions suivantes quand elles sortent
- **checker** : la regex de ponctuation ne couvre pas les apostrophes ni les guillemets typographiques ; les tests d'article devraient vérifier aussi `correct` et `expected`
- **srs** : borner la retrievability quand `now` < `lastReviewAt` ; tester qu'un « self-good » lent donne « Difficile »
- **ladder** : `applyRating` ne borne pas un palier supérieur à `maxLevel`
- **session** : l'alternance des types n'est pas tentée dans l'échauffement ni pour les rappels prêts ; le remplissage des items dus sous 24 h s'arrête au premier qui ne tient pas ; formulation ambiguë de l'étape 3 du § 5.3 ; contrat d'appel de `ComposeInput` non documenté (identifiants en double, NaN, durées ≤ 0)
- **storage** : helper partagé `isCorrect(outcome)` (trois copies) ; tests pour `skipped` et pour l'écrasement par `putState` ; index `[exercise+at]` (Dexie v2)
- **engine** : `answer()` sans transaction ; `homeStats` compte les items retirés du contenu ; tests manquants (≥ 10 échantillons, `mastered` > 0, item inconnu, plafond du palier)
- **ui** : role et aria-label des éléments décoratifs ; la barre de progression recule après une réinsertion ; « Quitter » est sans effet visible pendant un enregistrement très lent

## Dette technique relevée en M2

- **policy** : pas de test aux bornes exactes 0,7 / 0,8 / 0,9
- **session** (weak/compose) : filtre des items déjà choisis sur la liste « soon » non testé ; `weakTags` compterait deux fois un tag en double (utiliser `new Set(tags)`) ; la boucle des points faibles s'arrête au premier item qui ne tient pas ; une session abandonnée après une seule réponse fausse compte dans la rampe et rend la suivante allégée (envisager un minimum de réponses)
- **ladder** : pas de test rampe + allègement combinés, ni Easy/Hard avec `canClimb = false`
- **progression** : pas de test pour des jours postérieurs à aujourd'hui ni un jour de changement d'heure ; la série compte le jour de début d'une session à cheval sur minuit
- **storage** : `replaceAll` avec `settings: null` non testé ; le test de migration v1→v2 ne vérifie que `sessionLogs` (étendre à `itemStates` et `reviewLogs`) ; `SessionLogRow.targetMin` pourrait utiliser `TargetMin` ; validation de la sauvegarde superficielle (champs FSRS, `streakAtLevel`, `steps`/`index`/`mode`, dates, version entière) ; pas de test de ligne `itemStates` abîmée ; nom du fichier de sauvegarde daté en UTC ; `primary()` hors du `try` dans `openStorage` ; les sessions finies gardent leur tableau `steps` (le vider dans `finalize`)
- **engine** : `reviewSuccess`/`reviewCount` à 0 sans révision (contrat implicite avec `sessionPolicy`) ; `homeStats` écrit via `closeStaleSessions` ; `lastBackupAt` enregistré même si le téléchargement échoue ; assertion non nulle sans commentaire ; des étapes reprises dont l'item a disparu du contenu feraient planter l'écran (pas de garde ni d'error boundary)
- **ui** : « mot(s) » dans le bilan alors que les items peuvent être des phrases ; `attempt()` masque un rechargement raté ; pas de test des boutons de durée, d'« Annuler » ni de l'échec d'import ; pas d'anneau de focus sur « Importer » ni de garde contre le double appui ; échec d'enregistrement d'une découverte sans message ; « Quitter » pendant la fin de session affiche l'accueil puis le bilan ; l'ensemble des items réinsérés n'est pas conservé après reprise ; `fillBlank` ne gère ni “ ” » ni plusieurs `___` ; tests manquants (câblage de l'indice mis en avant, écrans d'échec et vides, `bootstrap`) ; la boucle de 40 étapes du test App gagnerait à attendre une condition ; région `aria-live` montée avec son contenu
- **spec** : `SessionStep` non défini au § 9

## Dette technique relevée en M3

- **checker** : nombres dictés (ou tapés dans une phrase ou une situation) convertis de 0 à 31 et par dizaines jusqu'à 100 ; au-delà (années, prix), à compléter quand le contenu en aura
- **checker** : tests manquants (cas accent, égalité article/faute)
- **srs** : médianes de temps communes au clavier et à la voix ; à séparer si l'historique montre un écart
- **speech** : sur beaucoup d'Android, la reconnaissance passe par le réseau (repli clavier hors ligne)
- **speech** : résultat vide résolu en liste vide (géré par la carte) ; pas de test du nettoyage des minuteurs ni du retrait de l'écouteur voiceschanged ; lookUp() peut remettre la voix à null
- **engine** : updateSettings accepte un undefined explicite ; défauts figés au premier enregistrement ; deux bascules rapides peuvent s'écraser (pas de file d'écriture)
- **ui** : finishRef écrit pendant le rendu ; classe mic-icon sans règle ; chemins non testés (no-mic, unavailable, listen() qui lève, transcription vide, réglages illisibles, audio coupé) ; explications des réglages non liées par aria-describedby ; boucle de découverte du test App fragile ; vérifier sur appareil que TalkBack ne se fait pas transcrire et que la lecture juste après l'écoute n'est pas coupée

## Dette technique relevée en M4

- **checker** : le seuil de 50 % des mots pour juger une phrase « incertaine » est à confirmer à l'usage
- **checker** : chevauchement de 50 % atteint par des mots-outils (articles, pronoms) ; pronom à une lettre près accepté (« vosotros tenemos ») ; en phrase, une terminaison d'une autre personne passe en faute de frappe (« Quiere una habitación ») ; formes identiques sans accents entre temps (« hablo » / « habló ») à refuser quand d'autres temps s'ouvriront (M5)
- **content** : chaînes vides acceptées dans les listes (isTextList) ; pas de contrôle de collision entre id de verbe et id d'item ; certaines phrases emploient des mots jamais vus en fiche (funciona, abierta, roja, allí)
- **session** : le composeur s'arrête au premier nouvel item trop coûteux ; pas de test du coût d'une découverte de verbe
- **ui** : indice peu utile sur les phrases et situations (premières lettres du premier mot) ; personne « yo » par défaut si une étape de conjugaison n'en a pas ; tests manquants (réponse dictée incertaine, repli d'exercice enregistré, reprise qui garde la personne)
- **voix** : au-delà de 8 s de réflexion après « Parler », repli « rien entendu » ; à observer sur Android avec les phrases

## Dette technique relevée en M5a

- **journey** : `unlockedAt` non enregistré (calculé) ; le défi du jour (M5b) devra proposer la scène disponible
- **journey** : une étape réussie dont le contenu disparaîtrait repasserait « à venir » ; un item sans phrase à trous ne peut pas atteindre le palier 2 (exiger une phrase à trous pour les items d'étape, ou compter min(2, palier maximum)) ; tests manquants (validation par le test plus loin dans la chaîne, typo/article dans une scène)
- **content** : genre non imposé par les mots-clés (fautes tolérées : « hermano » passe pour « hermana ») ; isKeywordGroups à réutiliser pour les situations ; unicité des id de scène non vérifiée ; tests de validateScene incomplets ; décompte des situations non testé
- **storage** : pas de test du passage v2 → v3 ni de replaceAll avec une progression vide ; une sauvegarde M5a importée dans une app M4 perd son voyage sans avertissement
- **engine** : finishScene non atomique (double appui protégé par l'interface) ; tests manquants (état d'une étape verrouillée exclu des compteurs, restes de Madrid après Tolède)
- **ui** : boutons « Jouer la scène » sans nom d'étape ; grammaire sans attribut lang ; tests manquants (Quitter en pleine scène, message « bientôt », ligne de progression, voix en scène)

## Dette technique relevée en M5b

- **challenges** : `leastRecentlyPlayed` compare les dates en chaînes (ISO homogène requis) ; `burstThemes` compterait deux fois un tag en double ; `themeLabel` sans test direct ; nom `close` peu parlant dans `scores.ts`
- **storage** : pas de test de migration v3 → v4
- **engine** : `saveProgress` relit les médianes à chaque étape (coût, et dérive par rapport à `plannedMs` figé) : figer les durées à la composition ; temps réel non plafonné par réponse (une carte laissée ouverte fait tout rogner) ; le bilan ne compte pas le temps du défi
- **session** : le rognage peut retirer une reprise insérée après « Je ne sais pas »
- **ui** : « Quitter » pendant la scène d'étape jouée en défi termine la session (bilan) au lieu de la mettre en pause, sans barre de progression de session ; la barre de la scène express n'est pas synchronisée avec le temps compté (écoutes ratées, jugement) et la lecture de la réplique mange le chrono ; réponse tardive de la scène express non testée en UI ; `role="status"` sur toute la carte de résultat ; `now` par défaut de `ChallengeStep` recréé à chaque rendu ; titres h1/h2 incohérents

## Dette technique relevée en M5c

- **placement** : une étape avec 1 ou 2 items restant à tester se valide à 1/1 ou 2/2 (envisager un minimum de questions) ; les expressions sont demandées en « mot » avec la limite de 12 s ; test de la personne tirée sans borne haute
- **session** : variable `_direct` inutilisée dans `expandFailedDirect` ; après un rappel direct raté, un rappel raté n'est plus réinséré
- **storage** : `id` des tests de positionnement non validé à l'import ; pas de test de migration v4 → v5
- **engine** : `tenseOfStage` dépend de l'ordre des clés de `TENSE_STAGE` ; un test refait pendant une session ouverte compte ses items connus dans cette session (et une fiche encore prévue peut faire redescendre l'item) ; `finishPlacement` sans transaction et sans contrôle que les réponses appartiennent aux questions ; tests manquants (`sceneDoneAt` conservé à la validation, étapes déjà réussies au second test, offre après une session finie)
- **tests** : regrouper les aides de test d'interface (`readyButton`, `makeEngine`, écoute factice) dans un module partagé
- **ui** : « Quitter » pendant le test perd toutes les réponses sans confirmation ; « Non merci » sans garde contre le double appui, l'accueil clignote au rechargement ; arrêt anticipé et rappels après un rappel direct raté non testés en UI ; « Refaire le test » testé seulement avec « Plus tard » ; région `aria-label="Niveau"` superflue

## Dette technique relevée en M6

- **content** : un nom féminin en « el » (`el agua`, `el alma`) ne peut pas porter `gender: 'f'` (la validation exige la/las) : il reste sans genre ; à l'ajout manuel, « el agua » est enregistré au masculin
- **storage** : `deleteUserItem` garde les `reviewLogs` du mot (sans effet, `weakTags` ignore les items inconnus, mais ils restent dans la sauvegarde) ; `parseBackup` ne vérifie des mots du carnet ni `kind`, ni `stageId`, ni la forme des phrases à trous
- **ui** : une phrase d'exemple qui ne contient pas le mot n'est pas conservée (elle disparaît à la modification) ; pas d'avertissement quand on ajoute un mot déjà présent dans l'app ; focus non géré entre la liste du carnet et le formulaire (retour en haut de la liste)

## Dette technique relevée en M7

- **engine** : `finishConversation` applique une révision FSRS seule, sans `addReview` ni changement de palier : ces révisions n'entrent ni dans les statistiques, ni dans `recentCorrectMs`, ni dans la série du jour ; un mot au palier 4 noté *Again* garde son palier ; écritures non groupées (un échec en cours de boucle laisse une partie des révisions appliquée). Choix gardé pour une conversation libre ; plus tard, un `ExerciseType` `'conversation'` dans `reviewLogs`, sans changement de palier
- **ai** : dépense estimée au tarif du modèle demandé, même quand le repli côté serveur (`fallbacks`) a servi la réponse (`usage.iterations` non lu) ; écart faible et rare, le montant est déjà présenté comme une estimation
- **ai** : une requête annulée (« Terminer », « Passer le bilan », délai de jugement) n'appelle pas `onUsage`, alors que l'API peut facturer les tokens déjà traités ; le crédit épuisé en 400 n'est reconnu que par le texte du message (« credit balance »), faute de code d'erreur dédié : à revoir si l'API en ajoute un
- **ui** : le détail technique d'une erreur de l'IA n'est affiché que dans « Tester la clé », pas dans la conversation ni la correction fine

## Dette technique relevée en M8

- ~~**scripts/tenses**~~ : réglé en M9 (locutions, oler, averiguar, accent du yo, -guir gérés ; infinitif accentué et yo inattendu refusés ; test qui redonne les formes relues des 80 verbes)
- ~~**content/validate**~~ : réglé en M9 en écartant les verbes défectifs (soler devient une expression)
- **engine** : l'exclusion des temps B1 du rappel direct (`src/session/direct.ts`) n'a qu'un test unitaire ; écrire le test moteur quand Oviedo aura du contenu (l'imparfait se débloquera)
- **engine** : `tenseOfStage` dépend de l'ordre des clés de `TENSE_STAGE` ; observer, une fois Oviedo débloquée, combien de cartes de conjugaison B1 (240 pour les verbes de la saison 1) arrivent dans les sessions
- **ui** : la carte ne fait pas défiler jusqu'à l'étape en cours (20 étapes) ; aucun test d'interface ne vérifie l'absence de la jauge B1 et de l'annonce pendant la saison 1 (le moteur, lui, est testé)
- **storage** : pas de test de sauvegarde avec un mot du carnet de niveau B1
- **contenu** : mots-clés de `zaragoza:mejor-que` (« mejor » seul laisse passer « El otro es mejor ») et de `cordoba:quejarse` (« hablarles ») ; mots-clés à verbe nu insensibles à la négation (sans gravité : la réponse n'est qu'« incertaine »)

## Dette technique relevée en M9

- **engine** : le test moteur de l'exclusion des temps B1 du rappel direct reste à écrire ; il faut simuler des réponses sur plusieurs sessions pour que les cartes d'imparfait des étapes validées apparaissent (essai abandonné : une session sans réponses ne les fait jamais venir)
- **contenu** : homonymes entre étapes, acceptés à dessein mais ambigus en es → fr : « hacer puente » (Pamplona) face à « el puente » (Barcelona) ; enviar et reunirse marqués `irregular: false` malgré l'accent du yo (envío, reúno)
- **contenu** : une trentaine de mots prévus pour les étapes 13 à 20 existaient déjà dans le carnet importé et ont été retirés ; un test interdit désormais qu'un mot de la saison 2 double un autre mot du socle, mais rien n'empêche encore un futur import (merge-curated) de doubler un mot d'étape sans le signaler à l'écriture du contenu
