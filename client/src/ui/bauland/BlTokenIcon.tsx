import type { BlToken, SgToken } from '@tabletop/shared';
import { TokenIcon } from '../stadtgold/TokenIcon';
import { BL_TOKEN_NAME } from './bl';

const NEW: Partial<Record<BlToken, string>> = { badger: '🦡', motorcycle: '🏍️' };

/** Stadtgold portrait, or an emoji plate for the two Bauland-only characters */
export function BlTokenIcon({ token, color, size = 32 }: { token: BlToken | null; color: string; size?: number }) {
  const emoji = token ? NEW[token] : undefined;
  if (!emoji) return <TokenIcon token={token as SgToken | null} color={color} size={size} />;
  return (
    <span className="sg-token" style={{ ['--pc' as string]: color, width: size, height: size, fontSize: size * 0.55 }} role="img" aria-label={BL_TOKEN_NAME(token!)}>
      {emoji}
    </span>
  );
}
