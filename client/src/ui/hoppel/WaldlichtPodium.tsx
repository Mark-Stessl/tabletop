import { motion, useReducedMotion } from 'motion/react';
import rabbits from './waldlicht-rabbits.webp?url';

type Place = { name: string; seat: number };

/** The sprite sheet uses the same seat order as HP_FUR, independent of the ranking. */
export function WaldlichtPodium({ places, revealAt }: { places: Place[]; revealAt: (i: number) => number }) {
  const reduced = useReducedMotion();
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'end', height: 150, marginBottom: 8, gap: 4 }}>
      {[1, 0, 2, 3].map(rank => {
        const player = places[rank];
        if (!player) return null;
        const delay = reduced ? 0 : revealAt(rank);
        return (
          <motion.div key={rank} title={player.name} aria-label={`Platz ${rank + 1}: ${player.name}`}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay, duration: 0.14 }} style={{ position: 'relative', width: '23%', maxWidth: 68 }}>
            <motion.div animate={{ y: reduced ? 0 : [0, -12, 0] }} transition={{ delay, duration: 0.42 }}>
              {rank === 0 && <svg viewBox="0 0 42 21" width="31" aria-hidden style={{ display:'block', margin:'0 auto -1px' }}>
                <path d="M5 18 2 4l11 6L21 1l8 9 11-6-4 14Z" fill="#ffca31" stroke="#975218" strokeWidth="2"/>
              </svg>}
              <div style={{ height: 64, width: 49, margin: '0 auto -3px', position: 'relative', zIndex: 1,
                background: `url("${rabbits}") ${player.seat * 100 / 3}% center / 400% 100% no-repeat` }} />
            </motion.div>
            <div style={{ height: 42 - rank * 8, borderRadius: '28% 28% 12% 12%', textAlign: 'center',
              borderTop: '5px solid #e8a448', color: '#fff2ca', font: '900 13px/1 system-ui',
              display: 'grid', placeItems: 'center', background: 'repeating-linear-gradient(85deg,#80401c 0 6px,#a45625 6px 12px,#713418 12px 14px)' }}>
              {rank + 1}
            </div>
            <div style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', color: '#4a2611', font: 'bold 12px/18px system-ui', textAlign: 'center' }}>{player.name}</div>
          </motion.div>
        );
      })}
    </div>
  );
}
