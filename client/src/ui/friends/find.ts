// Which player is meant by a right-click: the one whose name stands on what was clicked.
export function playerIn<T extends { name: string }>(target: unknown, players: readonly T[]): T | null {
  let el = target as Element | null;
  if (!el?.tagName || /^(CANVAS|INPUT|TEXTAREA|IFRAME)$/i.test(el.tagName)) return null;
  for (let i = 0; el && i < 5; i++, el = el.parentElement) {
    const text = el.textContent ?? '';
    if (text.length > 120) return null;
    const there = players.filter((p) => namesPlayer(text, p.name));
    // "Tom" is not meant where "Tom Sommer" stands
    const meant = there.filter((p) => !there.some((o) => o !== p && o.name.length > p.name.length && o.name.includes(p.name)));
    if (meant.length === 1) return meant[0]!;
    if (meant.length > 1) return null;
  }
  return null;
}
function namesPlayer(text: string, name: string) {
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
    const before = text[at - 1] ?? ' ', after = text[at + name.length] ?? ' ';
    if (!/\p{Ll}/u.test(after) && !/\p{L}/u.test(before)) return true;
  }
  return false;
}
