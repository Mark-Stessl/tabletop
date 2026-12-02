// The attic clubhouse shell (floor, walls, roof, timber, windows, door and the view outside),
// built once and merged into about one mesh per material. Furniture lives in ./furniture.

import { useEffect, useMemo } from 'react';
import { Kit } from '../../room/kit';
import { createAtticMaterials } from './materials';
import { buildAtticShell } from './shell';
import { DEFAULT_ATTIC_THEME, atticLook, type AtticTheme } from './theme';

const NO_SHADOW = new Set(['outside', 'glass']);

export function Attic({ theme = DEFAULT_ATTIC_THEME }: { theme?: AtticTheme }) {
  const look = atticLook(theme);
  const { mats, dispose } = useMemo(() => createAtticMaterials(look), [look]);
  const batches = useMemo(() => {
    const kit = new Kit();
    buildAtticShell(kit);
    return kit.build();
  }, []);

  useEffect(() => dispose, [dispose]);
  useEffect(
    () => () => {
      for (const b of batches) b.geometry.dispose();
    },
    [batches],
  );

  return (
    <group>
      {batches.map((b) => (
        <mesh
          key={b.key}
          geometry={b.geometry}
          material={mats[b.material]}
          castShadow={b.cast}
          receiveShadow={!NO_SHADOW.has(b.material)}
          // the merged shell surrounds the camera: never cull it as a whole
          frustumCulled={false}
          renderOrder={b.material === 'glass' ? 1 : 0}
        />
      ))}
    </group>
  );
}
