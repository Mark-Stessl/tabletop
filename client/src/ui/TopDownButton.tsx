// "Von oben" button + T key for the games without their own camera menu.

import { useEffect } from 'react';
import { play } from '../audio/sound';
import { toggleTopDown, useTopDown } from '../scene/topDownState';
import { FLAT_VIEW } from '../scene/quality';
import { BAR_ICON } from './CornerBar';

export function TopDownButton() {
  const { on } = useTopDown();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (FLAT_VIEW || (e.key !== 't' && e.key !== 'T')) return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      play('click');
      toggleTopDown();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // the phone view is flat already: no extra top-down view
  if (FLAT_VIEW) return null;
  return (
    <button type="button" className={BAR_ICON} aria-pressed={on} aria-label="Von oben (T)" onClick={() => (play('click'), toggleTopDown())}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="4" width="16" height="16" rx="2" />
        <path d="M4 9h16M4 15h16M9 4v16M15 4v16" opacity=".55" />
      </svg>
    </button>
  );
}
