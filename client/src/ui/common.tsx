// Shared UI bits: player colours, labels, small icons, motion presets, clipboard helper.

import type { CSSProperties } from 'react';
import type { Color, ErrorCode, GameState, Player } from '@tabletop/shared';
import { goalStart } from '@tabletop/shared';

export const COLOR_HEX: Record<Color, string> = {
  red: '#e5534b',
  blue: '#4c8df6',
  green: '#3fb27f',
  yellow: '#f2c14e',
  orange: '#f0862f',
  purple: '#a865d6',
};

export const COLOR_NAME: Record<Color, string> = {
  red: 'Rot',
  blue: 'Blau',
  green: 'Grün',
  yellow: 'Gelb',
  orange: 'Orange',
  purple: 'Lila',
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

/** pieces in the goal */
export function homeCount(state: GameState, color: Color): number {
  return (state.pieces[color] ?? []).filter((p) => p >= goalStart(state.board)).length;
}

/** Fixed texts per error code; codes without one (ROOM_CLOSED) show the message they carry. */
export const ERROR_TEXT: Partial<Record<string, string>> & Record<ErrorCode | 'KICKED' | 'HOST_UNREACHABLE' | 'HOST_GONE' | 'IMPOSTOR', string> = {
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
  IMPOSTOR: 'Der Gastgeber konnte nicht bestätigt werden. Tritt über einen frischen Einladungslink bei oder erstellt einen neuen Raum.',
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

/**
 * The online dot of a lobby seat: the remove button's little brother, all green (grey while the player is away).
 * --dot, --dot-r, --dot-rim, --dot-w, --dot-bg and --dot-lip fit it to the lobby's own ✕. One rule for every game, new ones too: top right on the seat card,
 * and nothing else goes there (a remove button sits to its left). The card must be `relative`.
 * Only a small card or name plate passes its own offsets (still top right).
 */
export function SeatDot({ on, className = 'top-[9px] right-[12px]', style }: { on: boolean; className?: string; style?: CSSProperties }) {
  return <span className={`seat-dot ${className}`} style={style} data-on={on || undefined} title={on ? 'Online' : 'Getrennt'} />;
}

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

/** the close cross; it turns a quarter when its button is hovered, in every game */
export function XIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" className="[transition:rotate_220ms_cubic-bezier(0.23,_1,_0.32,_1)] [button:hover_&]:[rotate:90deg] motion-reduce:[transition:none]" aria-hidden>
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

/**
 * "You are the host" (this tab runs the room, closing it ends the game for everyone): in a lobby a badge in
 * the game's accent colour (--coin from App.tsx) with a soft glow; in a match (compact) only the crown.
 * Its hover card explains it.
 */
export function HostChip({ compact = false }: { compact?: boolean }) {
  return (
    <span className="host-tip group/host relative inline-flex">
      {compact ? (
        <span className="host-badge inline-flex items-center justify-center h-[44px] min-w-[46px] max-[640px]:min-w-[40px] max-[400px]:min-w-[36px] cursor-help pointer-events-auto" role="note" tabIndex={0} aria-describedby="host-tip-text">
          <span className="grid [place-items:center] size-[30px] max-[640px]:size-[28px] [flex:none] rounded-[50%] [background:radial-gradient(circle_at_35%_30%,_color-mix(in_srgb,_var(--coin,_#ffd23a)_35%,_#fff),_var(--coin,_#ffd23a)_62%)] [color:var(--coin-ink,_#17120d)] [box-shadow:0_0_7px_1px_rgb(var(--glow)_/_0.55)] [&>svg]:animate-host-crown [&>svg]:motion-reduce:animate-none">
            <CrownIcon size={16} />
          </span>
          <span className="sr-only">Du bist Host – lass diesen Tab offen</span>
        </span>
      ) : (
        <span className="host-badge card-top__host" role="note" tabIndex={0} aria-describedby="host-tip-text">
          <CrownIcon size={15} /> Du bist Host
        </span>
      )}
      <span
        id="host-tip-text"
        role="tooltip"
        className={`${TIP} max-[640px]:!fixed max-[640px]:!inset-x-[16px] max-[640px]:!top-[calc(var(--safe-t,0px)+72px)] max-[640px]:!w-auto max-[640px]:!max-w-none max-[640px]:!rounded-[14px] max-[640px]:!p-[12px_16px] max-[640px]:!text-[14px] max-[640px]:![box-shadow:inset_0_0_0_1px_rgba(255,235,200,0.5),0_3px_0_#5e3b1e,0_12px_24px_-14px_rgba(0,0,0,0.8)] [color:var(--tip-ink,_#fff)] [border:2px_solid_var(--tip-line,_#ffd23a)] [background:var(--tip-bg,_#17120d)] right-[0] top-[calc(100%_+_12px)] w-[max-content] max-w-[min(260px,_70vw)] whitespace-normal group-hover/host:opacity-100 group-hover/host:translate-y-0 group-focus-within/host:opacity-100 group-focus-within/host:translate-y-0`}
      >
        <b className="block text-[14px] [color:var(--tip-head,_#ffd23a)]">Du bist Host.</b> Das Spiel läuft in diesem Tab: schließt du ihn, endet es für alle.
      </span>
    </span>
  );
}

/** the upper corners of a lobby's card: the way back on the left, the host badge on the right */
export function CardTop({ onLeave, hostTab, className = '' }: { onLeave: () => void; hostTab: boolean; className?: string }) {
  return (
    <div className={`card-top ${className}`}>
      <button type="button" className="card-top__back" onClick={onLeave} aria-label="Zurück zur Spieleauswahl">
        <BackIcon /> Zurück
      </button>
      {hostTab && <HostChip />}
    </div>
  );
}

export function BackIcon({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

/** the look of the small explanations that appear on hover */
const TIP =
  'pointer-events-none absolute z-[60] rounded-[14px] p-[10px_14px] text-left text-[13px] font-[600] not-italic [line-height:1.4] normal-case [letter-spacing:0] [box-shadow:0_14px_30px_-12px_rgba(0,_0,_0,_0.85)] opacity-0 -translate-y-[6px] [transition:opacity_0.25s_var(--ease-out),_translate_0.25s_var(--ease-out)]';

/**
 * Hover explanation for a room code in a running game; its parent needs `group relative`. It wears the
 * surface the code sits on (not the host badge's colours): pass --code-bg, --code-ink, --code-line and
 * --code-head in className.
 */
export function CodeTip({ playing, className = '' }: { playing: boolean; className?: string }) {
  return (
    <span role="tooltip" className={`${TIP} [color:var(--code-ink,_#fff8ec)] [border:2px_solid_var(--code-line,_#5a3a22)] [background:var(--code-bg,_#17120d)] left-[0] top-[calc(100%_+_10px)] w-[max-content] max-w-[min(280px,_80vw)] whitespace-normal group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 ${className}`}>
      <b className="block text-[14px] [color:var(--code-head,_inherit)]">{playing ? 'Runde läuft' : 'Einladen'}</b>
      {playing ? 'Neue Spieler kommen erst in der nächsten Runde dazu.' : 'Klick kopiert den Einladungslink.'}
    </span>
  );
}

/** how every rule book opens and closes: the veil fades, the book rises into place */
export const RULES_VEIL = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.4, ease: 'easeInOut' } } as const;
export const RULES_CARD = {
  initial: { opacity: 0, y: 48, scale: 0.92 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 24, scale: 0.95, transition: { duration: 0.25, ease: 'easeIn' } },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
} as const;

export function Spinner() {
  return <span className="size-3.5 flex-none animate-[spin_700ms_linear_infinite] rounded-full border-2 border-current border-r-transparent opacity-80" aria-hidden />;
}
