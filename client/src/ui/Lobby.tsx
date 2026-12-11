// Lobby: big room code + copy link, four colour seats, host controls, start.

import { useEffect, useRef, type Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { COLORS, MIN_PLAYERS, type Color, type GameState, type Player, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../net/session';
import { SoundToggle } from '../audio/SoundToggle';
import { play } from '../audio/sound';
import { BotIcon, COLOR_NAME, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, pc, PlusIcon, XIcon } from './common';

interface Props {
  room: RoomInfo;
  state: GameState;
  playerId: string | null;
  isHost: boolean;
  /** this tab runs the room */
  hostTab: boolean;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

export function Lobby({ room, state, playerId, isHost, hostTab, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = state.players.length;
  const canStart = isHost && count >= MIN_PLAYERS;
  // the server picks the colour, so offer "add bot" only on the next free seat
  const firstEmpty = COLORS.find((c) => !state.players.some((p) => p.color === c));
  const host = state.players.find((p) => p.id === room.hostId);

  // soft pop whenever someone (or a bot) takes a seat — not for the seats already there on entry
  const seen = useRef<Set<string> | null>(null);
  const ids = state.players.map((p) => p.id).join(',');
  useEffect(() => {
    const now = new Set(ids ? ids.split(',') : []);
    if (seen.current && [...now].some((id) => !seen.current!.has(id))) play('join');
    seen.current = now;
  }, [ids]);

  async function copyLink() {
    const link = roomLink(room.code);
    if (await copyText(link)) toast.success('Link kopiert', { description: 'Schick ihn an deine Mitspieler.' });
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
          <SoundToggle />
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
          <h1 className="m-[0] p-[6px_22px_8px] rounded-[14px] [background:#d9473b] [color:#fff8ec] [font-family:var(--font-display)] text-[26px] font-[700] [line-height:1.15] text-center [transform:rotate(-1.5deg)] [box-shadow:0_5px_0_#8f2a21,_0_14px_26px_-12px_rgba(140,_40,_30,_0.7)] max-[600px]:text-[21px]">Mensch ärgere dich nicht</h1>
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
          <button className="mel__copy" onClick={copyLink}>
            <LinkIcon size={15} /> Einladungslink kopieren
          </button>
        </div>

        <ul className="[list-style:none] m-[0] p-[0] w-full grid [grid-template-columns:1fr_1fr] gap-[12px] max-[600px]:[grid-template-columns:1fr] max-[600px]:gap-[10px]" aria-label="Plätze">
          {COLORS.map((color) => {
            const player = state.players.find((p) => p.color === color);
            return (
              <li key={color} className="min-w-[0]" style={pc(color)}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {player ? (
                    <Seat
                      key={player.id}
                      player={player}
                      isMe={player.id === playerId}
                      isHost={player.id === room.hostId}
                      canRemove={isHost && player.id !== playerId}
                      onRemove={() => onRemove(player.id)}
                    />
                  ) : (
                    <EmptySeat key={`empty-${color}`} color={color} canAdd={isHost && color === firstEmpty} onAdd={onAddBot} />
                  )}
                </AnimatePresence>
              </li>
            );
          })}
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
              </motion.button>
              <p className="m-[0] text-[13px] [color:rgba(58,_38,_20,_0.72)]">
                {count < MIN_PLAYERS ? 'Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.' : `${count} von 4 Plätzen besetzt.`}
              </p>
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
  isMe,
  isHost,
  canRemove,
  onRemove,
}: {
  ref?: Ref<HTMLDivElement>;
  player: Player;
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
      <span className="grid [place-items:center] w-[54px] h-[54px] [flex:none] rounded-[50%] [background:radial-gradient(circle,_#fffaf0_55%,_color-mix(in_srgb,_var(--pc)_40%,_#fffaf0)_56%)] [box-shadow:inset_0_2px_4px_rgba(60,_30,_10,_0.2)]">
        <motion.span initial={{ y: -18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.12, type: 'spring', duration: 0.5, bounce: 0.5 }}>
          <Pawn />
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
      {!player.isBot && <span className="conn-dot" data-on={player.connected || undefined} title={player.connected ? 'Online' : 'Getrennt'} />}
      {canRemove && (
        <button className="icon-btn mel__remove" onClick={onRemove} aria-label={`${player.name} entfernen`} title="Entfernen">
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
        <button className="mel__add" onClick={onAdd} aria-label="Bot hinzufügen" title="Bot hinzufügen">
          <PlusIcon size={14} /> Bot
        </button>
      )}
    </motion.div>
  );
}
