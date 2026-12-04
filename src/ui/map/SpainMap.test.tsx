import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { LENS_ZOOM, lensCenter } from './geometry'
import { SpainMap, type MapCity } from './SpainMap'
import { CITY_POINTS, MAP_HEIGHT, MAP_WIDTH } from './spain'

/** jsdom ne calcule pas la géométrie SVG : l'écran et le dessin ont ici le même repère. */
function identityScreen() {
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x: number,
        public y: number,
      ) {}
      matrixTransform() {
        return { x: this.x, y: this.y }
      }
    },
  )
  ;(SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({}) })
}

afterEach(() => {
  vi.unstubAllGlobals()
  delete (SVGElement.prototype as unknown as { getScreenCTM?: unknown }).getScreenCTM
})

const cities: MapCity[] = [
  { id: 'bilbao', order: 5, city: 'Bilbao', done: true },
  { id: 'pamplona', order: 16, city: 'Pamplona', done: true },
  { id: 'donostia', order: 17, city: 'San Sebastián', done: false },
]

describe('SpainMap', () => {
  it('toucher une ville réussie agrandie dans la loupe ouvre sa fiche ; le centre lance la loupe', () => {
    identityScreen()
    const onLens = vi.fn()
    const onCity = vi.fn()
    render(<SpainMap cities={cities} currentId="pamplona" lensLabel="Lancer la session" onLens={onLens} onCity={onCity} />)
    const lens = screen.getByRole('button', { name: 'Lancer la session' })
    const center = lensCenter(CITY_POINTS.pamplona, MAP_WIDTH, MAP_HEIGHT)
    const [bx, by] = CITY_POINTS.donostia
    const [dx, dy] = CITY_POINTS.pamplona
    fireEvent.click(lens, { clientX: center[0] + LENS_ZOOM * (bx - dx), clientY: center[1] + LENS_ZOOM * (by - dy) })
    expect(onCity).toHaveBeenCalledWith('donostia')
    expect(onLens).not.toHaveBeenCalled()

    fireEvent.click(lens, { clientX: center[0], clientY: center[1] })
    expect(onLens).toHaveBeenCalledTimes(1)
    expect(onCity).toHaveBeenCalledTimes(1)
  })

  it('sans géométrie d’écran, toucher la loupe la lance', () => {
    const onLens = vi.fn()
    render(<SpainMap cities={cities} currentId="donostia" lensLabel="Lancer la session" onLens={onLens} onCity={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lancer la session' }))
    expect(onLens).toHaveBeenCalled()
  })
})
