// Stadtgold lobby, a town hall on the market square: the "Figurenwahl" stage is the whole show (every
// seat's figure on its pedestal, arrows under my own pedestal flip through the free figures, ← → too),
// below it one slim bar: room code + invite link, "+ Bot", the rules (only the host edits them,
// everyone can read them) and the start button.

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { SG_MAX_PLAYERS, SG_MIN_PLAYERS, SG_TOKENS, type RoomInfo, type SgSeat, type SgToken, type stadtgold } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { SoundToggle } from '../../audio/SoundToggle';
import { play } from '../../audio/sound';
import { copyText, DoorIcon, EASE_OUT, HostChip, LinkIcon, PlusIcon } from '../common';
import { SettingsForm } from './SettingsForm';
import { setSgStyle, useSgStyle, type SgStyle } from '../../scene/stadtgold/sgStyle';

const LOOKS: { id: SgStyle; label: string; hint: string }[] = [
  { id: 'classic', label: 'Klassisch', hint: 'Leichter, lädt schnell' },
  { id: 'real', label: 'Detailreich', hint: 'Jede Straße ihr eigenes Gebäude, lädt länger' },
];

/** which board this device shows: classic or detailed (only here, every player picks their own) */
function LookSwitch() {
  const look = useSgStyle();
  return (
    <div className="sgl__look">
      <span className="sgl__label">Stadt</span>
      <div className="sgl__look-seg" role="radiogroup" aria-label="Aussehen der Stadt">
        {LOOKS.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={look === l.id}
            title={l.hint}
            className="sgl__look-opt"
            data-on={look === l.id || undefined}
            onClick={() => {
              if (look === l.id) return;
              play('click');
              setSgStyle(l.id);
            }}
          >
            {look === l.id && <motion.span layoutId="sgl-look-thumb" className="sgl__look-thumb" transition={{ type: 'spring', duration: 0.35, bounce: 0.2 }} />}
            <span className="sgl__look-text">{l.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const CharacterStage = lazy(() => import('./CharacterStage'));

interface Props {
  room: RoomInfo;
  seats: SgSeat[];
  settings: stadtgold.Settings;
  playerId: string | null;
  isHost: boolean;
  hostTab: boolean;
  onPickToken: (token: SgToken) => void;
  onSettings: (patch: stadtgold.SettingsInput) => void;
  onRemove: (playerId: string) => void;
  /** host: add a computer player */
  onAddBot?: () => void;
  onStart: () => void;
  onLeave: () => void;
}

export function SgLobby({ room, seats, settings, playerId, isHost, hostTab, onPickToken, onSettings, onRemove, onAddBot, onStart, onLeave }: Props) {
  const count = seats.length;
  const me = seats.find((s) => s.id === playerId) ?? null;
  const missingToken = seats.filter((s) => !s.token);
  const canStart = isHost && count >= SG_MIN_PLAYERS && missingToken.length === 0;
  const host = seats.find((s) => s.id === room.hostId);
  const [rulesOpen, setRulesOpen] = useState(false);

  // the figure I flipped to, shown at once while the host confirms it
  const [wanted, setWanted] = useState<SgToken | null>(null);
  useEffect(() => {
    if (!wanted) return;
    if (me?.token === wanted) return setWanted(null);
    // taken by someone else in the meantime (the host refused): give up
    const t = setTimeout(() => setWanted(null), 2500);
    return () => clearTimeout(t);
  }, [wanted, me?.token]);

  const cycleRef = useRef<(dir: 1 | -1) => void>(() => {});
  cycleRef.current = (dir) => {
    if (!me) return;
    const free = SG_TOKENS.filter((t) => !seats.some((s) => s.token === t && s.id !== me.id));
    if (!free.length) return;
    const cur = wanted ?? me.token;
    const i = cur ? free.indexOf(cur) : -1;
    const next = free[i < 0 ? (dir > 0 ? 0 : free.length - 1) : (i + dir + free.length) % free.length]!;
    if (next === cur) return;
    play('click');
    setWanted(next);
    onPickToken(next);
  };
  const cycle = (dir: 1 | -1) => cycleRef.current(dir);

  // ← → flip through the figures
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (e.key === 'ArrowLeft') cycleRef.current(-1);
      else if (e.key === 'ArrowRight') cycleRef.current(1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const seen = useRef<Set<string> | null>(null);
  const ids = seats.map((p) => p.id).join(',');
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

  let hint: string;
  if (count < SG_MIN_PLAYERS) hint = 'Mindestens 2 Spieler – teile den Link oder hol dir einen Bot.';
  else if (missingToken.length) hint = `Noch ohne Figur: ${missingToken.map((s) => s.name).join(', ')}`;
  else hint = `${count} von ${SG_MAX_PLAYERS} Plätzen besetzt – alle haben eine Figur.`;

  return (
    <div className="lobby sg-lobby sgl">
      <div className="lobby__top sg-lobby__top">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück zur Spieleauswahl
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
          <SoundToggle />
        </div>
      </div>

      <motion.div
        className="sgl__hall"
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
      >
        {/* the town-hall gable with the game's name */}
        <header className="sgl__gable">
          <span className="sgl__coin" aria-hidden>
            <svg viewBox="0 0 24 24">
              <path d="M4 19V9l4-3 4 3 4-3 4 3v10" />
              <path d="M10 19v-4h4v4" />
            </svg>
          </span>
          <h1 className="sgl__title">Stadtgold</h1>
        </header>

        <Suspense fallback={<div className="sg-stage" aria-hidden />}>
          <CharacterStage
            seats={seats}
            meId={playerId}
            hostId={room.hostId}
            preview={wanted}
            onCycle={me ? cycle : undefined}
            canRemove={(id) => isHost && id !== playerId}
            onRemove={onRemove}
          />
        </Suspense>

        <div className="sgl__bar">
          <div className="sgl__code-wrap">
            <span className="sgl__label">Raumcode</span>
            <div className="sgl__code" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
              {room.code.split('').map((ch, i) => (
                <span key={i}>{ch}</span>
              ))}
            </div>
            <button className="sgl__btn" onClick={copyLink} title="Einladungslink kopieren">
              <LinkIcon size={15} /> Link
            </button>
          </div>

          <div className="sgl__actions">
            {isHost && onAddBot && count < SG_MAX_PLAYERS && (
              <button className="sgl__btn" onClick={onAddBot}>
                <PlusIcon size={14} /> Bot
              </button>
            )}
            <button className="sgl__btn" aria-expanded={rulesOpen} onClick={() => (play('click'), setRulesOpen((o) => !o))}>
              <span aria-hidden>⚙</span> Spielregeln
              <span className="sgl__chev" aria-hidden data-open={rulesOpen || undefined}>▾</span>
            </button>
            {isHost ? (
              <button
                className="sgl__start"
                data-ready={canStart || undefined}
                disabled={!canStart}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Spiel starten
              </button>
            ) : (
              <div className="waiting sgl__waiting">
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
        <p className="sgl__hint">{hint}</p>
        <LookSwitch />

        <AnimatePresence initial={false}>
          {rulesOpen && (
            <motion.section
              key="rules"
              className="sgl__rules"
              aria-label="Spielregeln"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.15 } }}
              transition={{ duration: 0.25, ease: EASE_OUT }}
            >
              <div className="sgl__rules-inner">
                {!isHost && <p className="sgl__rules-note">Die Regeln legt der Host fest – du kannst sie dir hier ansehen.</p>}
                <SettingsForm settings={settings} readOnly={!isHost} onChange={onSettings} />
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

/** Wordmark: a little gold coin and "Stadtgold" in the display face. */
export function SgLogo({ small = false }: { small?: boolean }) {
  return (
    <span className="sg-logo" data-small={small || undefined}>
      <span className="sg-logo__coin" aria-hidden>
        <svg viewBox="0 0 24 24" width="62%" height="62%">
          <path d="M4 19V9l4-3 4 3 4-3 4 3v10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M10 19v-4h4v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="sg-logo__word">Stadtgold</span>
    </span>
  );
}
