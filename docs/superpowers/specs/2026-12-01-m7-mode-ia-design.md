# M7 — Mode IA : design

Complète la spec principale (§ 11 et § 15). Validé avec l'utilisateur le 2026-12-01.

## Décisions

- **Clé API** : l'utilisateur a une clé Anthropic avec crédit ; il la saisit lui-même dans les réglages.
- **Conversation à mission** : un objectif court lié à l'étape ; fin quand l'objectif est atteint, après 10 échanges ou sur « Terminer ».
- **Missions écrites à l'avance** : une par étape (10), dans le contenu, relues comme le reste.
- **Correction fine automatique** : quand la vérification locale est incertaine et que le mode IA est actif, l'IA juge à la place de l'utilisateur ; repli sur le jugement par soi-même en cas d'erreur.
- **Pas de streaming affiché** (écart avec la spec § 11) : répliques courtes, affichées d'un bloc après un indicateur « … écrit ». Les requêtes passent par `beta.messages.create`, sans streaming : les réponses sont courtes (sortie structurée, effort `low`), le SDK les accepte sans souci de délai.

## 1. Réglages « Mode IA »

- Champ de clé masqué (seuls les 4 derniers caractères sont affichés une fois enregistrée), boutons « Tester la clé » (petite requête, `max_tokens` bas) et « Supprimer la clé ».
- Modèle : `claude-opus-5-5` (par défaut, « ≈ 10 centimes par conversation ») ou `claude-haiku-5-5` (« moins d'un centime »).
- Dépense estimée cumulée (tokens d'entrée, de sortie, de cache × tarifs du module `ai/cost.ts`), avec date de début et bouton de remise à zéro.
- Sans clé, l'app est identique à M6 : pas de bouton de conversation, pas de correction par l'IA.

## 2. Missions (`src/content/missions.json`)

```ts
interface Mission {
  id: string            // 'madrid:mision'
  stageId: string       // une mission par étape du voyage
  character: { name: string; roleFr: string }  // « Carmen », « réceptionniste de l'hôtel »
  settingFr: string     // décor, une phrase
  goalFr: string        // objectif affiché
  steps: { id: string; fr: string }[]          // 2 ou 3 sous-objectifs
  openingEs: string     // première réplique du personnage
}
```

- Contenu original, espagnol d'Espagne, niveau et grammaire de l'étape (`stages.json`).
- `validate.ts` vérifie : une mission par étape, `stageId` connu, 2 ou 3 sous-objectifs aux identifiants uniques, champs non vides.

## 3. Conversation

**Accès** : sur la carte, une étape visitée affiche « Parler avec <nom> » si une clé est enregistrée ; sinon rien. La mission réussie est marquée sur la carte (champ facultatif `missionDoneAt` dans `stageProgress`, sans changement de schéma d'index).

**Écran** (`ui/screens/ConversationScreen.tsx`) :
- en tête, l'objectif et les sous-objectifs, cochés au fil de la discussion ;
- les bulles ; chaque réplique du personnage est lue par la synthèse vocale es-ES (réécoute possible) ;
- réponse au micro (reconnaissance existante) ou au clavier ;
- l'utilisateur peut écrire en français quand il bloque : le personnage lui souffle la tournure espagnole et reprend ; le mot concerné compte comme raté au bilan.

**Un tour** : requête avec le prompt système de la mission (personnage, décor, sous-objectifs, niveau A1/A2, phrases courtes, réemploi des mots fournis) et l'historique. Sortie structurée (`output_config.format`) :

```ts
{ replyEs: string; stepsDone: string[]; missionComplete: boolean }
```

Les identifiants de `stepsDone` hors de la mission sont ignorés ; un sous-objectif coché le reste.

**Fin** : mission complète, 10 messages de l'utilisateur, ou « Terminer ». S'il n'y a eu aucun échange, on revient à la carte sans bilan.

**Bilan** : une requête finale, sortie structurée :

```ts
{
  used: string[]      // identifiants d'items bien employés
  missed: string[]    // items ratés ou demandés en français
  corrections: { learnerEs: string; betterEs: string; whyFr: string }[]  // 0 à 3
}
```

Écran de bilan : mission réussie ou non, sous-objectifs, mots bien employés, mots à revoir, corrections.

**Mots transmis** : jusqu'à 15 items de l'étape (puis des étapes précédentes) déjà vus par l'utilisateur, en cours d'apprentissage d'abord ; envoyés avec identifiant, espagnol et français.

**Retour vers le SRS** (module pur `src/mission/`) : on ne garde que des identifiants transmis ; un item à la fois dans `used` et `missed` compte comme raté ; *Good* pour `used`, *Again* pour `missed` ; une seule révision par item et par conversation, enregistrée par le moteur (`engine.finishConversation`). C'est une révision FSRS seule : contrairement aux scènes (qui passent par `answer()`), elle n'est pas inscrite au journal des révisions et ne change pas le palier (voir `docs/dette-technique.md`, M7).

## 4. Correction fine

- Dans `ExerciseCard`, quand le résultat d'une phrase ou d'une situation est `uncertain` et que le mode IA est actif : requête avec la consigne en français, la réponse de l'utilisateur, le modèle et les réponses acceptées (ou les mots-clés). Sortie structurée :

```ts
{ verdict: 'correct' | 'acceptable' | 'incorrect'; correction?: string; explicationFr?: string }
```

- Conversion : `correct` → `self-good`, `acceptable` → `self-hard`, `incorrect` → `wrong`.
- Affichage : « Vérifié par l'IA », le verdict, la correction et l'explication.
- Le temps d'attente de l'IA n'entre pas dans le temps de réponse mesuré.
- Délai maximal de 10 s, puis repli sur le jugement par soi-même.

## 5. Client et paramètres (`src/ai/`)

- `client.ts` : SDK `@anthropic-ai/sdk`, `dangerouslyAllowBrowser: true`, clé de l'utilisateur ; `output_config.effort: "low"` ; pas de paramètre `thinking` (adaptatif par défaut) ; cache automatique (`cache_control` au niveau de la requête) ; repli serveur en cas de refus (`fallbacks: "default"`, bêta `server-side-fallback-2026-07-01`) pour Opus 5.5.
- Les erreurs du SDK sont converties en un type simple : `offline`, `badKey`, `noCredit`, `rateLimited`, `refusal`, `unavailable`, `invalidOutput`.
- `prompts.ts`, `schemas.ts`, `parse.ts`, `cost.ts` : fonctions pures (construction des prompts, schémas JSON, lecture et validation des sorties, estimation du coût).
- L'interface reçoit le client par injection ; une fausse IA scriptée (`ai/fake.ts`) sert aux tests et, en développement seulement (`import.meta.env.DEV` et `?ia=fausse`), à la vérification dans le navigateur.

## 6. Stockage

- Dexie version 7 : table `secrets` (`id`), une seule ligne `{ id: 'anthropic', apiKey }`. La sauvegarde JSON n'exporte pas cette table et l'import ne la touche pas.
- `SettingsRow` : `aiModel?: 'opus' | 'haiku'` (Opus par défaut), `aiSpend?: { usd: number; since: string }`.

## 7. Erreurs

| Cas | Correction fine | Conversation |
|---|---|---|
| Pas de réseau | jugement par soi-même, note « IA indisponible » | message, bouton « Réessayer » |
| Clé refusée (401) | idem | message « Clé refusée : vérifie-la dans les réglages » |
| Crédit épuisé, limite (429, 402) | idem | message clair |
| Refus du modèle | idem | message neutre, « Terminer » |
| Sortie invalide | idem | une nouvelle tentative, puis message |

La session n'est jamais bloquée ; « Terminer » reste toujours possible et donne un bilan local (sous-objectifs cochés) si la requête de bilan échoue, sans révision.

## 8. Tests

- Purs : validation des missions, prompts (contiennent mission, mots, consignes), lecture des sorties (identifiants inconnus ignorés, champs manquants), conversion verdict → note, bilan → révisions, coût.
- Client : SDK simulé, conversion des erreurs.
- Interface (fausse IA) : réglages (enregistrer, tester, supprimer la clé, modèle, dépense), conversation complète jusqu'au bilan, erreurs et repli, correction fine et repli, aucune trace de la clé dans la sauvegarde.
- Aucun appel réel à l'API dans les tests.

## 9. Vérification

- Navigateur intégré en taille téléphone avec la fausse IA (Claude ne saisit jamais la vraie clé).
- Essai réel par l'utilisateur sur Android après mise en ligne, sur son accord explicite.
