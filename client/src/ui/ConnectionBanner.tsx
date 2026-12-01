// "Connection lost" pill shown while the socket reconnects.

import { AnimatePresence, motion } from 'motion/react';
import { SPRING, Spinner } from './common';

export function ConnectionBanner({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="conn-banner"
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
