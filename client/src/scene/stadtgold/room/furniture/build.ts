// Builds all attic furniture into a kit (pure geometry, no textures: also runs outside a browser).

import * as THREE from 'three';
import type { Kit, V3 } from '../../../room/kit';
import type { GlowSpot } from '../../../room/props';
import { buildBeanbag, buildFairyLights, buildPendants, buildPlants, buildPrints, buildWallShelf } from './decor';
import { COUNTER, F, FRIDGE, HX, RAFTER_DROP, SHELF, SOFA, WALL_GAP, roofY } from './layout';
import { buildSofa } from './sofa';
import { buildCounter, buildFridge, buildGameShelf } from './storage';
import { buildChairs, buildRug, buildTable } from './table';

/** World transform of a local frame at p turned by rotY (local -> world point). */
function frame(p: V3, rotY: number) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)), new THREE.Vector3(1, 1, 1));
  return (q: V3): V3 => {
    const v = new THREE.Vector3(...q).applyMatrix4(m);
    return [v.x, v.y, v.z];
  };
}

export function buildAtticFurniture(kit: Kit, glows: GlowSpot[]) {
  buildRug(kit);
  buildTable(kit);
  buildChairs(kit);

  // left wall: sofa (back to the wall, facing +x), then the game shelf towards the entry wall
  const sofaAt: V3 = [-HX + WALL_GAP + SOFA.depth / 2, F, (SOFA.z0 + SOFA.z1) / 2];
  kit.within(sofaAt, Math.PI / 2, () => buildSofa(kit));

  const shelfAt: V3 = [-HX + WALL_GAP + SHELF.depth / 2, F, (SHELF.z0 + SHELF.z1) / 2];
  // its top follows the roof slope, just under the exposed rafters
  const hBack = roofY(-HX + WALL_GAP) - F - RAFTER_DROP - 0.6;
  const hFront = roofY(-HX + WALL_GAP + SHELF.depth) - F - RAFTER_DROP - 0.6;
  kit.within(shelfAt, Math.PI / 2, () =>
    buildGameShelf(kit, glows, frame(shelfAt, Math.PI / 2), SHELF.z1 - SHELF.z0, SHELF.depth, hBack, hFront),
  );

  // right wall: snack counter and mini fridge (fronts facing -x)
  const counterAt: V3 = [HX - WALL_GAP - COUNTER.depth / 2, F, (COUNTER.z0 + COUNTER.z1) / 2];
  kit.within(counterAt, -Math.PI / 2, () =>
    buildCounter(kit, glows, frame(counterAt, -Math.PI / 2), COUNTER.z1 - COUNTER.z0, COUNTER.depth, COUNTER.h),
  );
  const fridgeAt: V3 = [HX - WALL_GAP - FRIDGE.depth / 2, F, (FRIDGE.z0 + FRIDGE.z1) / 2];
  kit.within(fridgeAt, -Math.PI / 2, () => buildFridge(kit, FRIDGE.z1 - FRIDGE.z0, FRIDGE.depth, FRIDGE.h));
  buildBeanbag(kit);

  buildPlants(kit);
  buildWallShelf(kit, glows);
  buildPendants(kit, glows);
  buildFairyLights(kit, glows);
  buildPrints(kit);
}
