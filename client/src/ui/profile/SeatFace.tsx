// A lobby seat's round picture: the signed-in player's own profile figure on their profile colour; bots and
// guests keep the seat's usual glyph.

import type { CSSProperties, ReactNode } from 'react';
import { Avatar, PROFILE_COLORS } from './avatars';

export type Look = [avatar: number, color: number] | undefined;

/** the background for the seat circle when there is a profile look (undefined: keep the seat's own) */
export function faceStyle(look: Look): CSSProperties | undefined {
  if (!look) return undefined;
  const hex = (PROFILE_COLORS[look[1]] ?? PROFILE_COLORS[0]!).hex;
  return { background: `linear-gradient(160deg, color-mix(in srgb, ${hex} 80%, #fff), color-mix(in srgb, ${hex} 60%, #000))` };
}

/** the figure inside the circle, or the seat's glyph */
export function SeatFace({ look, children }: { look: Look; children: ReactNode }) {
  if (!look) return <>{children}</>;
  return <Avatar index={look[0]} className="size-[86%]" />;
}
