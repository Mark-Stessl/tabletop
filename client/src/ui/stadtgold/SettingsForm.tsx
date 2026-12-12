// Stadtgold house rules: editable by the host in the lobby, read-only for everyone else / in game.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { stadtgold } from '@tabletop/shared';
import { EASE_OUT } from '../common';
import { MONEY_CHOICES, money, SPEED_LABEL, TIME_LIMIT_CHOICES, TURN_TIMER_CHOICES, AUCTION_TIMER_CHOICES } from './sg';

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
    <div className="sg-settings flex flex-col gap-[2px]" data-readonly={readOnly || undefined}>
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
        <div className="inline-flex p-[3px] rounded-[11px] [background:#0f1a30] [border:2px_solid_rgba(247,_217,_138,_0.35)]" role="radiogroup" aria-labelledby="sg-speed-label">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={settings.animationSpeed === s}
              className="sg-seg__btn disabled:cursor-default h-[32px] p-[0_11px] [border:0] rounded-[8px] [background:none] text-[13px] font-[600] [color:rgba(255,_241,_196,_0.75)] [transition:background-color_180ms_var(--ease-out),_color_180ms_var(--ease-out)] aria-[checked=true]:[color:#2a1c00] aria-[checked=true]:[background:linear-gradient(180deg,_#f7d98a,_#e0ae3a)] aria-[checked=true]:[box-shadow:0_2px_0_#8a5d00]"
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
        {hint && <span className="text-[12px] font-[400] text-faint [text-wrap:pretty]">{hint}</span>}
      </span>
      <button type="button" role="switch" className="sg-switch relative w-[46px] h-[28px] [flex:none] p-[0] rounded-[999px] [border:2px_solid_rgba(247,_217,_138,_0.45)] [background:#0f1a30] [transition:background-color_200ms_var(--ease-out)] aria-[checked=true]:[background:linear-gradient(180deg,_#f7d98a,_#e0ae3a_60%,_#c98f1c)] aria-[checked=true]:[border-color:#e0ae3a] disabled:cursor-default [box-shadow:inset_0_2px_4px_rgba(0,_0,_0,_0.5)] aria-[checked=true]:[box-shadow:inset_0_1px_0_rgba(255,_255,_255,_0.5),_0_0_12px_-3px_rgba(224,_174,_58,_0.8)]" aria-checked={checked} aria-labelledby={id + '-label'} disabled={readOnly} onClick={() => onChange(!checked)}>
        <span className="sg-switch__thumb absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-[50%] [background:#fff8ec] [box-shadow:0_2px_4px_rgba(0,_0,_0,_0.45)] [transition:transform_200ms_var(--ease-out)]" />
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
        {hint && <span className="text-[12px] font-[400] text-faint [text-wrap:pretty]">{hint}</span>}
      </label>
      {readOnly ? (
        <span className="font-[800] [color:#f7d98a] whitespace-nowrap" id={id}>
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
    <div className="relative [flex:none]" ref={wrap} onKeyDown={onKey}>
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
                className="sg-dd__opt flex items-center justify-between gap-[10px] p-[8px_10px] rounded-[8px] [color:#fff1c4] text-[14px] font-[600] whitespace-nowrap cursor-pointer data-[hi]:[background:rgba(247,_217,_138,_0.14)] aria-[selected=true]:[color:#f7d98a] aria-[selected=true]:font-[800]"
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
