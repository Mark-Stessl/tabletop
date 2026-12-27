// Glutruine lobby: a castle wall with a niche for each of the six seats; a torch burns where somebody stands.
// The room code is carved above, the two modes and the host's start are below.

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { drachenhort, DH_SEAT_COLORS, type DhSeat, type RoomInfo } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { BackIcon, CheckIcon, copyText, LinkIcon, HostChip, XIcon, SeatDot } from '../common';
import { seatOf } from './DhIcons';
import { At, DhStage, Heading, Niche, Shield, Torch } from './DhWall';

interface Props {
  room: RoomInfo;
  seats: DhSeat[];
  mode: drachenhort.Mode;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onMode: (m: drachenhort.Mode) => void;
  onAddBot: () => void;
  onRemove: (playerId: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

const MODES: { id: drachenhort.Mode; name: string; text: string }[] = [
  { id: 'schatz', name: 'Schatzjagd', text: 'Drei Nächte. Nimm, so viel du dich traust, und sichere es, bevor der Drache aufwacht.' },
  { id: 'klassisch', name: 'Klassisch', text: 'Herausziehen und oben wieder auflegen. Wer die Ruine umwirft, verliert.' },
];

export function DhLobby({ room, seats, mode, playerId, isHost, hostTab, onMode, onAddBot, onRemove, onStart, onLeave }: Props) {
  const count = seats.length;
  const canStart = isHost && count >= drachenhort.DH_MIN_PLAYERS;
  const firstEmpty = DH_SEAT_COLORS.find((c) => !seats.some((s) => s.color === c));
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
      toast('Link kopiert', { id: 'dh-link', description: 'Schick ihn an deine Mitspieler.' });
    } else toast('Link zum Teilen', { id: 'dh-link', description: link, duration: 10_000 });
  }

  return (
    <div className="relative h-[100dvh] w-full">
      <DhStage>
        <At x={800} y={46}>
          <Heading title="Glutruine" sub="Stiehl Steine aus der Ruine – aber bring sie nicht zum Einsturz." />
        </At>
        <At x={800} y={282}>
          <div className="dhw__tablet">
            <button className="dhw__back" onClick={onLeave} aria-label="Zurück zur Spieleauswahl">
              <BackIcon size={18} /> Zurück
            </button>
            {/* the code itself copies the link */}
            <button className="dhw__code" data-copied={copied || undefined} onClick={copyLink} title="Einladungslink kopieren" aria-label={`Raumcode ${room.code.split('').join(' ')}, Einladungslink kopieren`}>
              <span className="dhw__letters">{room.code}</span>
              <span className="dhw__copy" aria-live="polite">
                {copied ? <CheckIcon size={15} /> : <LinkIcon size={15} />}
                {copied ? 'Kopiert' : 'Einladen'}
              </span>
            </button>
            {hostTab && <HostChip />}
          </div>
        </At>

        <ul className="contents list-none" aria-label="Plätze">
          {DH_SEAT_COLORS.map((color, i) => {
            const s = seats.find((x) => x.color === color);
            const x = 800 + (i - 2.5) * 224;
            const canKick = !!s && isHost && s.id !== playerId;
            const tags = s ? [s.id === playerId && 'Du', s.id === room.hostId && 'Host', s.isBot && 'Bot'].filter(Boolean).join(' · ') : '';
            return (
              <li key={color} className="contents">
                <Niche x={x} top={456} w={128} h={226} state={s ? 'lit' : 'dark'} />
                <Torch x={x} y={404} lit={!!s} />
                {s ? (
                  <div key={s.id} className="dhw__rise">
                    <Shield seat={seatOf(s.color)} look={room.looks?.[s.id]} x={x} y={548} size={108} />
                    <At x={x} y={738}>
                      <div className="dhw__name">{s.name}</div>
                      <div className="dhw__tag">{tags}</div>
                    </At>
                    {/* on the shield's upper right corner: my dot, or the cross; with a cross there, the dot moves left */}
                    {!s.isBot && <SeatDot on={s.connected} className="dhw__dot" style={{ left: x + (canKick ? -40 : 40), top: 556 }} />}
                    {canKick && (
                      <button className="dhw__kick" style={{ left: x + 40, top: 556 }} onClick={() => onRemove(s.id)} aria-label={`${s.name} entfernen`}>
                        <XIcon />
                      </button>
                    )}
                  </div>
                ) : (
                  isHost &&
                  color === firstEmpty && (
                    <At x={x} y={580}>
                      <button className="dhw__add" onClick={onAddBot} aria-label="Bot hinzufügen">
                        + Bot
                      </button>
                    </At>
                  )
                )}
              </li>
            );
          })}
        </ul>

        <At x={800} y={806}>
          <div className="dhw__modes" role="radiogroup" aria-label="Spielweise">
            {MODES.map((m) => (
              <button
                key={m.id}
                role="radio"
                aria-checked={mode === m.id}
                disabled={!isHost}
                onClick={() => {
                  play('click');
                  onMode(m.id);
                }}
              >
                {m.name}
              </button>
            ))}
          </div>
          <p className="dhw__hint">{MODES.find((m) => m.id === mode)!.text}</p>
        </At>

        <At x={800} y={890}>
          {isHost ? (
            <>
              <button
                className="dhw__b"
                disabled={!canStart}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Los geht’s
              </button>
              {count < drachenhort.DH_MIN_PLAYERS && <p className="dhw__hint">Mindestens 2 Spieler – lade jemanden ein oder füge einen Bot hinzu.</p>}
            </>
          ) : (
            <div className="waiting dhw__wait">
              <span className="waiting__dots" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              Warten auf {host ? host.name : 'den Host'}…
            </div>
          )}
        </At>
      </DhStage>
    </div>
  );
}
