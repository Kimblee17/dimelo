import { useEffect, useState } from 'react'
import type { Engine, HomeStats, SessionSummary } from '../app/engine'
import { DEFAULT_TARGET_MIN } from '../session/compose'
import { DoneScreen } from './screens/DoneScreen'
import { Home } from './screens/Home'
import { SessionScreen } from './screens/SessionScreen'

type Screen = { name: 'home' } | { name: 'session' } | { name: 'done'; summary: SessionSummary }

interface Props {
  engine: Engine
  updateAvailable?: boolean
  onUpdate?: () => void
}

export function App({ engine, updateAvailable = false, onUpdate = () => {} }: Props) {
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [stats, setStats] = useState<HomeStats | null>(null)

  useEffect(() => {
    if (screen.name !== 'home') return
    let active = true
    setStats(null)
    void engine.homeStats(new Date()).then((value) => {
      if (active) setStats(value)
    })
    return () => {
      active = false
    }
  }, [engine, screen.name])

  if (screen.name === 'session') {
    return <SessionScreen engine={engine} onFinish={(summary) => setScreen({ name: 'done', summary })} />
  }
  if (screen.name === 'done') {
    return <DoneScreen summary={screen.summary} onHome={() => setScreen({ name: 'home' })} />
  }
  return (
    <Home
      stage={engine.content.stages[0]}
      stats={stats}
      targetMin={DEFAULT_TARGET_MIN}
      onStart={() => setScreen({ name: 'session' })}
      updateAvailable={updateAvailable}
      onUpdate={onUpdate}
    />
  )
}
