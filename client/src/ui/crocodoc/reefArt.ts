// Lumo (the anglerfish, Schnappalarm's mascot) and Kora as flat faces on a 64×64 canvas, for every place that
// draws them without 3D: icons, profile pictures, the box lid.

const eyes = [21, 43]
  .map((x) => `<circle cx="${x}" cy="30" r="8" fill="#fff"/><circle cx="${x}" cy="30.5" r="5.6" fill="#38e2ce"/><circle cx="${x}" cy="31" r="4.4" fill="#0b1431"/><circle cx="${x - 1.8}" cy="29" r="1.8" fill="#fff"/>`)
  .join('');

const grin = '<path d="M16 43Q32 40 48 43Q45 55 32 55Q19 55 16 43Z" fill="#601f40"/><path d="M19 42.6l3 5 3-5.6 3 5.4 4-6 4 6 3-5.4 3 5.6 3-5Z" fill="#fffbed"/>';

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
