/**
 * Navigation entre écrans reliée à l'historique du navigateur (spec redesign § 4.3) : le bouton retour
 * d'Android remonte d'un écran au lieu de fermer l'app ; depuis Aujourd'hui, il la ferme.
 *
 * Aujourd'hui est l'entrée de base de l'historique. Chaque écran ouvert au-dessus ajoute une entrée
 * (`depth` les compte) ; passer d'un onglet à l'autre la remplace. Revenir à Aujourd'hui par un bouton
 * de l'interface consomme les entrées en trop, pour qu'un retour depuis Aujourd'hui ferme bien l'app.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { HOME, isTab, parentOf, type Screen } from './navigation'

interface BackApi {
  /** Un écran prend la main sur le retour (la session se met en pause) ; `null` la rend. */
  intercept: (handler: (() => void) | null) => void
  /** Couche par-dessus l'écran (fiche d'une ville) : le retour la ferme. */
  pushLayer: (onBack: () => void) => void
  /** Retour, comme le bouton d'Android. */
  back: () => void
}

/** Sans fournisseur (écran testé seul), personne ne gère le retour. */
const BackContext = createContext<BackApi | null>(null)

export function useNavigation() {
  const [screen, setScreen] = useState<Screen>(HOME)
  const current = useRef<Screen>(HOME)
  /** Entrées d'historique ajoutées au-dessus d'Aujourd'hui. */
  const depth = useRef(0)
  /** Retours lancés par l'app elle-même (retour à Aujourd'hui) : leur `popstate` est ignoré. */
  const ignored = useRef(0)
  const interceptor = useRef<(() => void) | null>(null)
  const layers = useRef<(() => void)[]>([])

  const show = useCallback((next: Screen) => {
    current.current = next
    setScreen(next)
  }, [])

  const goHome = useCallback(() => {
    layers.current = []
    if (depth.current > 0) {
      ignored.current++
      window.history.go(-depth.current)
      depth.current = 0
    }
    show(HOME)
  }, [show])

  const open = useCallback(
    (next: Screen, options: { replace?: boolean } = {}) => {
      if (next.name === 'home') return goHome()
      // Une couche ouverte (fiche d'une ville) laisse sa place d'historique au nouvel écran.
      const fromLayer = layers.current.length > 0
      layers.current = []
      const from = current.current
      const switchTabs = isTab(from) && from.name !== 'home' && isTab(next)
      if ((options.replace || switchTabs || fromLayer) && depth.current > 0) {
        window.history.replaceState({ dimelo: next.name }, '')
      } else {
        window.history.pushState({ dimelo: next.name }, '')
        depth.current++
      }
      show(next)
    },
    [goHome, show],
  )

  const back = useCallback(() => {
    if (depth.current > 0) window.history.back()
    else show(parentOf(current.current) ?? HOME)
  }, [show])

  useEffect(() => {
    const onPop = () => {
      if (ignored.current > 0) {
        ignored.current--
        return
      }
      depth.current = Math.max(0, depth.current - 1)
      const layer = layers.current.pop()
      if (layer) return layer()
      if (interceptor.current) return interceptor.current()
      show(parentOf(current.current) ?? HOME)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [show])

  const api = useMemo<BackApi>(
    () => ({
      intercept: (handler) => {
        interceptor.current = handler
      },
      pushLayer: (onBack) => {
        window.history.pushState({ dimelo: 'layer' }, '')
        depth.current++
        layers.current.push(onBack)
      },
      back,
    }),
    [back],
  )

  return { screen, open, goHome, back, api }
}

export function BackProvider({ api, children }: { api: BackApi; children: ReactNode }) {
  return <BackContext.Provider value={api}>{children}</BackContext.Provider>
}

/** L'écran gère lui-même le retour tant qu'il est affiché (la session : comme « Quitter »). */
export function useBackInterceptor(handler: () => void) {
  const api = useContext(BackContext)
  const latest = useRef(handler)
  latest.current = handler
  useEffect(() => {
    if (!api) return
    api.intercept(() => latest.current())
    return () => api.intercept(null)
  }, [api])
}

/**
 * Couche que le retour ferme (fiche d'une ville) : `open` l'inscrit dans l'historique, `close` la ferme
 * comme le bouton retour. Sans fournisseur, `close` ferme directement.
 */
export function useBackLayer(onClose: () => void) {
  const api = useContext(BackContext)
  return {
    open: () => api?.pushLayer(onClose),
    close: () => (api ? api.back() : onClose()),
  }
}
