# CONTEXTE DU PROJET — « Dímelo »

> ⚠️ **Fichier figé.** Ce document pose le contexte validé le 2026-11-29 (complété le même jour par le niveau visé). Il ne doit plus être modifié.
> Les évolutions réalisées sont consignées dans `JOURNAL.md`, celles à réaliser dans `A_FAIRE.md`,
> et le design technique détaillé dans `docs/superpowers/specs/2026-11-29-app-espagnol-design.md`.

## Pourquoi ce projet

J'apprends l'espagnol (niveau débutant A1/A2) avec Anki et Duolingo. La compréhension écrite n'est plus un problème. Ce qui me manque, c'est de **retrouver les mots par moi-même** et de les sortir spontanément pour pouvoir **converser**. Anki et Duolingo m'entraînent surtout à reconnaître ; il me faut un outil qui m'entraîne à produire.

## Objectif

Une web app responsive et ludique, installable sur mon téléphone, qui me propose chaque jour **10 à 15 minutes d'exercices de production** (du français ou d'une situation vers l'espagnol) et qui **s'adapte après chaque session** selon mes résultats.

## Niveau visé

- **v1 : un A2 solide en production.** Me présenter, parler de ma famille, de mon travail et de mon quotidien, commander, acheter, demander mon chemin, raconter simplement ce que j'ai fait, parler de mes projets, et tenir un échange court sans chercher chaque mot.
- **Ensuite : le B1**, avec une « saison 2 » de l'app.
- **Départ adapté** : un test de positionnement et une rampe de démarrage évitent que la difficulté soit trop élevée au début.
- **Progression** : la difficulté augmente selon mes résultats, jamais selon le calendrier, en visant environ 85 % de réussite par session.
- Une jauge A1/A2 me montre où j'en suis.

## Mon profil

- Niveau A1/A2.
- Grammaire connue, sans automatisme : présent des verbes réguliers, futur proche (*voy a* + infinitif), passé composé (*he comido*), indefinido.
- À consolider en premier : le présent irrégulier.
- Variante visée : **espagnol d'Espagne**.
- Appareil : **téléphone Android** (Chrome).

## Décisions de cadrage

| Sujet | Décision |
|---|---|
| Mode de réponse | Clavier **et** voix (reconnaissance vocale du navigateur), le clavier en repli |
| Contenu | Mes decks Anki (exports) et des livres PDF fournis, plus un socle A1/A2 intégré, plus des ajouts manuels |
| Appareils | Téléphone d'abord, application installable (PWA), hors-ligne, **sans synchronisation** ni compte |
| IA | **Optionnelle**, avec ma propre clé API Claude : conversation, correction fine. L'app fonctionne entièrement sans IA |
| Ludique | **Défis** (contre-la-montre, records) et **fil narratif** de voyage en Espagne. Pas d'XP ni de badges |
| Technique | PWA React + TypeScript (Vite), données dans le navigateur (IndexedDB), révision espacée FSRS, hébergement GitHub Pages |

## Principes pédagogiques

1. **Production avant tout** : l'espagnol n'est montré qu'à la découverte d'un mot, ensuite il doit toujours être produit.
2. **La spontanéité compte** : le temps de réponse est mesuré et influence l'algorithme. Hésiter, ce n'est pas maîtriser.
3. **Du mot à la conversation** : chaque mot monte une échelle (mot isolé → phrase à trous → phrase complète → situation libre). Il n'est « maîtrisé » que lorsqu'il sort spontanément en phrase.
4. **Régularité plutôt que volume** : des sessions courtes et quotidiennes qui tiennent dans le temps imparti, même après des jours manqués.

## Organisation des fichiers de suivi

- `CONTEXTE.md` (ce fichier) : contexte figé.
- `JOURNAL.md` : évolutions réalisées, mis à jour à chaque commit.
- `A_FAIRE.md` : évolutions à réaliser, mis à jour à chaque commit.
