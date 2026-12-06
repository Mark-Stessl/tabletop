// Cosmetic options for the attic (stage 4+): time of day and weather. Everything that changes with
// them (the painted skyline, light colours and strengths, fog) is read from one `AtticLook`, so
// adding e.g. 'night' or 'rain' later means adding a look here, not rewriting the room or lights.
// Only evening / clear exists for now.

export type AtticTimeOfDay = 'evening';
export type AtticWeather = 'clear';

export interface AtticTheme {
  time: AtticTimeOfDay;
  weather: AtticWeather;
}

export const DEFAULT_ATTIC_THEME: AtticTheme = { time: 'evening', weather: 'clear' };

export interface LightSpec {
  color: string;
  intensity: number;
}

export interface AtticLook {
  /** the painted view outside: sky gradient stops [offset 0 = top .. 1 = horizon, colour] */
  sky: [number, string][];
  /** sun (below the horizon) glow: horizontal position 0..1 in the panorama, colour */
  sun: { u: number; color: string };
  /** cloud tint (lit undersides) and body */
  clouds: { lit: string; body: string; count: number };
  /** distant hills, then far / mid / near building layers (silhouette colours) */
  hills: string;
  city: [string, string, string];
  /** warm window lights in the buildings: colour and share of lit windows per layer */
  windows: { color: string; lit: [number, number, number] };
  stars: number;

  // ---- lights ----
  /** shadow-casting spot over the table (the readable "pool of light" on the board) */
  key: LightSpec;
  /** the pendant lamps' warm point lights */
  pendant: LightSpec;
  /** light coming in through the big gable window */
  window: LightSpec;
  /** cool fill from the roof windows */
  skylight: LightSpec;
  hemi: { sky: string; ground: string; intensity: number };
  ambient: number;
  envIntensity: number;
  fog: { color: string; near: number; far: number };
  background: string;
}

const EVENING_CLEAR: AtticLook = {
  sky: [
    [0, '#1f2550'],
    [0.22, '#363a6c'],
    [0.45, '#6b5487'],
    [0.64, '#b9707f'],
    [0.82, '#e9935f'],
    [0.94, '#f8b56c'],
    [1, '#ffd393'],
  ],
  sun: { u: 0.64, color: '#ffc77e' },
  clouds: { lit: '#f3a77f', body: '#6f5c86', count: 9 },
  hills: '#5e4f78',
  city: ['#6f5d85', '#45395c', '#251f33'],
  windows: { color: '#ffcf7e', lit: [0.06, 0.09, 0.11] },
  stars: 70,

  key: { color: '#ffd9ad', intensity: 2.3 },
  pendant: { color: '#ffa95c', intensity: 520 },
  window: { color: '#6f6fb0', intensity: 0.18 },
  skylight: { color: '#7b8cc8', intensity: 0.14 },
  hemi: { sky: '#9aa0c8', ground: '#4a3020', intensity: 0.3 },
  ambient: 0.06,
  envIntensity: 0.62,
  fog: { color: '#1f1712', near: 110, far: 340 },
  background: '#0b0807',
};

const LOOKS: Record<AtticTimeOfDay, Record<AtticWeather, AtticLook>> = {
  evening: { clear: EVENING_CLEAR },
};

export function atticLook(theme: AtticTheme = DEFAULT_ATTIC_THEME): AtticLook {
  return LOOKS[theme.time]?.[theme.weather] ?? EVENING_CLEAR;
}
