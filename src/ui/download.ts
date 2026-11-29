/** Propose le téléchargement d'un fichier texte (sauvegarde JSON). */
export function downloadText(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Révocation différée : certains navigateurs (Safari, iOS) lisent encore l’URL après le clic.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
