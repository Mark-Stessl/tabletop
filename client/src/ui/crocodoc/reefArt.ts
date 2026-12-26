// Lumo (the anglerfish, Schnappalarm's mascot) and Kora as flat faces on a 64×64 canvas, for every place that
// draws them without 3D: icons, profile pictures, the box lid.

const eyes = [21, 43]
  .map((x) => `<circle cx="${x}" cy="30" r="8" fill="#fff"/><circle cx="${x}" cy="30.5" r="5.6" fill="#38e2ce"/><circle cx="${x}" cy="31" r="4.4" fill="#0b1431"/><circle cx="${x - 1.8}" cy="29" r="1.8" fill="#fff"/>`)
  .join('');

const grin = '<path d="M16 43Q32 40 48 43Q45 55 32 55Q19 55 16 43Z" fill="#601f40"/><path d="M18 42.700Q32 40.200 46 42.700L42.700 48.600L39.300 42.600L35.700 48.200L32 42L28.300 48.200L24.700 42.600L21.300 48.600Z" fill="#fffbed" stroke="#fffbed" stroke-width=".5" stroke-linejoin="round"/>';

export const LUMO_ART =
  '<path d="M31 17Q30 0 47 7" fill="none" stroke="#007fa0" stroke-width="3" stroke-linecap="round"/><circle cx="48.5" cy="9" r="5.5" fill="#ffdb70"/><circle cx="47" cy="7.5" r="1.6" fill="#fff"/>' +
  '<path d="M13 30L1 22L5 33L0 40L12 42ZM51 30L63 22L59 33L64 40L52 42Z" fill="#38e2ce"/>' +
  '<ellipse cx="32" cy="37" rx="24" ry="22" fill="#154590"/>' +
  eyes +
  grin;

export const KORA_ART =
  '<path d="M14 30L3 17M13 36L1 34M14 43L4 49M50 30L61 17M51 36L63 34M50 43L60 49" stroke="#ff4961" stroke-width="6" stroke-linecap="round"/>' +
  '<path d="M24 19L27 6L32 17L37 6L40 19Z" fill="#c22852"/>' +
  '<ellipse cx="32" cy="37" rx="23" ry="21" fill="#ff816f"/>' +
  eyes +
  grin;

export const GLIMM_ART =
  '<path d="M13 34L1 22L4 34L1 42L14 44Z M51 34L63 22L60 34L63 42L50 44Z" fill="#ff7a2f"/>' +
  '<path d="M19 20Q8 14 9 3Q20 6 26 16Z M45 20Q56 14 55 3Q44 6 38 16Z" fill="#f7b733"/>' +
  '<path d="M11 34Q11 13 32 13Q53 13 53 34Q55 58 32 58Q9 58 11 34Z" fill="#6b34b8"/>' +
  '<ellipse cx="32" cy="46" rx="17" ry="11" fill="#7d46cc"/>' +
  '<circle cx="22" cy="29" r="7.6" fill="#fff"/><circle cx="42" cy="29" r="7.6" fill="#fff"/>' +
  '<circle cx="22.5" cy="29.5" r="5.4" fill="#ffc02e"/><circle cx="41.5" cy="29.5" r="5.4" fill="#ffc02e"/>' +
  '<ellipse cx="22.5" cy="29.5" rx="2" ry="4.6" fill="#150a24"/><ellipse cx="41.5" cy="29.5" rx="2" ry="4.6" fill="#150a24"/>' +
  '<circle cx="20.5" cy="27" r="1.5" fill="#fff"/><circle cx="39.5" cy="27" r="1.5" fill="#fff"/>' +
  '<path d="M32 14L36 19L32 24L28 19Z" fill="#3ee0a0" stroke="#f7b733" stroke-width="1.6"/>' +
  '<circle cx="27" cy="43" r="2.2" fill="#150a24"/><circle cx="37" cy="43" r="2.2" fill="#150a24"/>' +
  '<path d="M21 50Q32 56 43 50" fill="none" stroke="#2a1248" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M24 51l3 5 2-4z M40 51l-3 5-2-4z" fill="#fff"/>';
