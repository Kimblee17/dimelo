# Redesign « un rituel en un geste » — design

Date : 2026-12-04. Jalon : **M10**. Validé avec l'utilisateur (approche B, Nunito).

## 1. Objectif

Rendre l'app agréable à ouvrir chaque jour : la session du jour se lance d'un geste, sans défiler, et chaque écran a une seule action principale, à portée de pouce. Refonte de **structure et de charte graphique** : aucune règle pédagogique ne change (moteur, SRS, paliers, voyage, défis, IA restent tels quels).

## 2. Constats de départ

- Accueil : le bouton de session est sous la ligne de flottaison ; les encarts (test, saison 2, sauvegarde) s'empilent au-dessus ; dix blocs de même poids ; la série est une ligne grise en bas.
- Navigation incohérente (Réglages en lien texte, Carte dans la carte postale, Carnet en gros bouton) ; le bouton retour d'Android ferme l'app depuis n'importe quel écran.
- Session : carte en haut, boutons au milieu de l'écran, pas de compteur, pas d'écoute sur la carte de découverte.
- Bilan : un tableau de chiffres, rien sur ce qui a avancé.
- Carte : 20 fiches texte presque identiques.
- Deux polices (Georgia serif pour les titres, sans-serif ailleurs).

## 3. Charte

### 3.1 Couleurs (règle 60 / 30 / 10, couleurs d'Espagne)

| Rôle | Nom | Valeur | Usage |
|---|---|---|---|
| 60 % | Cal | `#FBF5EA` | Fond de tous les écrans, mer sur la carte |
| — | Blanc | `#FFFFFF` | Cartes de contenu posées sur le fond (exercice, session du jour) |
| 30 % | Azafrán | `#F4D58D` | Carte d'étape, barre d'onglets, terre sur la carte, puces secondaires |
| — | Azafrán foncé | `#D9B45A` | Traits de la carte, bordures sur azafrán |
| — | Azafrán texte | `#7A4F00` | Petits libellés posés sur azafrán |
| 10 % | Rojo | `#C1272D` | Bouton principal, loupe, flamme de la série, barres de progression, onglet actif |
| — | Rojo pressé | `#9A1B20` | État pressé du bouton principal |
| Texte | Encre | `#2B1E16` | Texte principal |
| Texte | Encre douce | `#6E5B4B` | Texte secondaire, icônes inactives |
| Ligne | Sable | `#EAD9B5` | Bordures des cartes blanches, séparateurs |
| État | Olive / olive pâle | `#3E5E1F` sur `#E8F0DC` | Réponse juste |
| État | Brique / brique pâle | `#7A1C17` sur `#F6E0DC` | Réponse à revoir |
| État | Ocre / ocre pâle | `#7A5200` sur `#FBEBC4` | Réponse presque juste (accent, faute légère) |

Règles :
- Sur azafrán, le texte rojo (onglet actif) prend le rojo pressé `#9A1B20` (5,8:1) ; le rojo `#C1272D` y reste réservé aux barres et aux formes.
- Le rojo ne sert qu'à l'action et à la progression ; une seule surface rouge pleine par écran (le bouton principal ou la loupe).
- Un état de réponse est toujours porté par une icône et un mot (« Juste », « Presque », « À revoir »), jamais par la couleur seule : la brique ne se confond pas avec le rouge d'action.
- Toutes les paires texte/fond respectent un contraste d'au moins 4,5:1 (vérifié par un test sur les variables CSS).
- Les variables CSS actuelles (`--terracotta`, `--azulejo`…) sont remplacées par des noms de rôle (`--bg`, `--surface`, `--saffron`, `--accent`, `--ink`, `--ink-soft`, `--line`, `--ok`, `--close`, `--ko` et leurs variantes pâles).

### 3.2 Typographie

- **Nunito** partout (fini Georgia et tout serif), fournie avec l'app : paquet `@fontsource-variable/nunito`, mise en cache par le service worker pour marcher hors ligne. Repli : `system-ui, sans-serif`.
- Graisses : 400 (texte), 600 (libellés, boutons secondaires), 800 (titres, bouton principal).
- Tailles : titre d'écran 24 px, titre de carte 18 px, texte 17 px (inchangé), libellés 13 px, minimum 12 px.
- Le mot espagnol à apprendre reste le plus gros élément d'une carte d'exercice (28 px, 800, en rojo foncé `#9A1B20`).

### 3.3 Formes et icônes

- Rayons : 14 px pour les cartes, 12 px pour les boutons, cercle pour les puces de la carte.
- Pas d'ombres portées lourdes : cartes blanches à bordure sable, cartes azafrán sans bordure.
- Icônes : jeu **Tabler Icons** en SVG (paquet `@tabler/icons-react`, importation à l'unité pour ne charger que les icônes utilisées). Icônes prévues : roue crantée (`settings`), soleil (`sun`, onglet Aujourd'hui), carte (`map-2`), carnet (`notebook`), flamme (`flame`), haut-parleur (`volume`), micro (`microphone`), croix (`x`), coche (`check`), chevrons.
- Pas d'émojis dans l'interface.

## 4. Navigation

### 4.1 Onglets

Barre d'onglets fixée en bas, fond azafrán, trois onglets : **Aujourd'hui** · **Voyage** · **Carnet**. Onglet actif en rojo pressé `#9A1B20`, texte 800 ; inactifs en encre douce.

- Visible sur les trois écrans d'onglet seulement. Masquée pendant une session, une scène, une conversation, le test de positionnement, le bilan et les réglages (écrans « plein écran » avec leur propre sortie).
- Hauteur ≥ 56 px, respecte `env(safe-area-inset-bottom)`.

### 4.2 Réglages

**Roue crantée** (icône seule, `aria-label="Réglages"`, zone de toucher 48 × 48 px) en haut à droite des écrans Aujourd'hui et Voyage. Le texte « Réglages » disparaît des en-têtes.

### 4.3 Bouton retour d'Android

Aujourd'hui l'app n'utilise pas l'historique : le retour ferme l'app partout. Nouveau comportement :

| Écran affiché | Retour |
|---|---|
| Aujourd'hui | Ferme l'app (comportement du navigateur) |
| Voyage, Carnet | Aujourd'hui |
| Réglages | L'écran d'où l'on vient (Aujourd'hui ou Voyage) |
| Test de positionnement | Aujourd'hui, ou Réglages s'il a été lancé de là |
| Session | Comme « Quitter » : la session est mise en pause (reprise possible), retour à Aujourd'hui |
| Scène, conversation | Comme leur bouton de sortie actuel |
| Bilan | Aujourd'hui |
| Fiche d'une ville (Voyage) | Ferme la fiche |

Mise en œuvre :
- Module pur `ui/navigation.ts` : type `Screen` (déplacé depuis `App.tsx`) et fonction `parentOf(screen): Screen | null` qui donne l'écran où revenir (`null` pour Aujourd'hui). Testé seul.
- `App.tsx` : à chaque navigation vers un écran autre qu'Aujourd'hui, `history.pushState` ; sur `popstate`, aller à `parentOf(écran courant)` (en passant par le même chemin que les boutons de sortie, pour que la session soit bien mise en pause). Quand l'utilisateur revient à Aujourd'hui par un bouton de l'interface, l'entrée d'historique en trop est consommée (`history.back()`), pour qu'un retour depuis Aujourd'hui ferme bien l'app.
- Une entrée d'historique au plus au-dessus d'Aujourd'hui pour les écrans d'onglet (passer de Voyage à Carnet remplace l'entrée, `replaceState`) ; les écrans plein écran ouverts depuis un onglet ajoutent la leur.
- La fiche d'une ville sur la carte ajoute aussi une entrée, pour que le retour la ferme.

## 5. Écrans

### 5.1 Aujourd'hui (remplace l'accueil)

De haut en bas :
1. **En-tête** : « ¡Hola! » (24 px, 800) et la roue crantée.
2. **Série** : flamme rojo + « 12 jours » (800) ; à côté, les 7 jours de la semaine en pastilles (pleine si session faite ce jour-là, vide sinon). Si la série est à 0 : « Commence ta série aujourd'hui ».
3. **Annonce** (zéro ou une) : un seul emplacement. Priorité : stockage indisponible > lecture impossible > mise à jour disponible > test de positionnement > saison 2 > rappel de sauvegarde. Chaque annonce a son action et une croix pour la masquer ; masquer la cache jusqu'à la fermeture de l'app (état React, rien en base). Les annonces non masquables : stockage indisponible et lecture impossible. Le test de positionnement garde ses deux boutons (« Faire le test », « Non merci »).
4. **Carte d'étape** (azafrán) : « Étape 17 · San Sebastián », titre espagnol, barre de progression rojo vers la scène (`readyCount / itemCount`, repère à 70 %), phrase d'état courte. Si la scène est disponible : bouton secondaire « Jouer la scène ». Toucher la carte ouvre l'onglet Voyage.
5. **Espace flexible** : pousse le bloc suivant en bas.
6. **Carte « Session du jour »** (blanche), collée au-dessus de la barre d'onglets : « Session du jour », sous-titre « ≈ 12 min · 14 à réviser » (« Rien à réviser, place aux nouveautés » si 0), bouton principal rojo pleine largeur « Commencer la session » ou « Reprendre la session » (libellés gardés : ils disent ce que le bouton lance).

Disparaissent de l'accueil : les trois chiffres (à réviser, mots vus, maîtrisés) et les jauges A1/A2/B1, déplacés dans Voyage (§ 5.4) ; le bouton « Mon carnet » (onglet) ; la ligne de série (remontée en haut).

Le bloc du bas doit tenir sans défilement sur un écran de 360 × 640 px avec une annonce d'une ligne d'action (sauvegarde, mise à jour, saison 2) ; vérifié en taille téléphone. Seule l'offre du test de positionnement, plus haute et affichée au premier lancement seulement, peut pousser la carte de session d'environ 45 px sous la ligne de flottaison (décision du prototype : accepté).

### 5.2 Session

- **Barre du haut** : croix (Quitter, `aria-label`), barre de progression rojo épaisse (8 px), compteur « 7 / 24 ».
- **Zone de contenu** : la carte d'exercice occupe la hauteur disponible ; consigne en libellé (13 px, encre douce), mot ou phrase centré verticalement.
- **Zone d'action fixée en bas** : micro, champ de saisie, « Vérifier », « Indice », « Passer » restent en bas de l'écran (au-dessus du clavier quand il est ouvert).
- **Correction** : panneau qui remplace la zone d'action, fond pâle de l'état (olive, ocre ou brique), icône + mot d'état, la bonne réponse en gros, bouton d'écoute, bouton « Continuer » pleine largeur. Vibration courte sur Android (`navigator.vibrate`, 15 ms si juste, deux impulsions si à revoir), sans effet si l'API manque.
- **Carte de découverte** : ajout d'un bouton d'écoute (haut-parleur) à côté du mot espagnol, et de la phrase d'exemple quand une voix es-ES est disponible ; le bouton « Je l'ai dit, continuer » est en bas.
- Défis (Rafale, Conjugaison, Scène express) : même cadre (barre du haut, actions en bas), contenu inchangé.

### 5.3 Bilan (en deux temps)

1. **Ce qui a avancé** (centré) : grande flamme, « 13 jours d'affilée » (ou « Série lancée » au premier jour), ligne « 22 exercices · 86 % · 11 min » ; barre de l'étape en cours qui s'anime de la valeur d'avant à celle d'après la session, avec « +6 mots installés » ; mention du défi du jour s'il y en a eu un.
2. **Le détail**, replié : sections dépliables « À revoir (3) » et « Réussis (19) », phrase « D'ici demain soir : 14 mots à réviser ».
3. Bouton principal « ¡Hasta mañana! » qui ramène à Aujourd'hui.

Le moteur doit fournir la progression de l'étape avant et après la session dans `SessionSummary` (deux nombres `readyBefore`, `readyAfter`, plus `itemCount`) : petit ajout dans `app/engine.ts`, sans toucher aux modules purs.

Animation : 600 ms, désactivée si `prefers-reduced-motion`.

### 5.4 Voyage (carte de l'Espagne)

De haut en bas : en-tête « Voyage » + roue crantée ; la carte ; un bandeau sous la carte ; la section Progrès ; la barre d'onglets.

**La carte** (SVG, hauteur ≈ 55 % de l'écran) :
- Espagne en azafrán sur fond cal, Baléares comprises, **Canaries en encadré** (projection conique conforme d'Espagne, encadré en pointillés).
- Une puce par étape : rojo pleine si réussie, creuse (cal à bord sable) si ouverte plus tard ou verrouillée. Saison 2 incluse, sans séparation visuelle sur la carte.
- **Loupe** sur l'étape en cours : cercle de 58 px de rayon (à l'échelle du SVG), bord rojo 3 px, contenant la carte agrandie 2,6 fois autour de la ville ; bandeau rojo en bas du cercle avec « Étape 17 » et le nom de la ville (800). La loupe est recentrée pour rester entière dans le cadre ; un trait fin la relie alors à la vraie position de la ville.
- **Toucher la loupe** : lance la scène de l'étape si elle est disponible, sinon la session du jour (qui travaille l'étape). `role="button"`, `aria-label` explicite (« Lancer la session — étape 17, San Sebastián »).
- **Toucher une ville réussie** : ouvre une **fiche** (panneau du bas) : ville, titre, thème, grammaire, date de la scène réussie, boutons « Rejouer la scène » et, si une clé IA est enregistrée, « Conversation ». Zone de toucher de 44 px autour de chaque puce (cercle invisible) ; les villes proches (côte nord) sont départagées en prenant la plus proche du doigt.
- Toucher une ville verrouillée : la fiche affiche son titre et « Réussis la scène de l'étape précédente pour l'ouvrir ».
- Si le voyage est fini (les 20 étapes réussies) : pas de loupe, un bandeau « Voyage terminé, ¡enhorabuena! ».
- La fiche d'une étape ouverte dont la scène est prête propose « Jouer la scène » ; une étape réussie, « Rejouer la scène » (jamais les deux). Le bouton retour d'Android ferme la fiche avant de quitter l'onglet.

**Bandeau sous la carte** : nom de l'étape en cours, phrase d'état (`stageStatus`), et le bouton correspondant à la loupe (pour qui ne pense pas à toucher la carte).

**Section Progrès** (sous le bandeau, accessible par défilement) : les trois chiffres (à réviser, mots vus, maîtrisés) et les jauges A1/A2/B1 (B1 seulement si la saison 2 est ouverte).

**Accessibilité** : la carte est doublée d'une liste des étapes (masquée visuellement, lue par les lecteurs d'écran), pour ne pas dépendre du dessin.

**Données de la carte** :
- Script `scripts/build-map.ts` (Node 24), lancé à la main, qui produit `src/ui/map/spain.ts` : le tracé SVG de l'Espagne (chemin simplifié), le tracé de l'encadré des Canaries, la `viewBox`, et la position `[x, y]` de chaque ville d'étape dans ce repère.
- Source : frontières Natural Earth au 1:50 m (domaine public) via le paquet `world-atlas` ; projection conique conforme de `d3-geo` (`geoConicConformal().rotate([3.5, 0]).parallels([36, 43])`), les Canaries projetées à part et placées dans l'encadré à l'échelle 0,7 (`d3-composite-projections` ne se charge pas sous Node 24) ; `topojson-client`. Ces paquets sont des **dépendances de développement** seulement : l'app ne charge aucune bibliothèque de carte.
- Coordonnées des villes : longitude et latitude ajoutées à chaque étape dans `stages.json` (champ `coords: [lon, lat]`), validées par `content/validate.ts` (présentes, dans les limites de l'Espagne). Le script lit ces coordonnées ; un test vérifie que `spain.ts` a une position pour chaque étape.
- Poids visé du tracé : moins de 30 Ko.

### 5.5 Carnet

Même contenu et mêmes fonctions qu'aujourd'hui, nouvelle charte : en-tête « Carnet », recherche, liste en lignes séparées (et non en cartes). Le bouton d'ajout reste en haut, sous l'en-tête (en bas, il se confondait avec la barre d'onglets). Le formulaire d'ajout est une couche : le bouton retour d'Android le ferme. Onglet de la barre.

### 5.6 Autres écrans (charte seulement)

Réglages, test de positionnement, scène, conversation, défis : nouvelle charte (couleurs, Nunito, icônes, boutons), actions principales en bas de l'écran, bouton de sortie en haut à gauche (flèche ou croix). Pas de changement de contenu ni de fonctionnement.

## 6. Architecture

- Les modules de logique purs ne changent pas. Ajouts côté moteur (`app/engine.ts`) limités à : `SessionSummary` (§ 5.3) et `HomeStats.week`, sept booléens (lundi à dimanche de la semaine en cours : au moins une session terminée ce jour-là), lus dans la table des sessions existante, sans changer la version de la base.
- Nouveaux fichiers UI :
  - `ui/navigation.ts` (pur) : écrans, parent de chaque écran.
  - `ui/useNavigation.tsx` (historique du navigateur, couches et intercepteur du retour), `ui/announcements.ts` (pur : choix de l'annonce), `ui/haptics.ts` (vibration), `ui/stageStatus.ts` (sorti de `MapScreen.tsx`).
  - `ui/components/TabBar.tsx`, `ui/components/Icon.tsx` (importe une à une les icônes Tabler utilisées), `ui/components/ScreenHeader.tsx` (titre, roue crantée ou flèche de retour). L'annonce et la fiche d'étape restent dans leur écran (un seul usage chacune).
  - `ui/map/spain.ts` (généré), `ui/map/SpainMap.tsx` (dessin, loupe, puces, toucher), `ui/map/geometry.ts` (pur : placement de la loupe dans le cadre, ville la plus proche d'un toucher).
  - `ui/screens/TodayScreen.tsx` remplace `Home.tsx` ; `ui/screens/JourneyScreen.tsx` remplace `MapScreen.tsx` (la fonction `stageStatus` est conservée).
- `theme.css` est réécrit autour des nouvelles variables ; les classes inutilisées sont supprimées.
- Nouvelles dépendances : `@fontsource-variable/nunito`, `@tabler/icons-react` ; en développement : `world-atlas`, `d3-geo`, `topojson-client` (et leurs types).

## 7. Tests

- `navigation.ts` : parent de chaque écran.
- `geometry.ts` : la loupe reste dans le cadre aux quatre bords ; la ville la plus proche d'un toucher, y compris sur la côte nord.
- Contenu : chaque étape a des coordonnées valides ; `spain.ts` contient une position par étape.
- Contraste : chaque paire texte/fond de la charte ≥ 4,5:1, calculée à partir des variables lues dans `theme.css` (`ui/theme.test.ts`).
- Interface (Testing Library, en adaptant les tests existants) :
  - Aujourd'hui : bouton de session présent avec ou sans annonce ; une seule annonce à la fois, dans l'ordre de priorité ; la croix masque l'annonce.
  - Onglets : passage d'un onglet à l'autre ; barre absente en session.
  - Retour : un `popstate` depuis Réglages ramène à Aujourd'hui ; depuis une session, la met en pause.
  - Voyage : toucher la loupe lance la scène si disponible, sinon la session ; toucher une ville réussie ouvre sa fiche.
  - Bilan : affiche la série et la progression de l'étape.
- Les tests existants qui ciblent des textes changés (« Réglages », « Commencer la session », « Carte du voyage »…) sont mis à jour.
- Vérification dans le navigateur intégré en 360 × 640 et 375 × 812, puis sur Android par l'utilisateur.

## 8. Hors périmètre

Points, badges, rappels quotidiens (approche C) ; mode sombre ; changement des règles pédagogiques, des exercices ou du contenu ; nouvelle carte par saison ; animations au-delà du bilan.

## 9. Découpage proposé (pour le plan)

1. Charte : variables, Nunito, icônes, boutons ; tous les écrans passent à la nouvelle charte sans changer de structure.
2. Navigation : `navigation.ts`, onglets, roue crantée, bouton retour.
3. Aujourd'hui et annonces.
4. Session et correction, carte de découverte.
5. Bilan (avec l'ajout dans `SessionSummary`).
6. Carte : coordonnées dans `stages.json`, script, `SpainMap`, écran Voyage, fiche de ville.
7. Carnet, Réglages et autres écrans : finitions de mise en page.
