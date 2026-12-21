// Lobby: big room code + copy link, four colour seats, host controls, start.

import { SeatFace, faceStyle, type Look } from './profile/SeatFace';
import { useEffect, useRef, useState, type Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { COLORS, MIN_PLAYERS, seatOrder, type BoardSize, type Color, type GameState, type Player, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../net/session';
import { play } from '../audio/sound';
import { BotIcon, CheckIcon, COLOR_NAME, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, pc, PlusIcon, XIcon } from './common';

interface Props {
  room: RoomInfo;
  state: GameState;
  playerId: string | null;
  isHost: boolean;
  /** this tab runs the room */
  hostTab: boolean;
  onAddBot: () => void;
  onBoard: (board: BoardSize) => void;
  onMap: (classic: boolean) => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

export function Lobby({ room, state, playerId, isHost, hostTab, onAddBot, onBoard, onMap, onRemove, onStart, onLeave }: Props) {
  const count = state.players.length;
  const canStart = isHost && count >= MIN_PLAYERS;
  // the server picks the colour, so offer "add bot" only on the next free seat
  const board = state.board ?? 4;
  // the classic four first, so switching boards only adds or takes away at the end
  const seats = seatOrder(board);
  const firstEmpty = seats.find((c) => !state.players.some((p) => p.color === c));
  const host = state.players.find((p) => p.id === room.hostId);

  // soft pop whenever someone (or a bot) takes a seat — not for the seats already there on entry
  const seen = useRef<Set<string> | null>(null);
  const ids = state.players.map((p) => p.id).join(',');
  useEffect(() => {
    const now = new Set(ids ? ids.split(',') : []);
    if (seen.current && [...now].some((id) => !seen.current!.has(id))) play('join');
    seen.current = now;
  }, [ids]);

  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  async function copyLink() {
    const link = roomLink(room.code);
    if (await copyText(link)) {
      setCopied(true);
      toast.success('Link kopiert', { description: 'Schick ihn an deine Mitspieler.' });
    }
    // copying failed: keep the link up long enough to copy it by hand
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  return (
    <div className="lobby mel">
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
        </div>
      </div>

      <motion.section
        className="mel__board"
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
      >
        {/* the four home corners of the board */}
        {COLORS.map((c) => (
          <span key={c} className="mel__corner absolute w-[120px] h-[120px] rounded-[50%] [background:radial-gradient(circle,_color-mix(in_srgb,_var(--pc)_35%,_transparent)_40%,_transparent_41%),_var(--pc)] opacity-[0.85] [box-shadow:inset_0_0_0_4px_rgba(255,_255,_255,_0.35)] data-[c=red]:top-[-60px] data-[c=red]:left-[-60px] data-[c=blue]:top-[-60px] data-[c=blue]:right-[-60px] data-[c=green]:bottom-[-60px] data-[c=green]:right-[-60px] data-[c=yellow]:bottom-[-60px] data-[c=yellow]:left-[-60px] max-[600px]:w-[84px] max-[600px]:h-[84px] max-[600px]:data-[c=red]:top-[-42px] max-[600px]:data-[c=blue]:top-[-42px] max-[600px]:data-[c=green]:bottom-[-42px] max-[600px]:data-[c=yellow]:bottom-[-42px] max-[600px]:data-[c=red]:left-[-42px] max-[600px]:data-[c=yellow]:left-[-42px] max-[600px]:data-[c=blue]:right-[-42px] max-[600px]:data-[c=green]:right-[-42px]" data-c={c} style={pc(c)} aria-hidden />
        ))}

        <header className="mel__head">
          <h1 className="m-[0] p-[6px_22px_8px] rounded-[14px] [background:#d9473b] [color:#fff8ec] [font-family:var(--font-display)] text-[26px] font-[700] [line-height:1.15] text-center [transform:rotate(-1.5deg)] [box-shadow:0_5px_0_#8f2a21,_0_14px_26px_-12px_rgba(140,_40,_30,_0.7)] max-[600px]:text-[21px]">Flutwacht</h1>
        </header>

        {/* the room code as four dice */}
        <div className="grid [justify-items:center] gap-[10px]">
          <p className="m-[0] text-[11px] font-[800] [letter-spacing:0.2em] uppercase [color:rgba(58,_38,_20,_0.6)]">Raumcode</p>
          <div className="flex gap-[12px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span
                key={i}
                className="mel__die"
                style={{ ...pc(COLORS[i % 4]!), ['--tilt' as string]: `${(i % 2 ? 1 : -1) * (3 + i)}deg` }}
                initial={{ opacity: 0, y: -40, rotate: -180, scale: 0.6 }}
                animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                transition={{ delay: 0.1 + i * 0.08, type: 'spring', duration: 0.6, bounce: 0.4 }}
              >
                {ch}
              </motion.span>
            ))}
          </div>
          <button className="mt-[6px] inline-flex items-center justify-center gap-[6px] rounded-[999px] p-[7px_16px] text-[14px] [border:2px_solid_#6d1f18] [background:linear-gradient(180deg,_#ef5a4c,_#cc3a2e)] [color:#fff8ec] font-[800] cursor-pointer [box-shadow:0_3px_0_#8f2a21,_0_10px_16px_-10px_rgba(140,_40,_30,_0.7)] [transition:transform_0.15s_var(--ease-out),_box-shadow_0.15s,_filter_0.15s] hover:[filter:brightness(1.08)] active:[transform:translateY(3px)] active:[box-shadow:0_0_0_#8f2a21]" onClick={copyLink}>
            <span className="relative inline-grid size-[15px] [place-items:center]">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={copied ? 'ok' : 'link'}
                  className="inline-grid [place-items:center]"
                  initial={{ opacity: 0, scale: 0.4, rotate: -30 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.4, rotate: 30 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 26 }}
                >
                  {copied ? <CheckIcon size={15} /> : <LinkIcon size={15} />}
                </motion.span>
              </AnimatePresence>
            </span>
            {copied ? 'Link kopiert' : 'Einladungslink kopieren'}
          </button>
        </div>

        <div className="flex gap-[6px]" role="radiogroup" aria-label="Karte">
          {([false, true] as const).map((classic) => (
            <button
              key={String(classic)}
              role="radio"
              aria-checked={!!state.classic === classic}
              disabled={!isHost}
              className="border-0 rounded-[999px] p-[7px_18px] text-[14px] font-[800] cursor-pointer [background:rgba(217,_71,_59,_0.14)] [color:#6d1f18] [transition:transform_120ms_var(--ease-out),background_200ms] active:enabled:[transform:scale(0.96)] disabled:cursor-default aria-checked:[background:linear-gradient(180deg,#ef5a4c,#cc3a2e)] aria-checked:[color:#fff8ec]"
              onClick={() => {
                if (!!state.classic === classic) return;
                play('click');
                onMap(classic);
              }}
            >
              {classic ? 'Klassisch' : 'Seekarte'}
            </button>
          ))}
        </div>

        {/* the host picks the board; the others see which one is on the table */}
        <div className="relative grid grid-cols-2 p-[4px] rounded-[999px] [background:rgba(217,_71,_59,_0.14)]" role="radiogroup" aria-label="Brett">
          {/* the red plate slides under the chosen board */}
          <span
            aria-hidden
            className={`absolute top-[4px] bottom-[4px] left-[4px] w-[calc(50%_-_4px)] rounded-[999px] [background:linear-gradient(180deg,_#ef5a4c,_#cc3a2e)] [box-shadow:0_3px_0_#6d1f18] [transition:translate_320ms_cubic-bezier(0.32,_0.72,_0,_1)] motion-reduce:[transition:none] ${board === 6 ? 'translate-x-full' : ''}`}
          />
          {([4, 6] as const).map((size) => (
            <button
              key={size}
              role="radio"
              aria-checked={board === size}
              disabled={!isHost || (size === 4 && count > 4)}
              className="relative m-[0] border-0 bg-transparent rounded-[999px] p-[7px_20px] text-[14px] font-[800] [color:#6d1f18] cursor-pointer [transition:transform_120ms_var(--ease-out),color_320ms] active:enabled:[transform:scale(0.96)] disabled:cursor-default aria-checked:[color:#fff8ec] disabled:aria-[checked=false]:opacity-50"
              onClick={() => {
                if (board === size) return;
                play('click');
                onBoard(size);
              }}
            >
              {state.classic ? `${size}er-Brett` : `${size} Häfen`}
            </button>
          ))}
        </div>

        <ul className="[list-style:none] m-[0] p-[0] w-full grid [grid-template-columns:1fr_1fr] gap-[12px] max-[600px]:[grid-template-columns:1fr] max-[600px]:gap-[10px]" aria-label="Plätze">
          <AnimatePresence initial={false}>
          {seats.map((color) => {
            const player = state.players.find((p) => p.color === color);
            return (
              <motion.li
                key={color}
                className="min-w-[0]"
                style={pc(color)}
                // the two extra seats of the big board unfold below the four
                initial={{ opacity: 0, height: 0, scale: 0.9, overflow: 'hidden' }}
                animate={{ opacity: 1, height: 'auto', scale: 1, transitionEnd: { overflow: 'visible' } }}
                exit={{ opacity: 0, height: 0, scale: 0.9, overflow: 'hidden' }}
                transition={{ duration: 0.34, ease: EASE_OUT }}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {player ? (
                    <Seat
                      key={player.id}
                      player={player}
                      look={room.looks?.[player.id]}
                      isMe={player.id === playerId}
                      isHost={player.id === room.hostId}
                      canRemove={isHost && player.id !== playerId}
                      onRemove={() => onRemove(player.id)}
                    />
                  ) : (
                    <EmptySeat key={`empty-${color}`} color={color} canAdd={isHost && color === firstEmpty} onAdd={onAddBot} />
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
          </AnimatePresence>
        </ul>

        <div className="w-full grid [justify-items:center] gap-[10px]">
          {isHost ? (
            <>
              <motion.button
                className="mel__start"
                data-ready={canStart || undefined}
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                <DieIcon />
                Spiel starten
                {canStart && <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,_255,_255,_0.4),transparent)]" />}
              </motion.button>
              {count < MIN_PLAYERS && <p className="m-[0] text-[13px] [color:rgba(58,_38,_20,_0.72)]">Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.</p>}
            </>
          ) : (
            <div className="waiting m-[0] text-[13px] [color:rgba(58,_38,_20,_0.72)]">
              <span className="waiting__dots" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              Warten auf {host ? host.name : 'den Host'}…
            </div>
          )}
        </div>
      </motion.section>
    </div>
  );
}

/** a die showing five */
function DieIcon() {
  return (
    <svg className="mel__die-icon w-[28px] h-[28px]" viewBox="0 0 24 24" aria-hidden>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
      {[
        [8, 8],
        [16, 8],
        [12, 12],
        [8, 16],
        [16, 16],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" />
      ))}
    </svg>
  );
}

/** a little game pawn in the seat's colour */
function Pawn({ ghost = false }: { ghost?: boolean }) {
  return (
    <svg className="mel__pawn w-[28px] h-[35px] mt-[4px] [fill:var(--pc)] [filter:drop-shadow(0_2px_0_color-mix(in_srgb,_var(--pc)_55%,_#000))] data-[ghost]:[fill:transparent] data-[ghost]:[stroke:color-mix(in_srgb,_var(--pc)_70%,_#3a2614)] data-[ghost]:[stroke-width:1.6] data-[ghost]:[stroke-dasharray:3_2.5] data-[ghost]:[filter:none] data-[ghost]:opacity-[0.7]" data-ghost={ghost || undefined} viewBox="0 0 32 40" aria-hidden>
      <ellipse cx="16" cy="36" rx="12" ry="3.5" className="mel__pawn-shadow [fill:rgba(60,_30,_10,_0.25)]" />
      <path d="M16 3a6.5 6.5 0 0 0-3.6 11.9C9.6 17 8 20.6 7 26c-.6 3 0 5 1.6 6.2C10.5 33.6 13 34 16 34s5.5-.4 7.4-1.8C25 31 25.6 29 25 26c-1-5.4-2.6-9-5.4-11.1A6.5 6.5 0 0 0 16 3Z" />
      <ellipse cx="13.5" cy="8" rx="2" ry="1.4" className="mel__pawn-shine [fill:rgba(255,_255,_255,_0.6)]" />
    </svg>
  );
}

// ref: AnimatePresence popLayout measures the leaving seat through it (React 19 passes ref as a prop)
function Seat({
  ref,
  player,
  look,
  isMe,
  isHost,
  canRemove,
  onRemove,
}: {
  ref?: Ref<HTMLDivElement>;
  player: Player;
  look: Look;
  isMe: boolean;
  isHost: boolean;
  canRemove: boolean;
  onRemove: () => void;
}) {
  return (
    <motion.div
      ref={ref}
      className="mel__seat"
      data-me={isMe || undefined}
      initial={{ opacity: 0, scale: 0.9, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
    >
      <span className="grid [place-items:center] w-[54px] h-[54px] [flex:none] rounded-[50%] [background:radial-gradient(circle,_#fffaf0_55%,_color-mix(in_srgb,_var(--pc)_40%,_#fffaf0)_56%)] [box-shadow:inset_0_2px_4px_rgba(60,_30,_10,_0.2)]" style={faceStyle(look)}>
        <motion.span initial={{ y: -18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.12, type: 'spring', duration: 0.5, bounce: 0.5 }} className="grid size-full place-items-center">
          <SeatFace look={look}>
            <Pawn />
          </SeatFace>
        </motion.span>
      </span>
      <div className="[flex:1] min-w-[0] grid gap-[4px] text-left">
        <div className="min-w-[0] text-[16px] font-[800]">
          <span className="truncate">{player.name}</span>
        </div>
        <div className="mel__seat-tags flex flex-wrap gap-[4px]">
          <span className="mel__tag" data-tone="color">
            {COLOR_NAME[player.color]}
          </span>
          {isMe && (
            <span className="mel__tag" data-tone="me">
              Du
            </span>
          )}
          {isHost && (
            <span className="mel__tag" data-tone="host" title="Host">
              <CrownIcon size={10} /> Host
            </span>
          )}
          {player.isBot && (
            <span className="mel__tag">
              <BotIcon size={10} /> Bot
            </span>
          )}
        </div>
      </div>
      {!player.isBot && <span className={canRemove ? 'conn-dot !right-[36px] !top-[13px]' : 'conn-dot'} data-on={player.connected || undefined} title={player.connected ? 'Online' : 'Getrennt'} />}
      {canRemove && (
        <button className="absolute top-[6px] right-[6px] z-[2] grid [place-items:center] size-[22px] p-[0] rounded-[50%] [border:2px_solid_#6d1f18] [background:linear-gradient(180deg,_#ef5a4c,_#cc3a2e)] [color:#fff8ec] cursor-pointer [box-shadow:0_2px_0_#8f2a21,_0_6px_10px_-4px_rgba(60,_20,_10,_0.6)] [transition:transform_0.15s_var(--ease-out),_background_0.15s] hover:[background:#8f2a21] active:[transform:scale(0.9)] [&>svg]:size-[10px]" onClick={onRemove} aria-label={`${player.name} entfernen`} title="Entfernen">
          <XIcon />
        </button>
      )}
    </motion.div>
  );
}

function EmptySeat({ ref, color, canAdd, onAdd }: { ref?: Ref<HTMLDivElement>; color: Color; canAdd: boolean; onAdd: () => void }) {
  return (
    <motion.div
      ref={ref}
      className="mel__seat mel__seat--empty"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={{ duration: 0.2 }}
    >
      <span className="grid [place-items:center] w-[54px] h-[54px] [flex:none] rounded-[50%] [background:radial-gradient(circle,_#fffaf0_55%,_color-mix(in_srgb,_var(--pc)_40%,_#fffaf0)_56%)] [box-shadow:inset_0_2px_4px_rgba(60,_30,_10,_0.2)]">
        <Pawn ghost />
      </span>
      <div className="[flex:1] min-w-[0] grid gap-[4px] text-left">
        <div className="min-w-[0] text-[16px] font-[800]">Freier Platz</div>
        <div className="mel__seat-tags flex flex-wrap gap-[4px]">
          <span className="mel__tag" data-tone="color">
            {COLOR_NAME[color]}
          </span>
        </div>
      </div>
      {canAdd && (
        <button className="inline-flex flex-none items-center gap-[4px] rounded-[999px] p-[4px_11px] text-[12px] [border:2px_solid_#6d1f18] [background:linear-gradient(180deg,_#ef5a4c,_#cc3a2e)] [color:#fff8ec] font-[800] cursor-pointer [box-shadow:0_3px_0_#8f2a21,_0_10px_16px_-10px_rgba(140,_40,_30,_0.7)] [transition:transform_0.15s_var(--ease-out),_box-shadow_0.15s,_filter_0.15s] hover:[filter:brightness(1.08)] active:[transform:translateY(3px)] active:[box-shadow:0_0_0_#8f2a21]" onClick={onAdd} aria-label="Bot hinzufügen" title="Bot hinzufügen">
          <PlusIcon size={12} /> Bot
        </button>
      )}
    </motion.div>
  );
}
