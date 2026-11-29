import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadText } from './download'

const originalCreate = URL.createObjectURL
const originalRevoke = URL.revokeObjectURL

afterEach(() => {
  URL.createObjectURL = originalCreate
  URL.revokeObjectURL = originalRevoke
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('downloadText', () => {
  it('garde le lien dans le document le temps du clic, puis révoque l’URL plus tard', () => {
    vi.useFakeTimers()
    URL.createObjectURL = vi.fn(() => 'blob:dimelo')
    URL.revokeObjectURL = vi.fn()
    const seen: { download: string; href: string; connected: boolean }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      seen.push({ download: this.download, href: this.href, connected: this.isConnected })
    })

    downloadText('dimelo-sauvegarde-2026-12-01.json', '{}')

    expect(seen).toEqual([
      { download: 'dimelo-sauvegarde-2026-12-01.json', href: 'blob:dimelo', connected: true },
    ])
    expect(document.querySelector('a[download]')).toBeNull()
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:dimelo')
  })
})
