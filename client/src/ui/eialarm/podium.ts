import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { buildModel } from './model';
import { makeCrown } from './crown';
import { makeHat } from './hat';
const gold = '#ffc43a',
  dark = '#431e1b',
  cream = '#fff1bc';
export function podium(scene: T.Scene, m: ReturnType<typeof buildModel>, names: string[]) {
  const shared = new Set<T.BufferGeometry>();
  m.chick.traverse((o) => {
    if (o instanceof T.Mesh) shared.add(o.geometry);
  });
  const root = new T.Group();
  scene.add(root);
  const group = (parent: T.Object3D, x = 0, y = 0, z = 0) => {
    const a = new T.Group();
    parent.add(a);
    a.position.set(x, y, z);
    return a;
  };
  function obj(
    parent: T.Object3D,
    geo: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    lit = false,
  ) {
    const mat = lit
      ? new T.MeshBasicMaterial({ color: c })
      : new T.MeshStandardMaterial({ color: c, roughness: 0.52, metalness: c === gold ? 0.32 : 0 });
    const o = new T.Mesh(geo, mat);
    parent.add(o);
    o.position.set(x, y, z);
    o.castShadow = !lit;
    o.receiveShadow = true;
    return o;
  }
  function box(p: T.Object3D, c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    return obj(p, new RoundedBoxGeometry(w, h, d, 2, Math.min(0.06, h * 0.25)), c, x, y, z);
  }
  function ball(p: T.Object3D, c: string, x: number, y: number, z: number, r: number, lit = false) {
    return obj(p, new T.SphereGeometry(r, 14, 10), c, x, y, z, lit);
  }
  function drum(p: T.Object3D, c: string, y: number, r: number, h: number) {
    return obj(p, new T.CylinderGeometry(r, r, h, 48), c, 0, y, 0);
  }
  function woodGrain(ctx: CanvasRenderingContext2D) {
    const width = ctx.canvas.width;
    const wood = ctx.createLinearGradient(0, 0, 0, 256);
    wood.addColorStop(0, '#fff1be');
    wood.addColorStop(0.13, '#efb362');
    wood.addColorStop(0.47, '#ffda94');
    wood.addColorStop(0.91, '#ecac59');
    wood.addColorStop(1, '#a45b28');
    ctx.fillStyle = wood;
    ctx.fillRect(0, 0, width, 256);
    for (let k = 0; k < 38; k++) {
      const y = 7 * k + 5 * Math.sin(k);
      ctx.strokeStyle = k % 3 ? '#8b3a111b' : '#fff3ba54';
      ctx.lineWidth = 2 + Math.sin(k);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(width * 0.38, y + 23 * Math.cos(k), width * 0.57, y - 16 * Math.sin(k), width, y);
      ctx.stroke();
    }
  }
  function nameplate(p: T.Object3D, text: string, w: number) {
    const h = 0.465;
    box(p, '#582914', 0, 0, 1.036, w + 0.055, h + 0.06, 0.14);
    const canvas = document.createElement('canvas');
    const width = canvas.width = Math.round((256 * w) / h);
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, 256, 21);
    ctx.clip();
    woodGrain(ctx);
    // A routed groove with clipped corners follows the plank, including narrow six-seat crates.
    ctx.beginPath();
    for (const [x, y] of [[17, 44], [44, 17], [width - 44, 17], [width - 17, 44],
      [width - 17, 212], [width - 44, 239], [44, 239], [17, 212]]) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.strokeStyle = '#954b22';
    ctx.lineWidth = 5;
    ctx.stroke();
    const font = 'px Georgia, serif';
    ctx.font = 'bold 156' + font;
    const fit = (width - 160) / Math.max(1, ctx.measureText(text).width);
    ctx.font = 'bold ' + 156 * Math.min(1, Math.max(0.6, fit)) + font;
    const metrics = ctx.measureText(text);
    ctx.translate(width / 2, 128);
    ctx.scale(Math.min(1, (width - 160) / Math.max(1, metrics.width)), 1);
    const x = (metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 2;
    const y = (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
    ctx.fillStyle = '#fff1bd';
    ctx.fillText(text, x, y + 4);
    ctx.fillStyle = '#421e10';
    ctx.fillText(text, x, y);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const o = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    p.add(o);
    o.position.set(0, 0, 1.11);
    for (const s of [-1, 1]) {
      const pin = ball(p, gold, s * (w / 2 - 0.09), 0, 1.111, 0.041);
      pin.scale.z = 0.62;
    }
  }

  const accents = [gold, '#ccdffc', '#e28b52', '#72cfbd', '#a6bafb', '#ee9bbc'];
  const count = names.length;
  const step = Math.min(2.64, 8.35 / count);
  const chars = names.map((name, i) => {
    const x = (Math.floor(count / 2) + (i % 2 ? -(i + 1) / 2 : i / 2) - (count - 1) / 2) * step,
      h = [2.19, 1.58, 1.28, 1.09, 1, 0.95][i],
      c = accents[i];

    const p = group(root, x, 0, i ? 0 : 0.18),
      body = group(p);
    body.scale.set(step / 2.64, 1, 1);
    {
      for (let j = 0; j < 5; j++)
        box(body, j % 2 ? '#a44623' : '#bb5929', 0, (h * (j + 0.5)) / 5, 0, 2.5, h / 5, 1.89);
      for (const s of [-1, 1]) {
        box(body, '#ffb762', s * 1.1, h * 0.5, 0.95, 0.18, h, 0.12);
        for (const t of [0.18, h - 0.18]) ball(body, dark, s * 1.1, t, 1.016, 0.046);
      }
      for (const v of [0.08, h - 0.08]) box(body, '#f99e44', 0, v, 0, 2.55, 0.16, 2.05);
      for (let j = 0; j < 52; j++) {
        const a = j * 2.4;
        box(
          body,
          j % 2 ? '#ffcd54' : '#d78327',
          0.97 * Math.sin(a),
          h + 0.04 + 0.034 * (j % 3),
          0.82 * Math.cos(a),
          0.58,
          0.052,
          0.065,
        ).rotation.set(0.08 * Math.cos(j), a, 0.18 * Math.sin(j));
      }
    }
    const plate = group(p);
    nameplate(plate, name, (2.08 * step) / 2.64);
    // A square, camera-facing medallion preserves the circle at all seat counts.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const g = canvas.getContext('2d')!;
    const rim = g.createLinearGradient(0, 0, 0, 256);
    rim.addColorStop(0, '#fff6d8');
    rim.addColorStop(0.24, c);
    rim.addColorStop(0.77, c);
    rim.addColorStop(1, '#975123');
    function disc(radius: number, paint: string | CanvasGradient) {
      g.beginPath();
      g.arc(128, 128, radius, 0, 2 * Math.PI);
      g.fillStyle = paint;
      g.fill();
    }
    disc(127, '#47200f');
    disc(119, rim);
    disc(105, '#713518');
    g.beginPath();
    g.arc(128, 128, 99, 0, 2 * Math.PI);
    g.clip();
    woodGrain(g);
    for (const x of [49, 207]) {
      const stud = g.createRadialGradient(x - 3, 124, 1, x, 128, 10);
      stud.addColorStop(0, '#fffac7');
      stud.addColorStop(0.55, '#e6a139');
      stud.addColorStop(1, '#783516');
      g.beginPath();
      g.arc(x, 128, 10, 0, 2 * Math.PI);
      g.fillStyle = stud;
      g.fill();
    }
    const digit = String(i + 1);
    g.font = 'bold 181px Arial, sans-serif';
    const ink = g.measureText(digit);
    const cx = 128 + (ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2 - (digit === '1' ? 9 : 0);
    const cy = 128 + (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2;
    g.fillStyle = '#fff1bd';
    g.fillText(digit, cx, cy + 4);
    g.fillStyle = '#361609';
    g.fillText(digit, cx, cy);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const badge = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, alphaTest: 0.02 }));
    p.add(badge);
    const avatar = group(p, 0, h + 0.1, 0);
    const bird = m.chick.clone();
    // The hatch animation counter-rotates against the board. The podium is in world space.
    bird.rotation.set(0, 0, 0);
    bird.visible = true;
    avatar.add(bird);
    bird.scale.setScalar(i ? 0.77 : 1.04);
    bird.position.set(0, 0.085 * bird.scale.y, 0);
    const hat = group(bird);
    hat.add(i ? makeHat(c, i) : makeCrown());
    return { avatar, body, h, hat, plate, badge };
  });

  // Both the hem and the bulb sockets follow the same hanging cord.
  const bg = group(root, 0, 0, -1.7);
  const span = 4.18;
  const line = (x: number) => 4.46 + 0.76 * (x / span) ** 2;
  for (const sign of [-1, 1]) {
    const post = group(bg, sign * span, 0, 0);
    drum(post, dark, 2.64, 0.065, 5.28);
    drum(post, dark, 0.08, 0.28, 0.16);
    drum(post, gold, 0.17, 0.19, 0.055);
    for (let k = 0; k < 4; k++) drum(post, '#cf9559', 5.14 + k * 0.041, 0.091, 0.038);
    ball(post, gold, 0, 5.37, 0, 0.123);
  }
  const cord = Array.from({ length: 65 }, (_, i) => {
    const x = span * (i / 32 - 1);
    return new T.Vector3(x, line(x), 0);
  });
  obj(bg, new T.TubeGeometry(new T.CatmullRomCurve3(cord), 64, 0.024, 8), '#75432b', 0, 0, 0);
  for (let i = 0; i < 18; i++) {
    const x = span * ((i + 0.5) / 9 - 1),
      knot = group(bg, x, line(x), 0);
    knot.rotation.z = Math.atan((1.52 * x) / (span * span));
    const fabric = new T.Shape();
    fabric.moveTo(-0.19, 0);
    fabric.lineTo(0.19, 0);
    fabric.lineTo(0.016, -0.44);
    fabric.closePath();
    obj(
      knot,
      new T.ExtrudeGeometry(fabric, { depth: 0.014, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }),
      ['#c63429', '#158a82', '#fbb12e', '#3568ae'][i % 4],
      0,
      0,
      0,
    );
    box(knot, '#e1ac6c', 0, -0.013, 0.018, 0.38, 0.037, 0.026);
    drum(knot, dark, 0.045, 0.033, 0.116);
    ball(knot, cream, 0, 0.122, 0, 0.056, true);
  }
  const chips = Array.from({ length: 90 }, (_, i) =>
    obj(root, new T.BoxGeometry(0.091, 0.153, 0.018), [gold, '#f34d3d', '#41ddd2', cream][i % 4], 0, 0, 0, true),
  );

  return {
    root,
    dispose() {
      root.removeFromParent();
      root.traverse((o) => {
        if (o instanceof T.Sprite) {
          o.material.map?.dispose();
          o.material.dispose();
        } else if (o instanceof T.Mesh && !shared.has(o.geometry)) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
    },
    frame(t: number, camera: T.PerspectiveCamera) {
      const beat = (t * Math.PI * 2 * 128) / 60;
      // A vertical step in the camera plane keeps the projected centres aligned
      // even on the two outermost crates.
      const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      chars.forEach(({ body, avatar, h, hat, plate, badge }, i) => {
        const f = T.MathUtils.smoothstep(t, 0.62 * (1 - i / (count - 1)), 0.62 * (1 - i / (count - 1)) + 0.64);

        plate.position.y = h * 0.36 * f;
        plate.scale.set(1, Math.max(0.001, f), 1);
        // Keep the entire tilted sprite in front of the projecting crate rim.
        const diameter = camera.aspect < 1 ? 0.72 : 0.61;
        badge.position.set(0, plate.position.y, 1.25).addScaledVector(up, (0.28 + diameter / 2) * f);
        badge.scale.setScalar(diameter * f);
        body.scale.y = Math.max(0.001, f);
        const jump = Math.max(0, Math.sin(beat * (i ? 0.5 : 1) + i)) ** 2;
        avatar.position.y = (h + 0.003) * f + 0.31 * jump * f;
        avatar.scale.setScalar(Math.max(0.001, f) * Math.min(1, step / 1.94) * (1 + 0.09 * jump));
        avatar.rotation.y = 0.095 * Math.sin(beat / 2 + i) - Math.sign(avatar.parent!.position.x) * 0.125;
        avatar.rotation.z = 0.12 * Math.sin(beat / 2 + i);
        const drop = 1 - T.MathUtils.smoothstep(t, 1.3, 1.98);
        hat.rotation.y = i ? 0 : -Math.PI * drop;
        hat.position.y = i ? 0 : 1.55 * drop;
        hat.visible = i > 0 || t > 1.3;
      });

      // Start above the top frustum plane even in tall portrait viewports.
      const elevation = T.MathUtils.degToRad(camera.fov / 2) - Math.atan2(4.65 - 2.38, 10.4);
      const top = 5.1 + 12 * Math.tan(elevation);
      chips.forEach((v, j) => {
        const speed = 1.94 + 0.16 * (j % 7);
        const phase = (j * 0.61803398875) % 1;
        const y = top - ((t * speed - phase * top) % top);
        v.position.set(
          9.6 * (((j * 0.41421356) % 1) - 0.5) + 0.39 * Math.sin(2.7 * t + j * 17),
          y,
          -1.42 + 3 * ((j * 0.313) % 1),
        );
        v.rotation.set(j + t * 5, j * 2 + t * 3, t * 2 + j);
        v.scale.setScalar(0.88 * T.MathUtils.smoothstep(y, 0.04, 1.02));
      });
    },
  };
}
