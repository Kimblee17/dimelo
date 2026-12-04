import stagesJson from './stages.json'
import madridJson from './items/madrid.json'
import toledoJson from './items/toledo.json'
import valenciaJson from './items/valencia.json'
import barcelonaJson from './items/barcelona.json'
import bilbaoJson from './items/bilbao.json'
import santiagoJson from './items/santiago.json'
import salamancaJson from './items/salamanca.json'
import sevillaJson from './items/sevilla.json'
import granadaJson from './items/granada.json'
import malagaJson from './items/malaga.json'
import zaragozaJson from './items/zaragoza.json'
import cordobaJson from './items/cordoba.json'
import oviedoJson from './items/oviedo.json'
import cadizJson from './items/cadiz.json'
import valladolidJson from './items/valladolid.json'
import pamplonaJson from './items/pamplona.json'
import donostiaJson from './items/donostia.json'
import palmaJson from './items/palma.json'
import santanderJson from './items/santander.json'
import tenerifeJson from './items/tenerife.json'
import carnetJson from './items/carnet.json'
import scenesJson from './scenes.json'
import missionsJson from './missions.json'
import verbsJson from './verbs.json'
import { CARNET_ID } from './carnet'
import { validateItems, validateMissions, validateScenes, validateStages, validateVerbs } from './validate'
import { interleave, TENSES, verbItems } from './verbs'
import type { Content, Item, Stage } from './types'

/**
 * Valide et assemble le contenu. Les items de conjugaison (un par verbe et par temps) sont
 * intercalés parmi les items de leur étape, dans l'ordre des étapes. Les items de « Mon carnet »
 * (hors voyage) viennent ensuite, dans l'ordre du fichier (fréquence).
 */
export function buildContent(
  stages: Stage[],
  rawItems: unknown[],
  rawVerbs: unknown[] = [],
  rawScenes: unknown[] = [],
  rawMissions: unknown[] = [],
): { content: Content; errors: string[] } {
  const { items, errors } = validateItems(rawItems)
  errors.push(...validateStages(stages))
  const validated = validateVerbs(rawVerbs)
  errors.push(...validated.errors)
  const checkedScenes = validateScenes(rawScenes)
  errors.push(...checkedScenes.errors)
  const checkedMissions = validateMissions(rawMissions)
  errors.push(...checkedMissions.errors)
  const order = new Map(stages.map((s) => [s.id, s.order]))
  const known = <T extends { id: string; stageId: string }>(entry: T) => {
    if (order.has(entry.stageId)) return true
    errors.push(`${entry.id} : étape inconnue "${entry.stageId}"`)
    return false
  }
  const verbs = validated.verbs.filter(known)
  // Seuls des mots peuvent aller dans « Mon carnet » : ni verbe conjugué, ni scène.
  const words = items.filter((item) => item.stageId === CARNET_ID || known(item))
  const scenes = checkedScenes.scenes.filter(known)
  const missions = checkedMissions.missions.filter(known)
  const sortedStages = [...stages].sort((a, b) => a.order - b.order)
  const journeyItems: Item[] = sortedStages.flatMap((stage) =>
    interleave(
      words.filter((item) => item.stageId === stage.id),
      // Les temps dans l'ordre du voyage : tous les verbes au présent d'abord (tri stable).
      verbs
        .filter((verb) => verb.stageId === stage.id)
        .flatMap(verbItems)
        .sort((a, b) => TENSES.indexOf(a.verb!.tense) - TENSES.indexOf(b.verb!.tense)),
    ),
  )
  const ordered = [...journeyItems, ...words.filter((item) => item.stageId === CARNET_ID)]
  return {
    content: {
      stages: sortedStages,
      items: ordered,
      itemsById: new Map(ordered.map((i) => [i.id, i])),
      verbsById: new Map(verbs.map((v) => [v.id, v])),
      scenesByStage: new Map(scenes.map((scene) => [scene.stageId, scene])),
      missionsByStage: new Map(missions.map((mission) => [mission.stageId, mission])),
    },
    errors,
  }
}

export function loadContent(): Content {
  const { content, errors } = buildContent(stagesJson as Stage[], [...madridJson, ...toledoJson, ...valenciaJson, ...barcelonaJson, ...bilbaoJson, ...santiagoJson, ...salamancaJson, ...sevillaJson, ...granadaJson, ...malagaJson, ...zaragozaJson, ...cordobaJson, ...oviedoJson, ...cadizJson, ...valladolidJson, ...pamplonaJson, ...donostiaJson, ...palmaJson, ...santanderJson, ...tenerifeJson, ...carnetJson], [...verbsJson], [...scenesJson], [...missionsJson])
  for (const error of errors) console.warn(`[contenu] ${error}`)
  return content
}
