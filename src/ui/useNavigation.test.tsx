import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { SessionSummary } from '../app/engine'
import { useNavigation } from './useNavigation'

/** Les déplacements dans l'historique de jsdom sont asynchrones. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 30))

async function settle() {
  await act(async () => {
    await tick()
  })
}

async function pressBack() {
  await act(async () => {
    window.history.back()
    await tick()
  })
}

/** Monte la navigation et attend qu'elle soit revenue à l'entrée de base (cf. rechargement). */
async function mount() {
  const hook = renderHook(() => useNavigation())
  await settle()
  return hook
}

describe('useNavigation : historique', () => {
  it('Voyage, session, bilan, retour : Aujourd’hui est sur l’entrée de base', async () => {
    const { result, unmount } = await mount()
    act(() => result.current.open({ name: 'journey' }))
    act(() => result.current.open({ name: 'session' }))
    act(() => result.current.open({ name: 'done', summary: {} as SessionSummary }, { replace: true }))
    await pressBack()
    await settle()
    expect(result.current.screen.name).toBe('home')
    // Plus aucune entrée de l'app au-dessus de la base : le retour suivant fermera l'app.
    expect(window.history.state).toBeNull()
    unmount()
  })

  it('Carnet, couche, onglet Voyage, retour : Aujourd’hui est sur l’entrée de base', async () => {
    const { result, unmount } = await mount()
    act(() => result.current.open({ name: 'carnet' }))
    act(() => result.current.api.pushLayer(() => {}))
    act(() => result.current.open({ name: 'journey' }))
    await pressBack()
    await settle()
    expect(result.current.screen.name).toBe('home')
    expect(window.history.state).toBeNull()
    unmount()
  })

  it('rechargement sur une entrée de l’app : retour à l’entrée de base', async () => {
    const first = await mount()
    act(() => first.result.current.open({ name: 'journey' }))
    act(() => first.result.current.open({ name: 'settings', from: { name: 'journey' } }))
    expect(window.history.state).not.toBeNull()
    first.unmount()

    // L'app est rechargée sur l'entrée « réglages » (Android a tué la PWA).
    const { result, unmount } = await mount()
    expect(result.current.screen.name).toBe('home')
    expect(window.history.state).toBeNull()
    // L'app fonctionne normalement ensuite.
    act(() => result.current.open({ name: 'journey' }))
    await pressBack()
    expect(result.current.screen.name).toBe('home')
    expect(window.history.state).toBeNull()
    unmount()
  })
})
