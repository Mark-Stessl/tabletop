// Flutwacht lobby: room code + link, the seats, the two boards as cushions, harbour count, and a boat to drag to the
// lighthouse to start. All in a wooden frame with moving waves behind it.

import { SeatFace, faceStyle, type Look } from './profile/SeatFace';
import { useEffect, useRef, useState, type PointerEvent, type Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { COLORS, MIN_PLAYERS, seatOrder, type BoardSize, type Color, type GameState, type Player, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../net/session';
import { play } from '../audio/sound';
import { BotIcon, CardTop, CheckIcon, COLOR_NAME, copyText, EASE_OUT, LinkIcon, pc, SeatDot, XIcon } from './common';

interface Props {
  room: RoomInfo;
  state: GameState;
  playerId: string | null;
  isHost: boolean;
  /** this tab runs the room */
  hostTab: boolean;
  onAddBot: () => void;
  onBoard: (board: BoardSize) => void;
  onMap: (harbour: boolean) => void;
  onQuick: (quick: boolean) => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

export function Lobby({ room, state, playerId, isHost, hostTab, onAddBot, onBoard, onMap, onQuick, onRemove, onStart, onLeave }: Props) {
  const count = state.players.length;
  const canStart = isHost && count >= MIN_PLAYERS;
  // the server picks the colour, so offer "add bot" only on the next free seat
  const board = state.board ?? 4;
  // the first four first, so switching boards only adds or takes away at the end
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

      <motion.section
        className="fw"
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
      >
        <div className="fw__card">
          <CardTop onLeave={onLeave} hostTab={hostTab} />
          <Waves />
          <div className="fw__in">
            <h1 className="fw__title">Flutwacht</h1>

            <div className="fw__code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
              {room.code.split('').map((ch, i) => (
                <motion.b
                  key={i}
                  style={pc(COLORS[i % 4]!)}
                  initial={{ opacity: 0, y: -30, rotate: -90, scale: 0.6 }}
                  animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                  transition={{ delay: 0.1 + i * 0.08, type: 'spring', duration: 0.6, bounce: 0.4 }}
                >
                  {ch}
                </motion.b>
              ))}
            </div>

            <button className="fw__link" onClick={copyLink}>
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

            <ul className="fw__seats" aria-label="Plätze">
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

            {/* the host picks the board; the others see which one is on the table */}
            <div className="fw__maps" role="radiogroup" aria-label="Karte">
              {([false, true] as const).map((harbour) => (
                <button
                  key={String(harbour)}
                  role="radio"
                  aria-checked={!!state.harbour === harbour}
                  disabled={!isHost}
                  className="fw__map"
                  onClick={() => {
                    if (!!state.harbour === harbour) return;
                    play('click');
                    onMap(harbour);
                  }}
                >
                  <MapArt harbour={harbour} />
                  <span>{harbour ? 'Hafenstadt' : 'Seekarte'}</span>
                </button>
              ))}
            </div>

            <div className="fw__ports" role="radiogroup" aria-label="Brett">
              {([4, 6] as const).map((size) => (
                <button
                  key={size}
                  role="radio"
                  aria-checked={board === size}
                  disabled={!isHost || (size === 4 && count > 4)}
                  className="fw__port"
                  onClick={() => {
                    if (board === size) return;
                    play('click');
                    onBoard(size);
                  }}
                >
                  <span className="flex gap-[3px]" aria-hidden>
                    {seatOrder(size).map((c) => (
                      <i key={c} className="size-[12px] rounded-full [background:var(--pc)]" style={pc(c)} />
                    ))}
                  </span>
                  <span>
                    {size} Häfen · bis {size} Spieler
                  </span>
                </button>
              ))}
            </div>

            {/* the quick game: two boats home are enough */}
            <button
              role="switch"
              aria-checked={!!state.quick}
              disabled={!isHost}
              className="fw__quick"
              onClick={() => {
                play('click');
                onQuick(!state.quick);
              }}
            >
              <span className="min-w-0 flex-1">
                <b>Schnellspiel</b>
                <small>2 Boote im Ziel reichen zum Sieg</small>
              </span>
              <i aria-hidden />
            </button>

            {isHost ? (
              <SailStart
                ready={canStart}
                onStart={() => {
                  play('click');
                  onStart();
                }}
              />
            ) : (
              <div className="waiting fw__waiting">
                <span className="waiting__dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                Warten auf {host ? host.name : 'den Host'}…
              </div>
            )}
          </div>
        </div>
      </motion.section>
    </div>
  );
}

/** four layers of sea drifting behind the card */
function Waves() {
  const path = `M0 20 ${'q40 -18 80 0t80 0 '.repeat(8)}V1400H0Z`;
  return (
    <svg className="fw__waves" aria-hidden>
      {(
        [
          [12, '#185b6d', 14],
          [34, '#134c5f', 11],
          [58, '#0f3e51', 9],
          [80, '#0b3042', 7],
        ] as const
      ).map(([y, fill, seconds]) => (
        <svg key={y} y={`${y}%`} overflow="visible">
          <path d={path} fill={fill} style={{ animationDuration: `${seconds}s` }} />
        </svg>
      ))}
    </svg>
  );
}

const ART_COLORS = ['#e5483d', '#3b7df0', '#2fa563', '#dd9d10'];

/** a small picture of the board: the sea ring with its lighthouse, or the harbour town round its basin */
function MapArt({ harbour }: { harbour: boolean }) {
  const dot = (x: number, y: number, r: number, fill: string, key: string) => <circle key={key} cx={x} cy={y} r={r} fill={fill} />;
  // the quay is a rounded square: how far out it lies in each direction
  const out = (a: number) => (harbour ? 42 / (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** 0.25 : 42);
  const roofs = ['#d8573a', '#e07b3c', '#3d86a8', '#c9453f'];
  return (
    <svg className="fw__art" viewBox="0 0 140 140" aria-hidden>
      <rect width="140" height="140" fill={harbour ? '#1c7f92' : '#4fb8a8'} />
      {harbour ? (
        <>
          <rect x="21" y="21" width="98" height="98" rx="27" fill="#eadcc0" />
          {[0, 90, 180, 270].map((turn) => (
            <g key={turn} transform={`rotate(${turn} 70 70)`}>
              <rect x="36" y="0" width="68" height="24" fill="#eadcc0" />
              {[0, 1, 2, 3].map((i) => (
                <g key={i}>
                  <path d={`M${39 + i * 16} 18v-8l7-6 7 6v8z`} fill="#fff1d6" />
                  <path d={`M${37.5 + i * 16} 10.5l8.5-7.5 8.5 7.5z`} fill={roofs[(i + turn / 90) % 4]} />
                </g>
              ))}
            </g>
          ))}
          <rect x="36" y="36" width="68" height="68" rx="19" fill="#1fa3ab" />
        </>
      ) : (
        dot(70, 70, 50, '#155a70', 'sea')
      )}
      {Array.from({ length: 32 }, (_, i) => (i * Math.PI) / 16).map((a, i) => dot(70 + out(a) * Math.cos(a), 70 + out(a) * Math.sin(a), 3.2, harbour ? '#17708a' : '#fff2ca', `r${i}`))}
      {/* the way home of each colour, left, top, right, bottom as on the board: a jetty with four places */}
      {[180, 270, 0, 90].map((turn, k) => (
        <g key={turn} transform={`rotate(${turn} 70 70)`}>
          {harbour && <rect x="76" y="65.5" width="29" height="9" rx="1.5" fill="#f3dcae" />}
          {[82, 88, 94, 100].map((x) => dot(x, 70, 2.5, ART_COLORS[k]!, `g${x}`))}
          {dot(112, 70, 4.4, '#fff', 'rim')}
          {dot(112, 70, 3.3, ART_COLORS[k]!, 'start')}
        </g>
      ))}
      <path d="M66 80l3-20h2l3 20z" fill="#fff2ca" />
      <path d="M67 71h6" stroke="#e5483d" strokeWidth="3" />
      {(harbour
        ? [[20, 20], [120, 20], [120, 120], [20, 120]]
        : [[38, 38], [102, 38], [102, 102], [38, 102]]
      ).map(([x, y], k) => (
        <g key={k}>
          {!harbour && dot(x!, y!, 12, '#f2d594', 'home')}
          {[-3.6, 3.6].flatMap((a) => [-3.6, 3.6].map((b) => dot(x! + a, y! + b, 2.9, ART_COLORS[k]!, `${a}${b}`)))}
        </g>
      ))}
    </svg>
  );
}

function Boat({ size, hull, sail = '#fff' }: { size: number; hull: string; sail?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M11.5 3v11H5z" fill={sail} />
      <path d="M13 6l6 8h-6z" fill={sail} />
      <path d="M3 16h18l-3 5H6z" fill={hull} />
    </svg>
  );
}

/** drag the boat to the lighthouse to start; Enter or Space on the boat does the same */
function SailStart({ ready, onStart }: { ready: boolean; onStart: () => void }) {
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [gone, setGone] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const max = () => (track.current?.clientWidth ?? 82) - 82;

  // if starting did not leave the lobby, bring the boat back
  useEffect(() => {
    if (!gone) return;
    const t = setTimeout(() => {
      setGone(false);
      setX(0);
    }, 2500);
    return () => clearTimeout(t);
  }, [gone]);

  const go = () => {
    if (!ready || gone) return;
    setX(max());
    setGone(true);
    onStart();
  };
  const move = (e: PointerEvent) => {
    if (dragging) setX(Math.max(0, Math.min(max(), e.clientX - track.current!.getBoundingClientRect().left - 42)));
  };
  const drop = () => {
    if (!dragging) return;
    setDragging(false);
    if (x > max() * 0.85) go();
    else setX(0);
  };

  return (
    <div ref={track} className="fw__sail" data-off={!ready || undefined} data-drag={dragging || undefined}>
      <span className="fw__fill" style={{ width: 82 + x }} />
      <span className="fw__sail-text" aria-live="polite">
        {!ready ? 'Noch 1 Spieler nötig' : gone ? 'Leinen los!' : 'Spiel starten →'}
      </span>
      <svg className="fw__light" width="34" height="44" viewBox="0 0 34 44" aria-hidden>
        <path d="M10 42L13 12h8l3 30z" fill="#f4ead0" />
        <path d="M12 22h10M11 32h12" stroke="#e5483d" strokeWidth="5" />
        <rect x="12" y="5" width="10" height="7" fill="#f0a63c" />
      </svg>
      <button
        className="fw__boat"
        style={{ translate: `${x}px 0` }}
        disabled={!ready}
        aria-label="Spiel starten"
        onPointerDown={(e) => {
          if (!ready || gone) return;
          setDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
        // a click without a pointer comes from the keyboard
        onClick={(e) => e.detail === 0 && go()}
      >
        <Boat size={40} hull="#2b1a05" />
      </button>
    </div>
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
      className="fw__seat relative"
      data-me={isMe || undefined}
      initial={{ opacity: 0, scale: 0.9, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
    >
      <span className="fw__face" style={faceStyle(look)}>
        <SeatFace look={look}>{player.isBot ? <BotIcon size={24} /> : <Boat size={24} hull="#f4ead0" />}</SeatFace>
      </span>
      <span className="grid min-w-[0] [flex:1] text-left">
        <span className="truncate text-[14px] font-[800]">{player.name}</span>
        <span className="truncate text-[12px] opacity-70">
          {COLOR_NAME[player.color]}
          {isMe && ' · Du'}
          {isHost && ' · Host'}
          {player.isBot && ' · Bot'}
        </span>
      </span>
      {!player.isBot && <SeatDot on={player.connected} className="top-[9px] right-[16px] [--dot:18px] [--dot-w:0px] [--dot-bg:#4fbf3c] [--dot-lip:none]" />}
      {canRemove && (
        <button className="fw__remove" onClick={onRemove} aria-label={`${player.name} entfernen`} title="Entfernen">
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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={{ duration: 0.2 }}
    >
      {canAdd ? (
        <button className="fw__seat fw__seat--add" onClick={onAdd} aria-label="Bot hinzufügen">
          <span className="fw__face">
            <BotIcon size={24} />
          </span>
          <span className="grid text-left">
            <span className="text-[14px] font-[800]">Bot holen</span>
            <span className="text-[12px] opacity-70">+ spielt mit</span>
          </span>
        </button>
      ) : (
        <div className="fw__seat fw__seat--free">{COLOR_NAME[color]} ist frei</div>
      )}
    </motion.div>
  );
}
