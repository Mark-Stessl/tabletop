// The welcome present: everybody with an account gets one dice skin, also those who joined before it existed.
// A parcel waits next to the player card until it is opened; opened, it shakes and the die jumps out.
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import { buy, saveLook, type Account } from '../../net/account';
import { playCue, prepareCue } from '../../audio/cue';
import type { GiftStep } from './GiftStage';
import { diceFile, DICE, GIFT } from './dice';

const GiftStage = lazy(() => import('./GiftStage'));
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
/** ms: the box tips three times, the bow comes undone, light and drum roll until the die jumps out (as long as the sounds) */
const SHAKING = 1600, UNTYING = 900, ROLLING = 1340;
/** the small one in the corner; the one that is opened is GiftStage */
function Parcel({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 120 130" className={`overflow-visible ${className ?? ''}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-box`} x2="1" y2="1"><stop stopColor="#3b3fc4" /><stop offset="1" stopColor="#141a5c" /></linearGradient>
        <linearGradient id={`${id}-lid`} x2="0" y2="1"><stop stopColor="#5a5fe6" /><stop offset="1" stopColor="#2b30a0" /></linearGradient>
        <linearGradient id={`${id}-gold`} x2="0" y2="1"><stop stopColor="#ffe58a" /><stop offset="1" stopColor="#e09a1c" /></linearGradient>
      </defs>
      <rect x="14" y="58" width="92" height="64" rx="8" fill={`url(#${id}-box)`} />
      <rect x="14" y="58" width="92" height="11" fill="#0a0e3a" opacity="0.5" />
      <Stars />
      <rect x="8" y="40" width="104" height="24" rx="7" fill={`url(#${id}-lid)`} />
      <rect x="52" y="40" width="16" height="82" fill={`url(#${id}-gold)`} />
      {[-1, 1].map((s) => (
        <path key={s} d={`M60 41c${s * 14} 0 ${s * 30} -7 ${s * 27} -19c${s * -3} -11 ${s * -19} -8 ${s * -27} 19Z`} fill="none" stroke={`url(#${id}-gold)`} strokeWidth="7.5" strokeLinejoin="round" />
      ))}
      <circle cx="60" cy="40" r="7" fill="#ffd45a" />
    </svg>
  );
}

export function Gift({ me }: { me: Extract<Account, { status: 'in' }> }) {
  const still = useReducedMotion();
  const waiting = me.diceReady && !me.ownDice.includes(GIFT);
  const [show, setShow] = useState(false);
  const [step, setStep] = useState<GiftStep>('shut');
  /** counts openings: one that was closed halfway does not go on in the next */
  const run = useRef(0);
  const hush = useRef(() => {});

  useEffect(() => {
    const ask = () => {
      run.current++;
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
    void import('./GiftStage').then(() => import('../../scene/dice/coat')).then((m) => m.loadSkin(GIFT)).catch(() => undefined);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setShow(false);
    };
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('keydown', esc, true);
      hush.current();
    };
  }, [show]);

  async function unpack() {
    if (step !== 'shut') return;
    const mine = ++run.current, pause = (ms: number) => new Promise((r) => setTimeout(r, still ? 0 : ms));
    const next = (s: GiftStep) => mine === run.current && setStep(s);
    next('shake');
    if (!still) hush.current = playCue(SHAKE);
    const [got] = await Promise.all([buy('dice', GIFT), pause(SHAKING).then(() => next('untie')).then(() => pause(UNTYING))]);
    if (mine !== run.current) return;
    if (got === 'ok') {
      next('lid');
      hush.current = playCue(OPEN);
      await pause(ROLLING);
      return next('open');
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
              onClick={(e) => e.target === e.currentTarget && (step === 'shut' || step === 'open') && setShow(false)}
            >
              <div className="pointer-events-none grid justify-items-center gap-[20px] text-center">
                <div className="relative grid size-[min(360px,46vh)] place-items-center">
                  {/* the picture is larger than its place: lid, light and die need the room */}
                  <motion.div
                    className="absolute inset-0"
                    initial={{ scale: 0.92, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1, transition: { type: 'spring', duration: 0.5, bounce: 0.3 } }}
                    whileHover={step === 'shut' ? { scale: 1.03 } : undefined}
                  >
                    <Suspense fallback={null}>
                      <GiftStage step={step} still={!!still} className={`absolute left-[-80%] top-[-42%] h-[160%] w-[260%] ${step === 'open' ? 'pointer-events-auto cursor-grab touch-none active:cursor-grabbing' : ''}`} />
                    </Suspense>
                    {step === 'shut' && <button type="button" aria-label="Geschenk öffnen" onClick={() => void unpack()} className="pointer-events-auto absolute inset-[8%] cursor-pointer border-0 bg-transparent p-0" />}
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
