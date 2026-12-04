import type { TabName } from '../navigation'
import { Icon, type IconName } from './Icon'

const TABS: { name: TabName; label: string; icon: IconName }[] = [
  { name: 'home', label: 'Aujourd’hui', icon: 'sun' },
  { name: 'journey', label: 'Voyage', icon: 'map' },
  { name: 'carnet', label: 'Carnet', icon: 'notebook' },
]

/** Barre d'onglets du bas (spec redesign § 4.1) : seulement sur les trois écrans à onglet. */
export function TabBar({ current, onSelect }: { current: TabName; onSelect: (tab: TabName) => void }) {
  return (
    <nav className="tabbar" aria-label="Onglets">
      {TABS.map((tab) => (
        <button
          key={tab.name}
          type="button"
          className={tab.name === current ? 'tab tab-on' : 'tab'}
          aria-current={tab.name === current ? 'page' : undefined}
          onClick={() => onSelect(tab.name)}
        >
          <Icon name={tab.icon} />
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  )
}
