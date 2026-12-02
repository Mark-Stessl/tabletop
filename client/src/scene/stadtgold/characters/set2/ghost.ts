// 13 · Ghost — a small, friendly, softly glowing ghost carrying a seat-colour lantern. Floats.
// The wavy hem and the rim glow are a small vertex/fragment patch on its own material.
import * as THREE from 'three';
import type { CharacterDef } from '../types';
import {
  Materials, Motion, TAU, blink, bump, capsule, damp, env, finish, geometryKit, lathe, mesh, node, pulse, skeleton, smooth, sphere,
  torus, win,
} from './lib';

const kit = geometryKit(() => ({
  // closed turned profile: concave underside → scalloped hem lip → round head
  body: lathe(
    [[0, 0.2], [0.08, 0.165], [0.13, 0.11], [0.15, 0.075], [0.162, 0.09], [0.168, 0.2], [0.165, 0.34], [0.15, 0.47], [0.12, 0.57], [0.07, 0.635], [0, 0.66]],
    48,
    64,
  ),
  ball: sphere(1, 24, 16),
  nub: capsule(0.03, 0.05, 6, 12),
  glass: lathe([[0, 0], [0.021, 0.001], [0.026, 0.012], [0.027, 0.03], [0.024, 0.046], [0, 0.048]], 20, 16),
  cap: lathe([[0, 0], [0.026, 0], [0.024, 0.008], [0.012, 0.016], [0, 0.017]], 20),
  handle: torus(0.013, 0.003, 6, 16, Math.PI),
}));

interface GhostUniforms {
  uTime: { value: number };
  uWave: { value: number };
  uGlow: { value: number };
  uGlowColor: { value: THREE.Color };
}

/** soft translucent ghost material with an animated hem (wave = true) and a fresnel rim glow */
function ghostMaterial(M: Materials, wave: boolean): { mat: THREE.MeshPhysicalMaterial; u: GhostUniforms } {
  const mat = M.phys({
    color: '#f2f5ff',
    roughness: 0.4,
    sheen: 0.6,
    sheenColor: new THREE.Color('#ffffff'),
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    emissive: new THREE.Color('#dbe6ff'),
    emissiveIntensity: 0.16,
    transparent: true,
    opacity: 0.86,
  });
  const u: GhostUniforms = {
    uTime: { value: 0 },
    uWave: { value: wave ? 1 : 0 },
    uGlow: { value: 0.35 },
    uGlowColor: { value: new THREE.Color('#cfe0ff') },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWave;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          float hemW = 1.0 - smoothstep(0.075, 0.3, transformed.y);
          float ang = atan(transformed.z, transformed.x);
          float ph = ang * 5.0 + uTime * 2.2;
          transformed.y += sin(ph) * 0.02 * hemW * uWave;
          transformed.xz *= 1.0 + 0.045 * hemW * uWave * sin(ph + 1.2);
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;\nuniform vec3 uGlowColor;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowColor * uGlow * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0);`,
      );
  };
  mat.customProgramCacheKey = () => 'sg-ghost-v1';
  return { mat, u };
}

const HOVER = 0.1;
const CENTER = 0.38; // somersault pivot height inside the body

export const ghost: CharacterDef = {
  id: 'ghost',
  name: { de: 'Gespenst', en: 'Ghost' },
  tagline: { de: 'Spukt nur ein bisschen.', en: 'Only haunts a little.' },
  footprint: 0.17,
  height: 0.8,
  locomotion: 'float',
  voice: 'air',
  create({ color }) {
    const g = kit.acquire();
    const M = new Materials();
    const bodyM = ghostMaterial(M, true);
    const armM = ghostMaterial(M, false);
    const eyeMat = M.gloss('#1b1d2a', 0.12);
    const cheekMat = M.vinyl('#ffb3c4', 0.5, 0);
    cheekMat.transparent = true;
    cheekMat.opacity = 0.75;
    const seat = new THREE.Color(color);
    const glassMat = M.phys({ color: seat, emissive: seat, emissiveIntensity: 1.4, roughness: 0.2, clearcoat: 1 });
    const brass = M.metal('#b8964f', 0.35);

    const { object, spin, rig } = skeleton();
    const loop = node(rig, 0, CENTER, 0);
    const inner = node(loop, 0, -CENTER, 0);
    const body = mesh(inner, g.body, bodyM.mat);
    const eyes: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) {
      const e = mesh(inner, g.ball, eyeMat, sx * 0.05, 0.46, 0.136, 0.022, 0.032, 0.012);
      e.rotation.y = sx * 0.35;
      eyes.push(e);
      const c = mesh(inner, g.ball, cheekMat, sx * 0.086, 0.412, 0.13, 0.02, 0.012, 0.006);
      c.rotation.y = sx * 0.58;
      c.castShadow = false;
    }
    const mouth = mesh(inner, g.ball, eyeMat, 0, 0.405, 0.152, 0.016, 0.012, 0.008);
    const arms: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const arm = node(inner, sx * 0.152, 0.33, 0.02);
      mesh(arm, g.nub, armM.mat, 0, -0.04, 0);
      arms.push(arm);
    }
    // the lantern hangs plumb from the right nub
    const hang = node(arms[0], 0, -0.075, 0);
    hang.rotation.order = 'ZYX';
    const swing = node(hang);
    mesh(swing, g.handle, brass, 0, -0.012, 0);
    mesh(swing, g.cap, brass, 0, -0.03, 0);
    mesh(swing, g.glass, glassMat, 0, -0.076, 0).castShadow = false;

    const mo = new Motion();
    const seed = Math.random() * 10;
    let glow = 0.35;
    let swingV = 0;

    return finish(object, M, kit.release, (dt, s) => {
      mo.update(dt, s);
      const rm = s.reducedMotion ? 0.3 : 1;
      const t = s.time + seed;
      const mv = mo.move;

      let spinY = 0, rigY = HOVER, rigRX = 0, rigRZ = 0, loopX = 0, sY = 1, sXZ = 1;
      let aX = 0, aZ = 0.9, aWave = 0;
      let lid = 0, eyeS = 1, mouthS = 1;
      let glowT = s.active ? 0.55 : 0.35;
      let fade = 1;
      let wave = s.reducedMotion ? 0.4 : 1;

      // idle float: slow bob and sway, drifting nubs, breathing glow
      rigY += Math.sin(t * 1.7) * 0.018 * (0.4 + 0.6 * rm);
      rigRZ += Math.sin(t * 0.9) * 0.04 * rm;
      aX += Math.sin(t * 1.3) * 0.15 * rm;
      glowT += Math.sin(t * 2.0) * 0.06;
      const peek = pulse(t, 8, 1.6, 3);
      if (peek >= 0) {
        // glances to the side with a little lean
        spinY += bump(peek, 0, 1) * 0.35 * rm;
        rigRZ += bump(peek, 0, 1) * 0.08 * rm;
      }

      // travelling: lean into the glide, nubs trail, the hem ripples faster
      rigRX += 0.2 * mv * rm;
      aX += 0.6 * mv;
      wave *= 1 + 0.6 * mv;
      rigRZ -= mo.turn * 0.05;
      sY += s.airborne * 0.05 * rm;
      const sq = mo.squash * rm;
      sY -= 0.05 * sq;
      sXZ += 0.03 * sq;

      const r = s.reaction;
      if (r) {
        const k = r.t;
        switch (r.kind) {
          case 'celebrate': {
            // a forward loop-the-loop with a bright glow
            rigY += bump(k, 0, 0.9) * 0.07 * rm;
            if (!s.reducedMotion) loopX += smooth(win(k, 0.1, 0.78)) * TAU;
            glowT += bump(k, 0, 1) * 0.6;
            aZ += bump(k, 0, 0.9) * 0.9;
            lid = Math.max(lid, bump(k, 0.7, 1) * 0.6);
            break;
          }
          case 'disappointed': {
            const d = env(k, 0, 0.3, 0.8, 1);
            fade -= d * 0.35;
            rigY -= d * 0.05;
            sY -= d * 0.06;
            eyeS -= d * 0.35;
            aZ -= d * 0.6;
            glowT -= d * 0.25;
            mouthS -= d * 0.4;
            break;
          }
          case 'excited': {
            const d = env(k, 0, 0.1, 0.8, 1);
            const puff = bump(k, 0, 0.5);
            sY += puff * 0.08 * rm;
            sXZ += puff * 0.08 * rm;
            rigRZ += Math.sin(k * TAU * 4) * 0.1 * d * rm;
            glowT += d * 0.7;
            aZ += d * 1.1;
            aWave += Math.sin(k * TAU * 5) * 0.5 * d;
            mouthS += d * 0.6;
            break;
          }
          case 'jailIn': {
            // tries to phase through the bars — and bonks back
            const ph = env(k, 0, 0.35, 0.55, 0.7);
            fade -= ph * 0.6;
            sXZ -= ph * 0.08;
            lid = Math.max(lid, ph * 0.85);
            const bonk = bump(k, 0.5, 1);
            rigRZ += Math.sin(k * TAU * 5) * 0.12 * bonk * rm;
            eyeS -= bonk * 0.3;
            break;
          }
          case 'jailOut': {
            const d = bump(k, 0, 1);
            spinY += smooth(win(k, 0, 0.85)) * TAU * 2 * (s.reducedMotion ? 0 : 1);
            fade -= bump(k, 0, 0.4) * 0.5;
            rigY += d * 0.06 * rm;
            glowT += d * 0.5;
            aZ += d * 0.7;
            break;
          }
          case 'bankrupt': {
            // collapses like an empty sheet, then puffs back up
            const d = env(k, 0.05, 0.45, 0.8, 1);
            sY -= d * 0.45;
            sXZ += d * 0.14;
            rigY -= d * (HOVER + 0.02);
            lid = Math.max(lid, d);
            fade -= d * 0.3;
            glowT -= d * 0.3;
            aZ -= d * 0.8;
            wave *= 1 - d * 0.7;
            break;
          }
          case 'victory': {
            const d = env(k, 0, 0.15, 0.85, 1);
            rigY += d * 0.12 * rm;
            spinY += smooth(win(k, 0.1, 0.6)) * TAU;
            glowT += d * 0.9;
            aZ += d * 1.5;
            aWave += Math.sin(k * TAU * 4) * 0.5 * d;
            mouthS += d * 0.5;
            lid = Math.max(lid, d * 0.55); // smiling eyes
            break;
          }
        }
      }

      glow = damp(glow, glowT, 8, dt);
      lid = Math.max(lid, blink(t, seed));
      M.fade = fade;
      bodyM.u.uTime.value = t;
      bodyM.u.uWave.value = wave;
      bodyM.u.uGlow.value = glow;
      armM.u.uGlow.value = glow;
      glassMat.emissiveIntensity = 1.1 + glow * 0.8;

      spin.rotation.y = spinY;
      rig.position.y = rigY;
      rig.rotation.set(rigRX, 0, rigRZ);
      rig.scale.set(sXZ, sY, sXZ);
      loop.rotation.x = loopX;
      body.scale.setScalar(1 + Math.sin(t * 1.7 + 0.6) * 0.008 * rm);
      for (const e of eyes) e.scale.y = 0.032 * Math.max(0.08, eyeS * (1 - lid));
      mouth.scale.set(0.016 * mouthS, 0.012 * mouthS, 0.008);
      arms[0].rotation.set(aX - aWave, 0, -aZ);
      arms[1].rotation.set(aX + aWave, 0, aZ);
      hang.rotation.set(-(aX - aWave), 0, aZ);
      // pendulum swing of the lantern, driven by motion
      swingV = damp(swingV, (mv * 0.25 + Math.sin(t * 2.4) * 0.06) * rm - mo.turn * 0.05, 4, dt);
      swing.rotation.set(swingV, 0, Math.sin(t * 1.9) * 0.05 * rm);
    });
  },
};
