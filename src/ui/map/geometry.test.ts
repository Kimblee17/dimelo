import { describe, expect, it } from 'vitest'
import { loadContent } from '../../content'
import { LENS_RADIUS, lensCenter, lensTransform, nearestCity } from './geometry'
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
