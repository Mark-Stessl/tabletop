// The welcome present: everybody with an account gets one dice skin, also those who joined before it existed.
// A parcel waits next to the player card until it is opened; opened, it shakes and the die jumps out.
import { lazy, Suspense, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import { buy, saveLook, type Account } from '../../net/account';
import { playCue, prepareCue } from '../../audio/cue';
import { diceFile, DICE, GIFT } from './dice';

const DiceStage = lazy(() => import('./DiceStage'));
/** the profile page asks for the present too */
export const OPEN_GIFT = 'tabletop:gift';
const SHAKE = `${import.meta.env.BASE_URL}unlock/geschenk-ruetteln.mp3`, OPEN = `${import.meta.env.BASE_URL}unlock/geschenk-auf.mp3`;
const OUT = [0.23, 1, 0.32, 1] as const;
const GO = 'cursor-pointer rounded-full border-0 px-[24px] py-[12px] [font:700_16px/1_var(--font-sans)] [transition:translate_0.14s_cubic-bezier(0.23,1,0.32,1),box-shadow_0.14s_ease] active:[translate:0_4px]';

const Stars = () => (
  <g fill="#ffe9b0">
    {[[22, 74, 1.6], [34, 92, 1.1], [27, 108, 1.8], [44, 80, 1.2], [78, 88, 1.7], [92, 74, 1.1], [97, 100, 1.9], [84, 110, 1.2], [42, 112, 1.1]].map(([x, y, r]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
    ))}
  </g>
);
/** night blue like the die inside, with a golden ribbon; the lid can fly off */
function Parcel({ open, className }: { open?: boolean; className?: string }) {
  // two parcels can be there at once: a shared colour would vanish together with the hidden one
  const id = useId();
  return (
    <svg viewBox="0 0 120 130" className={`overflow-visible ${className ?? ''}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-box`} x2="1" y2="1"><stop stopColor="#3b3fc4" /><stop offset="1" stopColor="#141a5c" /></linearGradient>
        <linearGradient id={`${id}-lid`} x2="0" y2="1"><stop stopColor="#5a5fe6" /><stop offset="1" stopColor="#2b30a0" /></linearGradient>
        <linearGradient id={`${id}-gold`} x2="0" y2="1"><stop stopColor="#ffe58a" /><stop offset="1" stopColor="#e09a1c" /></linearGradient>
      </defs>
      <rect x="14" y="58" width="92" height="64" rx="8" fill={`url(#${id}-box)`} />
      {/* the lid's shadow goes with it */}
      <rect x="14" y="58" width="92" height="11" fill="#0a0e3a" className="[transition:opacity_0.12s_ease]" opacity={open ? 0 : 0.5} />
      <Stars />
      <rect x="52" y="58" width="16" height="64" fill={`url(#${id}-gold)`} />
      <motion.g initial={false} animate={open ? { y: -92, x: 34, rotate: 38, opacity: 0 } : { y: 0, x: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.7, ease: OUT }} style={{ transformOrigin: '60px 50px' }}>
        <rect x="8" y="40" width="104" height="24" rx="7" fill={`url(#${id}-lid)`} />
        <rect x="52" y="40" width="16" height="24" fill={`url(#${id}-gold)`} />
        <path d="M60 41C46 41 30 34 33 22c3-11 19-8 27 19Zm0 0c14 0 30-7 27-19-3-11-19-8-27 19Z" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="7.5" strokeLinejoin="round" />
        <circle cx="60" cy="40" r="7" fill="#ffd45a" />
      </motion.g>
    </svg>
  );
}

export function Gift({ me }: { me: Extract<Account, { status: 'in' }> }) {
  const still = useReducedMotion();
  const waiting = me.diceReady && !me.ownDice.includes(GIFT);
  const [show, setShow] = useState(false);
  const [step, setStep] = useState<'shut' | 'shake' | 'open'>('shut');

  useEffect(() => {
    const ask = () => {
      setStep('shut');
      setShow(true);
    };
    window.addEventListener(OPEN_GIFT, ask);
    return () => window.removeEventListener(OPEN_GIFT, ask);
  }, []);
  useEffect(() => {
    if (!show) return;
    void prepareCue(SHAKE);
    void prepareCue(OPEN);
    // ready before the lid is off
    void import('./DiceStage').then(() => import('../../scene/dice/coat')).then((m) => m.loadSkin(GIFT)).catch(() => undefined);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setShow(false);
    };
    document.addEventListener('keydown', esc, true);
    return () => document.removeEventListener('keydown', esc, true);
  }, [show]);

  async function unpack() {
    if (step !== 'shut') return;
    setStep('shake');
    if (!still) playCue(SHAKE);
    const [got] = await Promise.all([buy('dice', GIFT), new Promise((r) => setTimeout(r, still ? 0 : 1150))]);
    if (got === 'ok') {
      playCue(OPEN);
      return setStep('open');
    }
    setStep('shut');
    toast.error('Das Geschenk klemmt gerade. Versuch es gleich nochmal.');
  }

  return (
    <>
      <AnimatePresence>
        {waiting && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: { delay: 0.6, type: 'spring', duration: 0.5, bounce: 0.3 } }}
            exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
            onClick={() => window.dispatchEvent(new Event(OPEN_GIFT))}
            className="group inline-flex cursor-pointer items-center gap-[11px] rounded-[20px] py-[8px] pl-[10px] pr-[16px] text-left text-white [border:0] [background:linear-gradient(160deg,#3a3ec0f2,#1b2070f2)] [box-shadow:inset_0_1px_0_#ffffff40,inset_0_0_0_1px_#ffd45a66,0_14px_30px_-14px_#000]"
          >
            <Parcel className="gift-hop h-[42px] w-[39px] flex-none" />
            <span className="grid gap-[3px]">
              <b className="[font:750_14.5px/1.15_var(--font-sans)]">Yo, du hast ein Geschenk!</b>
              <span className="[font:600_12.5px/1.1_var(--font-sans)] text-[#ffe08a] group-hover:underline">Jetzt abholen</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
      {createPortal(
        <AnimatePresence>
          {show && (
            <motion.div
              key="gift"
              role="dialog"
              aria-modal="true"
              aria-label="Dein Geschenk"
              className="fixed inset-0 z-[1100] grid place-items-center overflow-hidden text-[#fff6da] [background:radial-gradient(60%_60%_at_50%_46%,#1c2170f2,#070817f5)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.25 } }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              onClick={(e) => e.target === e.currentTarget && step !== 'shake' && setShow(false)}
            >
              <div className="pointer-events-none grid justify-items-center gap-[20px] text-center">
                <div className="relative grid size-[min(360px,46vh)] place-items-center">
                  <motion.span aria-hidden className="absolute inset-[-34%] rounded-full [background:radial-gradient(#ffe9a8cc,#7a86ff55_38%,#0000_68%)]" initial={false} animate={step === 'open' ? { opacity: [0, 1, 0.42], scale: [0.6, 1.1, 1] } : { opacity: 0, scale: 0.6 }} transition={{ duration: 0.9, ease: OUT }} />
                  <motion.button
                    type="button"
                    aria-label="Geschenk öffnen"
                    disabled={step !== 'shut'}
                    onClick={() => void unpack()}
                    className={`absolute size-[78%] cursor-pointer border-0 bg-transparent p-0 ${step === 'open' ? '' : 'pointer-events-auto'} ${step === 'shake' && !still ? 'gift-shake' : ''}`}
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={step === 'open' ? { opacity: 0, y: 70, scale: 0.94, transition: { delay: 0.32, duration: 0.45, ease: OUT } } : { scale: 1, opacity: 1, y: 0, transition: { type: 'spring', duration: 0.5, bounce: 0.3 } }}
                    whileHover={step === 'shut' ? { scale: 1.03 } : undefined}
                  >
                    <Parcel open={step === 'open'} className="size-full" />
                  </motion.button>
                  {/* the die lies ready inside the parcel: setting it up takes a moment, and that would show in the jump */}
                  <motion.div className={`absolute inset-0 ${step === 'open' ? 'pointer-events-auto' : 'pointer-events-none'}`} initial={false} animate={step === 'open' ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: still ? 1 : 0.5, y: still ? 0 : 60 }} transition={step === 'open' ? { delay: 0.12, type: 'spring', duration: 0.8, bounce: 0.35 } : { duration: 0 }}>
                      <Suspense fallback={<img src={diceFile(GIFT, 'bild')} alt="" className="size-full" />}>
                        <DiceStage skin={GIFT} className="size-full" />
                      </Suspense>
                  </motion.div>
                </div>
                <div className="grid min-h-[136px] content-start justify-items-center gap-[8px]">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.div key={step === 'open' ? 'got' : 'wait'} className="grid justify-items-center gap-[8px]" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: step === 'open' ? 0.35 : 0, duration: 0.3, ease: OUT } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                      <b className="[font:700_32px/1.1_Georgia,serif]">{step === 'open' ? DICE[GIFT]!.name : 'Willkommen!'}</b>
                      <span className="opacity-80 [font:500_16px/1.4_var(--font-sans)]">{step === 'open' ? 'Nachtblaues Glas, in dem goldene Sterne funkeln.' : 'Schön, dass du ein Konto hast. Klick auf das Geschenk.'}</span>
                      {step === 'open' && (
                        <span className="pointer-events-auto mt-[8px] flex gap-[12px]">
                          <button type="button" className={`${GO} text-[#3a2206] [background:linear-gradient(#ffeb9c,#ffc53a_55%,#d68a0e)] [box-shadow:0_4px_0_#7a4a08] active:[box-shadow:0_0_0_#7a4a08]`} onClick={() => (void saveLook({ dice: GIFT }), setShow(false))}>
                            Gleich benutzen
                          </button>
                          <button type="button" className={`${GO} bg-[#ffffff1c] text-[#fff6da] [box-shadow:0_4px_0_#0006] active:[box-shadow:0_0_0_#0006]`} onClick={() => setShow(false)}>
                            Später
                          </button>
                        </span>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
