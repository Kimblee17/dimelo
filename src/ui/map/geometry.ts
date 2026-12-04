/** Géométrie de la carte du voyage (spec redesign § 5.4) : pure, sans React ni navigateur. */

export type Point = readonly [number, number]

/** Rayon de la loupe, dans le repère du dessin. */
export const LENS_RADIUS = 58
/** Grossissement de la carte dans la loupe. */
export const LENS_ZOOM = 2.6
/** Rayon de toucher autour d'une ville (22 unités ≈ 44 px à l'écran sur un téléphone). */
export const TAP_RADIUS = 22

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

const round = (value: number) => Math.round(value * 10) / 10
