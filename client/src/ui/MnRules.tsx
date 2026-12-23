// Flutwacht's short rulebook, from the "?" button: the goal and what each buoy does.

import { useEffect } from 'react';
import { motion } from 'motion/react';
import { ACTION_INFO, type ActionKind, type GameState } from '@tabletop/shared';
import { BUOY_ICONS } from '../scene/buoyArt';
import { RULES_CARD, RULES_VEIL, XIcon } from './common';

export function MnRules({ state, onClose }: { state: GameState; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-[40] grid [place-items:center] p-[14px] [background:rgba(3,20,30,0.66)] pointer-events-auto" {...RULES_VEIL} onClick={onClose}>
      <motion.div
        role="dialog"
        aria-label="Regeln"
        className="relative w-[min(460px,100%)] max-h-[calc(100dvh_-_28px)] overflow-auto rounded-[30px] [border:2px_solid_#c98d55] [background:linear-gradient(#134c5f,#0e3547)] [color:#f4ead0] p-[22px_20px_20px] [box-shadow:0_24px_60px_-20px_#000]"
        {...RULES_CARD}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          autoFocus
          className="absolute top-[14px] right-[14px] grid [place-items:center] size-[34px] p-0 rounded-full border-0 cursor-pointer [background:rgba(244,234,208,0.16)] [color:#f4ead0] [&>svg]:size-[13px] [transition:transform_0.15s_var(--ease-out),background_0.15s] hover:[background:#cc3a2e] active:[transform:scale(0.94)]"
          onClick={onClose}
          aria-label="Schließen"
        >
          <XIcon />
        </button>
        <h2 className="m-[0_40px_6px_0] [font:700_24px_Georgia,serif]">So spielt man Flutwacht</h2>
        <p className="m-[0_0_14px] text-[14px] [line-height:1.45] opacity-90">
          Mit einer 6 läuft ein Boot aus. Wer auf ein fremdes Boot zieht, schickt es zurück in den Hafen.{' '}
          {state.quick ? <b>Schnellspiel: 2 Boote im Ziel reichen zum Sieg.</b> : 'Bring alle vier Boote ins Ziel.'}
        </p>
        {state.actions && (
          <>
            <h3 className="m-[0_0_8px] text-[12px] font-[800] uppercase [letter-spacing:0.14em] [color:#ffc86b]">Die Bojen</h3>
            <ul className="grid gap-[8px] m-0 p-0 list-none">
              {(Object.keys(ACTION_INFO) as ActionKind[]).map((action) => (
                <li key={action} className="flex items-center gap-[12px] rounded-[18px] p-[9px_12px] [background:rgba(6,34,46,0.6)]">
                  <span className="grid [place-items:center] flex-none size-[42px] rounded-full [border:2px_solid_#fff2ca]" style={{ background: ACTION_INFO[action].color }} aria-hidden>
                    <svg viewBox="0 0 24 24" className="size-[26px]" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d={BUOY_ICONS[action]} />
                    </svg>
                  </span>
                  <span className="min-w-0">
                    <b className="block text-[14px]">{ACTION_INFO[action].name}</b>
                    <span className="block text-[13px] [line-height:1.35] opacity-85">{ACTION_INFO[action].text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
