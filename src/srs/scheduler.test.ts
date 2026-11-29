import { describe, expect, it } from 'vitest'
import { createSrs, deserializeCard, serializeCard } from './scheduler'

const now = new Date('2026-12-01T09:00:00Z')
const days = (n: number) => new Date(now.getTime() + n * 86_400_000)

describe('srs', () => {
  it("une carte neuve est due tout de suite et n'a aucune probabilité de rappel", async () => {
    const srs = await createSrs()
    const card = srs.newCard(now)
    expect(card.dueAt.getTime()).toBe(now.getTime())
    expect(srs.retrievability(card, now)).toBe(0)
  })

  it('une bonne réponse repousse la prochaine échéance de plus d’un jour', async () => {
    const srs = await createSrs()
    const card = srs.review(srs.newCard(now), 3, now)
    expect(card.dueAt.getTime()).toBeGreaterThan(days(1).getTime())
  })

  it('la probabilité de rappel baisse avec le temps', async () => {
    const srs = await createSrs()
    const card = srs.review(srs.newCard(now), 3, now)
    expect(srs.retrievability(card, days(1))).toBeGreaterThan(srs.retrievability(card, days(30)))
  })

  it('survit à un aller-retour JSON', async () => {
    const srs = await createSrs()
    const card = srs.review(srs.newCard(now), 3, now)
    const restored = deserializeCard(JSON.parse(JSON.stringify(serializeCard(card))))
    expect(restored.dueAt).toEqual(card.dueAt)
    const again = srs.review(restored, 1, days(10))
    expect(again.lapses).toBe(1)
  })
})
