// Stadtgold house rules: editable by the host in the lobby, read-only for everyone else / in game.

import type { stadtgold } from '@tabletop/shared';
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
      <SwitchRow id="sg-nobuild" label="Im Gefängnis nicht bauen" checked={h.noBuildInJail} readOnly={readOnly} onChange={(v) => house({ noBuildInJail: v })} />
      <SwitchRow id="sg-dbl-go" label="Doppeltes Startgeld bei Landung auf Start" hint="Wer genau auf Start landet, bekommt das Startgeld doppelt." checked={h.doubleGoOnLanding} readOnly={readOnly} onChange={(v) => house({ doubleGoOnLanding: v })} />
      <SwitchRow id="sg-norent" label="Im Gefängnis keine Miete kassieren" checked={h.noRentInJail} readOnly={readOnly} onChange={(v) => house({ noRentInJail: v })} />
      <SwitchRow id="sg-optauction" label="Nicht gekaufte Straßen überspringen (Versteigerung freiwillig)" checked={h.optionalAuction ?? false} readOnly={readOnly} onChange={(v) => house({ optionalAuction: v })} />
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
        <select id={id} className="sg-select" value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {choices.map((c) => (
            <option key={c} value={c}>
              {format(c)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
