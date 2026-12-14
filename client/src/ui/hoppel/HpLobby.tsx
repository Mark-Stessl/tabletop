// Hoppelstumpf lobby: room code + invite link, four seats (people or bots), host starts the game.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import { hoppel, HP_MAPS, HP_SEAT_COLORS, type HpMap, type HpSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { BotIcon, CheckIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, XIcon } from '../common';
import { RabbitIcon } from './HpIcons';
import { StumpSide } from './HpRules';
import { setHpStyle, useHpStyle, type HpStyle } from '../../scene/hoppel/hpStyle';

const LOOKS: { id: HpStyle; label: string; hint: string }[] = [
  { id: 'toon', label: 'Cartoon', hint: 'Bunt und lädt schnell' },
  { id: 'real', label: 'Realistisch', hint: 'Detailreich, lädt länger' },
];

/** how the stump looks on this device: cartoon or realistic (the board behind the lobby switches right away) */
function LookSwitch() {
  const look = useHpStyle();
  return (
    <div className="hp-look flex items-center justify-center gap-[12px] mt-[4px]">
      <span className="hpl__label m-[0] [color:var(--hp-ink-2)] [font:800_12px/1_system-ui,_sans-serif] [letter-spacing:0.14em] uppercase">Aussehen</span>
      <div className="inline-flex p-[4px] rounded-[999px] [background:rgba(74,_58,_50,_0.1)] [box-shadow:inset_0_1px_2px_rgba(74,_58,_50,_0.18)]" role="radiogroup" aria-label="Aussehen des Baumstumpfs">
        {LOOKS.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={look === l.id}
            title={l.hint}
            className="hp-look__opt"
            data-on={look === l.id || undefined}
            onClick={() => {
              if (look === l.id) return;
              play('click');
              setHpStyle(l.id);
            }}
          >
            {look === l.id && <motion.span layoutId="hp-look-thumb" className="hp-look__thumb" transition={{ type: 'spring', duration: 0.35, bounce: 0.2 }} />}
            <span className="relative">{l.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const MAP_NAMES: Record<HpMap, string> = { stump: 'Baumstumpf', bach: 'Bachlauf' };

/** the host picks the table; the others see which one it is */
function MapSwitch({ map, isHost, onMap }: { map: HpMap; isHost: boolean; onMap: (map: HpMap) => void }) {
  return (
    <div className="flex items-center justify-center gap-[12px] mt-[16px]">
      <span className="hpl__label m-[0] [color:var(--hp-ink-2)] [font:800_12px/1_system-ui,_sans-serif] [letter-spacing:0.14em] uppercase">Karte</span>
      <div className="relative grid grid-cols-2 p-[4px] rounded-[999px] [background:rgba(74,_58,_50,_0.1)] [box-shadow:inset_0_1px_2px_rgba(74,_58,_50,_0.18)]" role="radiogroup" aria-label="Karte">
        <span
          aria-hidden
          className={`absolute top-[4px] bottom-[4px] left-[4px] w-[calc(50%_-_4px)] rounded-[999px] [background:linear-gradient(180deg,_#7cc48a,_#3f7d4c)] [box-shadow:0_3px_0_#2f5e39] [transition:translate_320ms_cubic-bezier(0.32,_0.72,_0,_1)] motion-reduce:[transition:none] ${map === 'bach' ? 'translate-x-full' : ''}`}
        />
        {HP_MAPS.map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={map === m}
            disabled={!isHost}
            className="relative m-[0] border-0 bg-transparent rounded-[999px] p-[7px_14px] text-[14px] font-[800] [color:var(--hp-ink)] cursor-pointer [transition:transform_120ms_var(--ease-out),color_320ms] active:enabled:[transform:scale(0.96)] disabled:cursor-default aria-checked:[color:#fffaf1]"
            onClick={() => {
              if (map === m) return;
              play('click');
              onMap(m);
            }}
          >
            {MAP_NAMES[m]}
          </button>
        ))}
      </div>
    </div>
  );
}

interface Props {
  room: RoomInfo;
  seats: HpSeat[];
  map: HpMap;
  onMap: (map: HpMap) => void;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

export function HpLobby({ room, seats, map, onMap, playerId, isHost, hostTab, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= hoppel.HP_MIN_PLAYERS;
  const firstEmpty = HP_SEAT_COLORS.find((c) => !seats.some((s) => s.color === c));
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

  return (
    <div className="lobby hpl justify-center [--hp-paper:#fffaf1] [--hp-ink:#4a3a32] [--hp-ink-2:#8a7466] [--hp-sage:#7fb08a] [--hp-coral:#ef7a5e] [--hp-shadow:0_4px_0_rgba(74,_58,_50,_0.22),_0_16px_30px_-18px_rgba(40,_30,_20,_0.55)] [--hp-wood:#f4c88a] [--hp-wood-2:#e8a95e] [--hp-bark:#9a4f24] [--hp-bark-2:#6e3517] [--hp-moss:#4f8a3e] [--hp-gold:#e8b43a] [--hp-grain:repeating-linear-gradient(176deg,_transparent_0_7px,_rgba(130,_66,_22,_0.07)_7px_8px,_transparent_8px_15px,_rgba(255,_240,_210,_0.18)_15px_16px)] select-none [-webkit-user-select:none] [--hp-rings:repeating-radial-gradient(circle_at_50%_45%,_transparent_0_9px,_rgba(150,_80,_28,_0.11)_9px_10.5px,_transparent_10.5px_15px,_rgba(150,_80,_28,_0.06)_15px_16px),_radial-gradient(circle_at_50%_45%,_#fce8c3,_#f3cd91_70%,_#e8b577)] [--hp-barkface:repeating-linear-gradient(90deg,_#7a3f1c_0_6px,_#5a2c12_6px_8px,_#8e4c24_8px_13px,_#4c240e_13px_14.5px,_#7a3f1c_14.5px_19px)] [--hp-sapwood:inset_0_0_0_3px_#eab676,_inset_0_0_0_5px_#b8743c,_inset_0_0_14px_6px_rgba(160,_90,_30,_0.16)]">
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
        </div>
      </div>

      <motion.section className="hpl__card" initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
        <header className="text-center">
          <span className="hpl__badge inline-grid [place-items:center] w-[54px] h-[54px] rounded-[18px] [color:#fffaf1] [background:linear-gradient(135deg,_#7cc48a,_#3f7d4c)] [box-shadow:0_4px_0_#2f5e39]" aria-hidden>
            <RabbitIcon size={30} />
          </span>
          <h1 className="m-[10px_0_4px] [font:900_30px/1.1_system-ui,_sans-serif] [letter-spacing:-0.01em]">Hoppelstumpf</h1>
                  </header>

        <div className="grid [justify-items:center] gap-[10px] m-[20px_0]">
          <p className="hpl__label m-[0] [color:var(--hp-ink-2)] [font:800_12px/1_system-ui,_sans-serif] [letter-spacing:0.14em] uppercase">Raumcode</p>
          <div className="flex gap-[8px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span
                key={i}
                className="hpl__block"
                style={{ ['--cc' as string]: HP_SEAT_COLORS[i % 4], ['--tilt' as string]: `${(i - 1.5) * 3}deg` }}
                initial={{ opacity: 0, y: -26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.07, type: 'spring', duration: 0.5, bounce: 0.45 }}
              >
                {ch}
              </motion.span>
            ))}
          </div>
          <button className="hp-pill" onClick={copyLink}>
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

        <ul className="grid [grid-template-columns:repeat(2,_minmax(0,_1fr))] gap-[10px] m-[0] p-[0] [list-style:none] max-[520px]:[grid-template-columns:1fr]" aria-label="Plätze">
          {HP_SEAT_COLORS.map((color) => {
            const s = seats.find((x) => x.color === color);
            return (
              <li key={color} className="min-h-[62px]" style={{ ['--pc' as string]: color }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="hpl__seat relative"
                      data-me={s.id === playerId || undefined}
                      initial={{ y: 14, opacity: 0, scale: 0.9 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: -8, opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
                    >
                      <span className="grid [place-items:center] w-[36px] h-[36px] [flex:none] rounded-[50%] [background:var(--pc)] [color:#fff]" aria-hidden>
                        {s.isBot ? <BotIcon size={16} /> : <RabbitIcon size={20} />}
                      </span>
                      <div className="grid min-w-[0] [flex:1]">
                        <span className="truncate font-[800]">{s.name}</span>
                        <span className="flex gap-[4px]">
                          {s.id === playerId && <span className="hpl__tag">Du</span>}
                          {s.id === room.hostId && (
                            <span className="hpl__tag !bg-[linear-gradient(180deg,#ffe9a6,#e8b13c)] !text-[#4a2a00] [box-shadow:0_0_0_1px_#9a6a00,_0_1px_0_#9a6a00]">
                              <CrownIcon size={10} /> Host
                            </span>
                          )}
                          {s.isBot && <span className="hpl__tag">Bot</span>}
                        </span>
                      </div>
                      {!s.isBot && <span className={isHost && s.id !== playerId ? 'conn-dot !absolute !top-[12px] !right-[32px]' : 'conn-dot !absolute !top-[8px] !right-[8px]'} data-on={s.connected || undefined} title={s.connected ? 'Online' : 'Getrennt'} />}
                      {isHost && s.id !== playerId && (
                        <button className="absolute top-[5px] right-[5px] grid [place-items:center] size-[22px] [&>svg]:size-[10px] p-[0] rounded-[50%] [background:var(--hp-grain),_linear-gradient(180deg,_var(--hp-wood),_var(--hp-wood-2))] [border:2px_solid_var(--hp-bark)] [color:#6e3517] cursor-pointer [box-shadow:0_2px_0_var(--hp-bark-2)] [transition:transform_0.15s_var(--ease-out),_background-color_0.15s,_color_0.15s] hover:[background:#ef7a5e] hover:[border-color:#a8331f] hover:[color:#fff] active:[transform:translateY(2px)] active:[box-shadow:none]" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`} title="Entfernen">
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div key={`empty-${color}`} className="hpl__seat hpl__seat--empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                      <span className="hpl__free [color:var(--hp-ink-2)] font-[700]">Freier Platz</span>
                      {isHost && color === firstEmpty && (
                        <button className="hp-pill hp-pill--small" onClick={onAddBot} aria-label="Bot hinzufügen">
                          <PlusIcon size={14} /> Bot
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>

        <MapSwitch map={map} isHost={isHost} onMap={onMap} />
        {/* cartoon or realistic only changes the stump */}
        <AnimatePresence initial={false}>
          {map === 'stump' && (
            <motion.div key="look" initial={{ height: 0, opacity: 0, overflow: 'hidden' }} animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }} exit={{ height: 0, opacity: 0, overflow: 'hidden' }} transition={{ duration: 0.3, ease: EASE_OUT }}>
              <LookSwitch />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid [justify-items:center] gap-[8px] mt-[20px]">
          {isHost ? (
            <>
              <motion.button
                className="hp-pill hp-pill--go relative overflow-hidden h-[60px] p-[0_52px] text-[22px] rounded-[18px]"
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Los geht's!
                {canStart && <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,_255,_255,_0.45),transparent)]" />}
              </motion.button>
              {count < hoppel.HP_MIN_PLAYERS && <p className="hpl__hint m-[0] [color:var(--hp-ink-2)] text-[13px]">Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.</p>}
            </>
          ) : (
            <div className="waiting hpl__hint m-[0] [color:var(--hp-ink-2)]! text-[13px]">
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
      <StumpSide />
    </div>
  );
}
