/** Nom affiché de chaque thème (tag) des items, par exemple pour la rafale (spec § 7). */
export const THEME_LABELS: Readonly<Record<string, string>> = {
  salutations: 'Les salutations',
  politesse: 'La politesse',
  presentation: 'Se présenter',
  questions: 'Les questions',
  ville: 'La ville',
  aeroport: 'L’aéroport',
  transports: 'Les transports',
  hotel: 'L’hôtel',
  temps: 'Le temps qui passe',
  argent: 'L’argent',
  famille: 'La famille',
  description: 'Décrire une personne',
  restaurant: 'Au restaurant',
  nourriture: 'La nourriture',
  boissons: 'Les boissons',
  lieux: 'Les lieux de la ville',
  directions: 'Les directions',
}

export function themeLabel(tag: string): string {
  return THEME_LABELS[tag] ?? tag
}
