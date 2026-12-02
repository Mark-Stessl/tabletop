// The whole Stadtgold room for SgEnvironment's `room` slot: the attic shell plus its furniture
// (the table top is at y = 0, see ./dims.ts).

import { Attic } from './Attic';
import { AtticFurniture } from './furniture';
import { DEFAULT_ATTIC_THEME, type AtticTheme } from './theme';

export function AtticRoom({ theme = DEFAULT_ATTIC_THEME }: { theme?: AtticTheme }) {
  return (
    <>
      <Attic theme={theme} />
      <AtticFurniture />
    </>
  );
}
