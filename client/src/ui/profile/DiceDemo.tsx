// "Ausprobieren": a window with a tray where every die can be thrown and shows what flies off it, owned or not.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { DICE, DICE_SHOWN, diceFile } from './dice';
import { prepareTable } from './DiceStage';
import type { Tray } from './DiceTray';

const OUT = [0.23, 1, 0.32, 1] as const;

export default function DiceDemo({ skin, onClose }: { skin: number; onClose: () => void }) {
  const [id, setId] = useState(skin);
  const [there, setThere] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const tray = useRef<Tray | null>(null);
  const wanted = useRef(id);
  wanted.current = id;

  useEffect(() => {
    let gone = false;
    let canvas: HTMLCanvasElement | undefined;
    void prepareTable(skin).then(async (table) => {
      const t = await table?.tray();
      if (!t || gone) return;
      canvas = table!.canvas;
      canvas.style.transition = 'none';
      canvas.style.opacity = '1';
      host.current!.append(canvas);
      tray.current = t;
      t.start(wanted.current);
      setThere(true);
    }).catch(() => undefined);
    return () => {
      gone = true;
      tray.current?.stop();
      tray.current = null;
      if (canvas?.parentNode === host.current) canvas?.remove();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    // before the page behind it hears the key
    document.addEventListener('keydown', esc, true);
    return () => document.removeEventListener('keydown', esc, true);
  }, [onClose]);

  const pick = (i: number) => {
    setId(i);
    tray.current?.skin(i);
  };
  return (
    <motion.div
      className="fixed inset-0 z-[1010] grid place-items-center bg-[#0c0704d9] p-[18px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.2 } }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Würfel ausprobieren"
        className="relative w-[min(860px,100%,calc((100dvh-220px)*1.62))] overflow-clip rounded-[26px] [background:linear-gradient(180deg,#2a1d12,#17100a)] [box-shadow:inset_0_1px_0_#ffffff33,0_0_0_1px_#f7d98a55,0_40px_70px_-20px_#000]"
        initial={{ transform: 'translateY(14px) scale(0.96)' }}
        animate={{ transform: 'translateY(0px) scale(1)', transition: { duration: 0.36, ease: OUT } }}
        exit={{ transform: 'translateY(6px) scale(0.98)', transition: { duration: 0.18, ease: OUT } }}
      >
        <header className="flex items-center justify-between p-[14px_14px_0_22px]">
          <h2 className="![margin:0] !text-[20px] ![color:#f4ead0] [font-family:Georgia,serif]">{DICE[id]!.name}</h2>
          <button type="button" aria-label="Schließen" onClick={onClose} className="grid size-[40px] cursor-pointer place-items-center rounded-full border-0 bg-[#ffffff14] p-0 text-[#f4ead0] [transition:background-color_0.16s,scale_0.16s] hover:bg-[#ffffff2b] active:[scale:0.94]">
            <svg viewBox="0 0 24 24" width="18" height="18" className="block" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <div ref={host} className={`aspect-[1.62] w-full select-none [transition:opacity_0.25s_ease-out] ${there ? 'opacity-100' : 'opacity-0'}`} />
        <footer className="flex flex-wrap items-center justify-between gap-[14px] p-[0_18px_20px]">
          <div className="flex flex-1 flex-wrap gap-[7px]">
            {DICE_SHOWN.map((i) => [DICE[i]!, i] as const).map(([d, i]) => (
              <button
                key={d.name}
                type="button"
                title={d.name}
                aria-label={d.name}
                aria-pressed={id === i}
                onClick={() => pick(i)}
                className="grid size-[50px] cursor-pointer place-items-center rounded-[13px] p-0 [border:2px_solid_#0006] [background:#2c2013] [box-shadow:inset_0_3px_10px_#0009] [transition:border-color_0.16s,translate_0.16s,scale_0.16s] hover:[border-color:#ffffff66] hover:[translate:0_-2px] active:[scale:0.95] aria-pressed:[border-color:#ffd23a]"
              >
                <img src={diceFile(i, 'bild')} alt="" draggable={false} className="size-full" />
              </button>
            ))}
          </div>
          <button
            type="button"
            autoFocus
            onClick={() => tray.current?.roll()}
            className="h-[54px] cursor-pointer rounded-[16px] border-0 px-[34px] [background:linear-gradient(#ffd96a,#f0ae2c)] [box-shadow:inset_0_2px_0_#fff3c4,0_5px_0_#8a5a10] [color:#3a2206] [font:800_18px/1_var(--font-sans)] [transition:translate_0.12s,box-shadow_0.12s,filter_0.16s] hover:[filter:brightness(1.06)] active:[box-shadow:inset_0_2px_0_#fff3c4,0_1px_0_#8a5a10] active:[translate:0_4px]"
          >
            Würfeln
          </button>
        </footer>
      </motion.div>
    </motion.div>
  );
}
