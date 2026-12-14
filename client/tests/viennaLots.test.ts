import { expect, test, vi } from 'vitest';
import { Box3, Matrix4, Vector3 } from 'three';
import { CITY_GOLD_SPACES } from '../../packages/shared/src/stadtgold/board';
import { makeVienna } from '../src/scene/stadtgold/vienna.js';
import { spaceRect, INNER_HALF, SPACE_W } from '../src/scene/stadtgold/geometry';
import { cityDecks } from '../src/scene/stadtgold/cityView';

test('Vienna lots, verge planting and card tables respect the printed divisions', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({
    measureText: () => ({ width: 200 }), fillRect() {}, strokeRect() {}, fillText() {},
  }) }) });
  try {
    const model = makeVienna(CITY_GOLD_SPACES);
    try {
      model.board.updateMatrixWorld(true);
      const groups = model.board.children;
      const limit = INNER_HALF - SPACE_W;
      const tolerance = 0.00001;
      for (let i = 0; i < 40; i++) {
        const rect = spaceRect(i);
        const lot = groups.find(g => g.userData.spaceIndex === i)!;
        const bounds = new Box3().setFromObject(lot, true); // includes both building stages
        if (i % 10 === 0) {
          for (const key of ['x', 'z'] as const) {
            const sign = Math.sign(key === 'x' ? rect.cx : rect.cz);
            expect(Math.min(bounds.min[key] * sign, bounds.max[key] * sign), lot.name).toBeGreaterThanOrEqual(limit - tolerance);
            expect(Math.max(bounds.min[key] * sign, bounds.max[key] * sign), lot.name).toBeLessThanOrEqual(INNER_HALF + tolerance);
          }
          continue;
        }
        if ([1, 9].includes(i % 10)) {
          const house = lot.children.find(child => child.name.startsWith('Haus'))!;
          const facade = new Box3().setFromObject(house, true).getSize(new Vector3());
          expect(facade.y, lot.name).toBeGreaterThan(1.1);
          expect(facade.y, lot.name).toBeLessThanOrEqual(Math.max(facade.x, facade.z));
          expect(Math.min(facade.x, facade.z), lot.name).toBeGreaterThan(.9);
          expect(Math.max(facade.x, facade.z), lot.name).toBeGreaterThan(1.3);
          const opposite = groups.find(g => g.userData.spaceIndex === (i + (i % 10 === 1 ? 38 : 2)) % 40)!;
          expect(bounds.intersectsBox(new Box3().setFromObject(opposite, true)), lot.name).toBe(false);
        }
        const verge = groups.find(g => g.userData.vergeIndex === i);
        if (verge) bounds.expandByObject(verge, true);
        const local = new Matrix4().makeRotationY(-rect.yaw).multiply(new Matrix4().makeTranslation(-rect.cx, 0, -rect.cz));
        bounds.applyMatrix4(local);
        expect(bounds.min.x, lot.name).toBeGreaterThanOrEqual(-rect.w / 2 - tolerance);
        expect(bounds.max.x, lot.name).toBeLessThanOrEqual(rect.w / 2 + tolerance);
        expect(bounds.max.z, lot.name).toBeLessThanOrEqual(-rect.d / 2 + tolerance);
        if ([2, 8].includes(i % 10)) {
          expect(bounds.min.z, lot.name).toBeGreaterThanOrEqual(-rect.d / 2 - SPACE_W - tolerance);
        }
      }
      for (const deck of Object.values(cityDecks(true))) {
        expect(Math.abs(deck.x) - deck.w / 2).toBeGreaterThan(limit);
        expect(Math.abs(deck.z) - deck.d / 2).toBeGreaterThan(limit);
        const cards = new Box3().setFromCenterAndSize(new Vector3(deck.x, 0, deck.z), new Vector3(deck.w, 10, deck.d));
        for (const lot of groups.filter(g => g.userData.spaceIndex % 10 > 0)) {
          expect(cards.intersectsBox(new Box3().setFromObject(lot, true)), lot.name).toBe(false);
        }
      }
    } finally { model.dispose(); }
  } finally { vi.unstubAllGlobals(); }
});
