// OTP-style room code input: one real <input> (paste, autofill, mobile keyboards just work)
// drawn as separate letter boxes underneath.

import { useState } from 'react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  length?: number;
  autoFocus?: boolean;
  id?: string;
}

export function CodeInput({ value, onChange, onComplete, length = 4, autoFocus, id }: Props) {
  const [focused, setFocused] = useState(false);
  const max = length + 1; // the server may hand out 5-letter codes
  const boxes = Math.max(length, value.length);
  const active = Math.min(value.length, boxes - 1);

  return (
    <div className="code-input relative flex gap-[8px] max-[640px]:gap-[6px]" data-focused={focused || undefined}>
      <input
        id={id}
        className="absolute inset-0 w-full h-full opacity-[0] [border:0] text-[16px] [caret-color:transparent] [cursor:text] z-[1]"
        value={value}
        maxLength={max}
        autoFocus={autoFocus}
        autoComplete="one-time-code"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        aria-label="Raumcode"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, max);
          onChange(v);
          if (v.length === length && value.length < length) onComplete?.(v);
        }}
      />
      {Array.from({ length: boxes }, (_, i) => {
        const ch = value[i] ?? '';
        const isActive = focused && i === active;
        return (
          <div key={i} className="code-input__box grid [place-items:center] w-[46px] h-[52px] rounded-[12px] [border:1px_solid_var(--line-strong)] [background:rgba(10,_7,_5,_0.35)] [font-family:var(--font-mono)] text-[22px] font-[700] [transition:border-color_160ms_var(--ease-out),_box-shadow_160ms_var(--ease-out)] data-[active]:[border-color:rgba(240,_165,_92,_0.75)] data-[active]:[box-shadow:0_0_0_4px_rgba(240,_165,_92,_0.14)] max-[640px]:w-[44px]" data-filled={ch ? '' : undefined} data-active={isActive || undefined} aria-hidden>
            {ch ? <span className="[animation:char-in_180ms_var(--ease-out)]">{ch}</span> : isActive ? <span className="code-input__caret w-[2px] h-[22px] rounded-[1px] [background:var(--accent)] [animation:caret_1s_steps(1)_infinite]" /> : null}
          </div>
        );
      })}
    </div>
  );
}
