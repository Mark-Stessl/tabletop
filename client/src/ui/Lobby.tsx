// Lobby: big room code + copy link, four colour seats, host controls, start.

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { COLORS, MIN_PLAYERS, type Color, type GameState, type Player, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../net/session';
import { SoundToggle } from '../audio/SoundToggle';
import { play } from '../audio/sound';
import { BotIcon, COLOR_NAME, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, pc, PlusIcon, SPRING, XIcon } from './common';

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
    <div className="lobby">
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück zur Spieleauswahl
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <motion.section
        className="panel lobby__panel"
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
      >
        <p className="eyebrow">Mensch ärgere dich nicht · Raumcode</p>
        <div className="room-code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
          {room.code.split('').map((ch, i) => (
            <span key={i}>{ch}</span>
          ))}
        </div>
        <button className="btn btn--secondary btn--sm copy-btn" onClick={copyLink}>
          <LinkIcon size={15} /> Einladungslink kopieren
        </button>

        <ul className="seats" aria-label="Plätze">
          {COLORS.map((color) => {
            const player = state.players.find((p) => p.color === color);
            return (
              <li key={color} className="seat-slot">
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

        <div className="lobby__footer">
          {isHost ? (
            <>
              <button className="btn btn--primary btn--lg btn--shine" data-ready={canStart || undefined} disabled={!canStart}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Spiel starten
              </button>
              <p className="muted small">
                {count < MIN_PLAYERS ? 'Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.' : `${count} von 4 Plätzen besetzt.`}
              </p>
            </>
          ) : (
            <div className="waiting">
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

function Seat({
  player,
  isMe,
  isHost,
  canRemove,
  onRemove,
}: {
  player: Player;
  isMe: boolean;
  isHost: boolean;
  canRemove: boolean;
  onRemove: () => void;
}) {
  return (
    <motion.div
      className="seat"
      data-me={isMe || undefined}
      style={pc(player.color)}
      initial={{ opacity: 0, scale: 0.94, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      transition={SPRING}
    >
      <span className="seat__token" aria-hidden />
      <div className="seat__body">
        <div className="seat__name">
          <span className="truncate">{player.name}</span>
          {isMe && <span className="tag tag--me">Du</span>}
        </div>
        <div className="seat__meta">
          <span>{COLOR_NAME[player.color]}</span>
          {isHost && (
            <span className="tag tag--host" title="Host">
              <CrownIcon size={11} /> Host
            </span>
          )}
          {player.isBot && (
            <span className="tag">
              <BotIcon size={11} /> Bot
            </span>
          )}
        </div>
      </div>
      {!player.isBot && <span className="conn-dot" data-on={player.connected || undefined} title={player.connected ? 'Online' : 'Getrennt'} />}
      {canRemove && (
        <button className="icon-btn seat__remove" onClick={onRemove} aria-label={`${player.name} entfernen`} title="Entfernen">
          <XIcon />
        </button>
      )}
    </motion.div>
  );
}

function EmptySeat({ color, canAdd, onAdd }: { color: Color; canAdd: boolean; onAdd: () => void }) {
  return (
    <motion.div
      className="seat seat--empty"
      style={pc(color)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={{ duration: 0.2 }}
    >
      <span className="seat__token seat__token--empty" aria-hidden />
      <div className="seat__body">
        <div className="seat__name seat__name--empty">Freier Platz</div>
        <div className="seat__meta">{COLOR_NAME[color]}</div>
      </div>
      {canAdd && (
        <button className="btn btn--ghost btn--sm seat__add" onClick={onAdd} aria-label="Bot hinzufügen" title="Bot hinzufügen">
          <PlusIcon size={14} /> Bot
        </button>
      )}
    </motion.div>
  );
}
