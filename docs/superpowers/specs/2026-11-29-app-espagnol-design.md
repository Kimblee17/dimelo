# « Dímelo » — App d'entraînement à l'espagnol parlé — Design

- **Date** : 2026-11-29
- **Statut** : validé en brainstorming, en attente de relecture
- **Nom** : « Dímelo » (« dis-le-moi ») est un nom de travail

---

## 1. Objectif

Une web app responsive, installable sur Android (PWA), pour **produire** de l'espagnol de mémoire, et non plus seulement le reconnaître. Elle propose des sessions quotidiennes de 10 à 15 minutes, ludiques, qui s'adaptent après chaque session aux résultats obtenus.

**Profil de l'apprenant**
- Niveau A1/A2. Utilise déjà Anki et Duolingo ; la compréhension écrite n'est plus un problème.
- Problème ciblé : retrouver un mot par soi-même, vite, pour pouvoir converser.
- Grammaire connue (sans automatisme) : présent des verbes réguliers, futur proche (*voy a* + infinitif), passé composé (*he comido*), indefinido.
- À consolider en priorité : le présent irrégulier.
- Variante visée : espagnol d'Espagne (vosotros, vocabulaire et voix es-ES).
- Appareil : téléphone Android (Chrome), usage hors-ligne, sans synchronisation.

**Niveau cible**
- **v1 : un A2 solide en production.** Se présenter ; parler de sa famille, de son travail et de son quotidien ; commander, acheter, demander son chemin ; raconter simplement un événement passé (passé composé, indefinido) ; parler de ses projets (futur proche) ; tenir un échange court sans chercher chaque mot.
- **Volume** : A1 correspond à ~500 mots actifs, A2 à ~1 000 à 1 500. La v1 en couvre 400 à 500 dans le socle, plus les items Anki.
- **Rythme attendu** : ~150 à 180 nouveaux items par mois, soit le socle introduit en ~3 mois et un A2 confortable en production en 4 à 6 mois de pratique quotidienne.
- **Ensuite** : B1, avec une « saison 2 » du voyage (hors v1, § 2).
- **Limite assumée** : l'app entraîne le rappel et la construction de phrases. La fluidité en conversation réelle demande aussi de converser ; le mode IA y contribue.

**Critères de réussite**
- Au départ, la difficulté est calibrée sur l'utilisateur (test de positionnement, rampe de démarrage, § 5.4 et 5.5), puis elle augmente selon ses résultats (§ 5.7).
- Le taux de réussite par session reste proche de 85 % (§ 5.6).
- Une session tient dans la durée cible choisie (10, 12 ou 15 min, à ±2 min près).
- Chaque exercice demande de produire l'espagnol à partir du français ou d'une situation. Aucun exercice n'est un QCM.
- L'app ajuste le nombre de nouveautés, les révisions et les points faibles d'après l'historique.
- Un mot n'est « maîtrisé » que lorsqu'il est produit spontanément dans une phrase.

## 2. Périmètre

**Dans la v1**
- Sessions quotidiennes adaptatives : 6 types d'exercices et 3 défis.
- Réponse au clavier ou à la voix (reconnaissance vocale du navigateur, es-ES) ; synthèse vocale es-ES de la bonne réponse.
- Moteur de révision espacée FSRS, échelle de maîtrise en 4 paliers, composeur de session.
- Fil narratif : un voyage en Espagne en 10 étapes plus « Mon carnet », avec une scène dialoguée par étape.
- Contenu : un socle A1/A2 intégré (~400 à 500 items et ~60 verbes), plus les decks Anki et les PDF fournis par l'utilisateur, importés hors de l'app par un script, plus des ajouts manuels dans l'app.
- Mode IA optionnel (clé API personnelle) : conversation, correction fine, retour vers l'algorithme de révision.
- Export et import d'une sauvegarde JSON.
- Déploiement sur GitHub Pages.

**Hors v1** (listé dans `A_FAIRE.md`) : saison 2 du voyage pour viser le B1 (imparfait face à l'indefinido, futur simple, conditionnel, pronoms compléments, donner son avis, bases du subjonctif), synchronisation multi-appareils, XP et badges, import `.apkg` dans l'app, variantes latino-américaines, notifications push.

## 3. La session quotidienne

Durée cible réglable : 10, 12 (défaut) ou 15 min.

| Phase | Part du temps | Contenu |
|---|---|---|
| Échauffement | ~15 % | Révisions dues dont la probabilité de rappel est la plus basse |
| Cœur | ~60 % | Révisions et nouveautés mélangées, types d'exercices variés, travail ciblé sur les points faibles |
| Défi final | ~20 % (2 à 3 min) | Un défi par jour, en rotation (§ 7) |
| Bilan | 30 s | Mots réussis et ratés, temps passé, ce qui revient demain, série de jours |

**Découverte d'un nouvel item** : une fiche montre l'espagnol, le français et un exemple, et fait entendre l'audio (relu à la demande) ; l'utilisateur répète à voix haute (sans vérification). L'item est ensuite demandé en rappel **deux fois dans la même session**, avec au moins 3 autres exercices entre deux occurrences. C'est la seule fois où l'espagnol apparaît avant la production.

**Interruption** : chaque réponse est enregistrée immédiatement. « Quitter » met la session en pause : l'accueil propose de la reprendre là où elle s'est arrêtée si on revient le même jour ; sinon elle est close telle quelle. Le bilan s'affiche en fin de session.

## 4. Exercices

Tous partent du français ou d'une situation. La réponse est tapée ou dictée.

| # | Type | Palier | Exemple | Durée estimée par défaut |
|---|---|---|---|---|
| 1 | Traduction de mot | 1 | « la fourchette » → *el tenedor* | 8 s |
| 2 | Phrase à trous | 2 | « Quiero un ___ de agua » (verre) → *vaso* | 10 s |
| 3 | Conjugaison éclair | — (items verbe) | *tener*, nosotros, indefinido → *tuvimos* | 7 s |
| 4 | Traduction de phrase courte | 3 | « Hier je suis allé au marché » → *Ayer fui al mercado* | 25 s |
| 5 | Réponse en situation | 4 | Serveur : *¿Qué vas a tomar?* → réponse libre | 30 s |
| 6 | Rafale thématique | défi | Un maximum de mots du thème « cuisine » en 45 s | 45 s |

Ces durées servent à composer les sessions tant qu'il n'y a pas assez d'historique ; ensuite on utilise la médiane réelle par type (§ 5.3).

**Aides pendant un exercice**
- **Indice** : révèle la première lettre, puis les deux premières. Toute réponse obtenue avec un indice est notée au mieux *Hard*.
- **« Je ne sais pas »** : affiche la réponse avec l'audio, note *Again*, et l'item revient une fois plus loin dans la session.

### 4.1 Vérification des réponses (`checker`)

Les règles s'appliquent dans cet ordre :
1. **Normalisation** : minuscules, espaces superflus supprimés, ponctuation retirée (`¿ ¡ . , ! ? ; :`).
2. **Correspondance exacte** avec la réponse attendue ou l'une des réponses alternatives (`accept`) → résultat `exact`.
3. **Correspondance sans accents** (ni tilde, ñ ↔ n compris) → résultat `accent`. La réponse est comptée juste, l'accent manquant est signalé, la note n'est pas abaissée.
4. **Faute de frappe** : distance de Levenshtein ≤ 1 pour les mots de 5 à 8 lettres, ≤ 2 à partir de 9 lettres (calculée sur la forme sans accents) → résultat `typo`. Comptée juste mais notée au mieux *Hard*, avec la correction affichée.
5. **Article** : pour les noms, l'article est exigé (*el/la/los/las*, ou *un/una* si la consigne le demande). Article absent ou de mauvais genre, mais nom correct → résultat `article`, noté au mieux *Hard*, avec la correction affichée.
6. **Phrases (types 4 et 5)** : sans IA, on compare la phrase normalisée aux réponses acceptées (tolérance « typo » appliquée mot par mot). Pour le type 4, une phrase différente qui reprend au moins la moitié des mots d'un modèle est jugée incertaine. Pour le type 5, on vérifie les **mots-clés attendus** : une liste de groupes de synonymes, dont chaque groupe doit être présent (sans accents, fautes de frappe tolérées) ; s'il en manque, la réponse est fausse et les mots manquants sont signalés. Si la vérification est incertaine (type 4 proche du modèle, ou type 5 avec tous les mots-clés mais une phrase différente du modèle), l'app affiche la réponse donnée et le modèle et demande : « J'avais juste » (→ *Good*), « À peu près » (→ *Hard*) ou « Raté » (→ *Again*). Le temps de réponse est celui de la réponse, pas du jugement.
7. Sinon → résultat `wrong`.

**Conjugaison** : la forme seule ou précédée d'un pronom sujet est acceptée ; la forme d'une autre personne du même temps est fausse, même à une lettre près.

**Voix** : l'utilisateur touche « Parler » ; l'écoute (es-ES, `continuous = false`, 3 alternatives) s'arrête seule à la fin de la phrase ou quand il touche de nouveau le bouton. Chaque transcription passe par les mêmes règles et la meilleure est retenue (exact, puis accent, puis article ou faute, puis incertaine, puis faux ; la première à égalité) ; la transcription retenue est affichée. Une faute de type « typo » à l'oral est signalée comme une affaire de prononciation. Pour une phrase à trous, la phrase entière est acceptée en plus du mot manquant. Le temps de réponse court jusqu'à l'arrivée de la transcription. On peut passer du clavier à la voix et inversement pendant un exercice. Après chaque réponse, la bonne réponse est prononcée par la synthèse vocale es-ES, coupée avant chaque écoute ; un bouton « Écouter » la relit. Pour une phrase ou une situation, une réponse dictée jugée fausse n'est pas notée : l'app montre ce qu'elle a entendu et propose de réessayer ou de corriger au clavier (la reconnaissance s'arrête à la première pause).

## 5. Moteur adaptatif

### 5.1 Par élément : FSRS

- Bibliothèque `ts-fsrs`, rétention visée 0,90, paramètres par défaut.
- Chaque item a sa propre fiche FSRS. Pour les verbes, un item = un couple (verbe, temps), par exemple `verb:tener:presente`. La personne de chaque exercice est tirée à la composition de la session (une session reprise la retrouve), avec un poids 1 + 2 × erreurs : une conjugaison ratée ajoute une erreur à sa personne, une conjugaison réussie en retire une.
- **Note déduite automatiquement** (pas de bouton) :
  - `wrong`, « Je ne sais pas » ou « Raté » → **Again**
  - juste, mais avec indice, `typo`, `article`, « À peu près », ou un temps supérieur à 1,5 × la médiane → **Hard**
  - juste et temps inférieur à 0,6 × la médiane → **Easy**
  - autres réponses justes → **Good**
- **Médiane** : celle des 20 dernières réponses justes du même type d'exercice. Tant qu'il y en a moins de 10, on prend la durée par défaut du § 4.
- Les rafales (défis) ne mettent à jour ni FSRS ni les paliers ; seuls les records et les statistiques sont enregistrés.

### 5.2 Par compétence : les 4 paliers

| Palier | Exercice |
|---|---|
| 1 | Traduction de mot (ou d'expression) |
| 2 | Phrase à trous |
| 3 | Traduction de phrase courte |
| 4 | Réponse en situation |

- **Montée** : 2 réponses consécutives notées *Good* ou *Easy* au palier courant → palier + 1.
- **Descente** : une réponse *Again* → palier − 1 (minimum 1).
- **Plafond** : un item ne peut pas monter au-delà du dernier palier pour lequel il a du contenu (un item sans phrase reste au palier 2).
- **« Maîtrisé »** : l'item a atteint son palier maximum et sa stabilité FSRS est d'au moins 21 jours.
- Les items verbe suivent leur propre logique (conjugaison éclair, puis réemploi dans les phrases des paliers 3 et 4 des autres items).

### 5.3 Par session : le composeur

Entrées : réglages, `ItemState`, `ReviewLog`, progression du voyage, date du jour.

1. **Budget** : durée cible moins le défi (~2,5 min) et le bilan. La durée de chaque exercice est estimée par la médiane du § 5.1, ou par défaut au § 4.
2. **Révisions dues** : items dont l'échéance FSRS est passée, triés par probabilité de rappel croissante, ajoutés jusqu'à **70 % du budget** au maximum. S'il en reste, elles reprennent le temps libre à l'étape 5 ; celles qui ne rentrent toujours pas sont reportées. En cas de retard (jours manqués), la charge est ainsi lissée sur plusieurs jours.
3. **Nouveautés** (une découverte compte pour 3 exercices) :
   - pendant la rampe de démarrage (§ 5.5) : 4 au maximum ;
   - après une session à moins de 70 % de réussite : 2 (session allégée, § 5.6) ;
   - base : 6 par session ;
   - 3 si le taux de réussite des révisions des 3 dernières sessions est inférieur à 80 % ;
   - 8 s'il dépasse 90 % et qu'il ne reste aucune révision reportée ;
   - 0 si des révisions ont été reportées à l'étape 2.
   - Ordre de choix : uniquement dans les étapes débloquées, d'abord l'étape courante du voyage (d'abord les items issus d'Anki, déjà connus en reconnaissance, puis ceux du socle), puis les autres étapes débloquées dans l'ordre du voyage ; ensuite « Mon carnet ». L'étape courante est la première étape non validée (scène non réussie et pas validée par le test de positionnement). Les items non testés des étapes validées par le test sont introduits en **rappel direct** (§ 5.4).
   - Les items Anki démarrent au palier 1 comme les autres : les reconnaître ne garantit pas de savoir les produire.
4. **Points faibles** : un tag (thème ou point de grammaire, par exemple `indefinido-irregular` ou `transports`) dont le taux de réussite sur ses 30 dernières réponses est inférieur à 70 % reçoit des items supplémentaires, même non dus (les moins stables d'abord), jusqu'à 15 % du budget. Un tag n'est jugé qu'à partir de 10 réponses, et ces items ne sont ajoutés que si aucune révision due n'est reportée.
5. **Remplissage** : s'il reste du temps, on ajoute d'abord les révisions dues encore en attente, puis les items dus dans les 24 h.
6. **Ordonnancement** : échauffement d'abord, puis le cœur mélangé : jamais deux fois de suite le même type d'exercice si on peut l'éviter, et les rappels de découverte espacés d'au moins 3 exercices ; s'il n'y a pas assez d'autres exercices pour les intercaler, les rappels sont rapprochés plutôt qu'abandonnés. Le défi vient en dernier.
7. **Pendant la session** : si le temps réel dépasse l'estimation de plus de 20 %, les derniers exercices du cœur (les moins urgents) sont retirés pour préserver le défi. Le temps réel est la somme des temps de réponse, plus 8 s par découverte ; il est comparé, après chaque étape, à l'estimation des étapes déjà faites. Les dernières révisions sont alors retirées jusqu'à ce que la fin prévue du cœur retombe sous sa durée prévue à la composition ; les découvertes et leurs rappels restent. Sans défi prévu, rien n'est retiré.
8. **Défi indisponible** : si aucun défi ne remplit ses conditions (§ 7), son temps est rendu au cœur.

### 5.4 Calibrage initial : le test de positionnement

Il est proposé au premier lancement (on peut le passer) et peut être refait depuis les réglages ; il ne porte alors que sur des items pas encore introduits. La proposition est une carte de l'accueil, affichée tant que rien n'est introduit, qu'aucune session n'est terminée et qu'aucun test n'a été passé ni refusé ; un refus est journalisé comme un test vide. Quitter le test en cours n'enregistre rien.

- **Durée** : ~5 min au plus, sans chrono visible ; le temps de réponse est mesuré.
- **Contenu** : pour chaque étape dans l'ordre du voyage, 5 items tirés au hasard (exercice « traduction de mot ») et 1 conjugaison correspondant au point de grammaire de l'étape : un verbe de l'étape, au dernier temps introduit par elle ou par une étape précédente (§ 5.7), à une personne tirée au hasard. Seules les étapes qui ont du contenu sont testées ; s'il reste moins d'items à tester, l'étape a moins de questions, et une étape sans rien à tester est sautée. Chaque question se joue sur la carte d'exercice habituelle (voix comprise), sans chrono visible.
- **Arrêt anticipé** : le test s'arrête après 2 étapes consécutives à 2/6 ou moins.
- **Résultats**
  - Item juste, sans indice, en moins de 1,5 × la durée par défaut du § 4 → **déjà connu** : il entre directement au palier 2 (au palier 1 pour une conjugaison, qui n'en a qu'un), et sa fiche FSRS reçoit une première révision *Good* (prochaine échéance dans quelques jours).
  - Item faux ou lent → traité comme une nouveauté ordinaire.
  - Étape à 5/6 ou plus (en proportion des questions posées), si toutes les étapes précédentes le sont aussi ou étaient déjà réussies → **validée par le test** : débloquée, sa scène n'est pas exigée (elle reste jouable en Scène express). Une étape non jouée (test arrêté) interrompt la chaîne.
  - Les items non testés d'une étape validée sont introduits en **rappel direct** : pas de fiche de découverte, l'item est demandé tout de suite. S'il est raté, la fiche de découverte s'affiche et l'item suit le parcours normal.
- **Sans test** : on démarre à Madrid, tout en nouveautés ordinaires.

### 5.5 Rampe de démarrage

Elle s'applique aux 5 premières sessions terminées :
- 4 nouveautés au maximum par session ;
- exercices limités aux types « mot », « phrase à trous » et « conjugaison » au présent ;
- le bouton d'indice est mis en avant après 5 s sans réponse ;
- les seuils de rapidité utilisent les durées par défaut du § 4, majorées de 50 %.
- si la session précédente est sous 70 %, la session allégée (§ 5.6) s'applique aussi pendant la rampe : 2 nouveautés.

### 5.6 Viser ~85 % de réussite

C'est la zone où l'on progresse sans se décourager. Le taux de réussite d'une session est la part des réponses notées *Good* ou *Easy*, défis exclus.

- **Session à moins de 70 %** → la suivante est **allégée** :
  - 2 nouveautés ;
  - les items aux paliers 3 et 4 sont interrogés avec l'exercice du palier inférieur (la note FSRS compte, mais pas la montée de palier) ;
  - l'indice est mis en avant après 5 s.
- **Entre 70 et 90 %** → fonctionnement normal (§ 5.3).
- **Au-dessus de 90 %** → accélération des nouveautés (§ 5.3, étape 3).

### 5.7 Progression de la difficulté

La difficulté augmente sur cinq axes, toujours déclenchés par les résultats et jamais par le calendrier :

| Axe | Progression |
|---|---|
| Par mot | Les 4 paliers du § 5.2 |
| Vocabulaire | Chaque item porte un niveau `A1` ou `A2`. Les étapes 1 à 5 sont surtout A1, les étapes 6 à 10 surtout A2 |
| Grammaire | Ordre fixé par les étapes (§ 6) : présent régulier → présent irrégulier → pronominaux → passé composé → futur proche → indefinido. Une conjugaison n'est demandée que si son temps a été introduit par une étape débloquée |
| Longueur | Phrases du palier 3 : 6 mots au plus dans les étapes 1 à 4, 10 au plus ensuite. Scènes : 4 répliques (étapes 1 à 4), 5 (étapes 5 à 7), 6 (étapes 8 à 10) |
| Rapidité | Les seuils *Easy* et *Hard* suivent la médiane personnelle (§ 5.1) : ils se resserrent à mesure que l'utilisateur va plus vite |

**Jauge de niveau** (écran d'accueil, une barre par niveau sous les statistiques, avec la mention « atteint ») : « A1 : x % · A2 : y % ». x et y sont la part des items de ce niveau qui sont « maîtrisés » (§ 5.2), tous items confondus : socle, Anki et manuels classés A1 ou A2. Le niveau est atteint en production quand au moins 80 % des items du niveau sont maîtrisés et que les scènes des étapes correspondantes sont réussies : étapes 1 à 5 pour A1, 6 à 10 pour A2.

## 6. Le voyage (fil narratif)

Une carte de l'Espagne avec 10 étapes. Chaque étape a un thème, un lot d'items (~40) et une scène.

| # | Étape | Thème | Grammaire mise en avant |
|---|---|---|---|
| 1 | Madrid, la llegada | Salutations, se présenter, aéroport, hôtel | ser, estar, tener (présent) |
| 2 | Toledo, la familia | Famille, décrire une personne | Présent : irréguliers en *-go* (tengo, hago, salgo) |
| 3 | Valencia, el restaurante | Nourriture, boissons, commander, l'addition | querer, poder (diphtongue e→ie, o→ue) |
| 4 | Barcelona, la ciudad | Directions, transports, lieux | ir, seguir, girar ; impératif de politesse figé (*perdone*) |
| 5 | Bilbao, el tiempo | Météo, vêtements, couleurs | hacer (météo), llevar ; accord des adjectifs |
| 6 | Santiago, el día a día | Routine, heures, jours | Verbes pronominaux (*me levanto*), e→i (pedir) |
| 7 | Salamanca, estudios y trabajo | Métiers, études | Passé composé (*he trabajado*) |
| 8 | Sevilla, el mercado | Nombres, prix, quantités, courses | Démonstratifs ; *¿cuánto cuesta?* |
| 9 | Granada, ocio y planes | Loisirs, goûts, invitations | gustar/encantar ; futur proche |
| 10 | Málaga, ¿qué pasó? | Raconter son voyage, santé, imprévus | Indefinido (réguliers et irréguliers : fui, tuve, hice) |
| — | Mon carnet | Items Anki ou manuels sans thème reconnu | — |

- **Scène** : un dialogue de 4 à 6 répliques avec un personnage local. À chaque réplique, une consigne en français (« Commande un café au lait et demande l'addition ») ; la réponse attendue est vérifiée par mots-clés (exercice de type 5). Une scène est réussie si au plus une réplique est ratée.
- **Déverrouillage** de l'étape suivante : la scène de l'étape réussie, ou l'étape validée par le test de positionnement (§ 5.4). La scène devient disponible dès qu'au moins 70 % des items de l'étape (hors conjugaisons) sont au palier 2 ou plus ; elle est alors proposée comme défi du jour (M5b) et, en attendant, depuis l'accueil et la carte. Une scène réussie le reste. Elle se joue réplique par réplique comme une réponse en situation (mêmes vérifications, voix, jugement par l'utilisateur) et ne modifie ni FSRS ni les paliers.
- **États d'une étape** : à venir (pas encore de contenu), verrouillée, en cours, réussie. Une étape sans contenu interrompt le voyage jusqu'à l'arrivée de son contenu. L'étape en cours est la première en cours ; sinon la dernière réussie.
- L'étape 1 est ouverte d'office. Les étapes visitées restent dans les révisions.

## 7. Les défis

Un par session, en rotation : Rafale → Conjugaison → Scène express. Si une scène d'étape est disponible et pas encore réussie, elle remplace le défi du jour.

| Défi | Règle | Score |
|---|---|---|
| **Rafale** | 45 s pour citer un maximum de mots d'un thème déjà vu (tapés ou dictés, un par un) | 1 point par mot juste et non répété. Record par thème |
| **Contre-la-montre conjugaison** | 10 formes verbales parmi les verbes vus, chronométrées | 10 points par forme juste ; combo ×2 à partir de 3 justes d'affilée, ×3 à partir de 6 ; bonus de temps : 1 point par seconde gagnée sous 10 s, par forme juste. Record global |
| **Scène express** | Rejouer une scène d'une étape passée, 20 s par réplique | 10 points par réplique juste dans les 20 s, plus 1 point par seconde d'avance ; une réplique hors délai ne rapporte rien. Record par scène |

**Règles communes** : une réponse rapporte des points si elle est juste (accents, fautes de frappe et « À peu près » compris) et donnée sans indice. Les défis ne touchent ni FSRS ni les paliers. Le défi se présente avant de commencer et peut être passé (rien n'est alors enregistré). La rafale ne compte que les items de type mot ; l'article y est facultatif, les accents et fautes de frappe sont tolérés comme au § 4.1. Le contre-la-montre tire les verbes à tour de rôle, dans un ordre mélangé, avec une autre personne quand un verbe revient ; les formes se jouent sur la carte de conjugaison habituelle. La scène express se joue comme une scène d'étape, avec un compte à rebours de 20 s par réplique. Parmi plusieurs thèmes ou scènes accessibles, on choisit celui joué il y a le plus longtemps (jamais joué d'abord).

**Conditions d'accès**, pour que les défis ne portent que sur des acquis :
- Rafale : le thème a au moins 10 mots au palier 2 ou plus.
- Conjugaison : au moins 5 verbes ont été introduits, dans un temps débloqué.
- Scène express : au moins une scène a été réussie, ou une étape validée par le test.

Si le défi prévu par la rotation n'est pas accessible, on passe au suivant ; si aucun ne l'est, voir § 5.3, étape 8.

Le record personnel et la tendance sur les 7 derniers essais (en petites barres) sont affichés à la fin de chaque défi ; l'historique garde les 50 derniers essais. La rafale montre aussi quelques mots du thème au palier 2 ou plus qui n'ont pas été cités. Le bilan de la session rappelle le défi joué et son score.

**Motivation** : série de jours (une session terminée par jour calendaire local), jauge de temps pendant la session, écran de bilan. Pas d'XP ni de badges en v1.

**Identité visuelle** : carnet de voyage illustré, couleurs chaudes (terracotta, ocre, bleu azulejo), une carte postale par étape. Conçu pour le téléphone et une main, avec des cibles tactiles d'au moins 44 px ; utilisable aussi sur ordinateur.

## 8. Architecture

**Stack** : Vite, React 18 et TypeScript ; `vite-plugin-pwa` (service worker, hors-ligne, installable) ; Dexie (IndexedDB) ; `ts-fsrs` ; `@anthropic-ai/sdk` ; Vitest et Testing Library. CSS : modules CSS et variables de thème, sans framework UI. Déploiement sur GitHub Pages via une GitHub Action à chaque push sur `main`.

```
src/
  content/      données JSON (étapes, items, verbes, scènes) + chargement et validation
  checker/      normalisation et comparaison des réponses (fonctions pures)
  srs/          adaptateur ts-fsrs + calcul de la note (fonctions pures)
  ladder/       règles des paliers (fonctions pures)
  session/      composeur et déroulé d'une session (logique pure + état)
  challenges/   règles et scores des défis (fonctions pures)
  journey/      progression du voyage, règles de déverrouillage (fonctions pures)
  placement/    test de positionnement : sélection, arrêt, résultats (fonctions pures)
  progression/  jauge A1/A2, conditions d'accès aux défis et aux temps verbaux (fonctions pures)
  speech/       reconnaissance (Web Speech API) et synthèse vocale, avec repli
  storage/      base Dexie, dépôts, export et import de la sauvegarde JSON
  ai/           client Claude, prompts, interprétation des réponses
  ui/           écrans et composants React (accueil, session, exercices, carte, défis, bilan, réglages)
scripts/
  import-anki.ts   export Anki (.apkg ou .txt) → JSON candidat
  extract-pdf.ts   PDF → texte brut, pour la curation
sources/        fichiers fournis par l'utilisateur (ignoré par git)
```

**Règle de dépendance** : `ui` dépend de tout le reste ; les modules de logique (`checker`, `srs`, `ladder`, `session`, `challenges`, `journey`, `placement`, `progression`) ne dépendent ni de React, ni de Dexie, ni du navigateur. Ils reçoivent et renvoient des données simples, ce qui les rend testables isolément.

## 9. Modèle de données

```ts
type StageId = string;                     // "madrid", "toledo", …, "carnet"
type ExerciseType = 'word' | 'cloze' | 'conjugation' | 'sentence' | 'situation' | 'burst';
type Outcome = 'exact' | 'accent' | 'typo' | 'article' | 'wrong' | 'skipped' | 'self-good' | 'self-hard';

interface Item {                           // contenu (JSON versionné)
  id: string;                              // stable : GUID Anki ou slug "madrid:el-billete"
  kind: 'word' | 'phrase' | 'verb';
  es: string; fr: string;
  accept: string[];                        // autres réponses acceptées
  gender?: 'm' | 'f';                      // pour les noms
  level: 'A1' | 'A2';
  stageId: StageId;
  tags: string[];                          // thème et grammaire
  cloze?: { es: string; fr: string; answer: string; accept?: string[] }[];   // es contient "___"
  sentences?: { fr: string; es: string; accept: string[] }[];
  situations?: { promptEs: string; promptFr: string; keywords: string[][]; modelEs: string }[];
  source: 'core' | 'anki' | 'pdf' | 'user';
  verb?: { verbId: string; tense: 'presente' | 'perfecto' | 'indefinido' };   // items de conjugaison
}

interface Verb {
  id: string;                              // "tener"
  infinitive: string; fr: string;
  irregular: boolean; level: 'A1' | 'A2'; stageId: StageId; tags: string[];
  forms: Record<'presente' | 'perfecto' | 'indefinido', [string, string, string, string, string, string]>;
}

interface Scene {
  id: string; stageId: StageId; title: string; setting: string;
  lines: { npcEs: string; instructionFr: string; keywords: string[][]; modelEs: string }[];
}

// Stocké dans IndexedDB
interface ItemState { itemId: string; card: FsrsCard; ladder: 1 | 2 | 3 | 4; streakAtLevel: number;
                      introducedAt: string; personErrors?: number[] }
interface ReviewLog { id?: number; itemId: string; sessionId: string; exercise: ExerciseType;
                      outcome: Outcome; rating: 1 | 2 | 3 | 4; ms: number; hint: 0 | 1 | 2;
                      input: 'keyboard' | 'voice'; at: string }
interface SessionLog { id: string; startedAt: string; endedAt?: string; targetMin: 10 | 12 | 15;
                       mode: 'ramp' | 'light' | 'normal';           // § 5.5 et 5.6
                       planned: number; done: number; success: number; reviewSuccess: number; newCount: number;
                       ramp?: boolean; reviewCount?: number;        // rampe, nombre de révisions
                       steps?: SessionStep[]; index?: number;       // reprise le même jour (§ 3)
                       plannedMs?: number;                          // durée prévue du cœur (§ 5.3, étape 7)
                       challenge?: { kind: 'burst' | 'conjugation' | 'express'; key: string; score: number } }
type SessionStep = { kind: 'discover'; itemId: string }
                 | { kind: 'exercise'; itemId: string; exercise: ExerciseType; isNew: boolean; person?: Person;
                     direct?: boolean }                                 // rappel direct (§ 5.4)
                 | { kind: 'challenge'; challenge: PlannedChallenge }   // toujours en dernier
type PlannedChallenge = { kind: 'burst'; tag: string; itemIds: string[]; known: string[] }
                      | { kind: 'conjugation'; forms: { itemId: string; person: Person }[] }
                      | { kind: 'express'; stageId: StageId }
                      | { kind: 'scene'; stageId: StageId }            // scène d'étape, sans record
interface ChallengeRecord { key: string; best: number; history: { at: string; score: number }[] }
                       // clé : `burst:<thème>`, `conjugation` ou `express:<étape>` ; 50 derniers essais
interface StageProgress { stageId: StageId; unlockedAt?: string; sceneDoneAt?: string;
                          validatedByPlacement?: boolean }
interface PlacementLog { id?: number; at: string; stagesTested: StageId[]; knownItemIds: string[];
                         validatedStages: StageId[] }
interface UserItem extends Item { source: 'user'; createdAt: string }
interface Settings { targetMin: 10 | 12 | 15;
                     voice: boolean;                    // répondre à voix haute (défaut : oui)
                     audio: boolean;                    // écouter les réponses (défaut : oui)
                     ttsRate: 0.7 | 0.9 | 1.1;          // lente, normale (défaut), rapide
                     ai: { enabled: boolean; apiKey?: string; model: 'claude-opus-5-5' | 'claude-haiku-5-5' };
                     lastBackupAt?: string }
```

Le déverrouillage d'une étape se calcule à partir des étapes réussies ; seule la première réussite de sa scène est enregistrée (`sceneDoneAt`).

Une étape (`Stage`) a un identifiant, un ordre, une ville, un titre, un thème et un point de grammaire (`grammar`).

`FsrsCard` est le type `Card` de `ts-fsrs`, sérialisé (dates en ISO).

**Sauvegarde** : un fichier JSON unique contenant `ItemState`, `ReviewLog`, `SessionLog`, `ChallengeRecord`, `StageProgress`, `PlacementLog`, `UserItem` et `Settings` (sans la clé API), avec un numéro de version de schéma. L'import remplace les données après confirmation.

## 10. Pipeline de contenu

1. **Socle** : rédigé pendant le développement (étapes, items, phrases, scènes, ~60 verbes conjugués), puis relu. Les phrases d'exemple sont originales. Les items de conjugaison sont dérivés des verbes (un par temps) et glissés tous les 5 items de leur étape.
2. **Anki** : l'utilisateur dépose ses exports dans `sources/anki/`, au format `.apkg` (base SQLite, éventuellement compressée en zstd, lue par le script Node) ou `.txt` (notes en texte brut). `scripts/import-anki.ts` extrait les champs, retire le HTML et le son, détecte le sens ES/FR, conserve le GUID de la note comme `id`, et produit un JSON candidat.
3. **PDF** : déposés dans `sources/pdf/`. `scripts/extract-pdf.ts` en extrait le texte, qui sert de matière première pour repérer le vocabulaire et les thèmes. **Aucune phrase n'est copiée telle quelle depuis les livres** : seul le vocabulaire est repris, et les exemples sont réécrits.
4. **Curation** (pendant le développement, assistée par Claude Code) : dédoublonnage avec le socle, attribution d'un niveau A1 ou A2, ajout des articles et du genre, des réponses alternatives, des phrases à trous et des phrases complètes, classement dans les étapes (sinon « Mon carnet »). Le résultat est fusionné dans `src/content/`.
5. **Stabilité** : les `id` ne changent jamais une fois publiés, pour que la progression soit conservée quand on relance l'import.
6. **Ajout manuel dans l'app** : formulaire espagnol, français, thème et niveau optionnels (→ `UserItem`, étape « Mon carnet » et niveau A2 par défaut). Ces items sont limités aux paliers 1 et 2, sauf si l'IA est activée et génère des phrases.

`sources/` est exclu du dépôt git : fichiers personnels et protégés.

## 11. Mode IA (optionnel)

- **Activation** : clé API Anthropic saisie dans les réglages, stockée uniquement dans IndexedDB, jamais incluse dans la sauvegarde.
- **Client** : SDK officiel `@anthropic-ai/sdk` avec `dangerouslyAllowBrowser: true` (usage personnel, clé de l'utilisateur sur son propre appareil). Réponses en streaming pour la conversation.
- **Modèle** : `claude-opus-5-5` par défaut avec `output_config.effort: "low"`. Réglage pour passer à `claude-haiku-5-5`, beaucoup moins cher. Le choix du modèle est affiché avec une estimation du coût.
- **Usages**
  1. **Conversation** (depuis la carte d'une étape visitée) : un personnage de l'étape discute en espagnol A1/A2, phrases courtes, et réemploie les items en cours d'apprentissage (transmis dans le prompt). À la fin, sortie structurée (`output_config.format`) : liste des items employés correctement, des items ratés ou demandés en français, et 1 à 3 corrections expliquées en français.
  2. **Correction fine** des types 4 et 5, quand la vérification locale est incertaine : sortie structurée `{ verdict: 'correct' | 'acceptable' | 'incorrect', correction?: string, explicationFr?: string }`, convertie en `self-good`, `self-hard` ou `wrong`.
  3. **Retour vers le SRS** : les items employés correctement en conversation reçoivent une révision *Good* ; les items ratés reçoivent *Again*.
- **Refus du modèle** (`stop_reason: "refusal"`) : on retombe sur la vérification locale ou on affiche un message neutre.
- **Erreurs** (pas de réseau, clé invalide, quota) : message clair et retour automatique à la vérification locale. La session n'est jamais bloquée.

## 12. Gestion des erreurs

- **Voix** : micro refusé, reconnaissance indisponible, absence de réseau ou rien entendu au bout de 8 s → bascule sur le clavier pour cet exercice, avec un message court ; la préférence n'est pas désactivée.
- **Synthèse vocale** : seule une voix es-ES (es_ES sur Android) est utilisée, de préférence installée sur l'appareil ; sans elle, l'audio est masqué et les réglages expliquent comment en ajouter une. Le réglage « Écouter les réponses » coupe le son sans toucher au reste.
- **Contenu** : schémas validés au chargement (fonction de validation maison). Un item invalide est ignoré et consigné dans la console ; l'app continue.
- **Stockage** : écriture après chaque réponse et à chaque étape. Si IndexedDB est indisponible (navigation privée), l'app se replie sur une base en mémoire et un bandeau prévient que la progression ne sera pas conservée.
- **Sauvegarde** : rappel discret dès la première session terminée si aucune sauvegarde n'a été faite, puis au bout de 7 jours sans export. Une sauvegarde importée est validée avant d'être appliquée.
- **Mise à jour de l'app** : le service worker signale une nouvelle version ; elle est appliquée au prochain lancement, jamais en pleine session.

## 13. Tests

- **Unitaires (Vitest)**, prioritaires sur la logique pure :
  - `checker` : accents, fautes de frappe, articles, alternatives, mots-clés, ponctuation ;
  - `srs` : déduction de la note (temps, indices, résultats) ;
  - `ladder` : montée, descente, plafond, « maîtrisé » ;
  - `session` : composition sur des historiques simulés (débutant sans historique, rampe de démarrage, bon élève à plus de 90 %, élève en difficulté à moins de 80 %, session précédente à moins de 70 % → session allégée, 5 jours manqués, gros retard) ; respect du budget, dosage des nouveautés, espacement des rappels, défi indisponible ;
  - `placement` : sélection des items, arrêt anticipé, items « déjà connus », validation d'étapes en chaîne, rappel direct ;
  - `progression` : calcul de la jauge A1/A2, conditions d'accès aux défis, verbes limités aux temps débloqués ;
  - `challenges` : scores et combos ; `journey` : déverrouillage ;
  - `content` : validation du contenu livré (tous les items valides, `id` uniques) ;
  - `scripts` : import Anki sur des exports d'exemple.
- **Composants** (Testing Library) : un exercice de type mot et un de type situation, le flux découverte → rappel.
- **Manuel** : parcours d'une session complète dans le navigateur à chaque jalon, puis sur Android (installation, hors-ligne, voix).

## 14. Fichiers de suivi et conventions

- `CONTEXTE.md` : contexte figé du projet. Il n'est plus modifié une fois validé.
- `JOURNAL.md` : évolutions réalisées, une entrée datée par commit (date, résumé, fichiers ou modules touchés).
- `A_FAIRE.md` : feuille de route des évolutions à réaliser, mise à jour à chaque commit ; les éléments terminés passent dans `JOURNAL.md`.
- `CLAUDE.md` : rappelle ces règles aux futures sessions de développement.
- Commits en français, petits et thématiques ; chaque commit met à jour `JOURNAL.md` et `A_FAIRE.md`.

## 15. Jalons de livraison

1. **M1, socle jouable** : projet Vite/React/TS/PWA, contenu de l'étape Madrid, `checker`, exercices de type mot et phrase à trous, FSRS, paliers (1 et 2), session simple, stockage, déploiement sur GitHub Pages. Utilisable sur le téléphone.
2. **M2, adaptatif complet** : paliers 3-4, composeur complet (§ 5.3), découverte et rappels, points faibles, rampe de démarrage (§ 5.5), sessions allégées (§ 5.6), bilan, série de jours, sauvegarde JSON. Le bilan indique le temps d'exercice, pas le temps écoulé (une session peut être mise en pause).
3. **M3, voix** : reconnaissance et synthèse vocales, repli clavier, réglages « Voix » (répondre à voix haute, écouter les réponses, vitesse).
4. **M4, conjugaison et phrases** : verbes (ser, tener, estar, llamarse, hablar, vivir pour Madrid), exercices de type conjugaison, phrase et situation, vérification par mots-clés et jugement par l'utilisateur, contenu de Madrid pour les paliers 3 et 4. Seul le présent est proposé tant que le voyage (M5) n'ouvre pas d'autres étapes.
5. **M5, voyage et défis**, livré en plusieurs parties :
   - **M5a, voyage** : carte des 10 étapes, déverrouillage, scènes d'étape, étape en cours sur l'accueil, contenu de Tolède (étape 2) ;
   - **M5b, défis** : Rafale, Conjugaison, Scène express, records, défi dans la session (§ 5.3, étapes 7 et 8) ;
   - **M5c** : test de positionnement (§ 5.4) et jauge de niveau A1/A2 (§ 5.7) ;
   - puis le contenu des étapes 3 à 10, quelques étapes à la fois.
6. **M6, contenu personnel** : scripts d'import Anki et PDF, curation, « Mon carnet », ajout manuel.
7. **M7, mode IA** : réglages, conversation, correction fine, retour vers le SRS.
