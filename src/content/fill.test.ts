import { describe, expect, it } from 'vitest'
import { fillBlank } from './fill'

describe('fillBlank', () => {
  it('au milieu d’une phrase, la réponse reste telle quelle', () => {
    expect(fillBlank('¿Tienes el ___ de avión?', 'billete')).toBe('¿Tienes el billete de avión?')
  })

  it('en début de phrase, la réponse prend une majuscule', () => {
    expect(fillBlank('___, señora. ¿Cómo está?', 'buenos días')).toBe('Buenos días, señora. ¿Cómo está?')
    expect(fillBlank('¡___! Me llamo Ana.', 'hola')).toBe('¡Hola! Me llamo Ana.')
  })

  it('après un point ou un tiret de dialogue, c’est aussi un début de phrase', () => {
    expect(fillBlank('Me voy a dormir. ¡___!', 'buenas noches')).toBe('Me voy a dormir. ¡Buenas noches!')
    expect(fillBlank('—Gracias. —___.', 'de nada')).toBe('—Gracias. —De nada.')
  })
})
