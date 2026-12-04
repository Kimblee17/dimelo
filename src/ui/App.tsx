import { useEffect, useState } from 'react'
import type { Engine, HomeStats } from '../app/engine'
import { lazyAnthropic } from '../ai/lazy'
import type { AiConnector } from '../ai/types'
import { NO_SPEECH, type Speech } from '../speech'
import type { AnnouncementKind } from './announcements'
import { TabBar } from './components/TabBar'
import { isTab, type Screen, type TabName } from './navigation'
import { CarnetScreen } from './screens/CarnetScreen'
import { ConversationScreen } from './screens/ConversationScreen'
import { DoneScreen } from './screens/DoneScreen'
import { JourneyScreen } from './screens/JourneyScreen'
import { PlacementScreen } from './screens/PlacementScreen'
import { SceneScreen } from './screens/SceneScreen'
import { SessionScreen } from './screens/SessionScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { TodayScreen } from './screens/TodayScreen'
import { BackProvider, useNavigation } from './useNavigation'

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
  const { screen, open, goHome, back, api } = useNavigation()
  const [stats, setStats] = useState<HomeStats | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Masquer une annonce vaut jusqu'à la fermeture de l'app (rien n'est enregistré) : l'état vit ici,
  // pas dans l'écran Aujourd'hui, démonté à chaque changement d'écran.
  const [dismissed, setDismissed] = useState<ReadonlySet<AnnouncementKind>>(new Set())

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

  const settings = () => open({ name: 'settings', from: screen })
  const scene = (stageId: string) => open({ name: 'scene', stageId, from: screen })
  const selectTab = (tab: TabName) => {
    if (tab !== screen.name) open({ name: tab })
  }

  return (
    <BackProvider api={api}>
      {renderScreen(screen)}
      {isTab(screen) && <TabBar current={screen.name} onSelect={selectTab} />}
    </BackProvider>
  )

  function renderScreen(current: Screen) {
    switch (current.name) {
      case 'session':
        return (
          <SessionScreen
            engine={engine}
            speech={speech}
            connectAi={connectAi}
            onFinish={(summary) => open({ name: 'done', summary }, { replace: true })}
            onPause={goHome}
          />
        )
      case 'done':
        return <DoneScreen summary={current.summary} onHome={goHome} />
      case 'settings':
        return (
          <SettingsScreen
            engine={engine}
            speech={speech}
            connectAi={connectAi}
            onBack={back}
            onPlacement={() => open({ name: 'placement', from: current })}
          />
        )
      case 'placement':
        return (
          <PlacementScreen
            engine={engine}
            speech={speech}
            onDone={back}
            backLabel={current.from.name === 'settings' ? 'Retour aux réglages' : undefined}
          />
        )
      case 'journey':
        return (
          <JourneyScreen
            engine={engine}
            onSettings={settings}
            onStart={() => open({ name: 'session' })}
            onScene={scene}
            onConversation={(stageId) => open({ name: 'conversation', stageId })}
          />
        )
      case 'conversation':
        return <ConversationScreen engine={engine} speech={speech} connectAi={connectAi} stageId={current.stageId} onDone={back} />
      case 'carnet':
        return <CarnetScreen engine={engine} />
      case 'scene':
        // La croix revient d'où l'on vient, comme le bouton retour ; la fin de scène mène à l'accueil.
        return <SceneScreen engine={engine} speech={speech} connectAi={connectAi} stageId={current.stageId} onDone={goHome} onQuit={back} />
      case 'home':
        return (
          <TodayScreen
            stats={stats}
            failed={failed}
            onRetry={() => setAttempt(attempt + 1)}
            onStart={() => open({ name: 'session' })}
            onSettings={settings}
            onJourney={() => open({ name: 'journey' })}
            onScene={() => stats && scene(stats.stage.stage.id)}
            onPlacement={() => open({ name: 'placement', from: current })}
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
            dismissed={dismissed}
            onDismiss={(kind) => setDismissed((previous) => new Set([...previous, kind]))}
          />
        )
    }
  }
}
