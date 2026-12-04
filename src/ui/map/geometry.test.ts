import { describe, expect, it } from 'vitest'
import { loadContent } from '../../content'
import { LENS_BAND_TOP, LENS_RADIUS, LENS_ZOOM, lensCenter, lensNamePosition, lensTarget, lensTransform, nearestCity } from './geometry'
import { CITY_POINTS, MAP_HEIGHT, MAP_WIDTH } from './spain'

describe('lensCenter', () => {
  it('reste sur la ville quand la loupe tient dans le cadre', () => {
    expect(lensCenter([150, 140], 340, 300)).toEqual([150, 140])
  })

  it('rentre la loupe dans le cadre aux quatre bords', () => {
    expect(lensCenter([10, 140], 340, 300)).toEqual([LENS_RADIUS, 140])
    expect(lensCenter([335, 140], 340, 300)).toEqual([340 - LENS_RADIUS, 140])
    expect(lensCenter([150, 5], 340, 300)).toEqual([150, LENS_RADIUS])
    expect(lensCenter([150, 299], 340, 300)).toEqual([150, 300 - LENS_RADIUS])
  })
})

describe('lensTransform', () => {
  it('amène la ville agrandie au centre de la loupe', () => {
    // Ville (100, 50), grossissement 2 : elle arrive en (200, 100), à décaler de (-40, 0) vers (160, 100).
    expect(lensTransform([100, 50], [160, 100], 2)).toBe('translate(-40 0) scale(2)')
  })
})

describe('nearestCity', () => {
  const points = { a: [100, 40], b: [110, 42], c: [200, 200] } as const

  it('prend la ville la plus proche du doigt, même serrée contre une autre', () => {
    expect(nearestCity(points, [108, 41])).toBe('b')
    expect(nearestCity(points, [101, 40])).toBe('a')
  })

  it('ne prend rien loin de toute ville', () => {
    expect(nearestCity(points, [150, 120])).toBeNull()
  })
})

describe('lensTarget', () => {
  /** Position d'une ville dans la loupe ouverte sur `current`. */
  const magnified = (id: string, current: string) => {
    const center = lensCenter(CITY_POINTS[current], MAP_WIDTH, MAP_HEIGHT)
    const [x, y] = CITY_POINTS[id]
    const [cx, cy] = CITY_POINTS[current]
    return [center[0] + LENS_ZOOM * (x - cx), center[1] + LENS_ZOOM * (y - cy)] as const
  }

  it('ouvre une ville voisine visible dans la loupe (San Sebastián, loupe sur Pamplona)', () => {
    const center = lensCenter(CITY_POINTS.pamplona, MAP_WIDTH, MAP_HEIGHT)
    expect(lensTarget(CITY_POINTS, magnified('donostia', 'pamplona'), 'pamplona', center)).toBe('donostia')
    // À quelques unités à côté, sous le doigt : toujours San Sebastián.
    const [x, y] = magnified('donostia', 'pamplona')
    expect(lensTarget(CITY_POINTS, [x + 4, y - 3], 'pamplona', center)).toBe('donostia')
  })

  it('ouvre Madrid agrandie, loupe sur Tolède', () => {
    const center = lensCenter(CITY_POINTS.toledo, MAP_WIDTH, MAP_HEIGHT)
    expect(lensTarget(CITY_POINTS, magnified('madrid', 'toledo'), 'toledo', center)).toBe('madrid')
  })

  it('lance la loupe sur l’étape en cours, le bandeau ou un endroit vide', () => {
    const center = lensCenter(CITY_POINTS.donostia, MAP_WIDTH, MAP_HEIGHT)
    expect(lensTarget(CITY_POINTS, center, 'donostia', center)).toBeNull()
    expect(lensTarget(CITY_POINTS, [center[0], center[1] + LENS_BAND_TOP + 10], 'donostia', center)).toBeNull()
    // Pamplona agrandie est sous le bandeau : on lance la loupe.
    expect(lensTarget(CITY_POINTS, magnified('pamplona', 'donostia'), 'donostia', center)).toBeNull()
    expect(lensTarget(CITY_POINTS, [center[0] - 40, center[1] - 30], 'donostia', center)).toBeNull()
  })
})

describe('lensNamePosition', () => {
  it('pose le nom sous le cercle, ramené dans le cadre, ou au-dessus si le bas manque', () => {
    expect(lensNamePosition([150, 100], 340, 300)).toEqual([150, 100 + LENS_RADIUS + 15])
    expect(lensNamePosition([42, 100], 340, 300)[0]).toBe(52)
    expect(lensNamePosition([150, 258], 340, 300)).toEqual([150, 258 - LENS_RADIUS - 6])
  })
})

describe('nom de la ville de la loupe', () => {
  it('lance l’étape quand on touche le nom posé au-dessus du cercle (Cádiz), sans ouvrir un voisin', () => {
    const center = lensCenter(CITY_POINTS.cadiz, MAP_WIDTH, MAP_HEIGHT)
    const [x, y] = lensNamePosition(center, MAP_WIDTH, MAP_HEIGHT)
    expect(y).toBeLessThan(center[1] - LENS_RADIUS)
    for (const dx of [-30, 0, 30, 40]) {
      expect(lensTarget(CITY_POINTS, [x + dx, y - 3], 'cadiz', center)).toBeNull()
    }
  })

  it('reste dans le cadre pour les 20 villes, halo compris', () => {
    for (const stage of loadContent().stages) {
      const center = lensCenter(CITY_POINTS[stage.id], MAP_WIDTH, MAP_HEIGHT)
      const [x, y] = lensNamePosition(center, MAP_WIDTH, MAP_HEIGHT)
      // Nom ≈ 94 de large, 12,5 de haut, halo de 3 : 50 de demi-largeur, 13 au-dessus et 5 sous la ligne de base.
      expect(x - 50, stage.id).toBeGreaterThanOrEqual(0)
      expect(x + 50, stage.id).toBeLessThanOrEqual(MAP_WIDTH)
      expect(y - 13, stage.id).toBeGreaterThanOrEqual(0)
      expect(y + 5, stage.id).toBeLessThanOrEqual(MAP_HEIGHT)
    }
  })
})

describe('villes réussies cachées par la loupe', () => {
  /** Villes d'ordre inférieur sous le cercle sans y être visibles (hors de la carte agrandie ou sous le bandeau). */
  const hidden = (radius: number, zoom: number) => {
    const { stages } = loadContent()
    return stages.map((current) => {
      const city = CITY_POINTS[current.id]
      const center = lensCenter(city, MAP_WIDTH, MAP_HEIGHT, radius)
      let count = 0
      for (const other of stages) {
        if (other.order >= current.order) continue
        const [x, y] = CITY_POINTS[other.id]
        if (Math.hypot(x - center[0], y - center[1]) > radius) continue
        const mx = center[0] + zoom * (x - city[0])
        const my = center[1] + zoom * (y - city[1])
        const visible = Math.hypot(mx - center[0], my - center[1]) <= radius && my < center[1] + LENS_BAND_TOP
        if (!visible) count++
      }
      return { order: current.order, count }
    })
  }

  it('diminue par rapport à la loupe de rayon 58 et de grossissement 2,6', () => {
    const before = hidden(58, 2.6)
    const after = hidden(LENS_RADIUS, LENS_ZOOM)
    const sum = (rows: typeof before) => rows.reduce((total, row) => total + row.count, 0)
    // Rapport : voir task-2b-report.md (nombre par étape, avant / après).
    process.stderr.write(
      `\nvilles cachées avant/après : ${before.map((r, i) => `${r.order}:${r.count}/${after[i].count}`).join(' ')} (total ${sum(before)}/${sum(after)})\n`,
    )
    expect(sum(after)).toBeLessThan(sum(before))
    after.forEach((row, i) => expect(row.count).toBeLessThanOrEqual(before[i].count))
  })
})

describe('carte générée', () => {
  it('a une position dans le cadre pour chaque étape', () => {
    for (const stage of loadContent().stages) {
      const point = CITY_POINTS[stage.id]
      expect(point, stage.id).toBeDefined()
      expect(point[0]).toBeGreaterThanOrEqual(0)
      expect(point[0]).toBeLessThanOrEqual(MAP_WIDTH)
      expect(point[1]).toBeGreaterThanOrEqual(0)
      expect(point[1]).toBeLessThanOrEqual(MAP_HEIGHT)
    }
  })
})
