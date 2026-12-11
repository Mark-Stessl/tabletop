// "Connection lost" pill shown while the socket reconnects.

import { AnimatePresence, motion } from 'motion/react';
import { SPRING, Spinner } from './common';

export function ConnectionBanner({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed top-[calc(var(--safe-t)+12px)] left-1/2 z-60 inline-flex items-center gap-2.5 rounded-full border border-[rgba(240,165,92,0.4)] bg-[rgba(46,28,16,0.88)] px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-[#ffd9b0] shadow-[0_12px_30px_-12px_rgba(0,0,0,0.7)] backdrop-blur-[16px]"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -12, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: -8, x: '-50%', transition: { duration: 0.15 } }}
          transition={SPRING}
        >
          <Spinner />
          Verbindung verloren – verbinde neu…
        </motion.div>
      )}
    </AnimatePresence>
  );
}
