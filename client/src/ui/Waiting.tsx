// Shown over the table while other players are still loading theirs.

import { motion } from 'motion/react';

export function Waiting({ names }: { names: string[] }) {
  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-[40] grid place-items-center p-[16px] [background:rgba(10,7,5,0.55)]"
      role="status"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { delay: 0.35 } }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
    >
      <div className="waiting-card grid justify-items-center gap-[10px] rounded-[20px] p-[20px_30px] text-center [background:rgba(24,18,14,0.94)] [color:#fff3d6] [border:1px_solid_rgba(255,220,160,0.35)] [box-shadow:0_20px_50px_-20px_#000]">
        <span className="flex gap-[7px]" aria-hidden>
          {[0, 1, 2].map((i) => (
            <motion.i key={i} className="size-[9px] rounded-full [background:#f2c76e]" animate={{ y: [0, -7, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: 'easeInOut' }} />
          ))}
        </span>
        <strong className="[font:700_20px/1.2_var(--font-display)]">Warten auf {names.join(', ')}</strong>
        <span className="text-[13px] opacity-75">Los geht’s, sobald alle den Tisch geladen haben.</span>
      </div>
    </motion.div>
  );
}
