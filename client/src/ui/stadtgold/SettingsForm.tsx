// Stadtgold house rules: editable by the host in the lobby, read-only for everyone else / in game.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { stadtgold } from '@tabletop/shared';
import { EASE_OUT } from '../common';
import { MONEY_CHOICES, money, PROPERTY_CHOICES, SPEED_LABEL, TIME_LIMIT_CHOICES, TURN_TIMER_CHOICES, AUCTION_TIMER_CHOICES } from './sg';

interface Props {
  settings: stadtgold.Settings;
  readOnly: boolean;
  onChange?: (patch: stadtgold.SettingsInput) => void;
}

const SPEEDS: stadtgold.AnimationSpeed[] = ['slow', 'normal', 'fast'];

export function SettingsForm({ settings, readOnly, onChange }: Props) {
  const h = settings.house;
  const house = (patch: Partial<stadtgold.HouseRules>) => onChange?.({ house: patch });

  return (
    <div className="sg-settings" data-readonly={readOnly || undefined}>
      <SelectRow
        id="sg-money"
        label="Startgeld"
        value={h.startingMoney}
        choices={withCurrent(MONEY_CHOICES, h.startingMoney)}
        format={money}
        readOnly={readOnly}
        onChange={(v) => house({ startingMoney: v })}
      />
      <SelectRow
        id="sg-props"
        label="Grundstücke zum Start"
        value={h.startingProperties}
        choices={withCurrent(PROPERTY_CHOICES, h.startingProperties)}
        format={(v) => (v === 0 ? 'Keine' : `${v} je Person`)}
        readOnly={readOnly}
        onChange={(v) => house({ startingProperties: v })}
      />
      <div className="sg-settings__row">
        <span className="sg-settings__label" id="sg-jackpot-label">
          Rastplatz-Topf
          <span className="sg-settings__hint">Abgaben und Strafen landen im Topf – wer auf dem Rastplatz hält, räumt ab.</span>
        </span>
        <button
          type="button"
          role="switch"
          className="sg-switch"
          aria-checked={h.freeParkingJackpot}
          aria-labelledby="sg-jackpot-label"
          disabled={readOnly}
          onClick={() => house({ freeParkingJackpot: !h.freeParkingJackpot })}
        >
          <span className="sg-switch__thumb" />
        </button>
      </div>
      <SwitchRow id="sg-freebuild" label="Frei bauen (kein gleichmäßiges Bauen nötig)" checked={h.freeBuilding ?? false} readOnly={readOnly} onChange={(v) => house({ freeBuilding: v })} />
      <SelectRow
        id="sg-limit"
        label="Zeitlimit"
        hint="Danach gewinnt, wer das größte Vermögen hat."
        value={h.timeLimitMinutes}
        choices={withCurrent(TIME_LIMIT_CHOICES, h.timeLimitMinutes)}
        format={(v) => (v === 0 ? 'Aus' : `${v} Min.`)}
        readOnly={readOnly}
        onChange={(v) => house({ timeLimitMinutes: v })}
      />
      <SelectRow
        id="sg-timer"
        label="Zugzeit"
        hint="Läuft sie ab, wird automatisch entschieden."
        value={h.turnTimerSeconds}
        choices={withCurrent(TURN_TIMER_CHOICES, h.turnTimerSeconds)}
        format={(v) => (v === 0 ? 'Aus' : `${v} Sek.`)}
        readOnly={readOnly}
        onChange={(v) => house({ turnTimerSeconds: v })}
      />
      <SelectRow
        id="sg-auction-timer"
        label="Bietzeit"
        hint="Wer in dieser Zeit nicht bietet, steigt aus. Jedes Gebot startet sie neu."
        value={h.auctionSeconds ?? 0}
        choices={withCurrent(AUCTION_TIMER_CHOICES, h.auctionSeconds ?? 0)}
        format={(v) => (v === 0 ? 'Aus' : `${v} Sek.`)}
        readOnly={readOnly}
        onChange={(v) => house({ auctionSeconds: v })}
      />
      <div className="sg-settings__row">
        <span className="sg-settings__label" id="sg-speed-label">
          Animationen
        </span>
        <div className="sg-seg" role="radiogroup" aria-labelledby="sg-speed-label">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={settings.animationSpeed === s}
              className="sg-seg__btn"
              disabled={readOnly}
              onClick={() => onChange?.({ animationSpeed: s })}
            >
              {SPEED_LABEL[s]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function SwitchRow({ id, label, hint, checked, readOnly, onChange }: { id: string; label: string; hint?: string; checked: boolean; readOnly: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="sg-settings__row">
      <span className="sg-settings__label" id={id + '-label'}>
        {label}
        {hint && <span className="sg-settings__hint">{hint}</span>}
      </span>
      <button type="button" role="switch" className="sg-switch" aria-checked={checked} aria-labelledby={id + '-label'} disabled={readOnly} onClick={() => onChange(!checked)}>
        <span className="sg-switch__thumb" />
      </button>
    </div>
  );
}

function withCurrent(list: number[], v: number): number[] {
  return list.includes(v) ? list : [...list, v].sort((a, b) => a - b);
}

function SelectRow({
  id,
  label,
  hint,
  value,
  choices,
  format,
  readOnly,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: number;
  choices: number[];
  format: (v: number) => string;
  readOnly: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <div className="sg-settings__row">
      <label className="sg-settings__label" htmlFor={id}>
        {label}
        {hint && <span className="sg-settings__hint">{hint}</span>}
      </label>
      {readOnly ? (
        <span className="sg-settings__value" id={id}>
          {format(value)}
        </span>
      ) : (
        <Dropdown id={id} value={value} choices={choices} format={format} onChange={onChange} />
      )}
    </div>
  );
}

/** A dropdown in the town-hall look (the native option list can't be styled and didn't fit). */
function Dropdown({ id, value, choices, format, onChange }: { id: string; value: number; choices: number[]; format: (v: number) => string; onChange: (v: number) => void }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(() => Math.max(0, choices.indexOf(value)));
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setHi(Math.max(0, choices.indexOf(value)));
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open, choices, value]);

  const pick = (v: number) => {
    setOpen(false);
    btn.current?.focus();
    if (v !== value) onChange(v);
  };

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return setOpen(true);
      setHi((h) => (h + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length);
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      pick(choices[hi]!);
    }
  }

  return (
    <div className="sg-dd" ref={wrap} onKeyDown={onKey}>
      <button
        ref={btn}
        id={id}
        type="button"
        className="sg-dd__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        data-open={open || undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{format(value)}</span>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            className="sg-dd__list"
            role="listbox"
            aria-labelledby={id}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.1 } }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
          >
            {choices.map((c, i) => (
              <li
                key={c}
                role="option"
                aria-selected={c === value}
                data-hi={i === hi || undefined}
                className="sg-dd__opt"
                onPointerEnter={() => setHi(i)}
                onClick={() => pick(c)}
              >
                {format(c)}
                {c === value && (
                  <svg viewBox="0 0 24 24" aria-hidden>
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                )}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
