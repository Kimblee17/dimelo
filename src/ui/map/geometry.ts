/** Géométrie de la carte du voyage (spec redesign § 5.4) : pure, sans React ni navigateur. */

export type Point = readonly [number, number]

/** Rayon de la loupe, dans le repère du dessin. */
export const LENS_RADIUS = 42
/** Grossissement de la carte dans la loupe. */
export const LENS_ZOOM = 2
/** Rayon de toucher autour d'une ville (22 unités ≈ 44 px à l'écran sur un téléphone). */
export const TAP_RADIUS = 22
/** Haut du bandeau de la loupe (« Étape N », ville), sous son centre : il cache la carte agrandie. */
export const LENS_BAND_TOP = 12

/** Demi-largeur réservée au nom de la ville, sous (ou sur) le cercle : le plus long nom (« San Sebastián ») y tient. */
export const LENS_NAME_HALF_WIDTH = 52
/** Distance verticale entre le cercle et la ligne de base du nom de la ville. */
export const LENS_NAME_GAP = 15

/**
 * Position du nom de la ville : en dessous du cercle (il ne tient pas dans un cercle de 42 de rayon à 12,5 unités),
 * au-dessus si le cadre manque de place ; centré sur la loupe, ramené dans le cadre.
 */
export function lensNamePosition(center: Point, width: number, height: number, radius = LENS_RADIUS): Point {
  const x = Math.min(Math.max(center[0], LENS_NAME_HALF_WIDTH), width - LENS_NAME_HALF_WIDTH)
  const below = center[1] + radius + LENS_NAME_GAP + 4 <= height
  return [x, below ? center[1] + radius + LENS_NAME_GAP : center[1] - radius - 6]
}

/**
 * Centre de la loupe : sur la ville, mais déplacé juste assez pour que le cercle reste entier dans le cadre.
 * La loupe peut alors ne plus être centrée sur la ville : un trait les relie.
 */
export function lensCenter(city: Point, width: number, height: number, radius = LENS_RADIUS): Point {
  const clamp = (value: number, max: number) => Math.min(Math.max(value, radius), max - radius)
  return [clamp(city[0], width), clamp(city[1], height)]
}

/** Transformation SVG qui agrandit la carte de `zoom` fois autour de la ville et l'amène au centre de la loupe. */
export function lensTransform(city: Point, center: Point, zoom = LENS_ZOOM): string {
  const dx = center[0] - zoom * city[0]
  const dy = center[1] - zoom * city[1]
  return `translate(${round(dx)} ${round(dy)}) scale(${zoom})`
}

/**
 * Ville touchée : la plus proche du doigt, à moins de `maxDistance` ; `null` si aucune.
 * Départage les villes serrées (côte nord) au lieu de prendre la première dessinée.
 */
export function nearestCity<K extends string>(
  points: Readonly<Record<K, Point>>,
  tap: Point,
  maxDistance = TAP_RADIUS,
): K | null {
  let best: K | null = null
  let bestDistance = maxDistance
  for (const id of Object.keys(points) as K[]) {
    const [x, y] = points[id]
    const distance = Math.hypot(x - tap[0], y - tap[1])
    if (distance <= bestDistance) {
      best = id
      bestDistance = distance
    }
  }
  return best
}

/**
 * Ville touchée dans la loupe : une ville voisine visible dans la carte agrandie (hors bandeau) ;
 * `null` pour lancer la loupe (l'étape en cours, le bandeau ou rien de proche).
 * Le point touché est ramené dans le repère de la carte (inverse de `lensTransform`), et le rayon
 * de toucher est divisé par le grossissement, pour garder la même taille sous le doigt.
 */
export function lensTarget<K extends string>(
  points: Readonly<Record<K, Point>>,
  tap: Point,
  current: NoInfer<K>,
  center: Point,
  zoom = LENS_ZOOM,
): K | null {
  if (tap[1] >= center[1] + LENS_BAND_TOP || Math.hypot(tap[0] - center[0], tap[1] - center[1]) > LENS_RADIUS) return null
  const city = points[current]
  const onMap: Point = [city[0] + (tap[0] - center[0]) / zoom, city[1] + (tap[1] - center[1]) / zoom]
  const id = nearestCity(points, onMap, TAP_RADIUS / zoom)
  return id === current ? null : id
}

const round = (value: number) => Math.round(value * 10) / 10
