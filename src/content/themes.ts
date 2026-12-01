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
  meteo: 'La météo',
  vetements: 'Les vêtements',
  couleurs: 'Les couleurs',
  jours: 'Les jours de la semaine',
  heures: 'Les heures',
  routine: 'La routine',
  metiers: 'Les métiers',
  etudes: 'Les études',
  parcours: 'Raconter son parcours',
  nombres: 'Les nombres',
  marche: 'Au marché',
  quantites: 'Les quantités',
  demonstratifs: 'Les démonstratifs',
}

export function themeLabel(tag: string): string {
  return THEME_LABELS[tag] ?? tag
}
