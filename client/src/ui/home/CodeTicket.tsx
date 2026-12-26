// The room code as an admission ticket: one real <input> (paste, autofill and phone keyboards just
// work) under drawn keys. The round arrow grows into "Los" once the code is complete.

import { useState, type FormEvent } from 'react';

const LENGTH = 4;
const MAX = LENGTH + 1; // the server may hand out 5-letter codes

interface Props {
  value: string;
  onChange: (v: string) => void;
  onJoin: (code: string) => void;
  /** all letters typed */
  onComplete: (code: string) => void;
  pending: boolean;
}

/** two half circles bitten out of the ticket, where the stub tears off */
const TORN =
  '[mask:radial-gradient(circle_at_var(--stub)_0,#0000_9px,#000_9.5px)_top/100%_51%_no-repeat,radial-gradient(circle_at_var(--stub)_100%,#0000_9px,#000_9.5px)_bottom/100%_51%_no-repeat]';

export function CodeTicket({ value, onChange, onJoin, onComplete, pending }: Props) {
  const [focused, setFocused] = useState(false);
  const boxes = Math.max(LENGTH, value.length);
  const active = Math.min(value.length, boxes - 1);
  const ready = value.length >= LENGTH;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (ready) onJoin(value);
  }

  return (
    <form onSubmit={submit} className="group relative h-[76px] text-[#1b1420] [--stub:82px] [transition:translate_0.2s_cubic-bezier(0.2,1,0.3,1)] hover:[translate:0_-3px] max-[640px]:h-[64px] max-[640px]:w-auto max-[640px]:flex-[1.55] max-[640px]:[--stub:40px]">
      <i aria-hidden className="absolute inset-[6px] animate-home-halo rounded-[24px] [box-shadow:0_0_34px_8px_var(--home-c)] group-focus-within:animate-none group-focus-within:opacity-80 motion-reduce:animate-none" />
      <div className={`relative flex h-full items-center overflow-hidden rounded-[24px] pr-[11px] [background:linear-gradient(180deg,var(--home-paper,#fffdf8),var(--home-paper-2,#f3ead6))] [box-shadow:inset_0_-5px_0_var(--home-paper-lip,#d9cdb4)] ${TORN}`}>
        <span className="flex w-[var(--stub)] flex-none flex-col items-center justify-center gap-[3px] self-stretch text-[var(--home-ink,#171019)] [background:linear-gradient(180deg,color-mix(in_srgb,var(--home-c)_62%,var(--home-top,#fff)),var(--home-c))]">
          <svg className="[transition:rotate_0.35s_cubic-bezier(0.3,1.6,0.4,1)] group-focus-within:[rotate:-14deg]" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM14 7v2m0 3v1m0 3v1" />
          </svg>
          <b className="text-[13px] max-[640px]:text-[10px] font-[850] tracking-[0.04em]">Code</b>
        </span>
        <span aria-hidden className="absolute bottom-[12px] left-[calc(var(--stub)-1px)] top-[12px] border-l-2 border-dashed border-[#1b142040]" />

        <div className="relative flex flex-1 justify-center gap-[7px] pl-[16px] pr-[12px] max-[640px]:gap-[3px] max-[640px]:pl-[7px] max-[640px]:pr-[3px]">
          <input
            className="absolute inset-0 z-[1] h-full w-full cursor-text text-[16px] opacity-0 [border:0] [caret-color:transparent]"
            value={value}
            maxLength={MAX}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Raumcode"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => {
              const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, MAX);
              onChange(v);
              if (v.length === LENGTH && value.length < LENGTH) onComplete(v);
            }}
          />
          {Array.from({ length: boxes }, (_, i) => {
            const ch = value[i];
            const on = focused && i === active && !ch;
            return (
              <span
                key={i}
                aria-hidden
                className={`grid h-[52px] w-[44px] min-w-0 place-items-center rounded-[13px] font-mono text-[25px] font-[850] [transition:translate_0.2s_cubic-bezier(0.3,1.6,0.4,1),box-shadow_0.2s,background_0.2s] max-[640px]:h-[42px] max-[640px]:w-[26px] max-[640px]:rounded-[9px] max-[640px]:text-[18px] ${
                  ch
                    ? 'bg-[#1b1420] text-[var(--home-hi,var(--home-c))] [box-shadow:0_4px_0_#000]'
                    : on
                      ? '-translate-y-[3px] bg-white [box-shadow:inset_0_0_0_2.5px_#1b1420,0_7px_0_var(--home-c)]'
                      : 'bg-white [box-shadow:inset_0_0_0_1.5px_#1b142024,0_4px_0_var(--home-paper-lip,#d3c5a6)]'
                }`}
              >
                {ch ? <span className="animate-home-pop motion-reduce:animate-none">{ch}</span> : on ? <span className="h-[24px] w-[2.5px] rounded-full bg-[#1b1420] [animation:caret_1s_steps(1)_infinite]" /> : <span className="text-[#1b142038]">•</span>}
              </span>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={!ready || pending}
          aria-label="Beitreten"
          className={`flex h-[54px] flex-none cursor-pointer items-center justify-center rounded-[16px] [border:0] [transition:width_0.4s_cubic-bezier(0.3,1.4,0.4,1),background_0.25s,color_0.25s,translate_0.15s] active:[translate:0_3px] disabled:cursor-default ${
            ready ? 'w-[104px] bg-[var(--home-c)] text-[var(--home-ink,#171019)] [box-shadow:0_4px_0_color-mix(in_srgb,var(--home-c)_45%,#000)] max-[640px]:w-[50px] max-[640px]:h-[42px]' : 'w-[54px] bg-[#1b1420] text-[var(--home-hi,var(--home-c))] [box-shadow:0_4px_0_#000] max-[640px]:h-[42px] max-[640px]:w-[34px]'
          }`}
        >
          <span className={`overflow-hidden text-[18px] font-[850] [transition:max-width_0.35s,opacity_0.25s,margin_0.35s] ${ready ? 'mr-[8px] max-w-[40px] opacity-100' : 'max-w-0 opacity-0'}`}>Los</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </form>
  );
}
