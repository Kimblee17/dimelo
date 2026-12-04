/**
 * Icônes de l'interface (Tabler Icons, tracé seul). Importées une à une : le paquet compte des milliers
 * d'icônes, l'app n'embarque que celles-ci. Toujours décoratives : le bouton qui les porte a son libellé.
 */
import IconAlertCircle from '@tabler/icons-react/icons/IconAlertCircle'
import IconArrowLeft from '@tabler/icons-react/icons/IconArrowLeft'
import IconCheck from '@tabler/icons-react/icons/IconCheck'
import IconChevronDown from '@tabler/icons-react/icons/IconChevronDown'
import IconFlame from '@tabler/icons-react/icons/IconFlame'
import IconMap2 from '@tabler/icons-react/icons/IconMap2'
import IconMicrophone from '@tabler/icons-react/icons/IconMicrophone'
import IconNotebook from '@tabler/icons-react/icons/IconNotebook'
import IconSettings from '@tabler/icons-react/icons/IconSettings'
import IconSun from '@tabler/icons-react/icons/IconSun'
import IconVolume from '@tabler/icons-react/icons/IconVolume'
import IconX from '@tabler/icons-react/icons/IconX'

const ICONS = {
  alert: IconAlertCircle,
  back: IconArrowLeft,
  check: IconCheck,
  chevronDown: IconChevronDown,
  flame: IconFlame,
  map: IconMap2,
  mic: IconMicrophone,
  notebook: IconNotebook,
  settings: IconSettings,
  sun: IconSun,
  volume: IconVolume,
  close: IconX,
} as const

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 22, className }: { name: IconName; size?: number; className?: string }) {
  const Component = ICONS[name]
  return <Component size={size} stroke={2} aria-hidden="true" focusable="false" className={className} />
}
