import { useEffect, useState } from 'react'
import type { Engine, HomeStats, SessionSummary } from '../app/engine'
import { NO_SPEECH, type Speech } from '../speech'
import { DoneScreen } from './screens/DoneScreen'
import { Home } from './screens/Home'
import { MapScreen } from './screens/MapScreen'
import { SceneScreen } from './screens/SceneScreen'
import { SessionScreen } from './screens/SessionScreen'
import { SettingsScreen } from './screens/SettingsScreen'

type Screen =
  | { name: 'home' }
  | { name: 'session' }
  | { name: 'done'; summary: SessionSummary }
  | { name: 'settings' }
  | { name: 'map' }
  | { name: 'scene'; stageId: string }

interface Props {
  engine: Engine
  /** Faux si IndexedDB est indisponible et que la progression n'est gardée qu'en mémoire. */
  persistent?: boolean
  updateAvailable?: boolean
  onUpdate?: () => void
  /** Reconnaissance et synthèse vocales du navigateur (absentes par défaut). */
  speech?: Speech
}

export function App({ engine, persistent = true, updateAvailable = false, onUpdate = () => {}, speech = NO_SPEECH }: Props) {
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
      <SessionScreen engine={engine} speech={speech} onFinish={(summary) => setScreen({ name: 'done', summary })} onPause={home} />
    )
  }
  if (screen.name === 'done') {
    return <DoneScreen summary={screen.summary} onHome={home} />
  }
  if (screen.name === 'settings') {
    return <SettingsScreen engine={engine} speech={speech} onBack={home} />
  }
  if (screen.name === 'map') {
    return <MapScreen engine={engine} onBack={home} onScene={(stageId) => setScreen({ name: 'scene', stageId })} />
  }
  if (screen.name === 'scene') {
    return <SceneScreen engine={engine} speech={speech} stageId={screen.stageId} onDone={home} />
  }
  return (
    <Home
      stage={engine.content.stages[0]}
      stats={stats}
      failed={failed}
      onRetry={() => setAttempt(attempt + 1)}
      onStart={() => setScreen({ name: 'session' })}
      onSettings={() => setScreen({ name: 'settings' })}
      onMap={() => setScreen({ name: 'map' })}
      onScene={() => stats && setScreen({ name: 'scene', stageId: stats.stage.stage.id })}
      updateAvailable={updateAvailable}
      onUpdate={onUpdate}
      persistent={persistent}
    />
  )
}
