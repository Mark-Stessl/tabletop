// "Von oben" button + T key for the games without their own camera menu.

import { useEffect } from 'react';
import { play } from '../audio/sound';
import { toggleTopDown, useTopDown } from '../scene/topDown';

export function TopDownButton() {
  const { on } = useTopDown();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 't' && e.key !== 'T') return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      play('click');
      toggleTopDown();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <button
      type="button"
      className="btn btn--ghost btn--sm glass leave-btn td-btn rounded-[12px] text-muted data-[armed]:text-danger data-[armed]:[border-color:rgba(240,_122,_106,_0.4)] max-[640px]:w-[40px] max-[640px]:p-[0] inline-flex items-center gap-[7px] aria-[pressed=true]:[color:#1a1206] aria-[pressed=true]:[border-color:#9a6a00] aria-[pressed=true]:[background:linear-gradient(180deg,_#f7d98a,_#e0ae3a)]"
      aria-pressed={on}
      onClick={() => (play('click'), toggleTopDown())}
      title={on ? 'Zurück zur vorigen Ansicht (T)' : 'Von oben ansehen (T)'}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M4 9h16M4 15h16M9 4v16M15 4v16" opacity=".55" />
      </svg>
      <span className="leave-btn__label">Von oben</span>
      <kbd>T</kbd>
    </button>
  );
}
