import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group } from 'three';
import { stadtgold } from '@tabletop/shared';
import type { SgAnimator } from './animator';
import { makeVienna } from './vienna.js';

export default function SgVienna({ animator, lang }: { animator: SgAnimator; lang: 'de' | 'en' }) {
  const { scene, gl } = useThree();
  const root = useRef<Group>(null);
  const city = useRef<ReturnType<typeof makeVienna> | null>(null);
  useLayoutEffect(() => {
    const group = root.current!;
    const model = makeVienna(stadtgold.CITY_GOLD_SPACES, lang);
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
  }, [animator, lang, gl, scene]);

  useFrame((_, dt) => {
    const u = (animator.clock - animator.piggyIn) / 600;
    const v = (animator.clock - animator.piggyOut) / 450;
    const hit = u >= 0 && u < 1 ? Math.sin(u * Math.PI) * (1 - u) : 0;
    const hop = v >= 0 && v < 1 ? Math.sin(v * Math.PI) : 0;
    city.current?.frame(animator.getProps().owners, dt, hit, hop, document.hidden);
  });
  return <group ref={root} />;
}
