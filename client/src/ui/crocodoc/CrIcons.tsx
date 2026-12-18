// Crocodoc icons: the crocodile's face and a tooth, and the face of whichever animal sits on the table.

import { AVATAR_SETS, Avatar } from '../profile/avatars';

const ANIMALS = ['croco', 'bear', 'lion'] as const;

/** the chosen animal's face (the crocodile, the bear or the lion) */
export function AnimalIcon({ animal, size = 24 }: { animal: string; size?: number }) {
  const items = AVATAR_SETS.find((s) => s.id === 'crocodoc')!.items;
  const i = Math.max(0, ANIMALS.indexOf(animal as (typeof ANIMALS)[number]));
  return (
    <span className="inline-grid place-items-center" style={{ width: size, height: size }}>
      <Avatar index={items[i]!.index} className="size-full" />
    </span>
  );
}

export function CrocIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 90" aria-hidden>
      <g fill="currentColor" stroke="#083f50" strokeWidth="4" strokeLinejoin="round">
        <path d="M16 50Q11 38 22 32C18 8 40 4 49 23C61 1 85 11 80 34Q90 42 84 54L81 69Q48 88 17 64Z" />
      </g>
      <g fill="#fff" stroke="#083f50" strokeWidth="3">
        <ellipse cx="36" cy="31" rx="10" ry="13" />
        <ellipse cx="64" cy="31" rx="10" ry="13" />
      </g>
      <path fill="#123653" d="M13 50Q50 29 86 50V63Q49 87 13 61Z" />
      <path fill="#fff" d="M21 51l6 13 6-12m33 0 6 12 6-13" />
      <g fill="#083f50">
        <ellipse cx="39" cy="33" rx="5" ry="8" />
        <ellipse cx="61" cy="33" rx="5" ry="8" />
      </g>
    </svg>
  );
}

export function ToothIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 5C3 0 1 8 5 14Q9 27 11 16Q12 13 13 16Q16 27 19 14C23 8 21 0 12 5Z" />
    </svg>
  );
}
