// Swiping with the mouse (or a pen) on the start page: the picture turns the games over, the row of cards slides along.

const SLOP = 6; // px before a press counts as a swipe

interface Grip {
  /** px since the press, and px since the last call */
  move(dx: number, by: number): void;
  /** px per ms at the end */
  end(speed: number, dx: number): void;
}

/** follows one press; a press that became a swipe no longer clicks */
function follow(down: PointerEvent, on: HTMLElement, grip: Grip) {
  const from = down.clientX;
  let last = from,
    at = down.timeStamp,
    speed = 0,
    swiping = false;
  const move = (e: PointerEvent) => {
    if (e.pointerId !== down.pointerId) return;
    if (!swiping) {
      if (Math.abs(e.clientX - from) < SLOP) return;
      swiping = true;
      on.dataset.swiping = '';
    }
    const by = e.clientX - last,
      ms = Math.max(1, e.timeStamp - at);
    speed = speed * 0.6 + (by / ms) * 0.4;
    last = e.clientX;
    at = e.timeStamp;
    grip.move(last - from, by);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== down.pointerId) return;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if (!swiping) return;
    delete on.dataset.swiping;
    const eat = (c: MouseEvent) => {
      c.stopPropagation();
      c.preventDefault();
    };
    window.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', eat, true), 0);
    // held still before letting go: no throw
    grip.end(e.timeStamp - at > 80 ? 0 : speed, last - from);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

const usable = (e: PointerEvent) => e.pointerType !== 'touch' && e.button === 0;

const STRIDE = 230; // px of swiping for one more game

/** swipe over the picture: one game per stride, a quick flick is enough for one; `words` go along a little */
export function swipeGames(e: PointerEvent, root: HTMLElement, words: HTMLElement | null, step: (d: number) => void) {
  if (!usable(e) || (e.target as HTMLElement).closest('button, a, input, dialog, [role="radiogroup"]')) return;
  let turned = 0;
  follow(e, root, {
    move(dx) {
      while (Math.abs(dx - turned) >= STRIDE) {
        const d = Math.sign(dx - turned);
        turned += d * STRIDE;
        step(-d);
      }
      if (words) {
        words.style.transition = 'none';
        words.style.transform = `translateX(${(dx - turned) * 0.22}px)`;
      }
    },
    end(speed, dx) {
      const rest = dx - turned;
      if (Math.abs(rest) > STRIDE * 0.4 || (Math.abs(speed) > 0.35 && Math.sign(speed) === Math.sign(rest))) step(-Math.sign(rest));
      if (words) {
        words.style.transition = 'transform 0.45s cubic-bezier(0.23, 1, 0.32, 1)';
        words.style.transform = '';
      }
    },
  });
}

let coasting = 0;

/** drag the row of cards; it rolls on after a throw */
export function swipeRail(e: PointerEvent, rail: HTMLElement) {
  cancelAnimationFrame(coasting);
  if (!usable(e)) return;
  follow(e, rail, {
    move(_, by) {
      rail.scrollLeft -= by;
    },
    end(speed) {
      let v = speed,
        t = performance.now();
      const roll = (now: number) => {
        const ms = Math.min(40, now - t);
        t = now;
        rail.scrollLeft -= v * ms;
        v *= Math.exp(-ms / 260);
        if (Math.abs(v) > 0.03) coasting = requestAnimationFrame(roll);
      };
      coasting = requestAnimationFrame(roll);
    },
  });
}
