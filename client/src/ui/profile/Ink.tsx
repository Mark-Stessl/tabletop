// Ink that hits the page when a colour is bought: every blot lands with its sound, then runs down and is gone.
import { motion, useReducedMotion } from 'motion/react';

/** [seconds, across %, down %, size px] */
const HITS = [[0.055, 20, 26, 230], [0.165, 78, 34, 220], [0.265, 32, 74, 240], [0.365, 82, 78, 230], [0.515, 50, 40, 430]] as const;
/** a blot: a round middle, arms of uneven length with a drop at the end, a few drops that flew further */
function blot(seed: number) {
  let s = seed * 9301 + 49297;
  const r = (a: number, b: number) => a + ((s = (s * 9301 + 49297) % 233280) / 233280) * (b - a);
  const n = 11, p = (a: number, d: number) => `${(50 + Math.cos(a) * d).toFixed(1)} ${(50 + Math.sin(a) * d).toFixed(1)}`;
  let body = '', drops = '';
  for (let i = 0; i < n; i++) {
    const a = ((i + r(-0.2, 0.2)) / n) * Math.PI * 2, step = (Math.PI * 2) / n, tip = i % 2 ? r(31, 36) : r(38, 47), w = r(0.1, 0.16);
    body += `${i ? 'L' : 'M'}${p(a - step / 2, 25)}Q${p(a - w, 25)} ${p(a - w * 0.55, tip - 3)}Q${p(a, tip + 5)} ${p(a + w * 0.55, tip - 3)}Q${p(a + w, 25)} ${p(a + step / 2, 25)}`;
    if (i % 3 === 0) { const q = r(1.2, 2.8), [x, y] = p(a + 0.12, tip + r(5, 9)).split(' '); drops += `M${+x! - q} ${y}a${q} ${q} 0 1 0 ${2 * q} 0a${q} ${q} 0 1 0 ${-2 * q} 0Z`; }
  }
  return `${body}Z${drops}`;
}

const BLOTS = HITS.map((h, i) => ({ h, d: blot(i * 7 + 5), turn: i * 67 }));

export function Ink({ color }: { color: string }) {
  const still = useReducedMotion();
  if (still) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[35] overflow-clip">
      {BLOTS.map(({ h: [t, x, y, size], d, turn }, i) => (
        <motion.svg
          key={i}
          viewBox="0 0 100 100"
          className="absolute overflow-visible"
          style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
          initial={{ opacity: 0, scaleX: 0.25, scaleY: 0.25, y: 0 }}
          animate={{ opacity: [0, 1, 1, 1, 0], scaleX: [0.25, 1.08, 1, 1, 0.94], scaleY: [0.25, 1.08, 1, 1.04, 1.3], y: [0, 0, 0, 6, 90] }}
          transition={{ delay: t - 0.02, duration: 1.25, times: [0, 0.07, 0.13, 0.55, 1], ease: ['easeOut', 'easeOut', 'linear', 'easeIn'] }}
        >
          <g transform={`rotate(${turn} 50 50)`}>
            <path d={d} fill={`color-mix(in srgb, ${color} 72%, #000)`} transform="translate(0.9 1.2)" />
            <path d={d} fill={color} />
          </g>
          <path d="M36 38q5-9 15-9" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />
          <circle cx="33" cy="45" r="1.7" fill="#fff" fillOpacity=".6" />
        </motion.svg>
      ))}
    </div>
  );
}
