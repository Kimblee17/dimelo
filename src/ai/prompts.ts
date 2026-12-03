import { MAX_LEARNER_TURNS } from '../mission/mission'
import type { Level, Stage } from '../content/types'
import type { ConversationSetup, JudgeRequest, TranscriptLine } from './types'

/** Niveau annoncé à l'IA : A1-A2 en saison 1, B1 en saison 2 (saison 2 § 3). */
export const learnerLevel = (stage: Pick<Stage, 'season'>): string => (stage.season === 2 ? 'B1' : 'A1-A2')
/** Niveau annoncé pour juger un item : B1 pour un item B1, A1-A2 sinon. */
export const itemLevel = (level: Level | undefined): string => (level === 'B1' ? 'B1' : 'A1-A2')

/** Longueur et temps des répliques du personnage, selon le niveau. */
const replyStyle = (level: string) =>
  level === 'B1'
    ? "Deux ou trois phrases par réplique, vocabulaire courant, une seule question à la fois ; emploie les temps de la grammaire de l'étape quand la situation s'y prête."
    : "Une à deux phrases courtes par réplique, vocabulaire simple, présent de préférence sauf si la grammaire de l'étape demande un autre temps."

const wordList = (setup: ConversationSetup) =>
  setup.words.length === 0 ? '(aucun)' : setup.words.map((word) => `- ${word.id} : ${word.es} (${word.fr})`).join('\n')

/**
 * Prompt système d'une conversation. Il ne dépend que de la mission et des mots : il reste
 * identique d'un tour à l'autre (cache).
 */
export function conversationSystem(setup: ConversationSetup): string {
  const { mission, stage } = setup
  const level = learnerLevel(stage)
  return `Tu joues ${mission.character.name}, ${mission.character.roleFr}, dans une courte conversation en espagnol d'Espagne avec un apprenant francophone de niveau ${level}.

Décor : ${mission.settingFr}
Étape du voyage : ${stage.city} — thème « ${stage.theme} », grammaire « ${stage.grammar} ».
Objectif de l'apprenant : ${mission.goalFr}
Sous-objectifs (identifiant : description) :
${mission.steps.map((step) => `- ${step.id} : ${step.fr}`).join('\n')}

Tu as ouvert la conversation par : « ${mission.openingEs} »

Mots que l'apprenant est en train d'apprendre ; réemploie-les naturellement quand c'est possible, sans les forcer :
${wordList(setup)}

Règles :
- Reste dans ton personnage. Réponds uniquement en espagnol d'Espagne, sans traduction ni commentaire en français. Garde le registre de ta première réplique (« tú » ou « usted ») pendant toute la conversation.
- ${replyStyle(level)}
- Ne suppose pas le genre de l'apprenant : évite les adjectifs et participes qui s'accordent avec lui (bienvenido/a, cansado/a…).
- Aide l'apprenant à atteindre ses sous-objectifs : pose des questions qui l'y amènent, un sous-objectif à la fois.
- Ne corrige pas explicitement ses fautes pendant la conversation ; reformule simplement la bonne tournure dans ta réponse.
- S'il écrit en français, c'est qu'il bloque : donne-lui la tournure espagnole en une phrase (« Se dice: … »), puis relance par une question simple qui l'invite à la redire.
- Si sa réponse est hors sujet ou incompréhensible, ramène-le gentiment vers la situation.
- La conversation dure au plus ${MAX_LEARNER_TURNS} répliques de l'apprenant.

Réponds avec un objet JSON :
- replyEs : ta réplique, en espagnol seulement ;
- stepsDone : identifiants des sous-objectifs que l'apprenant vient d'atteindre dans sa dernière réplique, en espagnol (même avec des fautes, si le sens est clair) ; une réplique écrite en français ne coche rien ; liste vide si aucun ;
- missionComplete : vrai quand tous les sous-objectifs sont atteints, en comptant ceux des répliques précédentes ; ta réplique conclut alors la conversation poliment, sans nouvelle question.`
}

export const debriefSystem = (setup: ConversationSetup) =>
  `Tu es un professeur d'espagnol bienveillant. Tu fais le bilan d'une conversation qu'un apprenant francophone de niveau ${learnerLevel(setup.stage)} vient d'avoir avec un personnage. Tes explications sont en français, simples, sans jargon.`

/** Demande de bilan : la conversation complète et les mots à évaluer. */
export function debriefPrompt(setup: ConversationSetup, transcript: TranscriptLine[]): string {
  const lines = transcript.map((line) => `${line.speaker === 'npc' ? setup.mission.character.name : 'Apprenant'} : ${line.text}`).join('\n')
  return `Mission : ${setup.mission.goalFr}

Conversation :
${lines}

Mots suivis (identifiant : espagnol (français)) :
${wordList(setup)}

Réponds avec un objet JSON :
- used : identifiants des mots suivis que l'apprenant a lui-même employés correctement (sens et forme acceptables) ; un mot seulement prononcé par ${setup.mission.character.name} ne compte pas ;
- missed : identifiants des mots suivis qu'il a mal employés, ou qu'il a demandés en écrivant en français ; un même identifiant ne figure pas dans les deux listes ;
- corrections : de 0 à 3 corrections, les plus utiles, sur ses répliques à lui écrites en espagnol : learnerEs (sa phrase telle quelle), betterEs (la phrase corrigée, naturelle en Espagne), whyFr (une phrase d'explication en français). Ne corrige pas ce qui est juste, ni les majuscules, la ponctuation ou les accents oubliés (ses réponses viennent souvent de la dictée vocale).
N'invente aucun identifiant.`
}

export const judgeSystem = (request: JudgeRequest) =>
  `Tu corriges les réponses d'un apprenant francophone d'espagnol (niveau ${itemLevel(request.level)}, espagnol d'Espagne). La réponse modèle n'est qu'une possibilité : une autre tournure correcte et adaptée à la consigne est juste. Ignore les majuscules, la ponctuation et les accents oubliés. Tes explications sont en français, en une phrase simple.`

export function judgePrompt(request: JudgeRequest): string {
  const accepted = (request.accepted ?? []).filter((answer) => answer !== request.model)
  const keywords = (request.keywords ?? []).filter((group) => group.length > 0)
  const others =
    (accepted.length > 0 ? `\nAutres réponses justes : ${accepted.join(' ; ')}` : '') +
    (keywords.length > 0 ? `\nMots-clés attendus : ${keywords.map((group) => group.join(' ou ')).join(' ; ')}` : '')
  return `Consigne : ${request.taskFr}
Réponse modèle : ${request.model}${others}
Réponse de l'apprenant : ${request.answer}

Réponds avec un objet JSON :
- verdict : "correct" (juste et naturelle), "acceptable" (compréhensible, avec une petite faute) ou "incorrect" (fausse, ou ne répond pas à la consigne) ;
- correction : la phrase de l'apprenant corrigée (absente si "correct") ;
- explicationFr : une phrase d'explication (absente si "correct").`
}
