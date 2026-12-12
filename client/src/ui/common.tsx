// Shared UI bits: player colours, labels, small icons, motion presets, clipboard helper.

import type { CSSProperties } from 'react';
import type { Color, ErrorCode, GameState, Player } from '@tabletop/shared';

export const COLOR_HEX: Record<Color, string> = {
  red: '#e5534b',
  blue: '#4c8df6',
  green: '#3fb27f',
  yellow: '#f2c14e',
};

export const COLOR_NAME: Record<Color, string> = {
  red: 'Rot',
  blue: 'Blau',
  green: 'Grün',
  yellow: 'Gelb',
};

/** sets --pc (player colour) for CSS */
export function pc(color: Color): CSSProperties {
  return { ['--pc' as string]: COLOR_HEX[color] } as CSSProperties;
}

export function playerByColor(state: GameState, color: Color): Player | undefined {
  return state.players.find((p) => p.color === color);
}

export function nameOf(state: GameState, color: Color): string {
  return playerByColor(state, color)?.name ?? COLOR_NAME[color];
}

/** pieces in the goal (progress 40..43) */
export function homeCount(state: GameState, color: Color): number {
  return (state.pieces[color] ?? []).filter((p) => p >= 40).length;
}

/** Fixed texts per error code; codes without one (ROOM_CLOSED) show the message they carry. */
export const ERROR_TEXT: Partial<Record<string, string>> & Record<ErrorCode | 'KICKED' | 'HOST_UNREACHABLE' | 'HOST_GONE', string> = {
  ROOM_NOT_FOUND: 'Diesen Raum gibt es nicht (mehr).',
  ROOM_FULL: 'Der Raum ist schon voll.',
  ALREADY_STARTED: 'Das Spiel läuft schon.',
  NOT_HOST: 'Nur der Host kann das.',
  NOT_YOUR_TURN: 'Du bist gerade nicht dran.',
  ILLEGAL_MOVE: 'Dieser Zug ist nicht erlaubt.',
  TOKEN_TAKEN: 'Diese Figur hat schon jemand anderes gewählt.',
  BAD_REQUEST: 'Da ist etwas schiefgelaufen.',
  KICKED: 'Du wurdest aus dem Raum entfernt.',
  HOST_UNREACHABLE: 'Verbindung zum Host nicht möglich. Prüf deine Internetverbindung.',
  HOST_GONE: 'Der Host ist nicht mehr da.',
};

/** Toast lifetimes: short info, a little longer for errors. Never Infinity. */
export const TOAST_MS = 2500;
export const ERROR_TOAST_MS = 4000;

/** Emil-style curves: strong ease-out for entering, short springs for presence. */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
export const SPRING = { type: 'spring', duration: 0.25, bounce: 0.18 } as const;

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  // http on a LAN IP has no Clipboard API — classic fallback
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

type IconProps = { size?: number };

export function CrownIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M3 7.5 7.5 11 12 4l4.5 7L21 7.5 19 18H5L3 7.5Zm2 12h14v1.5H5V19.5Z" />
    </svg>
  );
}

export function LinkIcon({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
    </svg>
  );
}

export function CheckIcon({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </svg>
  );
}

export function XIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function PlusIcon({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function BotIcon({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 4v4M9 14h.01M15 14h.01" />
    </svg>
  );
}

export function DoorIcon({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3" />
    </svg>
  );
}

/** true on devices with a keyboard and mouse: keyboard hints ("Leertaste") only make sense there */
export const HAS_KEYS = typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

/** "This tab runs the room": closing it ends the game for everyone. */
export function HostChip() {
  return (
    <span className="host-tip relative inline-flex">
      <span className="host-chip glass" role="note" tabIndex={0} aria-describedby="host-tip-text">
        <CrownIcon size={12} />
        <span className="max-[640px]:hidden">Du bist Host – lass diesen Tab offen</span>
        <span className="hidden max-[640px]:inline">Host<span className="max-[400px]:hidden"> · Tab offen lassen</span></span>
      </span>
      <span className="host-tip__bubble absolute top-[calc(100%_+_10px)] right-[0] z-[60] w-[max-content] max-w-[min(240px,_70vw)] p-[9px_12px] rounded-[12px] [background:rgba(20,_16,_10,_0.94)] [border:1px_solid_rgba(255,_210,_110,_0.45)] [color:#f6ecd8] text-[12.5px] font-[500] [line-height:1.4] whitespace-normal text-left [box-shadow:0_14px_30px_-12px_rgba(0,_0,_0,_0.7)] opacity-[0] [transform:translateY(-4px)_scale(0.97)] [transform-origin:top_right] pointer-events-none [transition:opacity_160ms_ease-out,_transform_180ms_cubic-bezier(0.23,_1,_0.32,_1)] before:content-[''] before:absolute before:top-[-6px] before:right-[14px] before:w-[10px] before:h-[10px] before:[background:inherit] before:[border-left:inherit] before:[border-top:inherit] before:[transform:rotate(45deg)] motion-reduce:[transition:opacity_120ms] motion-reduce:[transform:none]" id="host-tip-text" role="tooltip">
        <b>Du bist Host.</b> Das Spiel läuft in diesem Tab: schließt du ihn, endet es für alle.
      </span>
    </span>
  );
}

export function Spinner() {
  return <span className="size-3.5 flex-none animate-[spin_700ms_linear_infinite] rounded-full border-2 border-current border-r-transparent opacity-80" aria-hidden />;
}
