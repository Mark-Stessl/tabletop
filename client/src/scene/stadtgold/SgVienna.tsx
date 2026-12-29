import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group } from 'three';
import { stadtgold } from '@tabletop/shared';
import type { SgAnimator } from './animator';
import { play } from '../../audio/sound';
import { makeVienna, type Vienna } from './vienna.js';

/** how long vienna.js takes to raise a bought building */
const BUILD_S = 2.5;

export default function SgVienna({ animator, lang, made }: { animator: SgAnimator; lang: 'de' | 'en'; made?: Vienna }) {
  const { scene, gl } = useThree();
  const root = useRef<Group>(null);
  const city = useRef<Vienna | null>(null);
  /** who owned what last frame: a space changing from free to owned starts its building */
  const owned = useRef<(string | null)[] | null>(null);
  useLayoutEffect(() => {
    owned.current = [...animator.getProps().owners];
    const group = root.current!;
    const model = made ?? makeVienna(stadtgold.CITY_GOLD_SPACES, lang);
    model.frame(animator.getProps().owners, 0, 0, 0, true);
    const previousClipping = gl.localClippingEnabled;
    gl.localClippingEnabled = true;
    scene.userData.viennaSolids = model.board.userData.solids;
    group.add(model.board);
    city.current = model;
    return () => {
      delete scene.userData.viennaSolids;
      gl.localClippingEnabled = previousClipping;
      city.current = null;
      group.remove(model.board);
      model.dispose();
    };
  }, [animator, lang, made, gl, scene]);

  useFrame((_, dt) => {
    const u = (animator.clock - animator.piggyIn) / 600;
    const v = (animator.clock - animator.piggyOut) / 450;
    const hit = u >= 0 && u < 1 ? Math.sin(u * Math.PI) * (1 - u) : 0;
    const hop = v >= 0 && v < 1 ? Math.sin(v * Math.PI) : 0;
    const owners = animator.getProps().owners;
    const before = owned.current;
    if (before && owners.some((o, i) => o && !before[i])) play('sgBuild', { length: BUILD_S });
    owned.current = [...owners];
    city.current?.frame(owners, dt, hit, hop, document.hidden);
  });
  return <group ref={root} />;
}
