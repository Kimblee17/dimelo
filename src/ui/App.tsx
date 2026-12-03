import { useEffect, useState } from 'react'
import type { Engine, HomeStats, SessionSummary } from '../app/engine'
import { lazyAnthropic } from '../ai/lazy'
import type { AiConnector } from '../ai/types'
import { NO_SPEECH, type Speech } from '../speech'
import { ConversationScreen } from './screens/ConversationScreen'
import { CarnetScreen } from './screens/CarnetScreen'
import { DoneScreen } from './screens/DoneScreen'
import { Home } from './screens/Home'
import { MapScreen } from './screens/MapScreen'
import { PlacementScreen } from './screens/PlacementScreen'
import { SceneScreen } from './screens/SceneScreen'
import { SessionScreen } from './screens/SessionScreen'
import { SettingsScreen } from './screens/SettingsScreen'

type Screen =
  | { name: 'home' }
  | { name: 'session' }
  | { name: 'done'; summary: SessionSummary }
  | { name: 'settings' }
  | { name: 'map' }
  | { name: 'carnet' }
  | { name: 'scene'; stageId: string }
  | { name: 'conversation'; stageId: string }
  /** `from` : écran où revenir après le test. */
  | { name: 'placement'; from: 'home' | 'settings' }

interface Props {
  engine: Engine
  /** Faux si IndexedDB est indisponible et que la progression n'est gardée qu'en mémoire. */
  persistent?: boolean
  updateAvailable?: boolean
  onUpdate?: () => void
  /** Reconnaissance et synthèse vocales du navigateur (absentes par défaut). */
  speech?: Speech
  /** Connecteur du mode IA (le vrai client par défaut, une fausse IA dans les tests). */
  connectAi?: AiConnector
}

export function App({ engine, persistent = true, updateAvailable = false, onUpdate = () => {}, speech = NO_SPEECH, connectAi = lazyAnthropic }: Props) {
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [stats, setStats] = useState<HomeStats | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (screen.name !== 'home') return
    let active = true
    setStats(null)
    setFailed(false)
    engine.homeStats(new Date()).then(
      (value) => {
        if (active) setStats(value)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [engine, screen.name, attempt])

  const home = () => setScreen({ name: 'home' })

  if (screen.name === 'session') {
    return (
      <SessionScreen engine={engine} speech={speech} connectAi={connectAi} onFinish={(summary) => setScreen({ name: 'done', summary })} onPause={home} />
    )
  }
  if (screen.name === 'done') {
    return <DoneScreen summary={screen.summary} onHome={home} />
  }
  if (screen.name === 'settings') {
    return (
      <SettingsScreen
        engine={engine}
        speech={speech}
        connectAi={connectAi}
        onBack={home}
        onPlacement={() => setScreen({ name: 'placement', from: 'settings' })}
      />
    )
  }
  if (screen.name === 'placement') {
    const back = screen.from === 'settings' ? () => setScreen({ name: 'settings' }) : home
    const backLabel = screen.from === 'settings' ? 'Retour aux réglages' : undefined
    return <PlacementScreen engine={engine} speech={speech} onDone={back} backLabel={backLabel} />
  }
  if (screen.name === 'map') {
    return (
      <MapScreen
        engine={engine}
        onBack={home}
        onScene={(stageId) => setScreen({ name: 'scene', stageId })}
        onConversation={(stageId) => setScreen({ name: 'conversation', stageId })}
      />
    )
  }
  if (screen.name === 'conversation') {
    return (
      <ConversationScreen
        engine={engine}
        speech={speech}
        connectAi={connectAi}
        stageId={screen.stageId}
        onDone={() => setScreen({ name: 'map' })}
      />
    )
  }
  if (screen.name === 'carnet') {
    return <CarnetScreen engine={engine} onBack={home} />
  }
  if (screen.name === 'scene') {
    return <SceneScreen engine={engine} speech={speech} connectAi={connectAi} stageId={screen.stageId} onDone={home} />
  }
  return (
    <Home
      stats={stats}
      failed={failed}
      onRetry={() => setAttempt(attempt + 1)}
      onStart={() => setScreen({ name: 'session' })}
      onSettings={() => setScreen({ name: 'settings' })}
      onMap={() => setScreen({ name: 'map' })}
      onCarnet={() => setScreen({ name: 'carnet' })}
      onScene={() => stats && setScreen({ name: 'scene', stageId: stats.stage.stage.id })}
      onPlacement={() => setScreen({ name: 'placement', from: 'home' })}
      onSkipPlacement={() => {
        // En cas d'échec, l'offre reste affichée : rien n'est perdu.
        void engine.skipPlacement(new Date()).then(
          () => setAttempt((n) => n + 1),
          () => {},
        )
      }}
      updateAvailable={updateAvailable}
      onUpdate={onUpdate}
      persistent={persistent}
    />
  )
}
