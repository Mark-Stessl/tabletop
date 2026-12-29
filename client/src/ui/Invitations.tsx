// Invitations that arrive while Tabletop is already open (net/oneTab): the question while you are in a
// room, and the page of the new tab whose invitation went to the other one.

import { useEffect, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import type { Handover } from '../net/oneTab';
import { EASE_OUT } from './common';
import { GLASS, SERIF } from './home/StageHome';

const CODE = 'rounded-[8px] bg-[#ffffff1a] px-[8px] py-[2px] font-mono font-[800] tracking-[0.12em] text-white';
const BTN = 'h-[44px] cursor-pointer rounded-[14px] border-0 px-[18px] font-sans text-[15px] font-[750] [transition:scale_0.14s,background-color_0.2s,filter_0.2s] active:scale-[0.97]';
const QUIET = `${BTN} bg-[#ffffff17] text-white hover:bg-[#ffffff26]`;
const GO = `${BTN} bg-[#f2a65a] text-[#1b1208] hover:brightness-110`;

/** you are in a room: nothing changes until you decide */
export function InviteCard({ code, playing, host, onStay, onSwitch }: { code: string; playing: boolean; host: boolean; onStay: () => void; onSwitch: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[76px] z-[1400] flex justify-center px-[16px]">
      <motion.div
        role="alertdialog"
        aria-labelledby="invite-title"
        aria-describedby="invite-text"
        className={`pointer-events-auto flex w-[min(420px,100%)] flex-col gap-[14px] rounded-[22px] p-[20px_20px_18px] text-left text-white ${GLASS} !bg-[#14101aee]`}
        initial={{ opacity: 0, y: -18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.28, ease: EASE_OUT } }}
        exit={{ opacity: 0, y: -10, scale: 0.98, transition: { duration: 0.16 } }}
      >
        <h2 id="invite-title" className={`m-0 text-[22px] font-[700] leading-[1.15] ${SERIF}`}>
          Einladung in Raum <span className={`${CODE} text-[18px]`}>{code}</span>
        </h2>
        <p id="invite-text" className="m-0 text-[15px] leading-[1.45] text-[#ffffffc4]">
          Du bist gerade in einer {playing ? 'Partie' : 'Lobby'}. Möchtest du wechseln?
          {host ? ' Du bist Host: Für alle anderen endet dein Raum dann auch.' : ''}
        </p>
        <div className="grid grid-cols-2 gap-[10px]">
          <button type="button" className={QUIET} onClick={onStay}>Bleiben</button>
          <button type="button" className={GO} onClick={onSwitch}>Wechseln</button>
        </div>
      </motion.div>
    </div>
  );
}

/** the new tab: closes itself, and says where the invitation went if the browser keeps it open */
export function Elsewhere({ how, onHere }: { how: Handover; onHere: () => void }) {
  useEffect(() => {
    if (how === 'taken') window.close();
  }, [how]);
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-[#0c0a10] p-[24px] text-white" style={{ '--home-c': '#f2a65a' } as CSSProperties} data-elsewhere={how}>
      <motion.div
        className={`flex w-[min(460px,100%)] flex-col gap-[16px] rounded-[28px] p-[30px_28px_26px] ${GLASS}`}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.35, delay: 0.25, ease: EASE_OUT } }}
      >
        <h1 className={`m-0 text-[clamp(26px,4vw,34px)] font-[700] leading-[1.1] text-balance ${SERIF}`}>
          {how === 'inside' ? 'In diesem Raum bist du schon' : 'Geht im anderen Tab weiter'}
        </h1>
        <p className="m-0 text-[16px] leading-[1.5] text-[#ffffffc4]">
          {how === 'inside' ? 'Er ist in einem anderen Tab offen.' : 'Tabletop war schon offen, die Einladung wartet dort. Diesen Tab kannst du schließen.'}
        </p>
        <button type="button" className={`${QUIET} self-start`} onClick={onHere}>
          {how === 'inside' ? 'Hier als weiterer Spieler beitreten' : 'Lieber hier öffnen'}
        </button>
      </motion.div>
    </div>
  );
}
