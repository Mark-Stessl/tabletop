// The buttons that are worth it, in every game, feel like keys: they sink while held and click.
// One listener for the whole app, so a new screen gets it without doing anything.

import { play } from '../audio/sound';

/** every button that stands on its own (sound, Von oben, Verlassen, crosses, main actions); not tabs, choices or cards */
const MARKED = '.pn-press, .btn, [class*="-btn"], .sound-btn, [class*="hud"] button, [class*="corner"] button';
const LABEL = /chlie(ß|ss)en|ntfernen|ausblenden|zurücklegen|^Bot\b|Bot hinzufügen|Einladungslink/;
const TEXT = /^(Würfeln|Nochmal würfeln|Spiel starten|Gnadenlos starten|Spiel beginnen|Einladen|Kopiert|Bot$)/;

function keyFor(target: EventTarget | null) {
  const b = target instanceof Element ? target.closest<HTMLButtonElement>('button') : null;
  if (!b || b.disabled || b.matches('[role=tab], [role=radio], [role=switch]')) return null;
  return b.matches(MARKED) || LABEL.test(b.getAttribute('aria-label') ?? '') || TEXT.test(b.textContent?.trim() ?? '') ? b : null;
}

/** added on top of whatever the button already does with translate and scale */
function sink(b: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
  // Pecunia's buttons sink through their own classes
  if (b.classList.contains('pn-press') || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  return b.animate(frames, { composite: 'add', easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)', ...options });
}
const DOWN = { translate: '0 3px', scale: '0.93' };
const UP = { translate: '0 0', scale: '1' };

export function installKeyPress() {
  window.addEventListener(
    'pointerdown',
    (e) => {
      const b = keyFor(e.target);
      const held = b && e.button === 0 ? sink(b, [UP, DOWN], { duration: 80, fill: 'forwards' }) : null;
      if (!held) return;
      const release = () => {
        removeEventListener('pointerup', release, true);
        removeEventListener('pointercancel', release, true);
        held.cancel();
        sink(b!, [DOWN, UP], { duration: 180 });
      };
      addEventListener('pointerup', release, true);
      addEventListener('pointercancel', release, true);
    },
    true,
  );
  window.addEventListener(
    'click',
    (e) => {
      const b = keyFor(e.target);
      if (!b) return;
      play('click');
      // pressed with the keyboard: a short dip
      if (e.detail === 0) sink(b, [UP, DOWN, UP], { duration: 220 });
    },
    true,
  );
}
