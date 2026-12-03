import { describe, expect, it } from 'vitest'
import type { Item } from '../content/types'
import { directRecallIds } from './direct'

const item = (id: string, stageId: string, tense?: 'presente' | 'imperfecto' | 'subjuntivo'): Item =>
  ({ id, stageId, ...(tense ? { verb: { verbId: 'ser', tense } } : {}) }) as Item

describe('directRecallIds', () => {
  const items = new Map(
    [
      item('madrid:hola', 'madrid'),
      item('verb:ser:presente', 'madrid', 'presente'),
      item('verb:ser:imperfecto', 'madrid', 'imperfecto'),
      item('verb:ser:subjuntivo', 'madrid', 'subjuntivo'),
      item('zaragoza:piso', 'zaragoza'),
    ].map((i) => [i.id, i]),
  )

  it('rappel direct : items des étapes validées, hors temps de la saison 2', () => {
    const ids = directRecallIds([...items.keys()], new Set(['madrid']), items)
    expect([...ids].sort()).toEqual(['madrid:hola', 'verb:ser:presente'])
  })
})
