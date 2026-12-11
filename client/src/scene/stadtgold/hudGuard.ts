// Labels the scene floats over the table (drei <Html>: the cash on every banker's tray, "Landet hier")
// must never sit on a HUD panel. They are drawn under the HUD anyway (.sg-game .game__scene isolates
// them), and on top of that each one checks its screen box against the panels' boxes a few times a
// second and fades out while it overlaps one (CSS: .sg-hud-guard[data-under-hud]).

/** the HUD's solid panels (player list, buttons, dock, turn bar, camera help, street list, hand) */
const PANELS = '.sg-players, .sg-corner > *, .sg-dock-tabs, .sg-dock, .sg-bottom > *, .sg-cam-help, .sg-rail, .sg-hand-btn, .sg-card-wrap > *';
const PANELS_MS = 250;
const CHECK_MS = 90;

let rects: DOMRect[] = [];
let rectsAt = -Infinity;
function panels(now: number): DOMRect[] {
  if (now - rectsAt > PANELS_MS) {
    rectsAt = now;
    rects = Array.from(document.querySelectorAll<HTMLElement>(PANELS), (e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
  }
  return rects;
}

const lastCheck = new WeakMap<HTMLElement, number>();

/** Call every frame with the label's element: sets data-under-hud while it overlaps a HUD panel. */
export function guardHud(el: HTMLElement | null, pad = 6): void {
  if (!el) return;
  const now = performance.now();
  if (now - (lastCheck.get(el) ?? -Infinity) < CHECK_MS) return;
  lastCheck.set(el, now);
  const r = el.getBoundingClientRect();
  let under = false;
  if (r.width > 0 && r.height > 0) {
    for (const p of panels(now)) {
      if (r.right > p.left - pad && r.left < p.right + pad && r.bottom > p.top - pad && r.top < p.bottom + pad) {
        under = true;
        break;
      }
    }
  }
  if (under !== el.hasAttribute('data-under-hud')) el.toggleAttribute('data-under-hud', under);
}
