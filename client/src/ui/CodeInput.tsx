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
    <div className="code-input" data-focused={focused || undefined}>
      <input
        id={id}
        className="code-input__native"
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
          <div key={i} className="code-input__box" data-filled={ch ? '' : undefined} data-active={isActive || undefined} aria-hidden>
            {ch ? <span className="code-input__char">{ch}</span> : isActive ? <span className="code-input__caret" /> : null}
          </div>
        );
      })}
    </div>
  );
}
