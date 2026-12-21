// Schnappalarm lobby: room code + invite link, six seats (people or bots), host starts the game.

import { SeatFace, faceStyle } from '../profile/SeatFace';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { crToast } from './crToast';
import { crocodoc, CR_ANIMALS, CR_SEAT_COLORS, type CrAnimal, type CrSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { CheckIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, XIcon } from '../common';
import { CrBubbles } from './CrBubbles';
import { AnimalIcon } from './CrIcons';
import { GO, LABEL, PANEL, PILL } from './crStyle';

interface Props {
  room: RoomInfo;
  seats: CrSeat[];
  animal: CrAnimal;
  onAnimal: (animal: CrAnimal) => void;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

export function CrLobby({ room, seats, animal, onAnimal, playerId, isHost, hostTab, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= crocodoc.CR_MIN_PLAYERS;
  const firstEmpty = CR_SEAT_COLORS.find((c) => !seats.some((s) => s.color === c));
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
      crToast('Link kopiert', 'Schick ihn an deine Mitspieler.');
    } else crToast('Link zum Teilen', link, 10_000);
  }

  return (
    <div className="lobby justify-center select-none [-webkit-user-select:none]">
      <CrBubbles count={14} />
      <div className="lobby__top">
        <button className={PILL} onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">{hostTab && <HostChip />}</div>
      </div>

      <motion.section className={`relative w-[min(640px,100%)] m-[auto_0] p-[26px_28px_28px] rounded-[34px] max-[520px]:p-[20px_16px_22px] ${PANEL}`} initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
        <header className="text-center">
          <span className="inline-grid place-items-center w-[62px] h-[62px] rounded-[20px] [color:#89dc36] [background:linear-gradient(135deg,#0d5a85,#06304f)] [box-shadow:0_4px_0_#032740,inset_0_0_0_2px_#6bdaf6]" aria-hidden>
            <AnimalIcon animal={animal} size={50} />
          </span>
          <h1 className="m-[10px_0_4px] [font:900_30px/1.1_system-ui,sans-serif] [letter-spacing:-0.01em] [color:#c0fa62] [text-shadow:0_3px_0_#033a53]">Schnappalarm</h1>
          <p className="m-0 text-[14px] [color:#bfe9f5]">Drück einen Zahn – und hoffe, dass er nicht beißt.</p>
        </header>

        <div className="grid justify-items-center gap-[10px] m-[20px_0]">
          <p className={`m-0 ${LABEL}`}>Raumcode</p>
          <div className="flex gap-[8px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span
                key={i}
                className="grid place-items-center size-[58px] rounded-full [font:900_30px/1_system-ui,sans-serif] [color:#fff] [text-shadow:0_2px_0_rgba(3,40,70,0.5)] [background:radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.55),rgba(255,255,255,0.08)_58%,rgba(120,230,255,0.2))] [border:2px_solid_var(--cc)] [box-shadow:inset_0_0_16px_rgba(150,240,255,0.35),0_8px_16px_-8px_rgba(3,20,43,0.7)] max-[520px]:size-[48px] max-[520px]:text-[24px]"
                style={{ ['--cc' as string]: CR_SEAT_COLORS[i % CR_SEAT_COLORS.length], }}
                initial={{ opacity: 0, y: -26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.07, type: 'spring', duration: 0.5, bounce: 0.45 }}
              >
                {ch}
              </motion.span>
            ))}
          </div>
          <button className={PILL} onClick={copyLink}>
            <span className="relative inline-grid size-[15px] place-items-center">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span key={copied ? 'ok' : 'link'} className="inline-grid place-items-center" initial={{ opacity: 0, scale: 0.4, rotate: -30 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.4, rotate: 30 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }}>
                  {copied ? <CheckIcon size={15} /> : <LinkIcon size={15} />}
                </motion.span>
              </AnimatePresence>
            </span>
            {copied ? 'Link kopiert' : 'Einladungslink kopieren'}
          </button>
        </div>

        <AnimalSwitch animal={animal} isHost={isHost} onAnimal={onAnimal} />

        <ul className="grid [grid-template-columns:repeat(2,minmax(0,1fr))] gap-[10px] m-0 p-0 list-none max-[520px]:[grid-template-columns:1fr]" aria-label="Plätze">
          {CR_SEAT_COLORS.map((color) => {
            const s = seats.find((x) => x.color === color);
            return (
              <li key={color} className="min-h-[62px]" style={{ ['--pc' as string]: color }}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {s ? (
                    <motion.div
                      key={s.id}
                      className="relative flex items-center gap-[10px] min-h-[62px] rounded-full p-[10px_52px_10px_10px] [background:radial-gradient(120%_150%_at_22%_8%,rgba(255,255,255,0.22),rgba(255,255,255,0.05)_58%,rgba(120,230,255,0.12))] [border:1.5px_solid_rgba(190,245,255,0.5)] [box-shadow:inset_0_0_16px_rgba(150,240,255,0.2)] data-[me]:[border-color:#c0fa62] data-[me]:[box-shadow:inset_0_0_16px_rgba(192,250,98,0.25),0_0_18px_rgba(192,250,98,0.3)]"
                      data-me={s.id === playerId || undefined}
                      initial={{ y: 14, opacity: 0, scale: 0.9 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: -8, opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', duration: 0.45, bounce: 0.35 }}
                    >
                      <span className="grid place-items-center size-[42px] flex-none rounded-full [background:var(--pc)] [color:#fff] [box-shadow:inset_-4px_-5px_8px_rgba(0,0,0,0.2),inset_4px_4px_6px_rgba(255,255,255,0.4)]" style={faceStyle(room.looks?.[s.id])} aria-hidden>
                        <SeatFace look={room.looks?.[s.id]}>
                          <AnimalIcon animal={animal} size={36} />
                        </SeatFace>
                      </span>
                      <div className="grid min-w-0 flex-1">
                        <span className="truncate font-[800]">{s.name}</span>
                        <span className="flex gap-[4px]">
                          {s.id === playerId && <Tag>Du</Tag>}
                          {s.id === room.hostId && (
                            <Tag gold>
                              <CrownIcon size={10} /> Host
                            </Tag>
                          )}
                          {s.isBot && <Tag>Bot</Tag>}
                        </span>
                      </div>
                      {!s.isBot && <span className={isHost && s.id !== playerId ? 'conn-dot !absolute !top-[12px] !right-[22px]' : 'conn-dot !absolute !top-[12px] !right-[22px]'} data-on={s.connected || undefined} title={s.connected ? 'Online' : 'Getrennt'} />}
                      {isHost && s.id !== playerId && (
                        <button className="absolute top-1/2 -mt-[14px] right-[12px] grid place-items-center size-[28px] [&>svg]:size-[11px] p-0 rounded-full cursor-pointer [border:1.5px_solid_rgba(225,250,255,0.85)] [background:radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.8),rgba(255,255,255,0.12)_58%)] [color:#e8fbff] [transition:transform_240ms_cubic-bezier(0.3,1.6,0.5,1),background-color_150ms] hover:scale-[1.18] hover:[background:radial-gradient(circle_at_30%_28%,#ffd0c8,rgba(233,96,79,0.6)_60%)] active:scale-90" onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`}>
                          <XIcon />
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div key={`empty-${color}`} className="flex items-center justify-between gap-[8px] min-h-[62px] p-[10px_12px] rounded-full [border:2px_dashed_rgba(150,235,255,0.45)] [color:#95edff]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                      <span className="font-[700]">Freier Platz</span>
                      {isHost && color === firstEmpty && (
                        <button className={`${PILL} !h-[32px] !p-[0_12px]`} onClick={onAddBot} aria-label="Bot hinzufügen">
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

        <div className="grid justify-items-center gap-[8px] mt-[22px]">
          {isHost ? (
            <>
              <motion.button
                className={`${PILL} ${GO} relative overflow-hidden !h-[60px] !p-[0_52px] !text-[22px] !rounded-[18px]`}
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Los geht's!
                {canStart && <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent)]" />}
              </motion.button>
              {count < crocodoc.CR_MIN_PLAYERS && <p className="m-0 text-[13px] [color:#bfe9f5]">Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.</p>}
            </>
          ) : (
            <div className="waiting m-0 text-[13px] [color:#bfe9f5]">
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

function Tag({ children, gold = false }: { children: ReactNode; gold?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-[3px] h-[16px] p-[0_6px] rounded-full text-[10px] font-[800] uppercase [letter-spacing:0.06em] ${gold ? '[background:linear-gradient(180deg,#ffe9a6,#e8b13c)] [color:#4a2a00]' : '[background:rgba(107,218,246,0.25)] [color:#d9f6ff]'}`}>{children}</span>
  );
}

const ANIMAL_NAMES: Record<CrAnimal, string> = { croco: 'Krokodil', bear: 'Bär', lion: 'Löwe' };

/** the host picks the animal on the table; the others see which one it is */
export function AnimalSwitch({ animal, isHost, onAnimal }: { animal: CrAnimal; isHost: boolean; onAnimal: (a: CrAnimal) => void }) {
  return (
    <div className="flex items-center justify-center gap-[12px] m-[0_0_16px]">
      <span className={LABEL}>Tier</span>
      <div className="relative grid [grid-template-columns:repeat(3,1fr)] p-[4px] rounded-full [background:rgba(1,20,40,0.35)] [box-shadow:inset_0_0_0_1.5px_rgba(190,245,255,0.4)]" role="radiogroup" aria-label="Tier">
        <span aria-hidden className={`absolute top-[4px] bottom-[4px] left-[4px] w-[calc(33.333%_-_2.7px)] rounded-full [background:linear-gradient(#d2ff80,#91dc43)] [box-shadow:0_3px_10px_-3px_rgba(145,220,67,0.7)] [transition:translate_320ms_cubic-bezier(0.32,0.72,0,1)] motion-reduce:[transition:none] ${animal === 'bear' ? 'translate-x-full' : animal === 'lion' ? 'translate-x-[200%]' : ''}`} />
        {CR_ANIMALS.map((a) => (
          <button
            key={a}
            role="radio"
            aria-checked={animal === a}
            disabled={!isHost}
            className="relative m-0 border-0 bg-transparent rounded-full p-[7px_16px] text-[14px] font-[800] whitespace-nowrap [color:#eafcff] cursor-pointer [transition:transform_120ms_var(--ease-out),color_320ms] active:enabled:[transform:scale(0.96)] disabled:cursor-default aria-checked:[color:#144319]"
            onClick={() => {
              if (animal === a) return;
              play('click');
              onAnimal(a);
            }}
          >
            {ANIMAL_NAMES[a]}
          </button>
        ))}
      </div>
    </div>
  );
}
