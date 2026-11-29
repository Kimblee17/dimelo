/**
 * Remplit le trou (`___`) d'une phrase à trous.
 * Une réponse placée en début de phrase prend une majuscule : « ¡___! » → « ¡Hola! ».
 */
export function fillBlank(sentence: string, answer: string): string {
  const [before, after = ''] = sentence.split('___')
  const lead = before.replace(/[\s¿¡—«"]+$/u, '')
  const startsSentence = lead === '' || /[.!?…]$/u.test(lead)
  const filled = startsSentence ? answer.charAt(0).toUpperCase() + answer.slice(1) : answer
  return before + filled + after
}
