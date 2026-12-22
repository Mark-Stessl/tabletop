
import { AVATAR_SETS, Avatar } from '../profile/avatars';

const ANIMALS = ['croco', 'bear', 'lion'] as const;

export function AnimalIcon({ animal, size = 24 }: { animal: string; size?: number }) {
  if (animal !== 'bear') {
    const coral = animal === 'lion';
    return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      {coral ? <path d="M17 33L6 19M17 35L4 33M17 37L7 47M47 33L58 19M47 35L60 33M47 37L57 47" stroke="#fe5573" strokeWidth="7" strokeLinecap="round"/> :
        <><path d="M30 22Q29 -2 48 10" fill="none" stroke="#0a4873" strokeWidth="4"/><circle cx="48" cy="10" r="6" fill="#ffc859"/><path d="M18 34L2 25L6 44L18 42M46 34L62 25L58 44L46 42" fill="#21dace"/></>}
      <ellipse cx="32" cy="37" rx="23" ry="21" fill={coral ? '#ff9079' : '#16509a'}/>
      <ellipse cx="32" cy="45" rx="16" ry="9" fill="#601f40"/>
      <path d="M21 39h6v5q-3 3-6 0zm16 0h6v5q-3 3-6 0z" fill="#fffbed"/>
      {[21,43].map(x=><g key={x}><circle cx={x} cy="30" r="8" fill="#fff"/><circle cx={x} cy="30" r="6" fill="#0c1932"/><circle cx={x-2} cy="28" r="2" fill="#fff"/></g>)}
    </svg>;
  }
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
