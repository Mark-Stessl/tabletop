// Lays out something big without anybody noticing: it is built in small bites between the frames, its shaders are
// compiled in the background, and it reaches the graphics card one part per frame.

import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type * as T from 'three';

export type Steps<X> = Generator<void, X>;

export function atOnce<X>(steps: Steps<X>): X {
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}

const nextFrame = () => new Promise((ok) => requestAnimationFrame(ok));
/** null when `stop` ended it early */
export async function inBites<X>(steps: Steps<X>, stop: () => boolean, ms = 5): Promise<X | null> {
  for (;;) {
    await nextFrame();
    if (stop()) return null;
    for (const until = performance.now() + ms; performance.now() < until; ) {
      const s = steps.next();
      if (s.done) return s.value;
    }
  }
}

export function discard(group: T.Object3D) {
  group.traverse((o) => {
    const { geometry, material } = o as T.Mesh;
    geometry?.dispose();
    for (const m of [material ?? []].flat()) {
      (m as T.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  });
}

/** compiles what is in `group` for this scene; the group need not be in it yet */
async function warm(gl: T.WebGLRenderer, group: T.Object3D, camera: T.Camera, scene: T.Scene) {
  for (const o of [...group.children]) {
    gl.compile(o, camera, scene);
    await nextFrame();
  }
  await compiled(gl);
}
/** the same for a whole scene, whatever its shape: a few materials a frame */
export async function warmAll(gl: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, stop: () => boolean) {
  const seen = new Set<string>();
  const one: T.Object3D[] = [];
  scene.traverse((o) => {
    const { material, isMesh } = o as T.Mesh & { isInstancedMesh?: boolean };
    if (!material) return;
    const key = [material].flat().map((m) => m.uuid).join() + isMesh + o.receiveShadow + o.type + !!(o as T.InstancedMesh).instanceColor;
    if (!seen.has(key)) (seen.add(key), one.push(o));
  });
  while (one.length && !stop()) {
    for (const until = performance.now() + 5; one.length && performance.now() < until; ) gl.compile(one.pop()!, camera, scene);
    await nextFrame();
  }
  if (!stop()) await compiled(gl);
}
/** Waits until the graphics card has every program (compileAsync never ends if a material is disposed meanwhile). */
export async function compiled(gl: T.WebGLRenderer, group?: T.Object3D, camera?: T.Camera, scene?: T.Scene) {
  if (group && camera) gl.compile(group, camera, scene);
  const programs = () => (gl.info.programs ?? []) as unknown as { isReady(): boolean }[];
  for (const end = performance.now() + 15000; performance.now() < end && !programs().every((p) => p.isReady()); ) await nextFrame();
}

/** What `make` builds for `key`, once it is ready to be drawn; meanwhile the previous one. Null key: nothing to do yet. */
export function usePrepared<X extends { group: T.Group }>(key: string | null, make: () => Steps<X>): { key: string; it: X } | null {
  const { gl, camera, scene } = useThree();
  const [done, setDone] = useState<{ key: string; it: X } | null>(null);
  const latest = useRef(make);
  latest.current = make;
  useEffect(() => {
    if (key === null) return;
    let dead = false;
    void (async () => {
      const it = await inBites(latest.current(), () => dead);
      if (!it) return;
      await warm(gl, it.group, camera, scene);
      if (dead) discard(it.group);
      else setDone({ key, it });
    })();
    return () => {
      dead = true;
    };
  }, [key, gl, camera, scene]);
  useEffect(() => () => void (done && discard(done.it.group)), [done]);
  return done;
}

/** Shows `group` part by part, one a frame, so that no single frame has to upload everything; then calls `onDone`. */
export function Unveil({ group, onDone }: { group: T.Object3D; onDone: () => void }) {
  const rest = useRef<T.Object3D[] | null>(null);
  const said = useRef(false);
  useEffect(() => {
    const parts = group.children.filter((o) => o.visible);
    parts.forEach((o) => (o.visible = false));
    rest.current = parts;
    said.current = false;
    return () => parts.forEach((o) => (o.visible = true));
  }, [group]);
  useFrame(() => {
    const next = rest.current?.shift();
    if (next) next.visible = true;
    else if (rest.current && !said.current) {
      said.current = true;
      onDone();
    }
  });
  return null;
}
