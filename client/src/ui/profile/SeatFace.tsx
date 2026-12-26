// A lobby seat's round picture, the same medal as on the profile page: the signed-in player's figure on a
// light plate with a ring in their colour. Bots and guests keep the seat's glyph and colour, and get the ring too.

import type { CSSProperties, ReactNode } from 'react';
import { Avatar, AVATARS, PROFILE_COLORS } from './avatars';

export type Look = [avatar: number, color: number] | undefined;

/** the player's own colour (undefined: a bot or a guest) */
export function faceColor(look: Look): string | undefined {
  return look && (PROFILE_COLORS[look[1]] ?? PROFILE_COLORS[0]!).hex;
}

/** the ring in `color` with a thin light line around it, `width` px thick */
const ring = (color: string, width: number) => `0 0 0 ${width}px ${color}, 0 0 0 ${width + 1.5}px #ffffffb3, 0 4px 10px #0006`;

/** plate and ring for the seat circle; without a profile look only the ring, in a lighter shade of the seat's colour */
export function faceStyle(look: Look, width = 3): CSSProperties {
  const hex = faceColor(look);
  if (!hex) return { boxShadow: ring('color-mix(in srgb, var(--pc, #d9b36a) 62%, #fff)', width) };
  return { background: `radial-gradient(circle at 50% 35%, #fff8e6, color-mix(in srgb, ${hex} 45%, #efe4c8))`, boxShadow: ring(hex, width) };
}

/** the figure inside the circle, or the seat's glyph */
export function SeatFace({ look, children }: { look: Look; children: ReactNode }) {
  if (!look) return <>{children}</>;
  return <Avatar index={look[0]} className={AVATARS[look[0]]?.round ? 'size-full !rounded-[inherit]' : 'size-[86%]'} />;
}
