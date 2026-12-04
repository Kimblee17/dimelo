import { describe, expect, it } from 'vitest'
import { loadContent } from '../../content'
import { LENS_BAND_TOP, LENS_RADIUS, LENS_ZOOM, lensCenter, lensTarget, lensTransform, nearestCity } from './geometry'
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

  it('ouvre une ville voisine visible dans la loupe (Bilbao, loupe sur San Sebastián)', () => {
    const center = lensCenter(CITY_POINTS.donostia, MAP_WIDTH, MAP_HEIGHT)
    expect(lensTarget(CITY_POINTS, magnified('bilbao', 'donostia'), 'donostia', center)).toBe('bilbao')
    // À quelques unités à côté, sous le doigt : toujours Bilbao.
    const [x, y] = magnified('bilbao', 'donostia')
    expect(lensTarget(CITY_POINTS, [x + 6, y - 4], 'donostia', center)).toBe('bilbao')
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
