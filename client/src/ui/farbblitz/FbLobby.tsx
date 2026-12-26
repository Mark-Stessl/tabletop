// Farbblitz lobby: room code + invite link, six seats (people or bots), host starts the game.

import { SeatFace, faceStyle } from '../profile/SeatFace';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { FB_MIN_PLAYERS, FB_SEAT_COLORS, type farbblitz, type FbSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { HARSH_LOOK } from './fbLook';
import { play } from '../../audio/sound';
import { BotIcon, CheckIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, SPRING, XIcon, SeatDot } from '../common';

interface Props {
  room: RoomInfo;
  seats: FbSeat[];
  mode: farbblitz.FbMode;
  onMode: (mode: farbblitz.FbMode) => void;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

const seatStyle = (color: string) => ({ ['--pc' as string]: color });

const MODES: { id: farbblitz.FbMode; title: string; text: string }[] = [
  { id: 'classic', title: 'Klassisch', text: '108 Karten · +2/+4 stapeln · eine Karte ziehen' },
  { id: 'gnadenlos', title: 'Gnadenlos', text: '+6, +10, Alle aussetzen, Roulette, 7 & 0 tauschen · ab 25 Karten raus' },
];

export function FbLobby({ room, seats, mode, onMode, playerId, isHost, hostTab, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= FB_MIN_PLAYERS;
  const firstEmpty = FB_SEAT_COLORS.find((c) => !seats.some((s) => s.color === c));
  const host = seats.find((s) => s.id === room.hostId);

  const seen = useRef<Set<string> | null>(null);
  const ids = seats.map((s) => s.id).join(',');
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
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  const harsh = mode === 'gnadenlos';
  const CODE_COLORS = ['#e0413a', '#f2b51d', '#2f9e5b', '#2f6fd6'];

  return (
    <div className={`${harsh ? HARSH_LOOK : ''} lobby fbl [--b-1:#ffe066] [--b-2:#ffb800] [--b-ink:#1b1d2e] [--b-lip:#9a6a00] data-[mode=gnadenlos]:[--b-1:#ff6b5e] data-[mode=gnadenlos]:[--b-2:#d8281d] data-[mode=gnadenlos]:[--b-ink:#fff] data-[mode=gnadenlos]:[--b-lip:#7a1009] [--felt-1:#1f6a47] [--felt-2:#0e3624] [--glow:rgba(242,_181,_29,_0.35)] data-[mode=gnadenlos]:[--felt-1:#4a1712] data-[mode=gnadenlos]:[--felt-2:#170606] data-[mode=gnadenlos]:[--glow:rgba(255,_50,_30,_0.45)]`} data-mode={mode}>
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
        </div>
      </div>

      <motion.section
        className="fbl__table"
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
      >
        {/* header: the lightning band with the game name */}
        <header className="w-[calc(100%_+_52px)] h-[92px] grid [place-items:center] max-[600px]:w-[calc(100%_+_28px)] max-[600px]:h-[78px]">
          <svg className="fbl__band absolute inset-0 w-full h-full [fill:#ffd23a] [filter:drop-shadow(0_4px_0_rgba(0,_0,_0,_0.35))] [transition:fill_0.5s_var(--ease-out)]" viewBox="0 0 600 90" preserveAspectRatio="none" aria-hidden>
            <path d="M0 30 L250 22 L238 44 L600 34 L600 60 L330 66 L342 46 L0 58 Z" />
          </svg>
          <h1 className="fbl__title relative inline-flex items-center gap-[6px] m-[0] p-[4px_18px_6px_12px] rounded-[16px] [background:#1b1d2e] [color:#fff8ec] text-[30px] font-[900] italic [letter-spacing:-0.01em] [transform:rotate(-2deg)] [box-shadow:0_6px_0_rgba(0,_0,_0,_0.35)] max-[600px]:text-[24px]">
            <svg viewBox="0 0 48 48" aria-hidden>
              <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
            </svg>
            Farbblitz
          </h1>
        </header>

        {/* the room code as four cards */}
        <div className="grid [justify-items:center] gap-[10px]">
          <p className="m-[0] text-[11px] font-[800] [letter-spacing:0.2em] uppercase [color:rgba(255,_248,_236,_0.6)]">Raumcode</p>
          <div className="flex gap-[10px] [perspective:600px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span
                key={i}
                className="fbl__code-card"
                style={{ ['--cc' as string]: CODE_COLORS[i % 4], ['--tilt' as string]: `${(i - 1.5) * 4}deg` }}
                initial={{ opacity: 0, y: -30, rotateY: 90 }}
                animate={{ opacity: 1, y: 0, rotateY: 0 }}
                transition={{ delay: 0.1 + i * 0.07, type: 'spring', duration: 0.5, bounce: 0.35 }}
              >
                <i aria-hidden>{ch}</i>
                {ch}
                <i aria-hidden>{ch}</i>
              </motion.span>
            ))}
          </div>
          <button className="fbl__copy inline-flex items-center justify-center gap-[6px] rounded-[12px] [border:2px_solid_#1b1d2e] [background:linear-gradient(180deg,_var(--b-1),_var(--b-2))] [color:var(--b-ink)] font-[900] italic cursor-pointer [box-shadow:0_3px_0_var(--b-lip),_0_8px_14px_-8px_rgba(0,_0,_0,_0.6)] [transition:transform_0.15s_var(--ease-out),_box-shadow_0.15s,_filter_0.15s] hover:[filter:brightness(1.07)] active:[transform:translateY(3px)] active:[box-shadow:0_0_0_var(--b-lip)] p-[7px_16px] text-[13px]" onClick={copyLink}>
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

        {/* the rules: the host picks, everybody sees */}
        <div className="grid [grid-template-columns:1fr_1fr] gap-[14px] w-full mt-[16px] max-[600px]:[grid-template-columns:1fr] max-[600px]:gap-[12px]" role="radiogroup" aria-label="Spielmodus">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              className="fbl__mode"
              data-mode={m.id}
              data-on={mode === m.id || undefined}
              disabled={!isHost}
              onClick={() => {
                if (mode === m.id) return;
                play('click');
                onMode(m.id);
              }}
            >
              <span className="fbl__mode-art [grid-row:span_2] grid [grid-template-columns:1fr_1fr] gap-[3px] w-[44px] h-[58px] p-[5px] rounded-[8px] [background:#1b1d2e] [transform:rotate(-6deg)] [box-shadow:0_6px_12px_-6px_rgba(0,_0,_0,_0.6)]" aria-hidden>
                {m.id === 'classic' ? (
                  <>
                    <b style={{ background: '#e0413a' }} />
                    <b style={{ background: '#f2b51d' }} />
                    <b style={{ background: '#2f9e5b' }} />
                    <b style={{ background: '#2f6fd6' }} />
                  </>
                ) : (
                  <span className="text-[17px] font-[900] [color:#fff8ec] [text-shadow:0_0_8px_#ff2a1a]">+10</span>
                )}
              </span>
              <span className="text-[18px] font-[900]">{m.title}</span>
              <span className="text-[12px] [line-height:1.35] opacity-[0.75]">{m.text}</span>
              {mode === m.id && (
                <motion.span layoutId="fbl-mode-check" className="fbl__mode-check" transition={SPRING}>
                  Gewählt
                </motion.span>
              )}
            </button>
          ))}
        </div>

        {/* six seats: card backs that flip over when somebody sits down */}
        <ul className="[list-style:none] m-[0] p-[0] w-full grid [grid-template-columns:repeat(3,_1fr)] gap-[10px] [perspective:900px] max-[600px]:[grid-template-columns:repeat(2,_1fr)]" aria-label="Plätze">
          {FB_SEAT_COLORS.map((color) => {
            const s = seats.find((x) => x.color === color);
            return (
              <li key={color} className="min-w-[0]" style={seatStyle(color)}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="fbl__seat !pr-[34px] max-[640px]:!pr-[10px] min-[641px]:has-[button]:!pr-[62px]"
                      data-me={s.id === playerId || undefined}
                      initial={{ rotateY: -90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      exit={{ rotateY: 90, opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', duration: 0.45, bounce: 0.25 }}
                    >
                      <span className="grid [place-items:center] w-[36px] h-[36px] [flex:none] rounded-[50%] [background:radial-gradient(circle_at_35%_30%,_color-mix(in_srgb,_var(--pc)_50%,_#fff),_var(--pc)_65%)] [color:#fff] font-[900] text-[16px] [text-shadow:0_1px_2px_rgba(0,_0,_0,_0.4)] [box-shadow:0_3px_8px_-3px_var(--pc)]" style={faceStyle(room.looks?.[s.id])} aria-hidden>
                        <SeatFace look={room.looks?.[s.id]}>{s.isBot ? <BotIcon size={16} /> : s.name.slice(0, 1).toUpperCase()}</SeatFace>
                      </span>
                      <div className="[flex:1] min-w-[0] grid gap-[3px]">
                        <div className={`font-[800] text-[15px] min-w-[0]`}>
                          <span className="block truncate">{s.name}</span>
                        </div>
                        <div className="fbl__seat-tags flex gap-[4px]">
                          {s.id === playerId && <span className="fbl__tag" data-tone="me">Du</span>}
                          {s.id === room.hostId && (
                            <span className="fbl__tag" data-tone="host">
                              <CrownIcon size={10} /> Host
                            </span>
                          )}
                          {s.isBot && <span className="fbl__tag">Bot</span>}
                        </div>
                      </div>
                      {!s.isBot && <SeatDot on={s.connected} className="top-[11px] right-[12px] max-[640px]:right-[8px] [--dot:12px] [--dot-w:0px] [--dot-bg:#55c942] [--dot-lip:0_0_7px_#5fe04a99]" />}
                      {isHost && s.id !== playerId && (
                        <button className="absolute top-1/2 -mt-[11px] right-[36px] max-[640px]:top-auto max-[640px]:bottom-[5px] max-[640px]:right-[8px] max-[640px]:mt-0 z-[2] grid [place-items:center] size-[22px] p-[0] rounded-[50%] [border:2px_solid_#1b1d2e] [background:linear-gradient(180deg,_var(--b-1),_var(--b-2))] [color:var(--b-ink)] cursor-pointer [box-shadow:0_2px_0_var(--b-lip),_0_6px_10px_-4px_rgba(0,_0,_0,_0.6)] [transition:transform_0.15s_var(--ease-out),_background_0.15s,_color_0.15s] hover:[background:#1b1d2e] hover:[color:#fff8ec] active:[transform:scale(0.9)] [&>svg]:size-[10px]" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`} title="Entfernen">
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`empty-${color}`}
                      className="fbl__seat fbl__seat--empty"
                      initial={{ rotateY: 90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      exit={{ rotateY: -90, opacity: 0, transition: { duration: 0.12 } }}
                      transition={{ duration: 0.25, ease: EASE_OUT }}
                    >
                      <span className="fbl__back grid [place-items:center] w-[30px] h-[40px] [flex:none] rounded-[6px] [background:linear-gradient(150deg,_#1b1d2e,_#2c2250)] [border:2px_solid_color-mix(in_srgb,_var(--pc)_70%,_#fff)]" aria-hidden>
                        <svg viewBox="0 0 48 48">
                          <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
                        </svg>
                      </span>
                      <span className={`[flex:1] min-w-[0] whitespace-nowrap overflow-hidden [text-overflow:ellipsis] text-[13px] font-[700] ${isHost && color === firstEmpty ? "max-[600px]:hidden" : ""}`}>Freier Platz</span>
                      {isHost && color === firstEmpty && (
                        <button className="inline-flex items-center justify-center gap-[6px] rounded-[10px] [border:2px_solid_#1b1d2e] [background:linear-gradient(180deg,_var(--b-1),_var(--b-2))] [color:var(--b-ink)] font-[900] italic cursor-pointer [box-shadow:0_3px_0_var(--b-lip),_0_8px_14px_-8px_rgba(0,_0,_0,_0.6)] [transition:transform_0.15s_var(--ease-out),_box-shadow_0.15s,_filter_0.15s] hover:[filter:brightness(1.07)] active:[transform:translateY(3px)] active:[box-shadow:0_0_0_var(--b-lip)] p-[2px_9px] text-[12px]" onClick={onAddBot} aria-label="Bot hinzufügen" title="Bot hinzufügen">
                          <PlusIcon size={12} /> Bot
                        </button>
                      )}
                    </motion.div>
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
                className="fbl__start relative overflow-hidden"
                data-ready={canStart || undefined}
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                <svg viewBox="0 0 48 48" aria-hidden>
                  <path d="M28 4 10 27h12l-4 17 20-25H26Z" />
                </svg>
                {harsh ? 'Gnadenlos starten' : 'Spiel starten'}
                {canStart && <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,_255,_255,_0.5),transparent)]" />}
              </motion.button>
              {count < FB_MIN_PLAYERS && <p className="m-[0] text-[13px] [color:rgba(255,_248,_236,_0.7)]">Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.</p>}
            </>
          ) : (
            <div className="waiting m-[0] text-[13px] [color:rgba(255,_248,_236,_0.7)]!">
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
