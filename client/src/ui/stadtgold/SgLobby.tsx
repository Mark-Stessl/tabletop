// Stadtgold lobby, a town hall on the market square: the "Figurenwahl" stage is the whole show (every
// seat's figure on its pedestal, arrows under my own pedestal flip through the free figures, ← → too),
// below it one slim bar: room code + invite link, "+ Bot", the rules (only the host edits them,
// everyone can read them) and the start button.

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import NumberFlow from '@number-flow/react';
import { toast } from 'sonner';
import { SG_MAPS, SG_MAX_PLAYERS, SG_MIN_PLAYERS, SG_TOKENS, type RoomInfo, type SgMap, type SgSeat, type SgToken, type stadtgold } from '@tabletop/shared';
import { roomLink } from '../../net/session';
import { play } from '../../audio/sound';
import { CheckIcon, copyText, DoorIcon, EASE_IN_OUT, EASE_OUT, HostChip, LinkIcon } from '../common';
import { SettingsForm } from './SettingsForm';

const CharacterStage = lazy(() => import('./CharacterStage'));

const MAP_NAMES: Record<SgMap, string> = { classic: 'Klassisch', vienna: 'Wien' };

/** which city the game is played on: the host picks for everybody */
function MapSwitch({ map, isHost, onMap }: { map: SgMap; isHost: boolean; onMap: (map: SgMap) => void }) {
  return (
    <div className="relative grid grid-cols-2 p-[4px] rounded-[999px] [background:rgba(11,20,38,0.55)] [box-shadow:inset_0_0_0_1px_rgba(247,217,138,0.25)]" role="radiogroup" aria-label="Spielbrett">
      <span
        aria-hidden
        className={`absolute top-[4px] bottom-[4px] left-[4px] w-[calc(50%_-_4px)] rounded-[999px] [background:linear-gradient(180deg,var(--gold-hi),var(--gold))] [transition:translate_320ms_cubic-bezier(0.32,0.72,0,1)] motion-reduce:[transition:none] ${map === 'classic' ? 'translate-x-full' : ''}`}
      />
      {SG_MAPS.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={map === m}
          disabled={!isHost}
          className="relative m-[0] border-0 bg-transparent rounded-[999px] p-[6px_14px] text-[13px] font-[800] [color:var(--gold-hi)] cursor-pointer [transition:transform_120ms_var(--ease-out),color_320ms] active:enabled:[transform:scale(0.96)] disabled:cursor-default aria-checked:[color:#2a1c00]"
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
  );
}

interface Props {
  map: SgMap;
  onMap: (map: SgMap) => void;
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

export function SgLobby({ map, onMap, room, seats, settings, playerId, isHost, hostTab, onPickToken, onSettings, onRemove, onAddBot, onStart, onLeave }: Props) {
  const count = seats.length;
  const me = seats.find((s) => s.id === playerId) ?? null;
  const missingToken = seats.filter((s) => !s.token);
  const canStart = isHost && count >= SG_MIN_PLAYERS && missingToken.length === 0;
  const host = seats.find((s) => s.id === room.hostId);
  const [rulesOpen, setRulesOpen] = useState(false);
  // the panel clips while it grows, then lets the dropdown lists reach out of it
  const [rulesSettled, setRulesSettled] = useState(false);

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

  let hint: string;
  if (count < SG_MIN_PLAYERS) hint = '';
  else if (missingToken.length) hint = `Noch ohne Figur: ${missingToken.map((s) => s.name).join(', ')}`;
  else hint = '';

  return (
    <div className="lobby sg-lobby sgl justify-center [--hall:#1c2b45] [--hall-2:#13203a] [--gold:#e0ae3a] [--gold-hi:#f7d98a]">
      <div className="lobby__top w-[min(1080px,_100%)]">
        <button className="btn btn--ghost btn--sm" onClick={onLeave}>
          <DoorIcon size={15} /> Zurück<span className="lobby__back-more"> zur Spieleauswahl</span>
        </button>
        <div className="lobby__top-end">
          {hostTab && <HostChip />}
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
          <span className="sgl__coin grid [place-items:center] w-[40px] h-[40px] rounded-[50%] [background:radial-gradient(circle_at_35%_30%,_var(--gold-hi),_var(--gold)_55%,_#c98f1c)] [box-shadow:inset_0_-3px_4px_rgba(90,_55,_0,_0.35),_0_0_0_3px_rgba(11,_20,_38,_0.9),_0_0_18px_-2px_rgba(224,_174,_58,_0.8)]" aria-hidden>
            <svg viewBox="0 0 24 24">
              <path d="M4 19V9l4-3 4 3 4-3 4 3v10" />
              <path d="M10 19v-4h4v4" />
            </svg>
          </span>
          <h1 className="sgl__title">Stadtgold</h1>
        </header>

        <Suspense fallback={<div className="sg-stage relative w-[min(1080px,_100%)] h-[clamp(260px,_34vw,_380px)] m-[0_0_16px] rounded-[18px] overflow-hidden [background:linear-gradient(180deg,_#0a1124,_#16264a_60%,_#0c1530)] [box-shadow:0_18px_40px_-18px_rgba(0,_0,_0,_0.7),_inset_0_0_0_1px_rgba(255,_255,_255,_0.25)]" aria-hidden />}>
          <CharacterStage
            seats={seats}
            meId={playerId}
            hostId={room.hostId}
            preview={wanted}
            onCycle={me ? cycle : undefined}
            canRemove={(id) => isHost && id !== playerId}
            onRemove={onRemove}
            onAddBot={isHost && onAddBot && count < SG_MAX_PLAYERS ? onAddBot : undefined}
          />
        </Suspense>

        <div className="flex flex-wrap items-center justify-between gap-[12px] mt-[16px] p-[10px_12px] rounded-[16px] [background:rgba(11,_20,_38,_0.55)] [box-shadow:inset_0_0_0_1px_rgba(247,_217,_138,_0.25)] max-[640px]:justify-center">
          <div className="flex items-center gap-[10px] flex-wrap">
            <span className="[color:rgba(247,_217,_138,_0.75)] text-[11px] font-[800] [letter-spacing:0.12em] uppercase">Raumcode</span>
            <div className="sgl__code flex gap-[5px]" aria-label={`Raumcode ${room.code.split('').join(' ')}`}>
              {room.code.split('').map((ch, i) => (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, y: -12, scale: 0.7 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 22, delay: 0.25 + i * 0.07 }}
                >
                  {ch}
                </motion.span>
              ))}
            </div>
            <button className="sgl__btn" onClick={copyLink}>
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
              {copied ? 'Kopiert' : 'Link'}
            </button>
            <span className="inline-flex items-center gap-[5px] h-[38px] p-[0_13px] rounded-[999px] [background:rgba(11,_20,_38,_0.55)] [box-shadow:inset_0_0_0_1px_rgba(247,_217,_138,_0.25)] [color:var(--gold-hi)] text-[13px] font-[800] [font-variant-numeric:tabular-nums]" title="Besetzte Plätze">
              <NumberFlow value={count} /> / {SG_MAX_PLAYERS}
              <span className="font-[600] opacity-[0.7]">Spieler</span>
            </span>
          </div>

          <div className="flex items-center gap-[10px] flex-wrap">
            <MapSwitch map={map} isHost={isHost} onMap={onMap} />
            <button className="sgl__btn" aria-expanded={rulesOpen} onClick={() => (play('click'), setRulesSettled(false), setRulesOpen((o) => !o))}>
              <span aria-hidden>⚙</span> Spielregeln
              <span className="[transition:transform_0.2s_var(--ease-out)] data-[open]:[transform:rotate(180deg)]" aria-hidden data-open={rulesOpen || undefined}>▾</span>
            </button>
            {isHost ? (
              <button
                className="relative overflow-hidden h-[46px] p-[0_26px] [border:0] rounded-[999px] [background:linear-gradient(180deg,_var(--gold-hi),_var(--gold)_55%,_#c98f1c)] [color:#2a1c00] [font-family:var(--font-display)] text-[19px] font-[700] cursor-pointer [box-shadow:inset_0_1px_0_rgba(255,_255,_255,_0.6),_0_4px_0_#8a5d00,_0_12px_28px_-10px_rgba(224,_174,_58,_0.8)] [transition:transform_0.15s_var(--ease-out),_box-shadow_0.15s,_filter_0.15s] data-[ready]:hover:[transform:translateY(-2px)] data-[ready]:hover:[filter:brightness(1.06)] data-[ready]:hover:[box-shadow:inset_0_1px_0_rgba(255,_255,_255,_0.6),_0_6px_0_#8a5d00,_0_16px_34px_-10px_rgba(224,_174,_58,_0.95)] data-[ready]:active:[transform:translateY(2px)] data-[ready]:active:[box-shadow:inset_0_1px_0_rgba(255,_255,_255,_0.6),_0_2px_0_#8a5d00] disabled:[filter:grayscale(0.7)_brightness(0.7)] disabled:cursor-not-allowed"
                data-ready={canStart || undefined}
                disabled={!canStart}
                onClick={() => {
                  play('click');
                  onStart();
                }}
              >
                Spiel starten
                {canStart && <span aria-hidden className="animate-shine pointer-events-none absolute inset-y-0 left-0 w-[34%] [background:linear-gradient(90deg,transparent,rgba(255,_255,_255,_0.55),transparent)]" />}
              </button>
            ) : (
              <div className="waiting [color:var(--gold-hi)]!">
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
        {hint && <p className="m-[10px_0_0] text-center [color:rgba(255,_241,_196,_0.7)] text-[13px]">{hint}</p>}

        <AnimatePresence initial={false}>
          {rulesOpen && (
            <motion.section
              key="rules"
              className="sgl__rules"
              aria-label="Spielregeln"
              style={{ overflow: rulesSettled ? 'visible' : 'hidden' }}
              onAnimationComplete={() => setRulesSettled(true)}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0, transition: { duration: 0.3, ease: EASE_IN_OUT } }}
              transition={{ height: { duration: 0.45, ease: EASE_IN_OUT }, opacity: { duration: 0.35, ease: 'easeOut' } }}
            >
              <div className="mt-[14px] p-[16px_18px] rounded-[16px] [background:rgba(11,_20,_38,_0.55)] [box-shadow:inset_0_0_0_1px_rgba(247,_217,_138,_0.25)]">
                {!isHost && <p className="m-[0_0_10px] [color:var(--gold-hi)] text-[13px] font-[700]">Die Regeln legt der Host fest – du kannst sie dir hier ansehen.</p>}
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
    <span className="sg-logo inline-flex items-center gap-[10px]" data-small={small || undefined}>
      <span className="inline-grid [place-items:center] w-[30px] h-[30px] [flex:none] rounded-[50%] [color:var(--sg-ink)] [background:radial-gradient(circle_at_35%_30%,_#f7d98a,_var(--sg-gold)_55%,_var(--sg-gold-2))] [box-shadow:inset_0_-2px_3px_rgba(90,_55,_0,_0.35),_0_0_0_2px_rgba(47,_93,_58,_0.9),_0_6px_16px_-6px_rgba(224,_174,_58,_0.7)]" aria-hidden>
        <svg viewBox="0 0 24 24" width="62%" height="62%">
          <path d="M4 19V9l4-3 4 3 4-3 4 3v10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M10 19v-4h4v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="sg-logo__word">Stadtgold</span>
    </span>
  );
}
