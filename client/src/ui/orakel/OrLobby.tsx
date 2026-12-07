// Orakel lobby: a tarot spread of the twelve zodiac signs. Free signs lie face down (the sign engraved
// faintly in gold on the back); taking one flips the card face up with the player's name. Below it a
// frosted-glass panel holds the room code, invite link, bots and the start button.

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { orakel, OR_SIGNS, type OrSeat, type OrSign, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { BotIcon, copyText, CrownIcon, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon, XIcon } from '../common';
import { OrakelOrb, SIGN_COLOR, SIGN_LABEL, SignIcon } from './OrIcons';

interface Props {
  room: RoomInfo;
  seats: OrSeat[];
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onSign: (sign: OrSign) => void;
  onStart: () => void;
  onLeave: () => void;
}

const N = OR_SIGNS.length;

export function OrLobby({ room, seats, playerId, isHost, hostTab, onAddBot, onRemove, onSign, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= orakel.OR_MIN_PLAYERS;
  const full = count >= orakel.OR_MAX_PLAYERS;
  const host = seats.find((s) => s.id === room.hostId);
  const me = seats.find((s) => s.id === playerId);

  const seen = useRef<Set<string> | null>(null);
  const ids = seats.map((s) => s.id).join(',');
  useEffect(() => {
    const now = new Set(ids ? ids.split(',') : []);
    if (seen.current && [...now].some((id) => !seen.current!.has(id))) play('join');
    seen.current = now;
  }, [ids]);

  async function copyLink() {
    const link = roomLink(room.code);
    if (await copyText(link)) toast.success('Link kopiert', { description: 'Schick ihn an deine Mitspieler.' });
    else toast('Link zum Teilen', { description: link, duration: 10_000 });
  }

  return (
    <div className="lobby orl">
      <div className="orl__sky" aria-hidden>
        <span className="orl__aurora" />
      </div>
      <div className="lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück zur Spieleauswahl
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <motion.header className="orl__head" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE_OUT }}>
        <span className="orl__logo" aria-hidden>
          <OrakelOrb />
        </span>
        <h1 className="orl__title">Orakel</h1>
        <p className="orl__sub">{me ? 'Deck eine Karte auf – sie wird dein Sternzeichen.' : 'Sag voraus, wie viele Stiche du holst – und triff genau.'}</p>
      </motion.header>

      {/* ---- the spread: twelve zodiac cards ---- */}
      <div className="orl__spread" role="radiogroup" aria-label="Sternzeichen wählen">
        {OR_SIGNS.map((sign, i) => {
          const owner = seats.find((s) => s.color === sign);
          const mine = !!owner && owner.id === playerId;
          const taken = !!owner && !mine;
          const k = i - (N - 1) / 2;
          return (
            <motion.div
              key={sign}
              className="orl__slot"
              style={{ ['--k' as string]: k, ['--sc' as string]: SIGN_COLOR[sign] }}
              data-mine={mine || undefined}
              data-up={!!owner || undefined}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.045, duration: 0.5, ease: EASE_OUT }}
            >
              <button
                className="orl__tarot"
                role="radio"
                aria-checked={mine}
                aria-label={owner ? `${SIGN_LABEL[sign]} – ${owner.name}` : `${SIGN_LABEL[sign]} – frei`}
                disabled={!me || taken}
                onClick={() => {
                  if (mine || !me) return;
                  play('click');
                  onSign(sign);
                }}
              >
                <motion.span className="orl__flip" initial={false} animate={{ rotateY: owner ? 0 : 180 }} transition={{ type: 'spring', duration: 0.7, bounce: 0.25 }}>
                  {/* face: the sign, its name and who holds it */}
                  <span className="orl__face">
                    <span className="orl__face-ico">
                      <SignIcon sign={sign} />
                    </span>
                    <span className="orl__face-label">{SIGN_LABEL[sign]}</span>
                    {owner && (
                      <span className="orl__who">
                        {owner.id === room.hostId && <CrownIcon size={10} />}
                        {owner.isBot && <BotIcon size={11} />}
                        <span className="truncate">{mine ? 'Du' : owner.name}</span>
                        {!owner.isBot && <span className="conn-dot" data-on={owner.connected || undefined} title={owner.connected ? 'Online' : 'Getrennt'} />}
                      </span>
                    )}
                  </span>
                  {/* back: night sky with the sign engraved faintly */}
                  <span className="orl__back" aria-hidden>
                    <span className="orl__back-ico">
                      <SignIcon sign={sign} colored={false} />
                    </span>
                    <span className="orl__back-label">{SIGN_LABEL[sign]}</span>
                  </span>
                </motion.span>
              </button>
              {isHost && owner && owner.id !== playerId && (
                <button className="orl__kick" onClick={() => onRemove(owner.id)} aria-label={`${owner.name} entfernen`} title="Entfernen">
                  <XIcon />
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* ---- glass panel: code, link, bots, start ---- */}
      <motion.section className="orl__panel" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.45, ease: EASE_OUT }}>
        <div className="orl__code-wrap">
          <p className="orl__label">Raumcode</p>
          <div className="orl__code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
            {room.code.split('').map((ch, i) => (
              <motion.span key={i} className="orl__glyph" initial={{ opacity: 0, filter: 'blur(6px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 0.4 + i * 0.09, duration: 0.5 }}>
                {ch}
              </motion.span>
            ))}
          </div>
        </div>

        <div className="orl__seats">
          <p className="orl__label">
            Spieler · {count} / {orakel.OR_MAX_PLAYERS}
          </p>
          <div className="orl__dots" aria-hidden>
            {Array.from({ length: orakel.OR_MAX_PLAYERS }, (_, i) => {
              const s = seats[i];
              return (
                <span key={i} className="orl__dot" data-on={!!s || undefined} style={s ? { ['--sc' as string]: SIGN_COLOR[s.color] } : undefined}>
                  <AnimatePresence>
                    {s && (
                      <motion.i key={s.id} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', duration: 0.4, bounce: 0.4 }}>
                        <SignIcon sign={s.color} />
                      </motion.i>
                    )}
                  </AnimatePresence>
                </span>
              );
            })}
          </div>
          <div className="orl__actions">
            <button className="or-pill or-pill--small" onClick={copyLink}>
              <LinkIcon size={13} /> Einladen
            </button>
            {isHost && !full && (
              <button className="or-pill or-pill--small" onClick={onAddBot}>
                <PlusIcon size={13} /> Bot
              </button>
            )}
          </div>
        </div>

        <div className="orl__footer">
          {isHost ? (
            <>
              <motion.button
                className="or-pill or-pill--go"
                disabled={!canStart}
                whileTap={canStart ? { scale: 0.96 } : undefined}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Karten mischen
              </motion.button>
              <p className="orl__hint">{count < orakel.OR_MIN_PLAYERS ? `Mindestens ${orakel.OR_MIN_PLAYERS} Spieler` : `${orakel.roundsFor(count)} Runden`}</p>
            </>
          ) : (
            <div className="waiting orl__hint">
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
