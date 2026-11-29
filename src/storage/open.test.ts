import { describe, expect, it, vi } from 'vitest'
import { openDb, type DimeloDb } from './db'
import { openStorage } from './open'

let counter = 0
const name = () => `test-open-${Date.now()}-${counter++}`

describe('openStorage', () => {
  it('ouvre la base IndexedDB quand elle est disponible', async () => {
    const { db, persistent } = await openStorage(() => openDb(name()), () => Promise.reject(new Error('inutile')))
    expect(persistent).toBe(true)
    expect(db.isOpen()).toBe(true)
  })

  it('se replie sur la base en mémoire si IndexedDB refuse de s’ouvrir', async () => {
    const broken = () => {
      const db = openDb(name())
      db.open = () => Promise.reject(new Error('IndexedDB indisponible')) as never
      return db
    }
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const memory = openDb(name())
    const { db, persistent } = await openStorage(broken, async () => memory as DimeloDb)
    expect(persistent).toBe(false)
    expect(db).toBe(memory)
    expect(db.isOpen()).toBe(true)
    expect(logged).toHaveBeenCalledWith('Stockage indisponible, repli en mémoire :', expect.any(Error))
    logged.mockRestore()
  })
})
