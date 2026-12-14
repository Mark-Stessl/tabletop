// Fallback names for characters whose full definition is not registered (yet).
import type { SgToken } from '@tabletop/shared';

export const TOKEN_LABEL: Record<SgToken, { de: string; en: string }> = {
  traveler: { de: 'Reisende(r) mit Hut', en: 'Traveller with Hat' },
  polarBear: { de: 'Eisbär', en: 'Polar Bear' },
  robot: { de: 'Roboter', en: 'Robot' },
  snake: { de: 'Schlange', en: 'Snake' },
  beerMug: { de: 'Bierkrug', en: 'Beer Mug' },
  redhead: { de: 'Rotschopf', en: 'Redhead' },
  capybara: { de: 'Wasserschwein', en: 'Capybara' },
  raccoon: { de: 'Business-Waschbär', en: 'Business Raccoon' },
  frog: { de: 'Frosch', en: 'Frog' },
  fox: { de: 'Fuchs', en: 'Fox' },
  ghost: { de: 'Geist', en: 'Ghost' },
  penguin: { de: 'Pinguin', en: 'Penguin' },
  astronaut: { de: 'Astronaut(in)', en: 'Astronaut' },
  duck: { de: 'Quietscheente', en: 'Rubber Duck' },
  golem: { de: 'Steinriese', en: 'Stone Giant' },
  bigBear: { de: 'Dicker Eisbär', en: 'Chonky Polar Bear' },
};
