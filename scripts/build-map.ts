/**
 * Produit src/ui/map/spain.ts : le tracé SVG de l'Espagne (Canaries en encadré), le cadre de l'encadré
 * et la position de chaque ville d'étape dans le même repère. L'app ne charge ainsi aucune bibliothèque de carte.
 * Source : Natural Earth au 1:50 m (domaine public) via world-atlas ; projection conique conforme d'Espagne
 * (d3-geo), Canaries placées dans un encadré en bas à droite. À relancer quand une étape change de ville.
 * Usage : node scripts/build-map.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { geoConicConformal, geoPath, type GeoProjection } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Feature, Geometry, MultiPolygon, Position } from 'geojson'
import type { GeometryCollection, Topology } from 'topojson-specification'

const WIDTH = 340
const HEIGHT = 300
const MARGIN = 8
/** Code ISO 3166 numérique de l'Espagne dans world-atlas. */
const SPAIN_ID = '724'

const require = createRequire(import.meta.url)
const world = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8')) as Topology<{
  countries: GeometryCollection
}>
const countries = feature(world, world.objects.countries) as unknown as { features: Feature<Geometry>[] }
const spain = countries.features.find((f) => String(f.id) === SPAIN_ID)
if (!spain) throw new Error('Espagne introuvable dans world-atlas')

/** Les Canaries sont au sud de cette latitude ; le reste (péninsule, Baléares, Ceuta, Melilla) au nord. */
const CANARIES_MAX_LAT = 30
/** Encadré des Canaries : coin bas-droit du dessin, en pleine Méditerranée (le coin bas-gauche touche l'Andalousie). */
const INSET = { x: 226, y: 222, width: WIDTH - MARGIN - 226, height: HEIGHT - MARGIN - 222 }

const polygons = (spain.geometry as MultiPolygon).coordinates
const isCanary = (polygon: Position[][]) => polygon[0].every(([, lat]) => lat < CANARIES_MAX_LAT)
const part = (keep: (polygon: Position[][]) => boolean): Feature<MultiPolygon> => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'MultiPolygon', coordinates: polygons.filter(keep) },
})
const mainland = part((p) => !isCanary(p))
const canaries = part(isCanary)

// Conique conforme centrée sur l'Espagne, comme les cartes officielles espagnoles.
const conic = () => geoConicConformal().rotate([3.5, 0]).parallels([36, 43])
const main: GeoProjection = conic().fitExtent(
  [
    [MARGIN, MARGIN],
    [WIDTH - MARGIN, HEIGHT - MARGIN],
  ],
  mainland,
)
// Canaries réduites pour tenir dans l'encadré (comme sur les cartes espagnoles), centrées dedans.
const ISLAND_SCALE = 0.7
const island: GeoProjection = conic().scale(main.scale() * ISLAND_SCALE).translate([0, 0])
const [[x0, y0], [x1, y1]] = geoPath(island).bounds(canaries)
console.log(`Canaries : ${Math.round(x1 - x0)} × ${Math.round(y1 - y0)} (encadré ${INSET.width} × ${INSET.height})`)
island.translate([INSET.x + INSET.width / 2 - (x0 + x1) / 2, INSET.y + INSET.height / 2 - (y0 + y1) / 2])

const project = ([lon, lat]: [number, number]) => (lat < CANARIES_MAX_LAT ? island : main)([lon, lat])
// Une décimale suffit à cette échelle : le tracé reste net et léger.
const land = `${geoPath(main).digits(1)(mainland)}${geoPath(island).digits(1)(canaries)}`
const inset = `M${INSET.x},${INSET.y}h${INSET.width}v${INSET.height}h${-INSET.width}Z`

type RawStage = { id: string; coords: [number, number] }
const stages = JSON.parse(readFileSync('src/content/stages.json', 'utf8')) as RawStage[]
const cities: Record<string, [number, number]> = {}
for (const stage of stages) {
  const point = project(stage.coords)
  if (!point) throw new Error(`${stage.id} : ville hors de la projection`)
  cities[stage.id] = [Math.round(point[0] * 10) / 10, Math.round(point[1] * 10) / 10]
}

const out = `// Fichier produit par scripts/build-map.ts : ne pas modifier à la main.
// Frontières : Natural Earth 1:50 m (domaine public), via world-atlas.

/** Repère du dessin (viewBox). */
export const MAP_WIDTH = ${WIDTH}
export const MAP_HEIGHT = ${HEIGHT}

/** Tracé de l'Espagne, Baléares et Canaries (en encadré). */
export const SPAIN_PATH = ${JSON.stringify(land)}

/** Cadre de l'encadré des Canaries. */
export const INSET_PATH = ${JSON.stringify(inset)}

/** Position de chaque ville d'étape dans le repère, par identifiant d'étape. */
export const CITY_POINTS: Record<string, readonly [number, number]> = {
${Object.entries(cities)
  .map(([id, [x, y]]) => `  ${JSON.stringify(id)}: [${x}, ${y}],`)
  .join('\n')}
}
`
writeFileSync('src/ui/map/spain.ts', out)
console.log(`src/ui/map/spain.ts : ${Math.round(out.length / 1024)} Ko, ${stages.length} villes`)
