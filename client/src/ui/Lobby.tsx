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
          <span key={c} className="mel__corner" data-c={c} style={pc(c)} aria-hidden />
        ))}

        <header className="mel__head">
          <h1 className="mel__title">Mensch ärgere dich nicht</h1>
        </header>

        {/* the room code as four dice */}
        <div className="mel__code-wrap">
          <p className="mel__label">Raumcode</p>
          <div className="mel__code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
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

        <ul className="mel__seats" aria-label="Plätze">
          {COLORS.map((color) => {
            const player = state.players.find((p) => p.color === color);
            return (
              <li key={color} className="mel__slot" style={pc(color)}>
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

        <div className="mel__footer">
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
              <p className="mel__hint">
                {count < MIN_PLAYERS ? 'Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.' : `${count} von 4 Plätzen besetzt.`}
              </p>
            </>
          ) : (
            <div className="waiting mel__hint">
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
    <svg className="mel__die-icon" viewBox="0 0 24 24" aria-hidden>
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
    <svg className="mel__pawn" data-ghost={ghost || undefined} viewBox="0 0 32 40" aria-hidden>
      <ellipse cx="16" cy="36" rx="12" ry="3.5" className="mel__pawn-shadow" />
      <path d="M16 3a6.5 6.5 0 0 0-3.6 11.9C9.6 17 8 20.6 7 26c-.6 3 0 5 1.6 6.2C10.5 33.6 13 34 16 34s5.5-.4 7.4-1.8C25 31 25.6 29 25 26c-1-5.4-2.6-9-5.4-11.1A6.5 6.5 0 0 0 16 3Z" />
      <ellipse cx="13.5" cy="8" rx="2" ry="1.4" className="mel__pawn-shine" />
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
      <span className="mel__home">
        <motion.span initial={{ y: -18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.12, type: 'spring', duration: 0.5, bounce: 0.5 }}>
          <Pawn />
        </motion.span>
      </span>
      <div className="mel__seat-body">
        <div className="mel__seat-name">
          <span className="truncate">{player.name}</span>
        </div>
        <div className="mel__seat-tags">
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
      <span className="mel__home">
        <Pawn ghost />
      </span>
      <div className="mel__seat-body">
        <div className="mel__seat-name">Freier Platz</div>
        <div className="mel__seat-tags">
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
