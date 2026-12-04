import { useId, type KeyboardEvent, type MouseEvent } from 'react'
import { LENS_BAND_TOP, LENS_RADIUS, LENS_ZOOM, lensCenter, lensNamePosition, lensTarget, lensTransform, nearestCity, type Point } from './geometry'
import { CITY_POINTS, INSET_PATH, MAP_HEIGHT, MAP_WIDTH, SPAIN_PATH } from './spain'

export interface MapCity {
  id: string
  order: number
  city: string
  /** Réussie (puce pleine) ou non (puce creuse). */
  done: boolean
}

interface Props {
  cities: MapCity[]
  /** Étape en cours, sous la loupe ; `null` : pas de loupe (voyage terminé). */
  currentId: string | null
  /** Libellé de la loupe pour les lecteurs d'écran (« Lancer la session — étape 17, San Sebastián »). */
  lensLabel: string
  onLens: () => void
  onCity: (id: string) => void
}

/** Rayon d'une puce de ville, dans le repère du dessin. */
const DOT = 4

/**
 * Carte de l'Espagne (spec redesign § 5.4) : une puce par étape, une loupe sur l'étape en cours.
 * Toucher la loupe la lance ; toucher près d'une ville ouvre sa fiche.
 */
export function SpainMap({ cities, currentId, lensLabel, onLens, onCity }: Props) {
  const clipId = useId()
  const points = Object.fromEntries(cities.map((c) => [c.id, CITY_POINTS[c.id]])) as Record<string, Point>
  const current = currentId ? cities.find((c) => c.id === currentId) : undefined
  const city = current ? CITY_POINTS[current.id] : undefined
  const center = city ? lensCenter(city, MAP_WIDTH, MAP_HEIGHT) : undefined

  const namePos = center ? lensNamePosition(center, MAP_WIDTH, MAP_HEIGHT) : [0, 0]

  /** Point touché, dans le repère du dessin ; `null` si le navigateur ne donne pas la géométrie. */
  const toMap = (event: MouseEvent<SVGElement>): Point | null => {
    const svg = event.currentTarget.ownerSVGElement ?? event.currentTarget
    const matrix = (svg as SVGSVGElement).getScreenCTM?.()
    if (!matrix) return null
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    return [p.x, p.y]
  }

  /** Toucher sur la carte : la ville la plus proche du doigt. */
  const tap = (event: MouseEvent<SVGSVGElement>) => {
    const p = toMap(event)
    const id = p && nearestCity(points, p)
    if (id) onCity(id)
  }

  /** Toucher sur la loupe : une ville réussie visible dans la carte agrandie ouvre sa fiche ; sinon, la loupe se lance. */
  const lensTap = (event: MouseEvent<SVGGElement>) => {
    event.stopPropagation()
    const p = toMap(event)
    const id = p && current && center ? lensTarget(points, p, current.id, center) : null
    if (id) onCity(id)
    else onLens()
  }

  const lensKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onLens()
    }
  }

  const dots = (scale: number) =>
    cities.map((c) => {
      const [x, y] = CITY_POINTS[c.id]
      const isCurrent = c.id === currentId
      return (
        <circle
          key={c.id}
          cx={x}
          cy={y}
          r={(isCurrent ? DOT * 1.3 : DOT) / scale}
          className={c.done || isCurrent ? 'city city-done' : 'city'}
          strokeWidth={1.4 / scale}
        />
      )
    })

  return (
    <svg className="spain-map" viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} onClick={tap} role="group" aria-label="Carte du voyage">
      <defs>
        {center && (
          <clipPath id={clipId}>
            <circle cx={center[0]} cy={center[1]} r={LENS_RADIUS} />
          </clipPath>
        )}
      </defs>
      <path d={SPAIN_PATH} className="land" />
      <path d={INSET_PATH} className="inset" />
      {dots(1)}
      {current && city && center && (
        <g
          className="lens"
          role="button"
          tabIndex={0}
          aria-label={lensLabel}
          onClick={lensTap}
          onKeyDown={lensKey}
        >
          {(center[0] !== city[0] || center[1] !== city[1]) && (
            <line x1={city[0]} y1={city[1]} x2={center[0]} y2={center[1]} className="lens-link" />
          )}
          <g clipPath={`url(#${clipId})`}>
            <circle cx={center[0]} cy={center[1]} r={LENS_RADIUS} className="lens-sea" />
            <g transform={lensTransform(city, center)}>
              <path d={SPAIN_PATH} className="land" strokeWidth={1 / LENS_ZOOM} />
              {dots(LENS_ZOOM)}
            </g>
            <rect x={center[0] - LENS_RADIUS} y={center[1] + LENS_BAND_TOP} width={LENS_RADIUS * 2} height={LENS_RADIUS - LENS_BAND_TOP} className="lens-band" />
            <text x={center[0]} y={center[1] + 26} className="lens-step">
              Étape {current.order}
            </text>
          </g>
          <circle cx={center[0]} cy={center[1]} r={LENS_RADIUS} className="lens-ring" />
          <text x={namePos[0]} y={namePos[1]} className="lens-city">
            {current.city}
          </text>
        </g>
      )}
    </svg>
  )
}
