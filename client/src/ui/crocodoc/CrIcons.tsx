// Schnappalarm icons: a tooth, and the face of whichever animal sits on the table (Lumo, the bear, Kora or Glimm).

import { AVATAR_SETS, Avatar } from '../profile/avatars';
import { GLIMM_ART, KORA_ART, LUMO_ART } from './reefArt';

const ANIMALS = ['croco', 'bear', 'lion'] as const;

export function AnimalIcon({ animal, size = 24 }: { animal: string; size?: number }) {
  if (animal !== 'bear') return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden dangerouslySetInnerHTML={{ __html: animal === 'lion' ? KORA_ART : animal === 'dragon' ? GLIMM_ART : LUMO_ART }} />;
  const items = AVATAR_SETS.find((s) => s.id === 'crocodoc')!.items;
  const i = Math.max(0, ANIMALS.indexOf(animal as (typeof ANIMALS)[number]));
  return (
    <span className="inline-grid place-items-center" style={{ width: size, height: size }}>
      <Avatar index={items[i]!.index} className="size-full" />
    </span>
  );
}

export function CrocIcon({ size = 24 }: { size?: number }) {
  return <AnimalIcon animal="croco" size={size} />;
}

export function ToothIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 5C3 0 1 8 5 14Q9 27 11 16Q12 13 13 16Q16 27 19 14C23 8 21 0 12 5Z" />
    </svg>
  );
}
