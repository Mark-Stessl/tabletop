// One short burst of confetti for the win screen (the idea is Magic UI's confetti, without a package).
import { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const COLORS = ['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6', '#fff8ec'];

export function FbConfetti({ delay = 0 }: { delay?: number }) {
  const still = useReducedMotion();
  const bits = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        x: (Math.random() - 0.5) * 90,
        up: 18 + Math.random() * 30,
        spin: (Math.random() - 0.5) * 900,
        wait: Math.random() * 0.15,
        time: 1.6 + Math.random() * 0.9,
        color: COLORS[i % COLORS.length]!,
        wide: i % 3 === 0,
      })),
    [],
  );
  if (still) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden" aria-hidden>
      {bits.map((b, i) => (
        <motion.i
          key={i}
          className={`absolute left-[50%] top-[46%] rounded-[2px] ${b.wide ? 'w-[12px] h-[6px]' : 'w-[7px] h-[11px]'}`}
          style={{ background: b.color }}
          initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
          animate={{ x: `${b.x}vw`, y: [0, `-${b.up}vh`, '55vh'], opacity: [0, 1, 1, 0], rotate: b.spin }}
          transition={{ delay: delay + b.wait, duration: b.time, ease: 'easeOut', y: { delay: delay + b.wait, duration: b.time, times: [0, 0.35, 1], ease: ['easeOut', 'easeIn'] } }}
        />
      ))}
    </div>
  );
}
