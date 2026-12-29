import { useEffect, useRef } from 'react';

/** Space does `act` while it is given: also when the last click left its focus on some other button. */
export function useSpace(act: (() => void) | null | undefined) {
  const now = useRef(act);
  now.current = act;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !now.current) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      // whoever walked to a button with Tab means that button; an open window keeps its keys
      if ((el?.tagName === 'BUTTON' && el.matches(':focus-visible')) || document.querySelector('[role="dialog"], dialog[open]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      now.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}
