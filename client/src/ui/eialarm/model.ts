import { plumage } from './plumage';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PI = Math.PI;
const ivory = '#fff3d3',
  snow = '#fffaf1',
  red = '#d52519',
  brass = '#e79a42',
  teal = '#393348',
  ink = '#30170e',
  orange = '#ff910e';

/** the whole barn; stops now and then, so that it can be built bit by bit (nest.ts) */
export function* modelSteps(scene: T.Scene) {
  let seed = 547;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mats = new Map<string, T.MeshStandardMaterial>();
  const geos = new Map<string, T.BufferGeometry>();
  const textures: T.Texture[] = [];
  function canvas(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d')!);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    textures.push(t);
    return t;
  }
  const grain = canvas(512, 256, (g) => {
    g.fillStyle = '#ffefd7';
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 650; i++) {
      const x = rand() * 512,
        y = rand() * 256;
      g.strokeStyle = rand() < 0.4 ? '#fff9ee88' : '#4820184a';
      g.lineWidth = 0.35 + rand() * 2.8;
      g.beginPath();
      g.moveTo(x - 160, y);
      g.bezierCurveTo(x, y + rand() * 15 - 7, x + 40, y - 5, x + 200, y);
      g.stroke();
    }
  });
  function mat(c: string) {
    if (!mats.has(c))
      mats.set(
        c,
        new T.MeshStandardMaterial({
          color: c,
          roughness: c === brass ? 0.28 : 0.65,
          metalness: c === brass ? 0.43 : 0.02,
        }),
      );
    return mats.get(c)!;
  }
  for (const color of ['#bf3623', '#ad2920', '#924b28', '#63331d', '#d29357', '#fbc98b', teal])
    mat(color).map = grain;
  function group(p: T.Object3D, x = 0, y = 0, z = 0) {
    const o = new T.Group();
    p.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function mesh(p: T.Object3D, geo: T.BufferGeometry, c: string, x: number, y: number, z: number) {
    const o = new T.Mesh(geo, mat(c));
    p.add(o);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  function box(
    p: T.Object3D,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.035,
  ) {
    const key = [w, h, d, r].join();
    if (!geos.has(key)) {
      // The rounded-box normal calculation in this Three version assumes a unit cube.
      // Keep its corner normals and translate the flat faces to the requested dimensions.
      if (!r) geos.set(key, new T.BoxGeometry(w, h, d).toNonIndexed());
      else {
        const radius = Math.min(r, w / 2, h / 2, d / 2);
        const geo = new RoundedBoxGeometry(1, 1, 1, 1, radius);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            y = pos.getY(i),
            z = pos.getZ(i);
          pos.setXYZ(
            i,
            x + (Math.sign(x) * (w - 1)) / 2,
            y + (Math.sign(y) * (h - 1)) / 2,
            z + (Math.sign(z) * (d - 1)) / 2,
          );
        }
        // as a plain geometry: a rounded box would calculate itself anew for every clone
        geos.set(key, new T.BufferGeometry().copy(geo));
      }
    }
    return mesh(p, geos.get(key)!, c, x, y, z);
  }
  const sphere = new T.SphereGeometry(1, 28, 18),
    small = new T.SphereGeometry(1, 10, 7);
  function ball(p: T.Object3D, c: string, x: number, y: number, z: number, w: number, h = w, d = w) {
    const o = mesh(p, w < 0.12 ? small : sphere, c, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function hoop(p: T.Object3D, c: string, x: number, y: number, z: number, r: number, t: number) {
    const o = mesh(p, new T.TorusGeometry(r, t, 9, 64), c, x, y, z);
    o.rotation.x = PI / 2;
    return o;
  }
  // Bake groups of immobile parts by material to limit draw calls.
  function* bake(p: T.Group) {
    let n = 0;
    const batches = new Map<T.Material, T.BufferGeometry[]>();
    for (const o of [...p.children]) {
      if (!(o instanceof T.Mesh)) continue;
      if (++n % 40 === 0) yield;
      o.updateMatrix();
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrix);
      if (!batches.has(o.material)) batches.set(o.material, []);
      batches.get(o.material)!.push(g);
      p.remove(o);
    }
    for (const [m, gs] of batches) {
      const o = new T.Mesh(mergeGeometries(gs), m);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      gs.forEach((g) => g.dispose());
    }
  }
  mat(brass).emissive.set('#6c4014');
  mat(brass).metalness = 0.31;
  const barn = group(scene);
  for (let i = -9; i <= 9; i++)
    box(barn, i % 2 ? '#924b28' : '#63331d', 0, -0.17, i * 1.03, 20, 0.32, 1.025, 0.016);
  const cloth = canvas(128, 128, (g) => {
    g.fillStyle = '#fff0c8';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#c83027a6';
    g.fillRect(0, 0, 64, 128);
    g.fillRect(0, 0, 128, 64);
  });
  cloth.wrapS = cloth.wrapT = T.RepeatWrapping;
  cloth.repeat.set(28, 11);
  mat('#fffcfc').map = cloth;
  box(barn, '#fffcfc', 0, 0.002, 0, 18, 0.02, 6.7, 0);
  yield;
  const night = canvas(1024, 1024, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 1024);
    sky.addColorStop(0, '#061338');
    sky.addColorStop(0.64, '#294c98');
    sky.addColorStop(1, '#ad86ad');
    g.fillStyle = sky;
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 330; i++) {
      g.fillStyle = i % 4 ? '#aaccff88' : '#fffdda';
      g.beginPath();
      g.arc(rand() * 1024, rand() * 950, 0.5 + rand() * 2.2, 0, 2 * PI);
      g.fill();
    }
    const moon = g.createRadialGradient(440, 338, 85, 440, 338, 380);
    moon.addColorStop(0, '#a9ecffae');
    moon.addColorStop(1, '#4ba6ff00');
    g.fillStyle = moon;
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = '#edffff';
    g.beginPath();
    g.arc(440, 338, 113, 0, PI * 2);
    g.fill();
    for (let i = 0; i < 36; i++) {
      const a = rand() * PI * 2,
        r = rand() * 86;
      g.fillStyle = '#98c3f338';
      g.beginPath();
      g.arc(440 + r * Math.cos(a), 338 + r * Math.sin(a), rand() * 19 + 3, 0, 2 * PI);
      g.fill();
    }
    for (let j = 0; j < 3; j++) {
      g.fillStyle = ['#273f79', '#172859', '#11183b'][j];
      for (let x = 0; x < 1100; x += 23) {
        const y = 610 + 90 * j + Math.sin(0.009 * x + j) * 61 + rand() * 105;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - 88, 1024);
        g.lineTo(x + 88, 1024);
        g.fill();
      }
    }
  });
  const windowMat = mat('#010214');
  windowMat.emissiveMap = night;
  windowMat.emissive.set('#ffffff');
  windowMat.fog = false;
  const timber = '#492739',
    iron = '#363345';
  mat(timber).map = grain;
  // Three cuts of stained pine. Grain bends around knots and also drives the relief.
  let grainSeed = 118;
  const noise = () => (grainSeed = (grainSeed * 16807) % 2147483647) / 2147483647;
  const boards = ['#905135', '#7d4533', '#9e6142'];
  for (const key of boards) {
    const pine = canvas(256, 1024, (g) => {
      const stain = g.createLinearGradient(0, 0, 256, 0);
      for (const [x, c] of [
        [0, '#4e2a21'],
        [0.045, '#dfaf85'],
        [0.2, '#ac7556'],
        [0.62, '#f8cea4'],
        [0.944, '#c29372'],
        [1, '#48261b'],
      ] as const)
        stain.addColorStop(x, c);
      g.fillStyle = stain;
      g.fillRect(0, 0, 256, 1024);
      const knots = Array.from({ length: 3 }, (_, i) => [55 + noise() * 146, 79 + i * 319 + noise() * 148]);
      for (let j = 0; j < 595; j++) {
        const x = noise() * 256;
        g.beginPath();
        g.strokeStyle = noise() < 0.27 ? '#ffe9b637' : '#481d1339';
        g.lineWidth = 0.25 + noise() ** 5 * 3.1;
        const start = noise() * 1370 - 670;
        for (let y = start; y < start + 720; y += 6) {
          let k = x + 5 * Math.sin(y * 0.013 + x * 0.047) + 2 * Math.cos(y * 0.031 + x * 0.064) + noise() * 1.08;
          for (const [u, v] of knots)
            k += Math.sign(x - u) * 18 * Math.exp(-((x - u) ** 2 / 1536 + (y - v) ** 2 / 4030));
          g.lineTo(k, y);
        }
        g.stroke();
      }
      for (const [x, y] of knots)
        for (let k = 8; k > 0; k--) {
          g.beginPath();
          g.ellipse(x, y, k * 2.15, k * 4.85, 0.052, 0, PI * 2);
          g.fillStyle = k % 2 ? '#36140d52' : '#b3743d42';
          g.fill();
        }
    });
    pine.wrapT = T.RepeatWrapping;
    pine.repeat.y = 4;
    const finish = mat(key);
    finish.map = pine;
    finish.bumpMap = pine;
    finish.bumpScale = 0.046;
    finish.roughness = 0.91;
  }
  for (let j = -15; j <= 15; j++) {
    const x = j * 1.16;
    box(barn, boards[Math.abs(j + 17) % 3], x, 2.1 + noise() * 3, -9.6, 1.151, 24, 0.25, 0.041);
    for (const y of [0.44, 4.29, 6.54]) ball(barn, iron, x + 0.399, y, -9.467, 0.047, 0.049, 0.022);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 15; i++) {
      box(barn, boards[i % 3], s * 10.08, 2 + noise() * 3, i * 1.054 - 9.16, 1.041, 24, 0.194, 0.035).rotation.y =
        (-s * PI) / 2;
    }
  box(barn, '#63331d', 0, 0.213, -9.31, 20, 0.43, 0.21);
  for (const x of [-9.3, -1.47, 1.85, 9.12]) box(barn, boards[1], x, 2, -9.148, 0.397, 22, 0.494, 0.032);

  box(barn, '#010214', 5.45, 3.54, -9.35, 6.8, 6.8, 0.12, 0);
  for (const x of [2, 6.91, 8.9]) box(barn, timber, x, 3.54, -9.16, 0.19, 7, 0.25);
  for (const y of [0.15, 2.54, 6.96]) box(barn, timber, 5.45, y, -9.16, 7, 0.19, 0.25);
  box(barn, '#63331d', -5, 3, -8.95, 12, 0.46, 0.32).rotation.z = 0.62;
  for (const s of [-1, 1]) {
    box(barn, timber, s * 9.4, 2, -9.04, 0.64, 24, 0.6);
    box(barn, timber, s * 10.2, 3, -3, 0.24, 24, 16);
  }
  function drum(p: T.Group, c: string, y: number, top: number, bottom: number, h: number) {
    return mesh(p, new T.CylinderGeometry(top, bottom, h, 32), c, 0, y, 0);
  }
  function turned(p: T.Group, c: string, profile: number[][]) {
    return mesh(
      p,
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        48,
      ),
      c,
      0,
      0,
      0,
    );
  }
  // All stalks pass through the open neck; the fan begins above the rolled edge.
  const bucket = group(scene, -5.1, 0.015, -1.49);
  turned(bucket, '#254351', [
    [0.001, 0],
    [0.41, 0],
    [0.455, 0.08],
    [0.539, 0.69],
    [0.52, 0.88],
    [0.395, 1.015],
    [0.395, 1.16],
    [0.456, 1.19],
    [0.456, 1.245],
    [0.354, 1.245],
    [0.349, 1.03],
    [0.292, 0.79],
    [0.001, 0.79],
  ]);
  drum(bucket, '#31201a', 0.884, 0.366, 0.365, 0.05);
  for (const [h, r] of [
    [0.094, 0.455],
    [0.883, 0.512],
    [1.207, 0.443],
  ])
    hoop(bucket, brass, 0, h, 0, r, 0.028);
  for (const s of [-1, 1]) {
    const handle = hoop(bucket, '#805127', s * 0.483, 0.759, 0, 0.224, 0.036);
    handle.rotation.x = 0;
    handle.scale.x = 0.69;
  }
  for (let i = 0; i < 54; i++) {
    const a = 2.4 * i + 0.24 * rand(),
      r = 0.262 * Math.sqrt(i / 54),
      x = r * Math.sin(a),
      z = r * Math.cos(a);
    const tip = 1.522 + rand() * 0.66,
      fan = 1.52 + rand() * 1.08;
    const points = [
      new T.Vector3(x * 0.61, 0.875, z * 0.61),
      new T.Vector3(x, 1.266, z),
      new T.Vector3(x * fan, tip, z * fan),
    ];
    mesh(
      bucket,
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 5, 0.013, 4),
      i % 2 ? '#eec060' : '#ac6828',
      0,
      0,
      0,
    );
    const axis = points[2].clone().sub(points[1]).normalize();
    for (let j = 0; j < 8; j++) {
      const side = j % 2 ? 1 : -1;
      const pos = points[2].clone().addScaledVector(axis, j * 0.053);
      const grain = mesh(bucket, small, j % 2 ? '#eeae50' : '#d78331', pos.x + side * 0.031, pos.y, pos.z);
      grain.scale.set(0.035, 0.089, 0.033);
      grain.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis);
      grain.rotateZ(-side * 0.404);
    }
  }
  yield* bake(bucket);
  yield;

  // Lantern: enamelled iron cage around a glowing chimney.
  const lamp = group(scene, 5.24, 0.02, -0.58);
  const fire = mat('#ffc253');
  fire.emissive.set('#ff9d27').multiplyScalar(2.6);
  drum(lamp, iron, 0.16, 0.51, 0.63, 0.3);
  drum(lamp, brass, 0.34, 0.49, 0.5, 0.08);
  ball(lamp, '#ffc253', 0, 0.95, 0, 0.414, 0.633, 0.414);
  for (const s of [-1, 1]) {
    box(lamp, iron, s * 0.5, 0.92, 0, 0.082, 1.3, 0.09);
    box(lamp, '#774321', 0, 0.9, 0.42, 0.043, 1.38, 0.043).rotation.z = s * 0.65;
  }
  drum(lamp, iron, 1.59, 0.31, 0.64, 0.34);
  drum(lamp, iron, 1.84, 0.22, 0.25, 0.24);
  for (const [y, r] of [
    [0.06, 0.603],
    [0.41, 0.462],
    [1.44, 0.63],
    [1.79, 0.325],
    [1.99, 0.23],
  ])
    hoop(lamp, brass, 0, y, 0, r, 0.032);
  hoop(lamp, iron, 0, 2.07, 0, 0.202, 0.037).rotation.x = 0;
  yield* bake(lamp);
  yield;
  const haze = canvas(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [i, c] of ['#ffffed', '#ffcb73a4', '#ff981632', '#ff79140e', '#ff721000'].entries())
      grad.addColorStop([0, 0.09, 0.26, 0.56, 1][i], c);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  const glows: T.SpriteMaterial[] = [];
  function glow(x: number, y: number, z: number, size: number) {
    const material = new T.SpriteMaterial({ map: haze, blending: T.AdditiveBlending, depthWrite: false });
    glows.push(material);
    const o = new T.Sprite(material);
    o.position.set(x, y, z);
    o.scale.setScalar(size);
    scene.add(o);
    return o;
  }
  glow(5.09, 1.1, 0.02, 3.46);
  const flies = Array.from({ length: 42 }, (_, i) => {
    const x = (i % 2 ? 1 : -1) * (2.6 + rand() * 5),
      y = 0.4 + rand() * 5;
    return { sprite: glow(x, y, -2 - rand() * 5, 0.22 + rand() * 0.39), x, y };
  });
  const flame = new T.PointLight('#ff8c30', 28, 10);
  flame.position.set(4.93, 1.53, 0.03);
  scene.add(flame);
  function evening(t: number) {
    flame.intensity = 30 + 1.25 * Math.sin(t * 5) + 0.75 * Math.cos(t * 7.7);
    flies.forEach(({ sprite, x, y }, i) => {
      sprite.position.x = x + 0.28 * Math.sin(0.63 * t + i);
      sprite.position.y = y + 0.25 * Math.cos(0.71 * t + i * 3);
      sprite.material.opacity = 0.58 + 0.41 * Math.sin(t * (0.7 + i * 0.012) + i * 4);
    });
  }

  for (const y of [0.75, 3.8, 7.1]) box(barn, '#452534', -5, y, -9.21, 13.8, 0.28, 0.32);
  // Copper wire with little glass lights drooping between two timber pegs.

  for (const x of [-11.6, 1.68]) {
    box(barn, '#633726', x, 7.15, -8.46, 0.21, 0.23, 1.55);
    ball(barn, brass, x, 7.21, -7.76, 0.12);
  }
  const wire: T.Vector3[] = [];
  for (let i = 0; i <= 36; i++) {
    const u = i / 36,
      x = -11.6 + 13.28 * u,
      y = 7.21 - 2.87 * Math.sin(PI * u);
    wire.push(new T.Vector3(x, y, -7.76));
    if (i % 3 === 0 && i >= 12) {
      const offset = 0.17 + 0.13 * Math.cos(i);
      box(barn, iron, x, y - offset / 2, -7.76, 0.068, offset, 0.068);
      ball(barn, brass, x, y - offset, -7.76, 0.086, 0.084, 0.085);
      ball(barn, '#ffc253', x, y - offset - 0.127, -7.76, 0.085, 0.134, 0.085);
      glow(x, y - offset - 0.127, -7.54, 1.66);
    }
  }
  mesh(barn, new T.TubeGeometry(new T.CatmullRomCurve3(wire), 48, 0.032, 5), ink, 0, 0, 0);
  // A retired cart wheel rests behind the grain barrels.
  const wheel = group(scene, -5.23, 1.96, -7.34);
  wheel.rotation.set(-0.19, 0.25, 0);
  for (const [r, t] of [
    [1.94, 0.085],
    [1.8, 0.133],
    [0.32, 0.052],
  ])
    hoop(wheel, r === 1.8 ? '#824328' : iron, 0, 0, 0, r, t).rotation.x = 0;
  ball(wheel, '#8e4a28', 0, 0, 0, 0.37, 0.37, 0.252);
  ball(wheel, brass, 0, 0, 0.249, 0.133);
  for (let i = 0; i < 8; i++) box(wheel, '#935330', 0, 0, 0, 0.151, 3.63, 0.148).rotation.z = (i * PI) / 8;
  yield* bake(wheel);
  yield;
  // Staves and hoops follow the same curved profile, including their intermediate rings.
  function* barrel(x: number, z: number, scale: number) {
    const cask = group(scene, x, 0, z);
    cask.scale.setScalar(scale);
    const radius = (y: number) => 0.862 + 0.176 * Math.sin((PI * y) / 2.44);
    const step = (2 * PI) / 20;
    const profile = Array.from({ length: 13 }, (_, i) => new T.Vector2(radius((i * 2.44) / 12), (i * 2.44) / 12));
    turned(
      cask,
      '#381e20',
      profile.map(({ x, y }) => [x - 0.014, y]),
    );
    for (let i = 0; i < 20; i++) {
      const stave = new T.LatheGeometry(profile, 4, i * step, step - 0.012);
      mesh(cask, stave, ['#784227', '#63331d', '#854329', '#6e3522'][i % 4], 0, 0, 0);
      for (const y of [0.23, 2.21])
        if (i % 2 === 0)
          ball(
            cask,
            '#b67739',
            Math.sin(i * step) * (radius(y) + 0.05),
            y,
            Math.cos(i * step) * (radius(y) + 0.05),
            0.036,
          );
    }
    for (const mid of [0.23, 0.93, 1.51, 2.21]) {
      const profile = [-0.08, -0.064, 0.064, 0.08].map((d, i) => [
        radius(mid + d) + (i === 0 || i === 3 ? 0.002 : 0.044),
        mid + d,
      ]);
      turned(cask, '#302831', profile);
      hoop(cask, '#74534a', 0, mid + 0.06, 0, radius(mid + 0.06) + 0.044, 0.009);
    }
    drum(cask, '#844827', 2.389, 0.862, 0.862, 0.047);
    for (let i = -3; i <= 3; i++)
      box(cask, ink, 0, 2.416, i * 0.216, 2 * Math.sqrt(0.71 - (i * 0.216) ** 2), 0.009, 0.013, 0);
    hoop(cask, '#562e23', 0, 2.43, 0, 0.845, 0.035);
    yield* bake(cask);
  }
  yield* barrel(-8.14, -5.8, 1.05);
  yield* barrel(-6.34, -5.33, 0.693);

  // Leave the corner post and the wall clear, including the projecting straws.
  const bale = group(scene, 7.44, 0, -6.14);
  bale.rotation.y = -0.23;
  let strawSeed = 173;
  const jitter = () => (strawSeed = (strawSeed * 16807) % 2147483647) / 2147483647;
  yield;
  const hay = canvas(768, 320, (g) => {
    g.fillStyle = '#b87328';
    g.fillRect(0, 0, 768, 320);
    g.lineCap = 'round';
    for (let i = 0; i < 6200; i++) {
      const x = jitter() * 896 - 128,
        y = jitter() * 320,
        len = 9 + jitter() * 128;
      g.strokeStyle = ['#7b411d', '#df933b', '#f4bd55', '#ae6320', '#ffdb77', '#9f5720'][i % 6];
      g.lineWidth = 0.6 + jitter() * 2.9;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 0.52 * len, y + jitter() * 10 - 5, x + len, y + len * (jitter() - 0.5) * 0.24);
      g.stroke();
    }
  });
  const fibre = mat('#fff4ce');
  fibre.map = hay;
  fibre.bumpMap = hay;
  fibre.bumpScale = 0.035;
  for (let n = 0; n < 2; n++) {
    const block = group(bale, n ? 0.28 : 0, 0.571 + n * 1.14, n ? -0.065 : 0);
    block.rotation.y = n ? 0.102 : 0;
    box(block, '#fff4ce', 0, 0, 0, 3.38, 1.14, 1.54, 0.145);
    for (let j = 0; j < 258; j++) {
      const top = j % 4 === 0,
        edge = j % 5 === 0;
      const x = (jitter() - 0.5) * 3.1,
        y = (jitter() - 0.5) * 0.96;
      const blade = box(
        block,
        ['#9a5522', '#e1a034', '#ffd366', '#c58027'][j % 4],
        edge ? -1.686 : x,
        top ? 0.57 : y,
        top || edge ? (jitter() - 0.5) * 1.32 : 0.771,
        0.095 + jitter() * 0.37,
        0.011 + jitter() * 0.013,
        0.019,
        0,
      );
      blade.rotation.set(
        0,
        edge ? PI / 2 : top ? (jitter() - 0.5) * 0.55 : 0,
        (jitter() - 0.5) * (edge ? 0.74 : 0.33),
      );
    }
    for (const sign of [-1, 1]) {
      const x = sign * 1.01;
      for (const d of [-0.024, 0.024]) {
        const loop = [
          [0, 0.79],
          [0.43, 0.79],
          [0.555, 0.72],
          [0.59, 0.55],
          [0.59, -0.57],
          [0.52, -0.747],
          [0.4, -0.79],
          [-0.42, -0.79],
          [-0.555, -0.7],
          [-0.57, -0.53],
          [-0.57, 0.54],
          [-0.538, 0.721],
          [-0.428, 0.79],
        ].map(([y, z]) => new T.Vector3(x + d + 0.026 * y, y, z));
        mesh(
          block,
          new T.TubeGeometry(new T.CatmullRomCurve3(loop, true), 56, 0.027, 6, true),
          d > 0 ? '#68351a' : '#99542a',
          0,
          0,
          0,
        );
      }
      ball(block, '#80401c', x, 0.08, 0.8, 0.083, 0.061, 0.055);
      for (const a of [-0.48, 0.63])
        box(block, '#a56534', x + 0.09 * Math.sin(a), -0.02, 0.815, 0.032, 0.24, 0.033, 0).rotation.z = a;
    }
    yield* bake(block);
  }
  // Keep the existing random sequence for the props following the bales.
  for (let i = 0; i < 2 * 226 * 4; i++) rand();

  const amber = new T.PointLight('#ffad51', 9, 6);
  amber.position.set(6.53, 2.4, -3.95);
  scene.add(amber);

  const goldLight = new T.PointLight('#ff9b40', 34, 10);
  goldLight.position.set(-5.3, 3.48, -4.95);
  scene.add(goldLight);
  // Embroidered table runner and loose corn, outside the turning envelope.
  for (const z of [-3.23, 3.23]) {
    box(barn, '#912f29', 0, 0.013, z, 18, 0.012, 0.221, 0);
    for (const d of [-0.072, 0.072]) box(barn, '#fbd99d', 0, 0.022, z + d, 18, 0.011, 0.016, 0);
    for (let i = -38; i <= 38; i++)
      box(barn, '#ffdea4', i * 0.223, 0.022, z, 0.058, 0.012, 0.058, 0).rotation.y = PI / 4;
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const x = s * (4.44 + rand() * 1.7),
        z = 0.53 + rand() * 1.14;
      const kernel = mesh(barn, small, ['#f69018', '#ffe589', '#efa230'][i % 3], x, 0.077, z);
      kernel.scale.set(0.071, 0.064, 0.109);
      kernel.rotation.y = rand() * PI;
    }
  }
  // Contact shadows under props, including the corners outside the main shadow map.
  const shade = canvas(128, 128, (g) => {
    const d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    d.addColorStop(0, '#1c090afa');
    d.addColorStop(0.64, '#260e12b5');
    d.addColorStop(1, '#29101900');
    g.fillStyle = d;
    g.fillRect(0, 0, 128, 128);
  });
  const occlusion = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false });
  function shadow(parent: T.Object3D, x: number, y: number, z: number, r: number) {
    const plane = new T.Mesh(new T.PlaneGeometry(2 * r, 2 * r), occlusion);
    plane.rotation.x = -PI / 2;
    plane.position.set(x, y, z);
    parent.add(plane);
  }
  shadow(scene, -5.1, 0.021, -1.49, 0.876);
  shadow(scene, 5.24, 0.021, -0.58, 1.02);
  shadow(scene, 0, 0.018, 0, 3.94);

  yield* bake(barn);
  yield;
  barn.traverse((o) => {
    if (o instanceof T.Mesh && o.material !== mat('#fffcfc')) o.receiveShadow = false;
  });
  const toy = group(scene, 0, 0.03, 0);
  const base = group(toy);
  box(base, '#63331d', 0, 0.13, 0, 5.57, 0.26, 5.57, 0.11);
  box(base, '#d29357', 0, 0.24, 0, 5.49, 0.21, 5.49, 0.07);
  box(base, '#481c18', 0, 1.065, 0, 4.43, 1.63, 4.43, 0.04);
  box(base, '#fbc98b', 0, 1.82, 0, 5.47, 0.17, 5.47, 0.075);
  for (let i = 0; i < 9; i++)
    box(base, i % 2 ? '#bf3623' : '#ad2920', 0, 1.95, (i - 4) * 0.592, 5.36, 0.16, 0.59, 0.025);
  yield;
  const sign = canvas(768, 128, (g) => {
    g.fillStyle = '#301827';
    g.fillRect(0, 0, 768, 128);
    g.strokeStyle = '#e49a42';
    g.lineWidth = 7;
    g.strokeRect(6, 6, 756, 116);
    g.fillStyle = '#ffdb91';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 98px Georgia';
    g.fillText('EI ALARM', 384, 70);
    for (let x of [40, 728]) {
      g.beginPath();
      g.arc(x, 64, 10, 0, 7);
      g.fill();
    }
  });
  mat('#fffafe').map = sign;

  // Make a single cob prototype. All slots share its geometry and leaf materials.
  const maize = group(new T.Group());
  box(maize, '#fbc98b', 0, 0, 0.06, 0.43, 0.127, 0.72, 0.038);
  box(maize, iron, 0, 0, 0.305, 0.46, 0.206, 0.12, 0.042);
  const goldBand = hoop(maize, brass, 0, 0, 0.36, 0.176, 0.038);
  goldBand.rotation.x = 0;
  const rows = group(maize);
  for (let l = 0; l < 9; l++) {
    const taper = 1 - 0.49 * Math.pow(l / 8, 4);
    for (let k = 0; k < 10; k++) {
      const a = (k * PI) / 5 + l * 0.041;
      const kernel = mesh(
        rows,
        small,
        '#ffffff',
        Math.cos(a) * 0.176 * taper,
        Math.sin(a) * 0.176 * taper,
        0.405 + l * 0.111,
      );
      kernel.scale.set(0.088 * taper, 0.071 * taper, 0.074);
      kernel.rotation.z = a;
    }
  }
  ball(rows, '#ffffff', 0, 0, 1.321, 0.079, 0.079, 0.056);
  yield* bake(rows);
  yield;
  rows.children[0].name = 'corn';
  const geometry = (rows.children[0] as T.Mesh).geometry,
    tint = [];
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const z = geometry.attributes.position.getZ(i);
    const v = 0.82 + 0.4 * z + 0.15 * Math.sin(61 * z);
    tint.push(v, v, v);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  for (let j = 0; j < 7; j++) {
    const a = (2 * PI * j) / 7;
    const leaf = mesh(
      maize,
      small,
      j % 2 ? '#689533' : '#a2bd45',
      0.211 * Math.sin(a),
      0.211 * Math.cos(a),
      0.477,
    );
    leaf.scale.set(0.122, 0.04, j % 3 === 0 ? 0.285 : 0.211);
    leaf.rotation.set(0.48, 0, -a, 'ZXY');
  }
  yield* bake(maize);
  yield;
  // Cut matching apertures through the oak, the barrel of each slot and its metal lip.
  function outline(x: number, y: number, w: number, h: number, r: number) {
    const l = x - w / 2,
      b = y - h / 2,
      rt = x + w / 2,
      t = y + h / 2;
    const a = new T.Shape();
    a.moveTo(l + r, b);
    a.lineTo(rt - r, b);
    a.quadraticCurveTo(rt, b, rt, b + r);
    a.lineTo(rt, t - r);
    a.quadraticCurveTo(rt, t, rt - r, t);
    a.lineTo(l + r, t);
    a.quadraticCurveTo(l, t, l, t - r);
    a.lineTo(l, b + r);
    a.quadraticCurveTo(l, b, l + r, b);
    a.closePath();
    return a;
  }
  function section(shape: T.Shape, depth: number, bevel: number) {
    const geo = new T.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 4,
    });
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 2.59) / 5.18, uv.getY(i) + 0.5);
    return geo;
  }
  yield;
  const plank = outline(0, 0, 5.18, 0.647, 0.016);
  for (const x of [-1.48, 0, 1.48]) plank.holes.push(outline(x, 0, 1.025, 0.408, 0.064));
  const boardGeo = section(plank, 0.28, 0.009);
  const lip = outline(0, 0, 1.132, 0.461, 0.065);
  lip.holes.push(outline(0, 0, 0.919, 0.304, 0.051));
  const rimGeo = section(lip, 0.066, 0.015);
  const tunnel = outline(0, 0, 0.997, 0.388, 0.058);
  tunnel.holes.push(outline(0, 0, 0.909, 0.294, 0.044));
  const tunnelGeo = section(tunnel, 0.367, 0);
  const handles: T.Mesh[] = [],
    frames: T.Mesh[] = [],
    corn: T.Group[] = [];
  for (let side = 0; side < 4; side++) {
    const panel = group(toy);
    panel.rotation.y = (side * PI) / 2;
    box(panel, '#75211b', 0, 0.374, 2.52, 5.17, 0.155, 0.18, 0.018);
    box(panel, '#75211b', 0, 1.744, 2.52, 5.17, 0.091, 0.18, 0.008);
    for (const y of [0.77, 1.43]) mesh(panel, boardGeo, y > 1 ? '#bf3623' : '#ad2920', 0, y, 2.336);
    for (const y of [0.32, 1.84]) {
      box(panel, '#623221', 0, y, 2.705, 4.4, 0.155, 0.113, 0.029);
      box(panel, brass, 0, y, 2.758, 4.34, 0.031, 0.034, 0.013);
    }
    for (const s of [-1, 1]) {
      box(panel, '#63331d', s * 2.47, 1.03, 2.59, 0.269, 1.55, 0.2);
      // A folded steel guard spans both rails and the ends of the top and bottom boards.
      for (const y of [0.326, 1.775]) {
        const steel = '#213b59';
        box(panel, steel, s * 2.465, y, 2.755, 0.735, 0.543, 0.172, 0.042);
        for (const j of [-1, 1]) {
          const x = s * 2.465 + j * 0.199;
          ball(panel, brass, x, y, 2.849, 0.062, 0.062, 0.029);
          box(panel, ink, x, y, 2.878, 0.068, 0.011, 0.007, 0).rotation.z = j * 0.67;
        }
        box(panel, brass, s * 2.465, y, 2.847, 0.116, 0.116, 0.02, 0.009).rotation.z = PI / 4;
        if (s === 1) box(panel, steel, 2.467, y > 1 ? 2.035 : 0.037, 2.467, 0.735, 0.068, 0.735, 0.033);
      }
    }

    box(panel, '#63331d', 0, 0.23, 2.795, 2.46, 0.45, 0.12, 0.06);
    box(panel, '#fffafe', 0, 0.23, 2.87, 2.37, 0.39, 0.04, 0);
    for (let j = 0; j < 6; j++) {
      const x = ((j % 3) - 1) * 1.48,
        y = j < 3 ? 1.43 : 0.77;
      const slot = group(panel, x, y, 2.63);
      frames.push(mesh(slot, rimGeo, brass, 0, 0, -0.013));
      mesh(panel, tunnelGeo, '#41211a', x, y, 2.249);
      box(panel, '#0e0710', x, y, 2.24, 1.06, 0.448, 0.025, 0);
      for (const s of [-1, 1]) ball(panel, '#ffe7ab', x + s * 0.516, y, 2.702, 0.026);

      const area = box(slot, '#000000', 0, 0, 0.1, 1.39, 0.61, 0.025, 0);
      area.visible = false;
      area.userData.id = handles.length;
      handles.push(area);
      const cob = maize.clone();
      slot.add(cob);
      corn.push(cob);
      cob.visible = false;
    }
    yield* bake(panel);
  }
  // Henhouse, plank siding and overlapping painted shingles.
  const house = group(toy, -1.715, 2.03, -1.454);
  house.rotation.y = -0.088;
  house.scale.set(0.921, 0.846, 0.918);
  // Continuous shell behind the visible board seams, including both gables.
  box(house, '#60241c', 0, 0.741, 0, 1.56, 1.482, 1.745, 0);
  const gable = new T.Shape();
  gable.moveTo(-0.824, 1.423);
  gable.lineTo(0.824, 1.423);
  gable.lineTo(0, 2.132);
  gable.closePath();
  mesh(house, section(gable, 1.76, 0), '#76231a', 0, 0, -0.88);
  for (const s of [-1, 1])
    box(house, '#392432', s * 0.492, 1.692, 0, 1.377, 0.108, 2.149, 0.013).rotation.z = -s * 0.69;
  for (let j = -3; j <= 3; j++) box(house, j % 2 ? '#ad2920' : '#bf3623', j * 0.226, 0.74, 0, 0.225, 1.48, 1.78);
  for (const s of [-1, 1]) {
    box(house, '#fbc98b', s * 0.745, 0.75, 0.891, 0.14, 1.54, 0.15);
    for (let j = 0; j < 4; j++) {
      const y = 1.99 - j * 0.205;
      box(house, teal, s * (j * 0.246 + 0.135), y, 0, 0.425, 0.135, 2.17).rotation.z = -s * 0.69;
    }
    box(house, '#fbc98b', s * 0.505, 1.73, 1.092, 1.43, 0.166, 0.14).rotation.z = -s * 0.69;
    if (s === 1)
      for (let i = 0; i < 6; i++) box(house, '#bf3623', 0, 1.48 + i * 0.09, 0, 1.56 - i * 0.238, 0.1, 1.77, 0);
    ball(house, ink, s * 0.106, 0.68, 0.899, 0.115, 0.18, 0.025).rotation.z = -s * 0.59;
  }
  box(house, '#ffc253', 0, 1.394, 0.91, 0.64, 0.41, 0.09);
  for (let j = -1; j <= 1; j++) {
    box(house, '#fbc98b', j * 0.32, 1.4, 0.972, 0.063, 0.49, 0.08);
    box(house, '#fbc98b', 0, 1.4 + j * 0.21, 0.976, 0.75, 0.057, 0.08);
  }
  for (const s of [-1, 1]) {
    box(house, '#fbc98b', 0, 0.553, 0.942, 1.52, 0.092, 0.075).rotation.z = s * 0.63;
    box(house, '#fbc98b', 0, 0.55 + s * 0.476, 0.945, 1.42, 0.094, 0.084);
  }

  // Layered shingles, side shutters and ridge flashing.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 6; k++) {
        box(
          house,
          ['#294352', '#263343', '#3c535e'][(k + j) % 3],
          s * (j * 0.246 + 0.179),
          2.055 - j * 0.205,
          (k - 2.5) * 0.371,
          0.402,
          0.101,
          0.363,
          0.037,
        ).rotation.z = -s * 0.69;
      }
    for (const a of [-1, 1]) {
      box(house, '#fbc98b', s * 0.747, 0.72, a * 0.85, 0.133, 1.46, 0.125);
      box(house, '#fbc98b', s * 0.806, 0.89 + a * 0.285, 0, 0.108, 0.073, 0.862);
      box(house, '#fbc98b', s * 0.806, 0.89, a * 0.393, 0.108, 0.611, 0.072);
      box(house, iron, s * 0.554, 0.54 + a * 0.31, 1.012, 0.259, 0.07, 0.058);
      ball(house, brass, s * 0.519, 0.54 + a * 0.31, 1.046, 0.026);
    }
    box(house, '#ffc253', s * 0.797, 0.89, 0, 0.059, 0.523, 0.776);
    box(house, '#63331d', s * 0.848, 0.89, 0, 0.067, 0.56, 0.056);
    box(house, '#63331d', s * 0.849, 0.89, 0, 0.069, 0.059, 0.82);
    box(house, '#fbc98b', s * 0.477, 1.733, -1.052, 1.39, 0.14, 0.12).rotation.z = -s * 0.69;
  }
  box(house, iron, 0, 2.202, 0, 0.195, 0.133, 2.28, 0.055);
  ball(house, brass, 0, 2.21, 1.147, 0.086);
  box(house, '#63331d', 0, 1.124, 1.015, 0.914, 0.082, 0.211);
  // Back facade with hay loft doors and a small lit window.
  for (const s of [-1, 1]) {
    box(house, '#fbc98b', s * 0.69, 0.75, -0.921, 0.116, 1.55, 0.092);
    box(house, '#fbc98b', 0, 0.536, -0.952, 1.36, 0.096, 0.073).rotation.z = s * 0.623;
    box(house, '#fbc98b', 0, 0.525 + s * 0.449, -0.95, 1.35, 0.087, 0.089);
    box(house, '#63331d', 0, 1.382 + s * 0.217, -0.969, 0.921, 0.068, 0.12);
    box(house, '#63331d', s * 0.41, 1.382, -0.969, 0.077, 0.491, 0.12);
  }
  box(house, '#ffc253', 0, 1.382, -0.945, 0.84, 0.452, 0.092);
  box(house, '#63331d', 0, 1.382, -1.012, 0.061, 0.434, 0.084);
  box(house, '#63331d', 0, 1.382, -1.012, 0.89, 0.053, 0.085);
  yield* bake(house);
  yield;
  const nest = group(toy, 0.6, 2.041, 0.27);
  drum(nest, '#85451e', 0.065, 1.66, 1.39, 0.13);

  // Woven straw: each curved strand rises over its neighbours and dips back into the nest.
  const straw = ['#bd6b1f', '#efac39', '#e59021', '#ffce63', '#9a4f18'];
  for (let i = 0; i < 194; i++) {
    const start = rand() * 2 * PI,
      length = 0.36 + rand() * 0.83;
    const r = 1.27 + 0.342 * rand(),
      y = 0.136 + 0.236 * rand();
    const points = [];
    for (let j = 0; j <= 5; j++) {
      const f = j / 5,
        a = start + f * length,
        radius = r + 0.053 * Math.cos(f * 6 + i);
      points.push(
        new T.Vector3(
          radius * Math.sin(a),
          y + 0.061 * Math.sin(a * 7 + i) + 0.084 * f ** 6,
          radius * Math.cos(a),
        ),
      );
    }
    mesh(
      nest,
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 8, 0.017 + rand() * 0.026, 4),
      straw[i % 5],
      0,
      0,
      0,
    );
  }

  // Low woven bed below the shell, with cut straw crossing the weave.
  for (let j = 0; j < 20; j++) {
    const r = 0.036 + j * 0.068;
    const points = Array.from({ length: 56 }, (_, i) => {
      const a = (i * PI) / 28,
        rr = r + 0.014 * Math.sin(7 * a + j);
      return new T.Vector3(
        rr * Math.cos(a),
        0.13 + 0.019 * r * r + 0.009 * Math.sin(12 * a + j),
        rr * Math.sin(a),
      );
    });
    mesh(
      nest,
      new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 64, 0.036, 5, true),
      ['#935121', '#ad6527', '#ba7834'][j % 3],
      0,
      0,
      0,
    );
  }
  for (let j = 0; j < 174; j++) {
    const a = 2.4 * j,
      r = 0.18 + 1.12 * Math.sqrt(j / 174);
    const blade = box(
      nest,
      straw[j % 5],
      r * Math.cos(a),
      0.175 + 0.022 * r * r + 0.008 * Math.sin(j),
      r * Math.sin(a),
      0.21 + 0.135 * Math.sin(j * 3.1),
      0.012,
      0.037,
      0.005,
    );
    blade.rotation.y = -a + Math.sin(j * 45) * 1.21;
  }
  yield* bake(nest);
  yield;
  yield* bake(base);
  yield;
  shadow(toy, 0.6, 2.035, 0.27, 2.09);
  const hen = group(nest);
  // Sculpt each closed form in local space so the feather roots stay inside the skin.
  function sculpt(
    parent: T.Object3D,
    color: string,
    shape: (x: number, y: number, z: number) => number[],
    segments = 24,
  ) {
    const geometry = new T.SphereGeometry(1, segments, Math.ceil(segments * 0.67));
    const a = geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const [x, y, z] = shape(a.getX(i), a.getY(i), a.getZ(i));
      a.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    return mesh(parent, geometry, color, 0, 0, 0);
  }
  yield;
  const rig = plumage(hen);
  const { head, wings } = rig;
  const face = group(head);
  const comb = group(head, 0, 0.776, 0);
  for (const s of [-1, 1])
    ball(face, '#ffbba0', s * 0.655, -0.181, 0.689, 0.113, 0.063, 0.071).rotation.y = s * 0.52;
  // Shared comb root, with a swept silhouette.
  ball(comb, red, 0, -0.025, -0.05, 0.234, 0.195, 0.309);
  for (let i = -1; i <= 1; i++) {
    const lobe = sculpt(comb, red, (x, y, z) => [
      x * (0.21 + 0.047 * y),
      y * (i === 0 ? 0.479 : 0.364),
      z * 0.269,
    ]);
    lobe.position.set(i * 0.226, 0.195, 0.004 - i * 0.118);
    lobe.rotation.set(-0.218, 0, -i * 0.385 - 0.139);
  }
  const lids: T.Mesh[] = [],
    pupils: T.Group[] = [],
    brows: T.Mesh[] = [];
  for (const s of [-1, 1]) {
    const eye = group(head, s * 0.359, 0.133, 0.738);
    eye.rotation.y = s * 0.135;

    ball(eye, '#e0ad80', 0, 0, -0.031, 0.361, 0.371, 0.282);
    ball(eye, '#fffdf5', 0, 0, 0, 0.342, 0.353, 0.306);
    const pupil = group(eye);
    pupils.push(pupil);
    ball(pupil, '#56280e', 0, 0, 0.277, 0.166, 0.175, 0.038);
    ball(pupil, '#1c1020', 0, 0, 0.298, 0.128, 0.139, 0.028);
    ball(pupil, '#ffffff', -0.048, 0.033, 0.325, 0.035, 0.035, 0.012);
    const lid = mesh(eye, new T.SphereGeometry(1, 36, 16, 0, PI * 2, 0, PI / 2), '#f5d6b1', 0, 0, 0);
    lid.scale.set(0.36, 0.374, 0.368);
    lids.push(lid);
    const rim = new T.Mesh(new T.TorusGeometry(1, 0.031, 7, 32, PI), mat('#6a3423'));
    rim.rotation.x = PI / 2;
    lid.add(rim);
    const brow = sculpt(head, '#602617', (x, y, z) => [
      x * 0.363,
      0.093 * y * (1 - s * x * 0.32) - 0.046 * x * x,
      0.114 * z - 0.098 * x * x,
    ]);
    brow.position.set(s * 0.362, 0.489, 0.953);
    brow.rotation.y = s * 0.187;
    brows.push(brow);
    const wattle = sculpt(face, red, (x, y, z) => [x * 0.145 * (1 - 0.27 * y), y * 0.261, z * 0.119]);
    wattle.position.set(s * 0.105, -0.455, 0.985);
    wattle.rotation.z = s * 0.32;
  }
  // Short hooked upper bill with an articulated lower half.
  const upper = sculpt(face, '#ffab11', (x, y, z) => [
    0.318 * x * (1 - 0.36 * z),
    y * 0.161 - 0.071 * z * z,
    0.34 * z,
  ]);
  upper.position.set(0, -0.098, 1.015);
  for (const s of [-1, 1]) ball(face, '#ad5116', s * 0.111, -0.002, 1.172, 0.028, 0.017, 0.024);
  ball(face, '#531b17', 0, -0.215, 1.011, 0.278, 0.049, 0.289);
  yield* bake(face);
  yield;
  const beak = sculpt(head, orange, (x, y, z) => [x * 0.268 * (1 - 0.245 * z), y * 0.093, 0.275 * z + 0.179]);
  beak.position.set(0, -0.274, 0.835);

  const egg = group(nest);
  ball(egg, '#fff4d6', 0, 0, 0, 0.49, 0.702, 0.49);
  for (let i = 0; i < 34; i++) {
    const a = rand() * 2 * PI,
      y = rand() * 0.84 - 0.42,
      r = Math.sqrt(1 - (y * y) / 0.493);
    const spot = mesh(egg, small, i % 2 ? '#be8852' : '#dab582', 0, 0, 0);
    spot.position.set(r * 0.49 * Math.sin(a), y, r * 0.49 * Math.cos(a));
    spot.scale.setScalar(0.012 + rand() * 0.021);
  }
  yield* bake(egg);
  yield;

  // The receiving bowl stays on the table, clear of the rotating chest.
  const bowl = group(scene, 5.15, 0.014, 1.75);
  shadow(bowl, 0, 0.007, 0, 1.06);
  turned(bowl, '#156276', [
    [0, 0],
    [0.5, 0],
    [0.52, 0.07],
    [0.63, 0.105],
    [0.75, 0.22],
    [0.84, 0.39],
    [0.88, 0.59],
    [0.86, 0.64],
    [0.79, 0.61],
  ]);
  turned(bowl, '#ffe5ae', [
    [0.79, 0.61],
    [0.766, 0.54],
    [0.74, 0.4],
    [0.63, 0.23],
    [0.5, 0.165],
    [0, 0.165],
  ]);
  for (const [y, r, w] of [
    [0.62, 0.853, 0.048],
    [0.49, 0.861, 0.014],
    [0.44, 0.853, 0.012],
    [0.064, 0.513, 0.018],
  ])
    mesh(bowl, new T.TorusGeometry(r, w, 8, 56), '#ffbd59', 0, y, 0).rotation.x = PI / 2;
  for (let j = 0; j < 28; j++) {
    const a = (j * PI) / 14;
    const dot = ball(bowl, '#ffeac1', 0.815 * Math.sin(a), 0.345, 0.815 * Math.cos(a), 0.038, 0.075, 0.025);
    dot.rotation.set(-0.42, a, 0, 'YXZ');
  }

  for (const [r, y] of [
    [0.77, 0.57],
    [0.752, 0.508],
  ])
    mesh(bowl, new T.TorusGeometry(r, 0.011, 6, 56), '#205768', 0, y, 0).rotation.x = PI / 2;
  for (let i = 0; i < 36; i++) {
    const a = (2 * PI * i) / 36;
    ball(bowl, '#c27a34', 0.755 * Math.sin(a), 0.54, 0.755 * Math.cos(a), 0.016);
  }
  // Concave straw liner, with criss-crossed wisps curving up the glazed wall.
  turned(bowl, '#98501f', [
    [0.728, 0.416],
    [0.62, 0.36],
    [0.43, 0.314],
    [0, 0.28],
  ]);
  for (let j = 0; j < 185; j++) {
    const a = j * 2.4,
      r = 0.69 * Math.sqrt(j / 185),
      span = 0.13 + 0.27 * jitter(),
      tilt = 0.13 * (jitter() - 0.5);
    const points = Array.from({ length: 5 }, (_, k) => {
      const f = k / 4 - 0.5,
        b = a + (f * span) / Math.max(0.22, r),
        d = Math.min(0.705, r + tilt * f + 0.018 * Math.sin(k + j));
      return new T.Vector3(d * Math.sin(b), 0.308 + 0.275 * d * d + 0.014 * Math.sin(5 * f + j), d * Math.cos(b));
    });
    mesh(
      bowl,
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 5, 0.012 + 0.009 * jitter(), 4),
      ['#dc9339', '#efbc5a', '#b46d28', '#ffd478', '#ce812c'][j % 5],
      0,
      0,
      0,
    );
  }
  yield* bake(bowl);
  yield;
  // Approximate a tilted shell with overlapping spheres. Drop candidates vertically
  // onto the liner and previous eggs, preferring the lowest stable pocket.

  // Taper the small shells and their speckles together, independently of the hatch egg.
  const smallEgg = egg.clone();
  for (const part of smallEgg.children) {
    if (!(part instanceof T.Mesh)) continue;
    const geo = (part.geometry = part.geometry.clone());
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const taper = 1 - 0.19 * pos.getY(i);
      pos.setXYZ(i, pos.getX(i) * taper, pos.getY(i), pos.getZ(i) * taper);
    }
    geo.computeVertexNormals();
  }
  nest.add(smallEgg);
  const supports: T.Vector4[] = [];
  yield;
  const collected = Array.from({ length: 24 }, (_, j) => {
    const copy = smallEgg.clone();
    bowl.add(copy);
    copy.visible = false;
    const size = 0.294 + 0.021 * jitter(),
      r = 0.49 * size;
    copy.scale.setScalar(size);
    const axis = new T.Vector3(),
      probe = new T.Vector3();
    let lowest = Infinity;
    for (let k = 0; k < 88; k++) {
      const a = k * 2.4 + 1.6 * j,
        d = 0.532 * Math.sqrt((k + 0.5) / 88);
      const x = d * Math.sin(a),
        z = d * Math.cos(a),
        yaw = (j % 2 ? PI : 0) + (j === 0 ? 0.34 : 0.95) * (2 * jitter() - 1),
        lean = 0.76 + 0.81 * jitter();
      const rot = new T.Euler(0, yaw, lean, 'YXZ');
      axis
        .set(0, 1, 0)
        .applyEuler(rot)
        .multiplyScalar(0.215 * size);
      let y = 0;
      for (const side of [-1, 0, 1]) {
        probe.copy(axis).multiplyScalar(side);
        const px = x + probe.x,
          pz = z + probe.z;
        y = Math.max(y, 0.312 + 0.29 * (px * px + pz * pz) + r - probe.y);
        for (const other of supports) {
          const h = (r + other.w) ** 2 - (px - other.x) ** 2 - (pz - other.z) ** 2;
          if (h > 0) y = Math.max(y, other.y + Math.sqrt(h) - probe.y);
        }
      }
      const score = y + 0.015 * jitter() + (j < 4 ? 0.36 * (z + 0.29) ** 2 + 0.08 * (x + 0.13) ** 2 : 0.002 * d);
      if (score < lowest) {
        lowest = score;
        copy.position.set(x, y, z);
        copy.rotation.copy(rot);
      }
    }
    axis
      .set(0, 1, 0)
      .applyQuaternion(copy.quaternion)
      .multiplyScalar(0.215 * size);

    for (const side of [-1, 0, 1]) {
      const p = copy.position.clone().addScaledVector(axis, side);
      supports.push(new T.Vector4(p.x, p.y, p.z, r));
    }
    if (copy.position.y < 0.59) {
      const { x, z } = copy.position;
      const pad = new T.Mesh(new T.PlaneGeometry(0.5, 0.46, 6, 6), occlusion);
      pad.position.set(x, 0, z);
      pad.geometry.rotateX(-PI / 2);
      const vertices = pad.geometry.attributes.position;
      for (let k = 0; k < vertices.count; k++)
        vertices.setY(k, 0.328 + 0.275 * ((x + vertices.getX(k)) ** 2 + (z + vertices.getZ(k)) ** 2));
      copy.add(pad);
      copy.updateMatrix();
      pad.applyMatrix4(copy.matrix.clone().invert());
    }
    return copy;
  });
  const crack = group(egg);
  for (let i = 0; i < 18; i++) {
    // The egg is centred at the origin. Embed the seam in the actual shell.
    const a = (PI * i) / 9,
      points = [];
    for (let k = 0; k <= 4; k++) {
      const b = a + (k * PI) / 36,
        y = (i % 2 ? 1 : -1) * (0.113 - 0.0565 * k),
        r = 0.489 * Math.sqrt(1 - (y / 0.702) ** 2);
      points.push(new T.Vector3(r * Math.sin(b), y, r * Math.cos(b)));
    }
    mesh(crack, new T.TubeGeometry(new T.CatmullRomCurve3(points), 5, 0.012, 4), ink, 0, 0, 0);
  }
  yield* bake(crack);
  yield;
  const chick = group(nest);
  ball(chick, '#ffcb13', 0, 0.63, 0, 0.58, 0.64, 0.57);
  ball(chick, '#ffdd39', 0, 1.24, 0, 0.71, 0.67, 0.67);
  ball(chick, orange, 0, 1.085, 0.658, 0.171, 0.089, 0.154);
  for (const s of [-1, 1]) {
    ball(chick, '#ffe054', s * 0.37, 0.7, 0.395, 0.24, 0.13, 0.184).rotation.z = -s * 0.42;
    box(chick, '#120f20', s * 0.303, 1.36, 0.63, 0.572, 0.384, 0.169, 0.083);
    box(chick, '#778092', s * 0.305, 1.401, 0.722, 0.058, 0.221, 0.018).rotation.z = -0.52;
  }
  box(chick, ink, 0, 1.4, 0.654, 0.23, 0.077, 0.067);

  // Broken hemispheres, with an irregular sawtooth crack around each lip.
  for (const s of [-1, 1]) {
    const shell = new T.SphereGeometry(1, 28, 10, 0, PI * 2, 0, PI * 0.423);
    const pos = shell.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const j = i % 29;
      pos.setY(i, pos.getY(i) - (i >= 290 && j % 2 ? 0.33 + 0.12 * rand() : 0));
    }
    const half = mesh(chick, shell, snow, 0, s === 1 ? 1.713 : 0.357, 0);
    half.scale.set(0.63, 0.442, 0.63);
    half.rotation.z = s === 1 ? -0.194 : PI;
  }
  for (const s of [-1, 1]) {
    ball(chick, '#ff9944', s * 0.415, 1.081, 0.535, 0.105, 0.055, 0.04);
    box(chick, brass, s * 0.555, 1.41, 0.701, 0.065, 0.037, 0.026);
    box(chick, '#120f20', s * 0.559, 1.365, 0.29, 0.073, 0.078, 0.656);
    box(chick, '#b4ceff', s * 0.303 + 0.084, 1.445, 0.725, 0.024, 0.147, 0.018).rotation.z = -0.52;
  }
  yield* bake(chick);
  yield;

  // Loose down shares the body's barb texture. Crossed fans keep volume edge-on.
  const loose = mat('#fff9ec');
  loose.map = rig.map;
  loose.side = T.DoubleSide;
  loose.alphaTest = 0.335;
  loose.emissive.set('#705749');
  const vane = new T.BufferGeometry(),
    xyz: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let i = 0; i < 15; i++) {
    const a = 2.4 * i,
      dx = Math.sin(a),
      dz = Math.cos(a),
      spread = 0.094 * Math.sqrt(i / 15);
    for (let j = 0; j <= 5; j++) {
      const v = j / 5,
        w = 0.041 * (0.42 + Math.sin(v * 2.85)),
        r = spread * v * (1.55 - 0.55 * v);
      const n = xyz.length / 3;
      for (const side of [-1, 1]) {
        xyz.push(
          0.074 * v * v + dx * r + side * w * dz,
          v * (0.455 - spread * 1.52) - 0.193,
          dz * r - side * w * dx + 0.04 * v * v,
        );
        uv.push((side + 1) / 2, v);
      }
      if (j) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  }
  vane.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  vane.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  vane.setIndex(indices);
  vane.computeVertexNormals();
  yield;
  const feathers = Array.from({ length: 22 }, () => {
    const f = mesh(nest, vane, '#fff9ec', 0, 0, 0);
    f.castShadow = false;
    return f;
  });
  const lights = frames.map((o) => {
    const light = (o.material as T.MeshStandardMaterial).clone();
    o.material = light;
    return light;
  });
  return {
    evening,
    toy,
    hen,
    head,
    beak,
    rig,
    comb,
    wings,
    brows,
    lids,
    pupils,
    egg,
    bowl,
    collected,
    smallEgg,
    crack,
    chick,
    feathers,
    corn,
    handles,
    lights,
    mat,
    dispose() {
      rig.dispose();
      occlusion.dispose();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      [...mats.values(), ...lights, ...glows, ...textures, ...geos.values(), sphere, small].forEach((m) =>
        m.dispose(),
      );
    },
  };
}
export type Model = ReturnType<typeof modelSteps> extends Generator<void, infer M> ? M : never;
