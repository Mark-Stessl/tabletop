window.realmScene = function (THREE, K, pick, inspect) {
  const T = THREE,
    S = new T.Scene(),
    C = new T.PerspectiveCamera(34, 1, 0.1, 300),
    R = new T.WebGLRenderer({ antialias: true }),
    $ = (s) => document.getElementById(s);
  document.body.prepend(R.domElement);
  S.background = new T.Color(0x101c32);
  S.fog = new T.FogExp2(0x142137, 0.011);
  let seed = 893;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    pi = Math.PI,
    { sin, cos } = Math;
  function add(p, m, x = 0, y = 0, z = 0) {
    p.add(m);
    m.position.set(x, y, z);
    return m;
  }
  const g = (p, ...v) => add(p, new T.Group(), ...v),
    gold = 0xf5b94c,
    iron = 0x344055,
    dark = 0x1d1921,
    leather = 0x612f23,
    skin = 0x80a347,
    red = 0xd94a18,
    green = 0x128064,
    ivory = 0xffefbf,
    steel = 0xc5dae0;
  const relief = window.realmRelief(T);
  let mats = {},
    geos = {},
    sculpt = false;
  function mesh(p, geo, c, ...v) {
    let m =
      typeof c == 'number'
        ? (mats[c] ??= relief.solid(
            new T.MeshStandardMaterial({
              color: c,
              flatShading: true,
              metalness: c === gold || c === steel ? 0.38 : 0.05,
              roughness: 0.54,
            }),
            { freq: 1.5, bump: 0.007, tone: 0.18 },
          ))
        : c;
    return add(p, new T.Mesh(geo, m), ...v);
  }
  function shape(p, geo, c, x, y, z, w, h, d) {
    let m = mesh(p, geo, c, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  const boxG = new T.BoxGeometry(),
    ballG = new T.DodecahedronGeometry(1, 0),
    orbG = new T.IcosahedronGeometry(1, 3),
    beadG = new T.IcosahedronGeometry(1, 1),
    roundG = rounded(0.17),
    ball = (p, c, ...v) => shape(p, sculpt ? (Math.max(v[3], v[4], v[5]) > 0.07 ? orbG : beadG) : ballG, c, ...v),
    box = (p, c, ...v) => shape(p, sculpt ? roundG : boxG, c, ...v);
  // a unit cube with softened edges
  function rounded(r) {
    const geo = new T.BoxGeometry(1, 1, 1, 3, 3, 3),
      pos = geo.attributes.position,
      normal = geo.attributes.normal,
      v = new T.Vector3(),
      core = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      core.copy(v).clampScalar(r - 0.5, 0.5 - r);
      v.sub(core).normalize();
      normal.setXYZ(i, v.x, v.y, v.z);
      v.multiplyScalar(r).add(core);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    return geo;
  }
  function cy(p, c, x, y, z, r, h, b = r, n = 16) {
    if (sculpt && n > 5) n = Math.max(20, n * 2);
    let k = [r, h, b, n];
    return mesh(p, (geos[k] ??= new T.CylinderGeometry(r, b, h, n)), c, x, y, z);
  }
  function rod(p, c, a, b, r, t = r) {
    let u = new T.Vector3(...a),
      v = new T.Vector3(...b),
      m = cy(p, c, ...u.clone().lerp(v, 0.5).toArray(), t, u.distanceTo(v), r, 8);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(u).normalize());
    // rounded joints instead of cut-off sticks
    if (sculpt) {
      if (r >= 0.1) ball(p, c, ...a, r, r, r);
      if (t >= 0.1) ball(p, c, ...b, t, t, t);
    }
    return m;
  }
  function plate(p, c, points, z, d) {
    let s = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return mesh(
      p,
      new T.ExtrudeGeometry(s, {
        depth: d,
        bevelThickness: sculpt ? 0.017 : 0.012,
        bevelSize: sculpt ? 0.015 : 0.012,
        bevelSegments: sculpt ? 4 : 1,
      }),
      c,
      0,
      0,
      z - d / 2,
    );
  }
  function tex(w, fn) {
    let a = document.createElement('canvas');
    a.width = a.height = w;
    fn(a.getContext('2d'));
    let t = new T.CanvasTexture(a);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  let shade = tex(128, (c) => {
    let f = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    f.addColorStop(0, '#080311ee');
    f.addColorStop(1, '#08031100');
    c.fillStyle = f;
    c.fillRect(0, 0, 128, 128);
  });
  function shadow(p, x, z, w, d) {
    let m = mesh(
      p,
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
      x,
      0.012,
      z,
    );
    m.rotation.x = -pi / 2;
  }
  const palette = K.colors.map((v) => parseInt(v.slice(1), 16)).concat(0x8996a3);
  function carry(shield) {
    shield.position.set(0.36, 0.27, -0.55);
    shield.rotation.y = 0.42;
    shield.scale.setScalar(0.76);
  }
  function fighter(f, fine = false) {
    sculpt = fine;
    let weapon,
      orc = f === 3,
      green = palette[f],
      red = green,
      skin = 0x789836;

    let root = g(world),
      wings = [],
      p = g(root),
      coat = orc ? red : green,
      flesh = orc ? skin : f === 4 ? ivory : 0xffbd82;
    shadow(root, 0, 0, 2.1, 1.8);
    cy(p, dark, 0, 0.09, 0, 0.61, 0.16, 0.68, 32);
    cy(p, gold, 0, 0.155, 0, 0.62, 0.034, 0.63, 32);
    cy(p, coat, 0, 0.18, 0, 0.58, 0.04, 0.6, 32);
    cy(p, 0x42353a, 0, 0.203, 0, 0.504, 0.02, 0.511, 32);
    for (let j = 0; j < 18; j++) {
      const a = (j * pi) / 9;
      box(p, gold, 0.545 * cos(a), 0.204, 0.545 * sin(a), 0.048, 0.011, 0.029).rotation.y = -a;
    }
    let body = g(p, 0, 0.79, 0);
    for (let s of [-1, 1]) {
      let x = s * 0.19;
      rod(p, fine && f === 5 ? coat : iron, [0, 0.86, s * 0.15], [x, 0.34, s * 0.23], 0.149, 0.12);
      ball(p, fine && f === 5 ? coat : leather, x, 0.31, s * 0.23, 0.24, 0.14, 0.155);
      cy(p, gold, x * 0.83, 0.45, s * 0.215, 0.13, 0.06);
    }
    cy(body, coat, 0, 0.08, 0, 0.21, 0.37, 0.354, 9);
    cy(body, orc ? iron : green, 0, 0.46, 0, 0.395, 0.57, 0.23, 9);
    cy(body, leather, 0, 0.23, 0, 0.293, 0.128);
    box(body, gold, 0.3, 0.232, 0, 0.065, 0.11, 0.14);
    rod(body, gold, [0.303, 0.29, 0.12], [0.31, 0.69, -0.21], 0.036);
    let head = g(body, 0.09, 0.98, 0);
    ball(head, flesh, 0.07, 0, 0, 0.32, 0.322, 0.32);
    for (let s of [-1, 1]) {
      if (f === 1 || orc) rod(head, flesh, [0, 0.01, s * 0.22], [-0.18, 0.18, s * 0.49], 0.105, 0);
      ball(head, dark, 0.333, 0.04, 0.119 * s, 0.04, 0.046, 0.039);
      box(head, orc ? 0x36552b : leather, 0.33, 0.109, s * 0.133, 0.065, 0.047, 0.155).rotation.x = -s * 0.32;
      let a = ball(body, orc ? iron : green, 0, 0.689, s * 0.364, 0.26, 0.23, 0.222);
      if (orc) {
        for (let j of [-1, 0, 1]) rod(body, ivory, [0.12 * j, 0.825, 0.403 * s], [0.25 * j, 1.03, 0.54 * s], 0.074, 0);
        ball(body, red, 0, 0.676, 0.411 * s, 0.26, 0.152, 0.2);
      }
    }
    if (orc) {
      ball(head, skin, 0.228, -0.133, 0, 0.225, 0.161, 0.251);
      box(head, dark, 0.426, -0.103, 0, 0.025, 0.023, 0.264);
      for (let s of [-1, 1]) rod(head, ivory, [0.379, -0.16, s * 0.154], [0.449, 0.009, s * 0.17], 0.047, 0);
      ball(head, dark, -0.099, 0.196, 0, 0.269, 0.213, 0.308);
      cy(head, gold, -0.15, 0.42, 0, 0.081, 0.11);
      ball(head, dark, -0.24, 0.535, 0, 0.19, 0.15, 0.13);
      rod(head, dark, [-0.3, 0.53, 0], [-0.57, 0.14, 0], 0.133, 0.033);
    } else if (f === 1 || f === 4) {
      ball(head, green, -0.132, 0.047, 0, 0.373, 0.407, 0.389);
      rod(head, green, [-0.13, 0.14, 0], [-0.57, 0.19, 0], 0.3, 0.005);
      ball(head, gold, 0.068, 0.299, 0, 0.231, 0.061, 0.274);
      plate(
        body,
        green,
        [
          [-0.2, 0.78],
          [-0.4, 0.62],
          [-0.785, -0.45],
          [-0.23, -0.27],
        ],
        0,
        0.4,
      );
      for (let i = 0; i < 3; i++)
        rod(body, ivory, [-0.33, 0.5, i * 0.075], [-0.59 - i * 0.066, 1.15, i * 0.075], 0.021);
    }

    if (f === 0 || f === 6) {
      cy(head, steel, 0, 0.08, 0, 0.323, 0.431, 0.373, 10);
      ball(head, iron, 0, 0.29, 0, 0.34, 0.19, 0.34);
      cy(head, gold, 0, 0.267, 0, 0.344, 0.056);
      box(head, dark, 0.348, 0.09, 0, 0.05, 0.083, 0.4);
      for (let j = -2; j <= 2; j++) box(head, dark, 0.36, -0.045, 0.065 * j, 0.038, 0.102, 0.026);
      ball(head, coat, -0.147, 0.483, 0, 0.335, 0.16, 0.099);
      rod(head, coat, [-0.28, 0.49, 0], [-0.58, 0.23, 0], 0.14, 0.02);
      plate(
        body,
        coat,
        [
          [-0.2, 0.78],
          [-0.4, 0.62],
          [-0.66, -0.42],
          [-0.23, -0.27],
        ],
        0,
        0.4,
      );
    }
    if (f === 2) {
      cy(head, iron, 0, 0.234, 0, 0.24, 0.254, 0.359, 10);
      cy(head, gold, 0, 0.14, 0, 0.36, 0.065);
      for (let j = -2; j <= 2; j++) {
        rod(head, 0xb64c17, [0.31, -0.076, j * 0.11], [0.42, -0.57 + Math.abs(j) * 0.09, j * 0.08], 0.106, 0.037);
        ball(head, gold, 0.42, -0.49 + Math.abs(j) * 0.09, j * 0.08, 0.065, 0.044, 0.06);
      }
      body.scale.y = 0.8;
      body.scale.z = 1.16;
      body.scale.x = 1.16;
    }
    if (f === 4) {
      for (let j of [-1, 1]) ball(head, dark, 0.333, 0.04, 0.119 * j, 0.06, 0.085, 0.077);
      for (let j = -2; j <= 2; j++) box(head, ivory, 0.313, -0.154, 0.061 * j, 0.063, 0.107, 0.049);
      cy(head, gold, 0, 0.343, 0, 0.32, 0.11);
      for (let i = 0; i < 7; i++) cy(head, gold, 0.28 * cos(i * 0.898), 0.463, 0.28 * sin(i * 0.898), 0, 0.211, 0.066);
    }
    let armed = f !== 1,
      arm = g(body, 0, 0.626, armed ? 0.36 : -0.36);

    rod(arm, flesh, [0, 0, 0], [0.45, -0.22, 0], 0.146, 0.102);
    rod(arm, leather, [0.22, -0.11, 0], [0.379, -0.188, 0], 0.145, 0.135);
    ball(arm, flesh, 0.45, -0.22, 0, 0.135, 0.135, 0.135);
    if (armed) {
      weapon = g(arm, 0.45, -0.22, 0);
      weapon.scale.y = 1.17;
      cy(weapon, leather, 0, 0.298, 0, 0.04, 1.36);
      for (let y of [-0.365, 0.56, 0.942]) cy(weapon, gold, 0, y, 0, 0.06, 0.08);
      if (orc) {
        plate(
          weapon,
          iron,
          [
            [-0.16, 0.93],
            [0.14, 0.91],
            [0.36, 1.085],
            [0.426, 0.766],
            [0.315, 0.438],
            [0.129, 0.61],
            [-0.16, 0.644],
          ],
          0,
          0.105,
        );
        plate(
          weapon,
          steel,
          [
            [0.36, 1.085],
            [0.426, 0.766],
            [0.315, 0.438],
            [0.448, 0.532],
            [0.53, 0.81],
            [0.47, 1.011],
          ],
          0,
          0.1,
        );
        ball(weapon, gold, 0, 0.788, 0.07, 0.07, 0.07, 0.045);
      } else if (f === 2) {
        box(weapon, iron, 0, 0.78, 0, 0.62, 0.345, 0.33);
        for (let i of [-1, 1]) box(weapon, gold, i * 0.245, 0.78, 0, 0.056, 0.38, 0.35);
        box(weapon, gold, 0, 0.78, 0.177, 0.14, 0.14, 0.025).rotation.z = 0.785;
      } else {
        box(weapon, gold, 0, 0.18, 0, 0.45, 0.069, 0.083);
        plate(
          weapon,
          steel,
          [
            [-0.081, 0.21],
            [-0.067, 0.99],
            [0, 1.18],
            [0.068, 0.99],
            [0.081, 0.21],
          ],
          0,
          0.06,
        );
        box(weapon, gold, 0, 0.55, 0.04, 0.019, 0.648, 0.014);
      }
    } else {
      let q = g(arm, 0.475, -0.2, 0);
      q.rotation.z = -pi / 2;
      for (let [r, c, y] of [
        [0.476, gold, 0],
        [0.427, green, 0.04],
        [0.18, gold, 0.075],
        [0.13, iron, 0.12],
      ])
        cy(q, c, 0, y, 0, r, 0.067, r, 12);
      for (let i = 0; i < 8; i++)
        ball(q, gold, 0.353 * cos((i * pi) / 4), 0.088, 0.353 * sin((i * pi) / 4), 0.034, 0.034, 0.034);
    }
    rod(body, flesh, [0, 0.63, armed ? -0.36 : 0.36], [0.35, 0.245, armed ? -0.45 : 0.45], 0.148, 0.09);
    ball(body, flesh, 0.35, 0.245, armed ? -0.45 : 0.45, 0.128, 0.145, 0.128);
    if (!armed) {
      let bow = g(body, 0.35, 0.245, 0.45);
      for (let s of [-1, 1]) {
        rod(bow, gold, [0, 0, 0], [-0.06, 0.4 * s, 0], 0.038);
        rod(bow, gold, [-0.06, 0.4 * s, 0], [-0.29, 0.715 * s, 0], 0.036, 0.016);
      }
      rod(bow, ivory, [-0.29, -0.715, 0], [-0.29, 0.715, 0], 0.009);
      root.rotation.y = 0;
    }
    if (armed && !orc) {
      let q = g(body, 0.39, 0.33, -0.45);
      q.rotation.z = -pi / 2;
      if (fine) carry(q);
      cy(q, gold, 0, 0, 0, 0.42, 0.094, 0.42, 8);
      cy(q, coat, 0, 0.055, 0, 0.36, 0.05, 0.36, 8);
      ball(q, gold, 0, 0.09, 0, 0.13, 0.07, 0.13);
    }
    if (f === 5) {
      body.clear();
      body.position.y = 0.66;
      ball(body, coat, 0, 0.086, 0, 0.63, 0.424, 0.328);
      ball(body, gold, 0.23, 0.112, 0, 0.336, 0.36, 0.303);
      rod(body, coat, [-0.32, 0.08, 0], [-0.9, 0.05, 0.3], 0.22, 0.079);
      rod(body, coat, [-0.9, 0.05, 0.3], [-1.16, 0.386, 0.36], 0.083, 0);
      arm = g(body, 0.22, 0.21, 0);
      rod(arm, coat, [0, 0, 0], [0.23, 0.57, 0], 0.27, 0.166);
      ball(arm, coat, 0.34, 0.65, 0, 0.379, 0.25, 0.251);
      ball(arm, coat, 0.614, 0.556, 0, 0.299, 0.127, 0.164);
      for (let j of [-1, 1]) {
        rod(arm, gold, [0.212, 0.79, 0.13 * j], [-0.14, 1.145, 0.25 * j], 0.09, 0);
        ball(arm, gold, 0.494, 0.692, 0.181 * j, 0.065, 0.055, 0.043);
        let wing = g(body, -0.14, 0.28, j * 0.2);
        wing.rotation.x = j * 0.51;
        wings.push(wing);
        plate(
          wing,
          coat,
          [
            [0, 0],
            [-0.27, 0.96],
            [-0.76, 1.29],
            [-1.21, 0.39],
            [-0.69, 0.55],
            [-0.72, 0.1],
            [-0.36, 0.26],
          ],
          0,
          0.063,
        );
        for (let a of [
          [-0.76, 1.29],
          [-1.21, 0.39],
          [-0.72, 0.1],
        ])
          rod(wing, gold, [-0.27, 0.96, 0.04], [...a, 0.04], 0.041, 0.012);
      }
    }
    // Enamel, lamellar edges and distinct crests remain visible in the duel camera.
    if (f !== 5) {
      for (const j of [-1, 1]) {
        for (let i = 0; i < 3; i++) ball(body, gold, 0.176 - i * 0.128, 0.682, j * 0.566, 0.033, 0.033, 0.026);
        rod(body, leather, [0.14, 0.3, j * 0.21], [0.16, 0.65, j * 0.305], 0.033);
        if (f === 2) {
          rod(head, ivory, [0.01, 0.24, 0.24 * j], [-0.08, 0.32, 0.52 * j], 0.105, 0.077);
          rod(head, ivory, [-0.08, 0.32, 0.52 * j], [0.035, 0.52, 0.56 * j], 0.077, 0.002);
        }
        if (f === 4) ball(head, ice, 0.383, 0.044, j * 0.127, 0.027, 0.037, 0.036);
        if (f === 1) rod(head, gold, [0.12, 0.28, j * 0.23], [-0.06, 0.53, j * 0.33], 0.056, 0.002);
        if (f === 0 || f === 6) {
          ball(head, gold, 0.018, 0.044, 0.36 * j, 0.076, 0.073, 0.035);
          for (let l = -1; l <= 1; l++) ball(head, gold, l * 0.108, -0.106, 0.353 * j, 0.018, 0.018, 0.016);
          if (!f)
            for (let l = 0; l < 5; l++)
              rod(head, coat, [-0.06, 0.456, 0], [-0.58 + l * 0.103, 0.48 + l * 0.076, j * 0.06], 0.08, 0.012);
        }
      }
      for (let i = -2; i <= 2; i++)
        box(body, gold, 0.303 * cos(i * 0.49), 0.217, 0.303 * sin(i * 0.49), 0.035, 0.046, 0.048);
      ball(body, gold, 0.396, 0.579, 0, 0.07, 0.111, 0.111);
      ball(body, coat, 0.439, 0.579, 0, 0.061, 0.079, 0.079);
    } else {
      for (let j of [-1, 1]) {
        ball(arm, dark, 0.532, 0.7, 0.201 * j, 0.017, 0.041, 0.018);
        for (let i = 0; i < 3; i++)
          rod(arm, ivory, [0.57 + i * 0.1, 0.529, j * 0.123], [0.61 + i * 0.1, 0.397, j * 0.119], 0.042, 0.002);
        for (let i = 0; i < 4; i++)
          ball(body, 0xd18c45, -0.08 - i * 0.114, 0.27 - i * 0.042, j * 0.229, 0.096, 0.095, 0.07);
      }
      for (let i = 0; i < 5; i++) cy(body, gold, -0.23 - i * 0.121, 0.53 - i * 0.067, 0, 0, 0.24, 0.093, 5);
    }
    if (f !== 5) {
      head.scale.setScalar(f === 2 ? 0.94 : 0.87);
      body.scale.y *= f === 2 ? 1.05 : 1.1;
      const accent = [0x2353af, 0x00614b, 0x99401a, 0x831e11, 0x451966, 0x832651, 0x444552][f];
      // Layered pauldrons, knee cups, studded boots, segmented armour.
      for (const q of [-1, 1]) {
        ball(p, iron, 0.178 * q + 0.048, 0.556, 0.223 * q, 0.16, 0.154, 0.151);
        ball(p, gold, 0.178 * q + 0.141, 0.563, 0.223 * q, 0.061, 0.077, 0.082);
        ball(p, fine ? iron : steel, 0.19 * q + 0.158, 0.329, 0.23 * q, fine ? 0.09 : 0.119, fine ? 0.075 : 0.097, fine ? 0.125 : 0.149);
        for (let l = 0; l < 3; l++) {
          const j = g(body, -0.024, 0.524 + l * 0.076, q * (0.4 - l * 0.011));
          j.rotation.x = q * 0.25;
          cy(j, l === 1 ? gold : f === 1 ? accent : iron, 0, 0, 0, 0.217, 0.078, 0.243, 10);
        }
        if (f === 0 || f === 6) {
          ball(head, gold, 0.13, 0.212, q * 0.323, 0.043, 0.039, 0.037);
          rod(head, gold, [0.364, 0.177, 0.015 * q], [0.365, -0.078, 0.015 * q], 0.018);
          rod(head, steel, [0.337, 0.171, 0.06 * q], [0.093, 0.165, 0.34 * q], 0.026);
          ball(head, 0xbcecff, 0.366, 0.083, 0.086 * q, 0.015, 0.013, 0.043);
        }
        if (f === 3) {
          ball(head, 0xffdb55, 0.365, 0.035, q * 0.11, 0.026, 0.026, 0.031);
          rod(head, ivory, [0.23, -0.145, q * 0.265], [0.39, -0.051, q * 0.26], 0.046, 0.003);
          ball(head, gold, -0.067, 0.049, q * 0.39, 0.051, 0.056, 0.038);
        }
        if (f === 2)
          for (let k = 0; k < 4; k++)
            ball(head, k === 2 ? gold : 0x9b3713, 0.35 + 0.025 * k, -0.186 - 0.068 * k, 0.177 * q, 0.079, 0.087, 0.07);
        if (f === 4) rod(head, gold, [0.122, 0.37, q * 0.197], [0.162, 0.694, q * 0.197], 0.061, 0.004);
        if (f === 1) rod(head, ivory, [-0.12, 0.14, 0.24 * q], [-0.293, 0.3, 0.49 * q], 0.08, 0.003);
      }
      for (let j = 0; j < 9; j++) {
        const a = j * 0.355 - 1.42;
        const part = g(body, 0.287 * cos(a), 0.088, 0.287 * sin(a));
        part.rotation.y = -a;
        part.rotation.z = 0.19;
        box(part, j % 2 ? accent : coat, 0, 0, 0, 0.069, 0.29, 0.097);
        box(part, gold, 0.012, -0.122, 0, 0.072, 0.022, 0.096);
      }
      for (let k = 0; k < 5; k++)
        rod(
          body,
          k % 2 ? accent : coat,
          [-0.212, 0.64, (k - 2) * 0.107],
          [-0.589 - 0.034 * cos(k * 4), -0.346 - 0.054 * sin(k * 2), (k - 2) * 0.147],
          0.073,
          0.099,
        );
      if (!orc && armed) {
        const shield = g(body, 0.39, 0.33, -0.45);
        shield.rotation.z = -pi / 2;
        if (fine) carry(shield);
        for (let k = 0; k < 8; k++) {
          let a = (pi * k) / 4;
          ball(shield, gold, 0.318 * cos(a), 0.083, 0.318 * sin(a), 0.022, 0.028, 0.022);
          rod(
            shield,
            k % 2 ? ivory : gold,
            [0.099 * cos(a), 0.088, 0.099 * sin(a)],
            [0.282 * cos(a), 0.088, 0.282 * sin(a)],
            0.046,
            0.002,
          );
        }
        ball(shield, accent, 0, 0.154, 0, 0.075, 0.045, 0.075);
      }
    } else {
      for (const q of [-1, 1]) {
        rod(arm, 0x69223a, [0.094, 0.53, 0.213 * q], [-0.194, 0.82, 0.473 * q], 0.139, 0.001);
        rod(arm, ivory, [0.37, 0.759, 0.191 * q], [0.551, 0.732, 0.206 * q], 0.047, 0.015);
        ball(arm, dark, 0.811, 0.617, 0.089 * q, 0.035, 0.026, 0.025);
        for (let j = 0; j < 6; j++)
          ball(arm, j % 2 ? gold : 0xf28d42, 0.24 + 0.032 * j, 0.027 + j * 0.084, 0, 0.134, 0.065, 0.187);
        for (let j = 0; j < 3; j++)
          rod(body, ivory, [0.396, 0.026, j * 0.053 * q], [0.601, -0.144, j * 0.079 * q], 0.058, 0.002);
      }
      for (const wing of wings) {
        for (let j = 0; j < 3; j++)
          rod(wing, 0x74223e, [-0.11, 0.16, 0.03], [-0.28 - 0.29 * j, 0.95 - 0.14 * j, 0.035], 0.063, 0.012);
      }
    }
    let head_ = head;
    if (fine) adorn({ f, p, body, head: head_, arm, weapon, armed, wings, coat, flesh });
    for (const group of [p, body, arm, ...wings]) {
      figures.add(group);
      if (fine) sculpted.add(group);
    }
    sculpt = false;
    return { root, p, body, arm, f, wings };
  }
  // What only shows up close: hands, faces, mail, straps, folds, trophies, scales and a rocky base.
  function adorn({ f, p, body, head, arm, weapon, armed, wings, coat, flesh }) {
    const ring = (geos.ring ??= new T.TorusGeometry(1, 0.26, 6, 12)),
      hoop = (parent, c, x, y, z, r, rx = 0, ry = 0) => {
        const m = mesh(parent, ring, c, x, y, z);
        m.scale.setScalar(r);
        m.rotation.set(rx, ry, 0);
        return m;
      };
    const accent = [0x2353af, 0x00614b, 0x99401a, 0x831e11, 0x451966, 0x832651, 0x444552][f],
      orc = f === 3;
    // fingers curled round a grip that runs along the y axis
    const hand = (parent, x, y, z, c, turn = 0) => {
      const q = g(parent, x, y, z);
      q.rotation.y = turn;
      for (let j = 0; j < 4; j++) {
        const v = (j - 1.5) * 0.056;
        let last = null;
        for (let k = 0; k <= 3; k++) {
          const a = -1.9 + k * 1.05,
            next = [0.092 * cos(a), v, 0.092 * sin(a)];
          if (last) rod(q, c, last, next, 0.03 - k * 0.002, 0.028 - k * 0.002);
          last = next;
        }
      }
      rod(q, c, [-0.07, 0.04, 0.085], [0.045, 0.095, 0.11], 0.038, 0.027);
      cy(q, leather, -0.1, -0.005, 0, 0.098, 0.05, 0.11, 10).rotation.z = pi / 2;
    };
    // rocks, tufts and a rune ring on the base
    for (let k = 0; k < 11; k++) {
      const a = k * 2.47 + f,
        r = 0.4 + (k % 3) * 0.045,
        s = 0.028 + (k % 4) * 0.012;
      ball(p, k % 2 ? 0x8b8c86 : 0x6d6a66, r * cos(a), 0.215 + s * 0.4, r * sin(a), s * 1.3, s * 0.8, s);
    }
    for (let k = 0; k < 9; k++) {
      const a = k * 1.93 + f * 2,
        r = 0.33 + (k % 3) * 0.07;
      for (let l = -2; l <= 2; l++)
        cy(p, l % 2 ? 0x9dbb4b : 0x5f8a32, r * cos(a) + l * 0.016, 0.255, r * sin(a), 0.001, 0.075 - Math.abs(l) * 0.012, 0.012, 4)
          .rotation.z = -0.3 * l;
    }
    for (let k = 0; k < 36; k++) {
      const a = (k * pi) / 18;
      box(p, k % 3 ? coat : gold, 0.6 * cos(a), 0.1, 0.6 * sin(a), 0.022, 0.05, 0.035).rotation.y = -a;
    }

    if (f === 5) {
      const dusk = 0x8c1f42,
        belly = 0xf0b45c;
      // scales over the back, ridge spikes and belly plates
      for (let k = 0; k < 13; k++) {
        const x = -0.52 + k * 0.078,
          s = Math.sqrt(Math.max(0, 1 - (x / 0.63) ** 2));
        for (let j = -4; j <= 4; j++) {
          const a = j * 0.3 + (k % 2) * 0.15;
          ball(body, (j + k) % 3 ? coat : dusk, x, 0.086 + 0.43 * s * cos(a), 0.334 * s * sin(a), 0.062, 0.026, 0.047).rotation.x = a;
        }
        rod(body, belly, [x, 0.086 - 0.4 * s, -0.17 * s], [x, 0.086 - 0.4 * s, 0.17 * s], 0.035, 0.035);
      }
      for (let k = 0; k < 8; k++) {
        const u = k / 8,
          x = -0.42 - u * 0.66,
          z = Math.max(0, u - 0.05) * 0.36,
          y = 0.2 - u * 0.1 + Math.max(0, u - 0.6) * 0.75;
        rod(body, belly, [x, y, z], [x - 0.05, y + 0.13 - u * 0.05, z], 0.036 - u * 0.018, 0.001);
      }
      for (let k = 0; k < 7; k++) {
        const u = k / 7;
        for (let j = -2; j <= 2; j++)
          ball(arm, (j + k) % 2 ? coat : dusk, 0.23 * u - 0.19 + 0.03 * Math.abs(j), 0.57 * u + 0.06, j * 0.09, 0.05, 0.06, 0.042);
        ball(arm, belly, 0.23 * u + 0.17 - 0.05 * u, 0.57 * u + 0.02, 0, 0.06, 0.045, 0.13 - u * 0.03);
      }
      for (const j of [-1, 1]) {
        for (let k = 0; k < 6; k++) {
          rod(arm, ivory, [0.55 + k * 0.058, 0.52, j * (0.135 - k * 0.012)], [0.555 + k * 0.058, 0.445, j * (0.13 - k * 0.012)], 0.02, 0.001);
          rod(arm, ivory, [0.58 + k * 0.05, 0.43, j * (0.12 - k * 0.012)], [0.578 + k * 0.05, 0.49, j * (0.118 - k * 0.012)], 0.015, 0.001);
        }
        rod(arm, dusk, [0.55, 0.44, j * 0.1], [0.83, 0.47, j * 0.05], 0.05, 0.028);
        ball(arm, dusk, 0.38, 0.76, j * 0.17, 0.11, 0.045, 0.07).rotation.z = -0.3;
        ball(arm, ivory, 0.486, 0.69, j * 0.212, 0.02, 0.03, 0.018);
        ball(arm, dark, 0.86, 0.6, j * 0.07, 0.024, 0.018, 0.022);
        hoop(arm, 0x5c1530, 0.86, 0.6, j * 0.075, 0.03, pi / 2);
        for (let k = 0; k < 3; k++) {
          rod(arm, belly, [0.25 - k * 0.04, 0.62 - k * 0.09, j * 0.22], [0.02 - k * 0.07, 0.68 - k * 0.1, j * 0.36], 0.035, 0.001);
          hoop(arm, 0x7a5320, 0.17 - k * 0.07, 0.86 + k * 0.08, j * (0.17 + k * 0.022), 0.04 - k * 0.006, pi / 2);
        }
        const x = j * 0.19;
        for (let k = -1; k <= 1; k++) rod(p, ivory, [x + 0.17, 0.3, j * 0.23 + k * 0.08], [x + 0.31, 0.22, j * 0.23 + k * 0.1], 0.038, 0.002);
      }
      for (const wing of wings) {
        for (let k = 0; k < 5; k++) rod(wing, dusk, [-0.27, 0.95, 0.045], [-0.34 - k * 0.19, 0.16 + Math.sin(k * 1.3) * 0.16, 0.045], 0.016, 0.004);
        rod(wing, coat, [0, 0, 0.02], [-0.27, 0.96, 0.02], 0.075, 0.048);
        rod(wing, coat, [-0.27, 0.96, 0.02], [-0.76, 1.29, 0.02], 0.048, 0.016);
        rod(wing, coat, [-0.27, 0.96, 0.02], [-1.21, 0.39, 0.02], 0.04, 0.012);
        rod(wing, ivory, [-0.27, 0.96, 0.02], [-0.16, 1.14, 0.02], 0.035, 0.001);
      }
      return;
    }

    // boots: soles, toe caps, straps and buckles
    for (const s of [-1, 1]) {
      const x = s * 0.19;
      ball(p, dark, x + 0.02, 0.225, s * 0.23, 0.26, 0.038, 0.17);
      ball(p, 0x3b2418, x + 0.17, 0.285, s * 0.23, 0.085, 0.072, 0.122);
      for (let k = 0; k < 3; k++) ball(p, gold, x + 0.215 - k * 0.012, 0.345 - k * 0.006, s * 0.23 + (k - 1) * 0.055, 0.011, 0.011, 0.011);
      cy(p, dark, x * 0.9, 0.385, s * 0.228, 0.135, 0.03, 0.14, 12);
      box(p, gold, x * 0.9 + 0.135, 0.385, s * 0.228, 0.025, 0.05, 0.055);
      cy(p, leather, x * 0.74, 0.5, s * 0.212, 0.142, 0.055, 0.134, 12);
    }
    // mail at collar and hem, belt rivets, pouches and a dagger
    for (let k = 0; k < 26; k++) {
      const a = (k * pi) / 13;
      hoop(body, k % 2 ? steel : iron, 0.205 * cos(a), 0.755 - (k % 2) * 0.022, 0.215 * sin(a), 0.034, pi / 2 - 0.5 * sin(a), a);
    }
    for (let k = 0; k < 34; k++) {
      const a = (k * pi) / 17;
      hoop(body, k % 2 ? steel : iron, 0.356 * cos(a), -0.108 - (k % 2) * 0.026, 0.356 * sin(a), 0.036, 0, -a + pi / 2);
    }
    for (let k = 0; k < 18; k++) {
      const a = (k * pi) / 9;
      ball(body, gold, 0.3 * cos(a), 0.23, 0.3 * sin(a), 0.016, 0.022, 0.016);
    }
    hoop(body, gold, 0.305, 0.23, 0, 0.07, 0, pi / 2);
    for (const [a, size] of [
      [0.85, 0.075],
      [-1.15, 0.062],
      [2.35, 0.085],
    ]) {
      const q = g(body, 0.33 * cos(a), 0.14, 0.33 * sin(a));
      q.rotation.y = -a;
      box(q, leather, 0, 0, 0, size * 0.9, size * 1.5, size * 1.6);
      box(q, 0x80401f, size * 0.12, size * 0.6, 0, size * 0.95, size * 0.55, size * 1.7);
      ball(q, gold, size * 0.62, size * 0.42, 0, 0.018, 0.018, 0.018);
    }
    rod(body, 0x3b2418, [-0.02, 0.22, 0.34], [-0.19, -0.12, 0.43], 0.045, 0.02);
    rod(body, gold, [0.0, 0.26, 0.33], [0.035, 0.36, 0.31], 0.024);
    ball(body, gold, 0.045, 0.39, 0.3, 0.035, 0.035, 0.035);
    rod(body, gold, [-0.06, 0.235, 0.31], [0.07, 0.285, 0.35], 0.018);
    // armour: a ridge down the breastplate and rows of rivets
    rod(body, f === 1 ? accent : iron, [0.35, 0.3, 0], [0.39, 0.72, 0], 0.028, 0.022);
    for (const s of [-1, 1])
      for (let k = 0; k < 5; k++) ball(body, steel, 0.25 + k * 0.025, 0.33 + k * 0.09, s * (0.16 + k * 0.022), 0.017, 0.017, 0.017);
    // cloak: folds, a golden hem and clasps
    if (f !== 4) {
      for (let k = -2; k <= 2; k++)
        rod(body, k % 2 ? accent : coat, [-0.235, 0.75, k * 0.072], [-0.66 - 0.03 * (k % 2), -0.4, k * 0.105], 0.012, 0.026);
      rod(body, gold, [-0.67, -0.425, -0.215], [-0.67, -0.425, 0.215], 0.02);
      for (const s of [-1, 1]) {
        rod(body, gold, [-0.2, 0.78, s * 0.21], [-0.66, -0.42, s * 0.215], 0.016);
        ball(body, gold, -0.17, 0.79, s * 0.23, 0.052, 0.052, 0.052);
        ball(body, coat, -0.138, 0.8, s * 0.245, 0.025, 0.025, 0.025);
      }
    }
    // hands
    const skinTone = orc ? 0x789836 : flesh;
    function off() {
      return armed ? -0.45 : 0.45;
    }
    if (armed) hand(arm, 0.45, -0.22, 0, f === 0 || f === 2 || f === 6 ? steel : skinTone);
    else hand(arm, 0.45, -0.22, 0, skinTone, pi / 2);
    hand(body, 0.35, 0.245, off(), skinTone);
    // faces
    for (const s of [-1, 1]) {
      if (f !== 4) {
        ball(head, 0xfff6e8, 0.337, 0.04, s * 0.119, 0.04, 0.052, 0.058);
        ball(head, f === 1 ? 0x2f9e6a : orc ? 0xe0a21c : 0x3f6fb5, 0.368, 0.038, s * 0.112, 0.018, 0.029, 0.029);
        ball(head, dark, 0.381, 0.038, s * 0.11, 0.01, 0.017, 0.017);
        ball(head, 0xffffff, 0.39, 0.05, s * 0.102, 0.006, 0.007, 0.007);
        rod(head, flesh, [0.335, 0.092, s * 0.06], [0.33, 0.088, s * 0.18], 0.019, 0.015);
        if (f !== 1 && f !== 3) {
          ball(head, flesh, 0.04, 0.0, s * 0.315, 0.062, 0.088, 0.042);
          ball(head, 0xd98a63, 0.045, 0.0, s * 0.345, 0.03, 0.05, 0.018);
        }
      }
    }
    if (f === 1 || f === 2 || f === 3) {
      rod(head, flesh, [0.37, 0.05, 0], [0.43, -0.05, 0], 0.028, orc ? 0.062 : f === 2 ? 0.07 : 0.038);
      for (const s of [-1, 1]) ball(head, flesh, 0.405, -0.062, s * 0.038, 0.03, 0.028, 0.034);
    }

    if (f === 0 || f === 6) {
      for (let k = 0; k < 22; k++) {
        const a = (k * pi) / 11;
        ball(head, k % 2 ? steel : iron, 0.352 * cos(a), 0.268, 0.352 * sin(a), 0.017, 0.017, 0.017);
      }
      for (let k = 0; k < 11; k++) {
        const u = k / 10;
        rod(head, k % 2 ? accent : coat, [0.06 - u * 0.36, 0.46 + 0.09 * sin(u * pi), 0], [-0.16 - u * 0.5, 0.62 - u * u * 0.42, (k % 3 - 1) * 0.07], 0.055, 0.006);
      }
      rod(head, gold, [0.39, 0.25, 0], [0.405, 0.02, 0], 0.03, 0.022);
      cy(body, steel, 0, 0.78, 0, 0.21, 0.085, 0.29, 14);
      // tabard with the lion on the chest
      box(body, coat, 0.385, 0.01, 0, 0.035, 0.42, 0.2);
      for (const s of [-1, 1]) box(body, gold, 0.4, 0.01, s * 0.098, 0.02, 0.42, 0.022);
      box(body, gold, 0.4, -0.195, 0, 0.02, 0.022, 0.21);
      box(body, gold, 0.41, 0.02, 0, 0.012, 0.1, 0.1).rotation.x = pi / 4;
      for (let k = 0; k < 14; k++) {
        const a = (k * pi) / 7;
        rod(body, 0xd68a1f, [0.405, 0.56, 0], [0.4, 0.56 + 0.145 * sin(a), 0.145 * cos(a)], 0.04, 0.008);
      }
      ball(body, gold, 0.43, 0.555, 0, 0.055, 0.092, 0.09);
      ball(body, 0xffe2a0, 0.478, 0.525, 0, 0.03, 0.036, 0.052);
      ball(body, dark, 0.505, 0.54, 0, 0.012, 0.014, 0.022);
      for (const s of [-1, 1]) {
        ball(body, dark, 0.482, 0.582, s * 0.034, 0.012, 0.012, 0.012);
        ball(body, gold, 0.43, 0.65, s * 0.064, 0.025, 0.03, 0.026);
      }
    }
    if (f === 1) {
      const hair = 0xf3e0a2;
      for (let k = -5; k <= 5; k++) {
        const a = k * 0.24;
        rod(head, hair, [-0.1 - 0.16 * cos(a), 0.17, 0.29 * sin(a)], [-0.3 - 0.12 * cos(a), -0.42 + Math.abs(k) * 0.02, 0.33 * sin(a)], 0.052, 0.012);
        ball(head, hair, 0.19 - 0.02 * Math.abs(k), 0.235 - 0.012 * k * k * 0.2, k * 0.05, 0.075, 0.046, 0.05);
      }
      for (let k = 0; k < 16; k++) {
        const a = (k * pi) / 8;
        const leaf = ball(head, k % 2 ? 0x6fbf4a : gold, 0.05 + 0.305 * cos(a), 0.23, 0.31 * sin(a), 0.052, 0.018, 0.028);
        leaf.rotation.set(0, -a, 0.55);
      }
      shard(head, 0.375, 0.215, 0, 0.055, 0x8dfbd4);
      rod(head, 0xb8563f, [0.38, -0.125, -0.045], [0.38, -0.125, 0.045], 0.016);
      // leaf crest
      for (const s of [-1, 1])
        for (let k = 0; k < 3; k++) {
          const leaf = ball(body, k % 2 ? gold : 0x6fbf4a, 0.4 - k * 0.006, 0.52 + k * 0.065, s * (0.05 + k * 0.018), 0.022, 0.072, 0.036);
          leaf.rotation.x = s * (0.7 - k * 0.15);
        }
      rod(body, gold, [0.415, 0.46, 0], [0.4, 0.7, 0], 0.016, 0.006);
      // quiver on the back and an arrow on the string
      const quiver = g(body, -0.36, 0.5, -0.17);
      quiver.rotation.x = -0.42;
      cy(quiver, leather, 0, 0, 0, 0.11, 0.66, 0.08, 10);
      for (const y of [-0.28, 0, 0.29]) cy(quiver, gold, 0, y, 0, 0.115, 0.035, 0.115, 10);
      for (let k = 0; k < 7; k++) {
        const x = 0.055 * cos(k * 2.4),
          z = 0.055 * sin(k * 2.4),
          y = 0.5 + (k % 3) * 0.05;
        rod(quiver, 0xd9b984, [x, 0.2, z], [x * 1.3, y, z * 1.3], 0.011);
        for (const s of [-1, 1]) rod(quiver, k % 2 ? ivory : 0x3fbf86, [x * 1.3, y - 0.02, z * 1.3], [x * 1.3 + s * 0.045, y - 0.11, z * 1.3], 0.016, 0.002);
      }
      rod(body, 0xd9b984, [0.06, 0.245, 0.45], [0.72, 0.245, 0.45], 0.013);
      rod(body, steel, [0.72, 0.245, 0.45], [0.83, 0.245, 0.45], 0.038, 0.001);
      for (const s of [-1, 1]) rod(body, ivory, [0.2, 0.245, 0.45], [0.07, 0.245 + s * 0.055, 0.45], 0.02, 0.002);
    }
    if (f === 2) {
      // braided beard with golden rings, a moustache and a keg on the back
      for (let j = -3; j <= 3; j++) {
        const end = 7 - Math.abs(j);
        for (let k = 0; k < end; k++)
          ball(head, k % 2 ? 0xc85a1c : 0x9b3f12, 0.36 + 0.035 * Math.sin(k * 0.5), -0.17 - k * 0.082, j * 0.082 * (1 - k * 0.04), 0.052, 0.062, 0.048).rotation.x = (k % 2 ? 0.5 : -0.5);
        hoop(head, gold, 0.36 + 0.035 * Math.sin(end * 0.5), -0.15 - end * 0.082, j * 0.082 * (1 - end * 0.04), 0.038, pi / 2);
      }
      for (const s of [-1, 1]) {
        rod(head, 0xc85a1c, [0.41, -0.09, s * 0.02], [0.38, -0.2, s * 0.22], 0.062, 0.03);
        rod(head, 0xc85a1c, [0.38, -0.2, s * 0.22], [0.33, -0.34, s * 0.3], 0.03, 0.004);
        for (let k = 0; k < 4; k++) rod(head, 0xb04a15, [0.35, 0.11, s * (0.07 + k * 0.035)], [0.37, 0.17 - k * 0.012, s * (0.14 + k * 0.045)], 0.026, 0.004);
      }
      for (let k = 0; k < 18; k++) {
        const a = (k * pi) / 9;
        ball(head, k % 3 ? steel : gold, 0.366 * cos(a), 0.14, 0.366 * sin(a), 0.02, 0.02, 0.02);
      }
      const keg = g(body, -0.44, 0.36, 0);
      keg.rotation.x = pi / 2;
      cy(keg, 0x8a5a2b, 0, 0, 0, 0.19, 0.5, 0.19, 14);
      for (const y of [-0.2, -0.08, 0.08, 0.2]) cy(keg, iron, 0, y, 0, 0.198, 0.032, 0.198, 14);
      for (const s of [-1, 1]) cy(keg, gold, 0, s * 0.255, 0, 0.055, 0.03, 0.055, 10);
      // hammer and rune on the chest
      box(body, gold, 0.415, 0.6, 0, 0.035, 0.075, 0.17);
      box(body, gold, 0.415, 0.5, 0, 0.03, 0.16, 0.042);
      shard(body, 0.445, 0.6, 0, 0.04, 0x69e6ff);
    }
    if (f === 3) {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) box(head, 0xc22c12, 0.335 - k * 0.012, -0.03 - k * 0.012, s * (0.19 + k * 0.035), 0.016, 0.11, 0.018).rotation.x = s * 0.5;
        hoop(head, gold, -0.09, 0.045, s * 0.375, 0.052);
        rod(head, ivory, [0.4, -0.16, s * 0.075], [0.43, -0.09, s * 0.082], 0.022, 0.001);
        // crossed straps with studs
        rod(body, leather, [0.31, 0.24, -s * 0.24], [0.33, 0.72, s * 0.22], 0.04);
        for (let k = 1; k < 5; k++) ball(body, steel, 0.37, 0.24 + k * 0.096, -s * 0.24 + k * s * 0.092, 0.02, 0.024, 0.024);
      }
      hoop(head, gold, 0.45, -0.09, 0, 0.042, 0, pi / 2);
      rod(head, 0x5a7a2a, [0.3, 0.2, 0.06], [0.34, -0.02, 0.2], 0.009);
      // fur over the shoulders
      for (let k = 0; k < 44; k++) {
        const a = (k * pi) / 22,
          r = 0.3 + (k % 3) * 0.035;
        rod(body, k % 3 ? 0x6b4a2c : 0x8a6a45, [r * 0.66 * cos(a), 0.79, r * 0.7 * sin(a)], [r * cos(a), 0.66 - (k % 2) * 0.05, r * 1.25 * sin(a)], 0.045, 0.004);
      }
      // trophy skull on the belt and a skull crest
      for (const [x, y, z, s] of [
        [0.34, 0.11, -0.19, 1],
        [0.415, 0.57, 0, 0.8],
      ]) {
        ball(body, ivory, x, y, z, 0.062 * s, 0.078 * s, 0.078 * s);
        box(body, ivory, x + 0.012, y - 0.075 * s, z, 0.055 * s, 0.045 * s, 0.075 * s);
        for (const k of [-1, 1]) ball(body, dark, x + 0.057 * s, y + 0.004, z + k * 0.028 * s, 0.014 * s, 0.022 * s, 0.022 * s);
      }
      for (let k = 0; k < 7; k++) rod(head, k % 2 ? dark : 0x3a2030, [-0.24, 0.55, (k - 3) * 0.03], [-0.62 - (k % 3) * 0.05, 0.28 - (k % 2) * 0.14, (k - 3) * 0.08], 0.038, 0.004);
    }
    if (f === 4) {
      const bone = 0xe8e2cc;
      // ribs, spine, a torn cloak and drifting soul fire
      for (let k = 0; k < 4; k++)
        for (const s of [-1, 1]) {
          const y = 0.62 - k * 0.085,
            w = 0.25 - k * 0.022;
          rod(body, bone, [0.39 - k * 0.022, y + 0.02, 0], [0.37 - k * 0.022, y, s * w * 0.55], 0.022, 0.02);
          rod(body, bone, [0.37 - k * 0.022, y, s * w * 0.55], [0.24 - k * 0.02, y - 0.045, s * w], 0.02, 0.008);
        }
      rod(body, bone, [0.4, 0.66, 0], [0.31, 0.3, 0], 0.028, 0.022);
      for (let k = 0; k < 9; k++) {
        const z = (k - 4) * 0.062;
        rod(body, k % 2 ? accent : 0x2c1446, [-0.23, 0.74, z * 0.8], [-0.66 - (k % 3) * 0.06, -0.26 - (k % 4) * 0.11, z * 1.5], 0.04, 0.004);
      }
      for (let k = 0; k < 8; k++) box(head, bone, 0.33 - Math.abs(k - 3.5) * 0.012, -0.215, (k - 3.5) * 0.045, 0.045, 0.055, 0.03);
      for (const s of [-1, 1]) {
        hoop(head, 0x2a1d33, 0.352, 0.04, s * 0.119, 0.078, 0, pi / 2);
        ball(head, 0xc9a7ff, 0.392, 0.042, s * 0.117, 0.014, 0.022, 0.022);
      }
      ball(head, dark, 0.385, -0.06, 0, 0.012, 0.03, 0.028);
      for (let k = 0; k < 6; k++) shard(head, 0.3 * cos(k * 1.047), 0.385, 0.3 * sin(k * 1.047), 0.044, 0xb26bff);
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9;
        shard(p, 0.52 * cos(a), 0.45 + (k % 3) * 0.32, 0.52 * sin(a), 0.042 - (k % 2) * 0.012, 0xb995ff);
      }
    }
    // the weapon: wrapped grip, fuller, runes and a jewelled pommel
    if (weapon) {
      for (let k = 0; k < 9; k++) hoop(weapon, k % 2 ? 0x3b2418 : 0x80401f, 0, -0.17 + k * 0.044, 0, 0.05, pi / 2);
      ball(weapon, gold, 0, -0.4, 0, 0.075, 0.085, 0.075);
      shard(weapon, 0, -0.4, 0.07, 0.04, coat);
      if (f === 0 || f === 4 || f === 6) {
        box(weapon, iron, 0, 0.6, 0.046, 0.022, 0.72, 0.014);
        box(weapon, iron, 0, 0.6, -0.046, 0.022, 0.72, 0.014);
        for (const s of [-1, 1]) {
          ball(weapon, gold, s * 0.235, 0.18, 0, 0.052, 0.058, 0.058);
          shard(weapon, s * 0.235, 0.18, 0.062, 0.034, coat);
        }
        shard(weapon, 0, 0.19, 0.075, 0.05, coat);
      } else if (f === 2) {
        for (const s of [-1, 1]) {
          for (let k = -1; k <= 1; k += 2) shard(weapon, k * 0.13, 0.78, s * 0.18, 0.042, 0x69e6ff);
          for (const x of [-0.29, 0.29])
            for (const y of [0.65, 0.91]) ball(weapon, steel, x, y, s * 0.15, 0.024, 0.024, 0.024);
        }
      } else if (f === 3) {
        for (let k = 0; k < 4; k++) rod(weapon, ivory, [-0.14, 0.66 + k * 0.08, 0], [-0.28, 0.69 + k * 0.085, 0], 0.028, 0.001);
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) box(weapon, 0x8c1c0e, 0.06 + k * 0.09, 0.79, s * 0.068, 0.03, 0.16 - k * 0.03, 0.008).rotation.z = 0.5;
      }
    }
    // shield rim and emblem
    if (armed && f !== 3) {
      const shield = g(body, 0.39, 0.33, -0.45);
      shield.rotation.z = -pi / 2;
      carry(shield);
      const rim = hoop(shield, gold, 0, 0.075, 0, 0.405, pi / 2);
      rim.scale.set(0.405, 0.405, 0.2);
      for (let k = 0; k < 24; k++) {
        const a = (k * pi) / 12;
        ball(shield, steel, 0.405 * cos(a), 0.11, 0.405 * sin(a), 0.017, 0.017, 0.017);
      }
      for (let k = 0; k < 8; k++) {
        const a = (k * pi) / 4;
        shard(shield, 0.2 * cos(a), 0.115, 0.2 * sin(a), 0.032, k % 2 ? gold : ivory);
      }
    }
  }
  // Bake static painted details into a single draw per assembly.
  const paint = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72 });
  const enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.43, metalness: 0.18 });
  const figures = new WeakSet(),
    sculpted = new WeakSet();
  // armour catches the light, cloth and skin stay soft, and a rim of light lifts the silhouette
  const polished = new T.MeshStandardMaterial({ vertexColors: true });
  polished.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float shine;\nvarying float vShine;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = shine;');
    shader.fragmentShader =
      'varying float vShine;\n' +
      shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.64, 0.3, vShine);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.02, 0.3, vShine);')
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (diffuseColor.rgb * 0.45 + 0.05) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);',
        );
  };
  polished.customProgramCacheKey = () => 'krone-figure';
  // grain for masonry and timber, a finer one for lacquered and forged figures
  relief.solid(paint, { freq: 1.25, bump: 0.011, rough: 0.5, tone: 0.2 });
  relief.solid(enamel, { freq: 2.2, bump: 0.006, rough: 0.34, tone: 0.16 });
  relief.solid(polished, { freq: 2.6, bump: 0.007, rough: 0.36, tone: 0.18 });
  function bake(group) {
    group.updateWorldMatrix(true, true);
    const smooth = sculpted.has(group),
      normals = [],
      shine = [],
      turn = new T.Matrix3(),
      n = new T.Vector3(),
      inverse = group.matrixWorld.clone().invert(),
      xyz = [],
      rgb = [],
      distant = [],
      remove = [],
      v = new T.Vector3();
    group.traverse((o) => {
      if (!o.isMesh || o.material.map || o.material.transparent || o.material.isMeshBasicMaterial) return;
      const m = inverse.clone().multiply(o.matrixWorld),
        pos = o.geometry.attributes.position,
        idx = o.geometry.index,
        c = o.material.color;
      if (smooth) turn.getNormalMatrix(m);
      const metal = smooth && [gold, steel, iron].includes(c.getHex()) ? 1 : 0;
      const start = xyz.length / 3,
        mirrored = m.determinant() < 0;
      for (let at = 0; at < (idx ? idx.count : pos.count); at++) {
        const i = mirrored && at % 3 ? at + (at % 3 === 1 ? 1 : -1) : at;
        v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m);
        xyz.push(v.x, v.y, v.z);
        let tint =
          group.userData.site === undefined
            ? 1
            : (0.54 + 0.46 * Math.min(1, Math.max(0, v.y * 3.2))) * (1 + 0.075 * sin(v.x * 56 + v.y * 88 + v.z * 63));
        if (figures.has(group)) {
          const normal = o.geometry.attributes.normal;
          const up = normal ? normal.getY(idx ? idx.getX(i) : i) : 0;
          tint = 0.92 + 0.22 * up + 0.045 * sin(v.x * 74 + v.y * 129 + v.z * 43);
          if (smooth) {
            // gathered shadow towards the feet, a little grain in cloth and leather
            tint = (0.8 + 0.3 * Math.min(1, Math.max(0, v.y * 0.75))) * (1 + (metal ? 0.02 : 0.05) * sin(v.x * 91 + v.y * 143) * sin(v.z * 117 + v.y * 67));
            n.fromBufferAttribute(normal, idx ? idx.getX(i) : i).applyMatrix3(turn).normalize();
            normals.push(n.x, n.y, n.z);
            shine.push(metal);
          }
        }
        const vertex = o.geometry.attributes.color;
        if (vertex) {
          const k = idx ? idx.getX(i) : i;
          rgb.push(vertex.getX(k), vertex.getY(k), vertex.getZ(k));
        } else rgb.push(c.r * tint, c.g * tint, c.b * tint);
      }
      if (group.userData.site !== undefined) {
        let size = 0;
        for (let j = start * 3; j < xyz.length; j++) size = Math.max(size, Math.abs(xyz[j] - xyz[start * 3 + (j % 3)]));
        if (size > 0.112 || (o.geometry === boxG && size > 0.094))
          for (let j = start; j < xyz.length / 3; j++) distant.push(j);
      }
      remove.push(o);
    });
    remove.forEach((o) => o.removeFromParent());
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    if (smooth) {
      geom.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      geom.setAttribute('shine', new T.Float32BufferAttribute(shine, 1));
    } else geom.computeVertexNormals();
    if (distant.length && distant.length < xyz.length * 0.332) {
      geom.setIndex(distant);
      geom.userData.low = geom.index;
      geom.setIndex(null);
    }
    // Leave animated nodes intact but prune empty baked model hierarchies.
    const prune = (node) => {
      for (let k = node.children.length - 1; k >= 0; k--) {
        const child = node.children[k];
        if (!child.isGroup) continue;
        prune(child);
        if (!child.children.length) node.remove(child);
      }
    };
    if (group.userData.site !== undefined) prune(group);
    return mesh(group, geom, smooth ? polished : figures.has(group) ? enamel : paint);
  }
  const world = g(S),
    units = [],
    hits = [],
    sparks = [],
    badges = [],
    plain = new T.MeshBasicMaterial({ color: 0xffe6a3 }),
    ice = new T.MeshBasicMaterial({ color: 0x86eeff });
  const scale = 0.783;
  world.scale.setScalar(scale);
  const xz = K.map.map((a) => [a.x * 2.52, a.z * 2.52]);
  function grain(c, wood = false) {
    let t = tex(512, (ctx) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 20500; i++) {
        ctx.globalAlpha = rand() * 0.132;
        ctx.fillStyle = rand() < 0.48 ? '#12121e' : '#ffe99f';
        let r = rand() ** 6 * 19 + 1;
        if (wood) ctx.fillRect(rand() * 512, rand() * 512, r * 6, 1);
        else {
          ctx.beginPath();
          ctx.ellipse(rand() * 512, rand() * 512, r * 0.56, r * 0.38, rand() * pi, 0, 2 * pi);
          ctx.fill();
        }
      }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(wood ? 0.44 : 0.56, wood ? 0.44 : 0.56);
    return new T.MeshStandardMaterial({ map: t });
  }
  // Continuous deformation field keeps province neighbours watertight.
  function distort(x, z) {
    const dx =
      0.18 * sin(1.81 * z + 0.57 * x) +
      0.126 * cos(2.84 * x - 2 * z) +
      0.069 * sin(7 * x + 4 * z) +
      0.032 * sin(15 * z - 9 * x);
    const dz =
      0.21 * cos(1.81 * x - 0.67 * z) +
      0.13 * sin(2.5 * z + 2.3 * x) +
      0.068 * cos(6 * z - 5 * x) +
      0.033 * sin(12 * x + 7 * z);
    const factor = 0.067 / Math.max(0.16, Math.hypot(dx, dz));
    return [x + dx * factor, z + dz * factor];
  }
  const outlines = K.map.map(({ i }) => {
    const [x, z] = xz[i],
      r = 2.52 / Math.sqrt(3),
      ring = [];
    for (let j = 0; j < 6; j++) {
      const a = (pi * j) / 3,
        b = (pi * (j + 1)) / 3;
      for (let k = 0; k < 12; k++) {
        const f = k / 12;
        ring.push(distort(x + r * ((1 - f) * cos(a) + f * cos(b)), z + r * ((1 - f) * sin(a) + f * sin(b))));
      }
    }
    return ring;
  });
  const paths = outlines.map((r) => {
    const path = new Path2D();
    for (const [x, z] of r) path.lineTo(x, z);
    path.closePath();
    return path;
  });
  const lightDevice = (navigator.deviceMemory || 8) <= 4 || innerWidth < 700;
  const side = lightDevice ? 1024 : 1792;
  // Bake terrain colour, grain and banks once. Only ownership changes repaint the top layer.
  const base = document.createElement('canvas');
  base.width = base.height = side;
  const land = base.getContext('2d');
  function coords(c) {
    c.setTransform(side / 24, 0, 0, side / 24, side / 2, side / 2);
    c.lineJoin = c.lineCap = 'round';
  }
  coords(land);
  land.fillStyle = '#637332';
  land.fillRect(-12, -12, 24, 24);
  const wash = (x, z, r, col) => {
    const a = land.createRadialGradient(x, z, 0, x, z, r);
    a.addColorStop(0, col);
    a.addColorStop(1, col.slice(0, 7) + '00');
    land.fillStyle = a;
    land.fillRect(x - r, z - r, r * 2, r * 2);
  };
  for (const a of K.map) {
    const [x, z] = xz[a.i];
    wash(
      x,
      z,
      2.65,
      {
        Wald: '#365425',
        Berg: '#746952',
        Schrein: '#b5b13a',
        Thron: '#deb966',
        Dorf: '#cca443',
        Ebene: '#aba545',
        Burg: '#b89365',
      }[a.terrain],
    );
  }
  const regions = ['#94a25c', '#388239', '#b37935', '#aa4822', '#644468', '#882116'];
  regions.forEach((v, j) => wash(...xz[37 + j * 4], 6.47, v));
  for (let i = 0; i < 2000; i++)
    wash(rand() * 24 - 12, rand() * 24 - 12, 0.12 + rand() ** 3 * 0.96, i % 2 ? '#f7cf6345' : '#130f203b');
  function stroke(c, p, w, color) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke(p);
  }
  // Trace both rivers through shared edges, from inland springs to the coast.
  // The maximum perturbation is .067 and the bank half-width is .144.
  // This leaves a protected build radius of 1.04 on every tile.
  const streams = [];
  function watershed(start, bearing) {
    const edges = new Map(),
      id = (v) => v.map((n) => Math.round(n * 1000)).join(',');
    outlines.forEach((ring) => {
      for (let j = 0; j < 72; j += 12) {
        const edge = Array.from({ length: 13 }, (_, k) => ring[(j + k) % 72]);
        const key = [id(edge[0]), id(edge[12])].sort().join('/');
        if (edges.has(key)) edges.get(key).shared = true;
        else edges.set(key, { edge, shared: false });
      }
    });
    const network = new Map();
    for (const { edge, shared } of edges.values())
      if (shared) {
        for (const path of [edge, edge.slice().reverse()]) {
          const a = id(path[0]);
          if (!network.has(a)) network.set(a, []);
          network.get(a).push(path);
        }
      }
    const distance = (v) => Math.hypot(v[0] - start[0], v[1] - start[1]);
    let at = [...network.values()].map((row) => row[0][0]).sort((a, b) => distance(a) - distance(b))[0];
    const route = [at];
    for (let n = 0; n < 20; n++) {
      const options = network.get(id(at));
      const angle = bearing + 0.38 * sin(n * 1.63);
      const score = (e) => (e[12][0] - at[0]) * cos(angle) + (e[12][1] - at[1]) * sin(angle);
      const next = options.slice().sort((a, b) => score(b) - score(a))[0];
      if (score(next) <= 0) break;
      route.push(...next.slice(1));
      at = next[12];
    }
    const path = new Path2D();
    for (const [x, z] of route) path.lineTo(x, z);
    streams.push({ path, route });
  }
  watershed([-1.6, -4.9], 2.08);
  watershed([1.7, -3.9], 1.09);
  // Lay the courtyard out to the actual edge of the province, leaving the
  // same strip free for the faction colour, rivers and shared crossings.
  function paving(i) {
    const kind = K.map[i].terrain,
      town = kind === 'Dorf',
      castle = kind === 'Burg',
      next = kind === 'Schrein';
    if (!town && !castle && !next && i !== 0) return;
    const [x, z] = xz[i],
      realm = (i - 37) / 4;
    land.save();
    land.translate(x, z);
    const lot = new Path2D();
    for (const [a, b] of outlines[i]) lot.lineTo((a - x) * 0.891, (b - z) * 0.891);
    lot.closePath();
    land.clip(lot);
    land.fillStyle = town
      ? '#735740'
      : castle
        ? ['#705a42', '#405629', '#503933', '#643723', '#413449', '#42212b'][realm]
        : next
          ? '#55614b'
          : '#37455d';
    land.fillRect(-1.4, -1.4, 2.8, 2.8);
    const cobble = town
      ? '#c29870'
      : castle
        ? ['#ac956e', '#729849', '#806457', '#985433', '#675577', '#712e29'][realm]
        : next
          ? '#8f9765'
          : '#687894';
    land.fillStyle = cobble;
    for (let j = -13; j <= 13; j++)
      for (let k = -8; k <= 8; k++) {
        land.globalAlpha = 0.54 + 0.42 * (0.5 + 0.5 * cos(k * 93 + j * 22 + i));
        land.fillRect(k * 0.177 + (j % 2) * 0.086, j * 0.105, 0.165, 0.094);
      }
    land.globalAlpha = 1;
    for (let j = 0; j < 6; j++) {
      land.save();
      land.rotate(((j + 0.5) * pi) / 3);
      land.fillStyle = town ? '#dbc29b' : castle ? '#ad8b68' : '#b8b193';
      for (let k = 0; k < 10; k++) land.fillRect(0.114 * k, -0.078, 0.104, 0.156);
      land.restore();
    }
    stroke(land, lot, 0.075, '#34251e');
    stroke(land, lot, 0.043, '#c8a265');
    land.restore();
  }
  K.map.forEach((m) => paving(m.i));
  const crossings = [];
  function paintStreams(c) {
    c.save();
    for (const { path, route } of streams) {
      for (const [w, color] of [
        [0.288, '#493318'],
        [0.261, '#e1ba67'],
        [0.211, '#124651'],
        [0.164, '#6bc5ac'],
        [0.122, '#11738a'],
        [0.067, '#12526d'],
      ])
        stroke(c, path, w, color);
      for (let j = 18; j < route.length - 6; j += 48) {
        // Use the entire edge to keep the abutments perpendicular to the banks.
        const [x, z] = route[j],
          a = route[j - 6],
          b = route[j + 6];
        crossings.push({ x, z, angle: Math.atan2(b[0] - a[0], b[1] - a[1]) });
        wash(x, z, 0.343, '#161b20b0');
      }
    }
    c.restore();
  }
  const bits = land.getImageData(0, 0, side, side),
    px = bits.data;
  for (let i = 0; i < px.length; i += 4) {
    const v = 0.82 + rand() * 0.52;
    px[i] *= v;
    px[i + 1] *= v;
    px[i + 2] *= v;
  }
  land.putImageData(bits, 0, 0);
  for (const [i, [x, z]] of xz.entries()) {
    if (K.map[i].terrain === 'Wald') continue;
    wash(x + 0.1, z - 0.47, 1.13, '#150c0bd6');
    wash(x - 0.52, z - 0.36, 0.57, '#22120b99');
    wash(x + 0.6, z - 0.31, 0.47, '#140c0a99');
  }
  for (const p of paths) stroke(land, p, 0.128, '#25160a');
  for (const p of paths) stroke(land, p, 0.059, '#b87828');
  for (const p of paths) stroke(land, p, 0.055, '#ffe089');
  paintStreams(land);
  const chart = tex(side, (c) => c.drawImage(base, 0, 0));
  chart.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
  let painted = '',
    meadow;
  // Who lies across each of a province's six sides.
  const sides = (() => {
    const key = ([x, z]) => Math.round(x * 100) + ':' + Math.round(z * 100),
      found = new Map();
    const list = outlines.map((ring, i) =>
      Array.from({ length: 6 }, (_, j) => {
        const pts = Array.from({ length: 13 }, (_, k) => ring[(j * 12 + k) % 72]),
          id = [key(pts[0]), key(pts[12])].sort().join('/');
        found.set(id, [...(found.get(id) || []), i]);
        return { pts, id };
      }),
    );
    return list.map((l, i) => l.map(({ pts, id }) => ({ pts, other: found.get(id).find((j) => j !== i) ?? -1 })));
  })();
  // the seat looking at the table; null in the lobby, where nothing is shaded
  let mine = null;
  // A political map: every house floods its land, free country stays in the shade.
  function paintMap(s, from, legal, to) {
    const key = [mine, ...s.tiles.map((t) => t.owner), from, to, ...legal].join('/');
    if (painted === key) return;
    painted = key;
    const c = chart.image.getContext('2d');
    c.resetTransform();
    c.drawImage(base, 0, 0);
    coords(c);
    const claimed = s.tiles.filter((t) => t.owner >= 0).length,
      // the shade deepens as the island fills, so the first turns stay bright
      shade = mine === null ? 0 : 0.2 + 0.3 * Math.min(1, claimed / 24),
      color = (owner) => K.colors[s.players[owner].f];
    s.tiles.forEach(({ owner }, i) => {
      c.fillStyle = owner < 0 ? 'rgba(11, 16, 32, ' + shade + ')' : color(owner) + 'a8';
      c.fill(paths[i]);
    });
    // only the outer edge of a realm is drawn, so neighbouring provinces merge into one land
    s.tiles.forEach(({ owner }, i) => {
      if (owner < 0) return;
      const edge = new Path2D();
      for (const { pts, other } of sides[i]) {
        if (other >= 0 && s.tiles[other].owner === owner) continue;
        edge.moveTo(...pts[0]);
        for (const [x, z] of pts) edge.lineTo(x, z);
      }
      c.save();
      c.clip(paths[i]);
      stroke(c, edge, 0.54, '#120c1899');
      stroke(c, edge, 0.5, owner === mine ? '#fff0ad' : '#ffffff80');
      stroke(c, edge, 0.36, color(owner));
      c.restore();
    });
    s.tiles.forEach(({ owner }, i) => {
      const active = i === from || i === to,
        open = legal.includes(i);
      if (!active && !open) return;
      const p = paths[i],
        inset = owner >= 0 ? 0.77 : 0.93,
        [x, z] = xz[i];
      c.save();
      c.clip(p);
      c.fillStyle = '#ffdb6540';
      c.fill(p);
      c.translate(x, z);
      c.scale(inset, inset);
      c.translate(-x, -z);
      stroke(c, p, 0.13, '#493318');
      stroke(c, p, 0.09, i === to ? '#ff6027' : active ? '#fffccd' : '#ffe94f');
      c.restore();
    });
    chart.needsUpdate = true;
    meadow?.claim((i) => (s.tiles[i].owner >= 0 ? color(s.tiles[i].owner) : null), shade);
  }
  // One textured surface for all land. Retain the individual polygons for picking.
  const top = [],
    uv = [],
    cliffs = [],
    cliffColor = [];
  const keyOf = ([x, z]) => Math.round(x * 1000) + ':' + Math.round(z * 1000);
  const counts = new Map();
  for (const r of outlines) for (const v of r) counts.set(keyOf(v), (counts.get(keyOf(v)) || 0) + 1);
  const rock = g(world);
  function province(i, p) {
    const [x, z] = xz[i],
      ring = outlines[i];
    const geo = new T.ShapeGeometry(new T.Shape(ring.map(([a, b]) => new T.Vector2(a - x, z - b))));
    const hit = mesh(p, geo, iron);
    hit.rotation.x = -pi / 2;
    hit.visible = false;
    hit.userData.id = i;
    hits.push(hit);
    const points = geo.attributes.position;
    for (const id of geo.index.array) {
      const u = x + points.getX(id),
        v = z - points.getY(id);
      top.push(u, 0, v);
      uv.push(0.5 + u / 24, 0.5 - v / 24);
    }
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k],
        b = ring[(k + 1) % ring.length];
      if (counts.get(keyOf(a)) > 1 && counts.get(keyOf(b)) > 1) continue;
      const [u, v] = a,
        [l, h] = b;
      cliffs.push(u, 0, v, l, 0, h, l, -0.38, h, u, 0, v, l, -0.38, h, u, -0.38, v);
      const shade = 0.3 + rand() * 0.61;
      for (const f of [1, 0.84, 0.18, 1, 0.18, 0.21])
        cliffColor.push(0.45 * shade * f, 0.34 * shade * f, 0.25 * shade * f);
      if (k % 2 === 0) ball(rock, rand() < 0.5 ? 0x448c87 : 0x9bd6cc, u, -0.325, v, 0.23, 0.033, 0.188);
      if (rand() < 0.21) ball(rock, 0x645648, u * 1.03, -0.33, v * 1.03, 0.15, 0.13 + rand() * 0.19, 0.13);
    }
  }
  function finishMap() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(top, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    mesh(world, geo, relief.ground(new T.MeshBasicMaterial({ map: chart })));
    const wall = new T.BufferGeometry();
    wall.setAttribute('position', new T.Float32BufferAttribute(cliffs, 3));
    wall.setAttribute('color', new T.Float32BufferAttribute(cliffColor, 3));
    mesh(world, wall, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }));
    bake(rock);
  }
  // Six strongholds. The apron, entry arch and steps share a footprint, while
  // the skyline, roof profile and masonry depend on the founding faction.
  function fortress(p, f) {
    const [stone, rim, roof, fire, shade] = [
      [0xf3dcab, 0xe6a348, 0x195298, 0xffcb58, 0xb4926d],
      [0xffedbe, 0xd7b652, 0x1b8c76, 0x7affda, 0xb0a379],
      [0x625451, 0xd98735, 0x343543, 0xff9f11, 0x382f32],
      [0x873f25, 0xe6ae5b, 0xb4311a, 0xff8a1b, 0x4d3021],
      [0x493b60, 0xa08cbd, 0x262039, 0xd874ff, 0x302b42],
      [0x412b38, 0xc35329, 0x741629, 0xff6611, 0x231e2b],
    ][f];
    for (let n = 0; n < 3; n++)
      cy(
        p,
        [shade, stone, rim][n],
        0,
        0.019 + 0.048 * n,
        -0.289,
        0.92 - n * 0.037,
        0.05,
        0.956 - n * 0.037,
        16,
      ).scale.z = 0.693;
    for (let n = 0; n < 8; n++) {
      box(p, n % 2 ? stone : shade, 0, 0.012 + 0.018 * n, 0.604 - 0.062 * n, 0.435, 0.032, 0.066);
      for (const j of [-1, 1]) box(p, stone, 0.239 * j, 0.032 + 0.018 * n, 0.604 - 0.062 * n, 0.046, 0.066, 0.067);
    }
    function spire(x, z, r, h, cap) {
      const q = g(p, x, 0.074, z);
      const sides = f === 2 ? 4 : 8;
      cy(q, stone, 0, h * 0.5, 0, r * 0.813, h, r, sides);
      for (let k = 0; k < 3; k++) {
        const w = r * (1.06 - k * 0.064);
        cy(q, k === 2 ? rim : shade, 0, h * [0.12, 0.52, 0.946][k], 0, w, 0.032, w * 1.03, sides);
      }
      for (let k = 0; k < 6; k++) {
        const front = g(q);
        front.rotation.y = (k * pi) / 3;
        box(front, dark, 0, h * 0.735, r * 0.81, r * 0.367, h * 0.236, 0.022);
        box(front, fire, 0, h * 0.735, r * 0.81 + 0.013, r * 0.169, h * 0.174, 0.014);
        if (f === 0 || f === 4) box(front, shade, 0, h * 0.37, r * 0.927, r * 0.147, h * 0.323, 0.021);
      }
      cy(q, shade, 0, h, 0, r * 1.168, 0.069, r * 0.94, sides);
      cy(q, rim, 0, h + 0.039, 0, r * 1.194, 0.024, r * 1.205, sides);
      if (cap) {
        for (let l = 0; l < 3; l++) {
          const y = h + 0.05 + (cap * (l + 0.5)) / 3;
          cy(q, roof, 0, y, 0, r * [0.72, 0.34, 0.026][l], cap / 3 + 0.008, r * [1.23, 0.86, 0.456][l], sides);
        }
        cy(q, rim, 0, h + cap + 0.098, 0, 0.002, 0.138, 0.022, 6);
        ball(q, fire, 0, h + cap + 0.069, 0, 0.026, 0.031, 0.026);
      } else
        for (let k = 0; k < 8; k++) {
          const a = (k * pi) / 4;
          box(q, stone, r * 0.931 * sin(a), h + 0.088, r * 0.931 * cos(a), r * 0.418, 0.078, r * 0.39).rotation.y = a;
        }
    }
    function pennant(x, y, z, length) {
      cy(p, gold, x, y, z, 0.009, 0.344, 0.014, 6);
      ball(p, gold, x, y + 0.188, z, 0.027, 0.039, 0.027);
      const q = g(p, x, y, z);
      plate(
        q,
        palette[f],
        [
          [0, 0.133],
          [length * 0.6, 0.121],
          [length, 0.074],
          [length * 0.749, 0.023],
          [length * 0.925, -0.046],
          [length * 0.44, -0.018],
          [0, -0.064],
        ],
        0,
        0.009,
      );
      box(q, gold, length * 0.307, 0.044, 0.024, 0.069, 0.069, 0.013).rotation.z = pi / 4;
    }
    // Portcullis and dressed arch stones.
    function gate(z, height) {
      const q = g(p, 0, 0.144, z);
      q.scale.set(1, height, 1);
      box(q, dark, 0, 0.119, 0, 0.282, 0.242, 0.051);
      cy(q, dark, 0, 0.237, 0, 0.14, 0.053, 0.14, 16).rotation.x = pi / 2;
      for (let n = -3; n <= 3; n++) {
        const h = 0.216 + Math.sqrt(0.017 - 0.0016 * n * n);
        box(q, f === 2 ? fire : bark, n * 0.04, h / 2, 0.033, 0.026, h, 0.018);
      }
      for (const h of [0.066, 0.186]) box(q, rim, 0, h, 0.049, 0.26, 0.022, 0.013);
      for (const j of [-1, 1]) {
        for (let k = 0; k < 4; k++)
          box(q, k % 2 ? stone : shade, 0.169 * j, 0.029 + k * 0.06, 0.024, 0.059, 0.058, 0.118);
        ball(q, gold, j * 0.031, 0.127, 0.053, 0.012, 0.014, 0.01);
      }
      for (let n = -4; n <= 4; n++) {
        const a = (n * pi) / 9;
        box(
          q,
          n ? stone : rim,
          0.169 * sin(a),
          0.237 + 0.169 * cos(a),
          0.026,
          0.055,
          n ? 0.062 : 0.092,
          0.117,
        ).rotation.z = -a;
      }
    }
    // Wing walls, outer courts, brazier pairs.
    for (const j of [-1, 1]) {
      const flank = g(p, 0.448 * j, 0.08, 0.102);
      flank.rotation.y = j * 0.335;
      if (f === 3) {
        for (let k = -3; k <= 3; k++) {
          const h = 0.26 + 0.087 * cos(k * 11);
          cy(flank, k % 2 ? stone : shade, k * 0.072, h / 2, 0, 0.036, h, 0.042, 6);
          cy(flank, ivory, k * 0.072, h + 0.065, 0, 0.001, 0.131, 0.037, 6);
        }
        box(flank, iron, 0, 0.133, 0.05, 0.516, 0.041, 0.016);
      } else {
        box(flank, stone, 0, 0.154, 0, 0.536, 0.309, 0.116);
        for (let l = 0; l < 3; l++)
          for (let k = -1; k <= 1; k++)
            box(flank, (k + l) % 2 ? stone : shade, k * 0.169, l * 0.066 + 0.101, 0.062, 0.165, 0.062, 0.018);
        box(flank, rim, 0, 0.321, 0, 0.55, 0.031, 0.147);
        for (let k = -2; k <= 2; k++) box(flank, stone, k * 0.112, 0.374, 0, 0.061, 0.084, 0.127);
      }
      const torch = g(p, j * 0.246, 0.048, 0.563);
      cy(torch, shade, 0, 0.085, 0, 0.042, 0.17, 0.061, 6);
      cy(torch, rim, 0, 0.192, 0, 0.07, 0.056, 0.037, 8);
      shard(torch, 0, 0.268, 0, 0.084, fire);
      for (let k = 0; k < 3; k++)
        shard(torch, 0.032 * sin(k * 2.1), 0.247, 0.035 * cos(k * 2.1), 0.054, k ? fire : rim);
    }
    if (f === 0) {
      // High court, guard towers and the blue pennant of the Lion League.
      box(p, stone, 0, 0.503, -0.354, 0.931, 0.758, 0.512);
      for (let k = -3; k <= 3; k++) {
        box(p, shade, k * 0.124, 0.671, -0.091, 0.066, 0.182, 0.027);
        box(p, fire, k * 0.124, 0.681, -0.071, 0.035, 0.116, 0.018);
        box(p, stone, k * 0.124, 0.934, -0.093, 0.082, 0.107, 0.116);
      }
      box(p, rim, 0, 0.858, -0.089, 0.95, 0.059, 0.136);
      for (const j of [-1, 1]) {
        spire(j * 0.677, -0.008, 0.158, 0.553, 0);
        spire(j * 0.494, -0.423, 0.187, 0.873, 0.401);
        spire(j * 0.274, 0.058, 0.119, 0.559, 0.254);
        box(p, roof, j * 0.27, 0.397, 0.179, 0.104, 0.183, 0.017);
        box(p, gold, j * 0.27, 0.398, 0.194, 0.052, 0.052, 0.008).rotation.z = pi / 4;
      }
      spire(0, -0.517, 0.261, 1.093, 0.414);
      pennant(0, 1.699, -0.517, 0.389);
      box(p, stone, 0, 0.353, 0.018, 0.39, 0.45, 0.297);
      gate(0.18, 1);
    } else if (f === 1) {
      // Living palace: a vaulted hollow tree, hanging lights and tiered canopy.
      for (let k = 0; k < 7; k++) {
        const a = (k * 2 * pi) / 7;
        const base = [0.394 * sin(a), 0.123, -0.39 + 0.309 * cos(a)],
          heart = [0.111 * sin(a + 0.7), 0.763, -0.39 + 0.094 * cos(a + 0.7)];
        const tip = [0.526 * sin(a + 1.12), 1.158 + 0.107 * sin(a * 3), -0.403 + 0.362 * cos(a + 1.12)];
        rod(p, 0x784520, base, heart, 0.115, 0.084);
        rod(p, 0x95602c, heart, tip, 0.092, 0.032);
        rod(p, rim, [heart[0], 0.728, heart[2] + 0.072], tip, 0.021, 0.011);
        for (let n = 0; n < 4; n++) {
          const v = n * 2.4 + a;
          ball(
            p,
            [0x417932, 0x6da332, 0x97be35, 0xcada45][n],
            tip[0] + 0.117 * sin(v),
            tip[1] + 0.067 * n,
            tip[2] + 0.095 * cos(v),
            0.217 - 0.019 * n,
            0.17,
            0.185,
          );
        }
        cy(p, gold, tip[0], tip[1] - 0.164, tip[2], 0.006, 0.326, 0.006, 5);
        shard(p, tip[0], tip[1] - 0.361, tip[2], 0.058, fire);
      }
      for (const j of [-1, 1]) {
        spire(0.659 * j, -0.017, 0.122, 0.521, 0.431);
        spire(0.378 * j, -0.013, 0.09, 0.643, 0.23);
        rod(p, stone, [0.371 * j, 0.601, 0], [0, 0.917, 0.056], 0.043, 0.021);
      }
      ball(p, 0x9eca42, 0, 1.527, -0.403, 0.399, 0.18, 0.295);
      ball(p, 0xbbd950, 0, 1.657, -0.403, 0.232, 0.119, 0.185);
      shard(p, 0, 0.669, -0.014, 0.197, fire);
      gate(0.133, 0.863);
    } else if (f === 2) {
      // Recessed forge, carved cliff and twin chimneys.
      for (let k = -4; k <= 4; k++) {
        const h = 1.374 - 0.159 * Math.abs(k) + 0.122 * cos(k * 9);
        const x = k * 0.172;
        cy(p, k % 2 ? stone : shade, x, h / 2, -0.402, 0.128, h, 0.213, 6);
        cy(p, k % 2 ? 0x746966 : 0x958477, x, h + 0.097, -0.402, 0.019, 0.212, 0.128, 6);
      }
      for (const j of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const x = j * (0.304 + k * 0.143),
            h = 1.02 - 0.152 * k;
          box(p, stone, x, h / 2, -0.072, 0.141, h, 0.282);
          for (let l = 0; l < 3; l++) box(p, rim, x, h - 0.064 - l * 0.142, -0.072, 0.16, 0.043, 0.309);
          box(p, fire, x, 0.323, 0.078, 0.049, 0.219, 0.029);
        }
        for (let k = 0; k < 2; k++) {
          const x = j * (0.644 + k * 0.142),
            h = 0.89 - k * 0.202;
          box(p, shade, x, h / 2, -0.081, 0.131, h, 0.145);
          box(p, iron, x, h, -0.081, 0.161, 0.081, 0.177);
          box(p, fire, x, h + 0.044, -0.081, 0.11, 0.015, 0.119);
          shard(p, x, h + 0.102, -0.081, 0.093, fire);
        }
        for (let k = 0; k < 7; k++)
          box(p, k % 2 ? 0xff6812 : fire, 0.417 * j, 0.118 - 0.016 * k, 0.151 + 0.053 * k, 0.087, 0.021, 0.066);
        rod(p, rim, [0.395 * j, 0.858, 0.074], [0, 1.159, 0.062], 0.054);
      }
      box(p, shade, 0, 0.477, -0.042, 0.53, 0.74, 0.346);
      for (const j of [-1, 1]) {
        const tool = g(p, 0, 0.864, 0.186);
        tool.rotation.z = j * 0.624;
        box(tool, gold, 0, 0, 0, 0.035, 0.454, 0.039);
        box(tool, steel, 0, 0.181, 0, 0.183, 0.093, 0.069);
      }
      for (const j of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const v = g(p, 0.309 * j, 0.276 + k * 0.118, 0.096);
          box(v, gold, 0, 0, 0, 0.014, 0.078, 0.012);
          box(v, fire, 0.018 * j, 0.017, 0, 0.012, 0.054, 0.013).rotation.z = -j * 0.818;
        }
      }
      gate(0.144, 1.28);
    } else if (f === 3) {
      // A watch camp behind a giant horned skull.
      for (let k = -6; k <= 6; k++) {
        const h = 0.63 + 0.11 * sin(k * 2.35);
        cy(p, k % 2 ? stone : shade, k * 0.104, h / 2, -0.282, 0.054, h, 0.063, 6);
        cy(p, 0xecc285, k * 0.104, h + 0.087, -0.282, 0.002, 0.182, 0.056, 6);
      }
      for (const j of [-1, 1]) {
        const q = g(p, 0.593 * j, 0.091, -0.205);
        for (const x of [-1, 1])
          for (const z of [-1, 1]) cy(q, bark, 0.103 * x, 0.356, 0.103 * z, 0.03, 0.712, 0.046, 6);
        for (const d of [-1, 1]) rod(q, stone, [0.125 * d, 0, 0.135], [-0.125 * d, 0.56, 0.135], 0.024);
        box(q, shade, 0, 0.632, 0, 0.367, 0.089, 0.369);
        for (let k = -2; k <= 2; k++) box(q, stone, k * 0.069, 0.697, 0.166, 0.064, 0.136, 0.041);
        cy(q, red, 0, 0.998, 0, 0.012, 0.417, 0.312, 4).rotation.y = pi / 4;
        cy(q, ivory, 0, 1.255, 0, 0, 0.153, 0.036, 6);
        cy(p, iron, j * 0.304, 0.393, 0.016, 0.067, 0.711, 0.098, 7);
        for (let n = 0; n < 3; n++) cy(p, rim, j * 0.304, 0.183 + n * 0.212, 0.016, 0.096, 0.041, 0.096, 7);
        rod(p, ivory, [0.198 * j, 0.778, 0.131], [0.417 * j, 0.985, 0.163], 0.091, 0.052);
        rod(p, ivory, [0.417 * j, 0.985, 0.163], [0.49 * j, 1.223, 0.139], 0.054, 0.003);
      }
      cy(p, 0x964123, 0, 0.759, -0.456, 0.227, 1.22, 0.313, 8);
      cy(p, red, 0, 1.413, -0.456, 0.008, 0.427, 0.336, 8);
      for (let k = 0; k < 8; k++) {
        const v = g(p, 0, 0, -0.456);
        v.rotation.y = (k * pi) / 4;
        box(v, shade, 0, 1.104, 0.218, 0.169, 0.184, 0.023);
        box(v, fire, 0, 1.107, 0.231, 0.086, 0.093, 0.017);
        box(v, iron, 0, 1.111, 0.245, 0.016, 0.127, 0.013);
        box(v, rim, 0, 1.202, 0.227, 0.197, 0.028, 0.067);
        box(v, shade, 0, 0.988, 0.235, 0.185, 0.036, 0.092);
      }
      pennant(0, 1.737, -0.456, 0.426);
      gate(0.07, 0.979);
      ball(p, ivory, 0, 0.756, 0.116, 0.324, 0.256, 0.17);
      for (const j of [-1, 1]) {
        const eye = ball(p, dark, j * 0.12, 0.768, 0.259, 0.081, 0.068, 0.036);
        eye.rotation.z = j * 0.399;
        ball(p, fire, j * 0.12, 0.763, 0.291, 0.029, 0.016, 0.014);
        for (let n = 0; n < 3; n++) cy(p, ivory, j * (0.035 + 0.062 * n), 0.534, 0.184, 0.034, 0.177, 0.012, 6);
      }
      cy(p, dark, 0, 0.657, 0.273, 0.002, 0.097, 0.046, 3);
    } else if (f === 4) {
      // Gothic abbey with flying buttresses and a rose window.
      box(p, stone, 0, 0.559, -0.362, 0.67, 0.871, 0.579);
      pitched(g(p, 0, 0, -0.362), 0.943, 0.744, 0.438, 0.644, roof, 0x75578e);
      spire(0, -0.538, 0.203, 1.282, 0.468);
      for (const j of [-1, 1]) {
        spire(0.689 * j, -0.086, 0.126, 0.524, 0.415);
        spire(0.39 * j, -0.026, 0.117, 0.962, 0.55);
        spire(0.586 * j, -0.502, 0.127, 0.722, 0.413);
        for (let k = 0; k < 3; k++) {
          const z = -0.179 - 0.167 * k;
          rod(p, rim, [0.327 * j, 0.803, z], [0.594 * j, 0.481, z], 0.032, 0.053);
          cy(p, shade, 0.599 * j, 0.31, z, 0.052, 0.552, 0.089, 5);
          box(p, fire, 0.339 * j, 0.586, z, 0.019, 0.241, 0.069);
        }
        rod(p, rim, [0.313 * j, 0.516, 0.046], [0, 0.697, 0.046], 0.024);
        box(p, stone, j * 0.234, 0.359, 0.003, 0.113, 0.434, 0.23);
        shard(p, j * 0.234, 0.618, 0.014, 0.135, fire);
      }
      cy(p, shade, 0, 0.918, -0.042, 0.206, 0.091, 0.206, 16).rotation.x = pi / 2;
      for (let n = 0; n < 12; n++) {
        const q = g(p, 0, 0.918, 0.016);
        q.rotation.z = (n * pi) / 6;
        ball(q, n % 2 ? 0x9d58dc : 0xf098f2, 0, 0.116, 0, 0.023, 0.067, 0.019);
      }
      ball(p, ivory, 0, 0.918, 0.026, 0.048, 0.048, 0.018);
      gate(0.054, 1.214);
    } else {
      // A basalt eyrie. The wings have a knuckled leading edge and radial spars.
      for (let k = -4; k <= 4; k++) {
        const h = 0.749 - 0.065 * Math.abs(k) + 0.122 * cos(k * 4);
        cy(p, k % 2 ? shade : stone, k * 0.168, h / 2, -0.342, 0.091, h, 0.172, 6);
        cy(p, 0xa03925, k * 0.168, h + 0.122, -0.342, 0.006, 0.254, 0.103, 6);
      }
      for (const j of [-1, 1]) {
        const wing = g(p, 0, 0, -0.296);
        wing.scale.x = j;
        wing.rotation.y = -j * 0.332;
        const fingers = [
          [0.23, 0.908],
          [0.387, 0.825],
          [0.5, 1.093],
          [0.636, 1.021],
          [0.724, 1.286],
          [0.854, 1.22],
          [0.946, 1.568],
        ];
        plate(
          wing,
          roof,
          [[0.089, 0.68], [0.253, 1.296], [0.437, 1.511], [0.946, 1.568], ...fingers.slice(0, -1).reverse()],
          0,
          0.036,
        );
        for (let k of [1, 3, 5, 6]) rod(wing, 0xd3582a, [0.437, 1.512, 0.036], [...fingers[k], 0.029], 0.023, 0.008);
        rod(wing, shade, [0.146, 0.814, 0.049], [0.437, 1.511, 0.046], 0.062, 0.026);
        rod(wing, ivory, [0.437, 1.511, 0.046], [0.496, 1.643, 0.05], 0.033, 0.002);
        spire(0.638 * j, 0, 0.132, 0.368, 0.343);
        for (let k = 0; k < 4; k++) {
          cy(p, stone, j * (0.48 - 0.057 * k), 0.252, 0.102, 0.049, 0.46, 0.085, 6);
          cy(p, 0xce3815, j * (0.48 - 0.057 * k), 0.571, 0.102, 0.002, 0.236 + 0.099 * k, 0.048, 6);
        }
        for (let k = 0; k < 8; k++)
          box(p, k % 2 ? 0xfa3b0a : fire, j * 0.401, 0.145 - 0.016 * k, 0.18 + 0.048 * k, 0.094, 0.023, 0.056);
        rod(p, ivory, [0.143 * j, 1.186, -0.014], [0.26 * j, 1.454, -0.126], 0.062, 0.005);
      }
      cy(p, shade, 0, 0.568, -0.162, 0.169, 0.996, 0.313, 8);
      ball(p, 0x942332, 0, 1.073, -0.044, 0.239, 0.226, 0.237);
      ball(p, 0xbf3928, 0, 0.989, 0.15, 0.166, 0.099, 0.149);
      for (const j of [-1, 1]) {
        ball(p, fire, 0.12 * j, 1.126, 0.132, 0.052, 0.033, 0.031).rotation.z = j * 0.339;
        ball(p, dark, 0.072 * j, 1.008, 0.278, 0.029, 0.018, 0.02);
        cy(p, ivory, 0.086 * j, 0.874, 0.215, 0.024, 0.131, 0.004, 6);
      }
      for (let k = 0; k < 5; k++) {
        cy(p, k % 2 ? rim : 0x7d2221, 0, 0.648 + 0.045 * k, -0.152, 0.192, 0.032, 0.201, 8);
      }
      gate(0.155, 1.033);
    }
  }
  function shard(p, x, y, z, h, c) {
    const m = mesh(p, new T.OctahedronGeometry(h), c, x, y, z);
    m.scale.set(0.44, 1, 0.44);
    return m;
  }
  // Every landmark is a solid miniature. Bake one selectable mesh per site and
  // instance repeated trees across provinces, retaining separate moving parts.
  const places = [],
    mills = [],
    beacons = [],
    groves = [],
    extras = [],
    sceneryHits = [];
  const life = window.realmLife(T, world, rand),
    chimneys = [];
  const extra = (i, move) => {
    const obj = g(world, xz[i][0], 0, xz[i][1]);
    extras.push({ i, obj, move });
    return obj;
  };
  // running water: pale streaks sliding down a ribbon
  const streaks = tex(64, (c) => {
    c.fillStyle = '#3aa9d0';
    c.fillRect(0, 0, 64, 64);
    for (let k = 0; k < 46; k++) {
      c.fillStyle = k % 3 ? '#bdeefa' : '#ffffff';
      c.fillRect(rand() * 62, rand() * 64, 1 + rand() * 2.5, 6 + rand() * 18);
    }
  });
  streaks.wrapS = streaks.wrapT = T.RepeatWrapping;
  const water = new T.MeshBasicMaterial({ map: streaks, side: T.DoubleSide });
  const bark = 0x613819,
    cream = 0xffe6ac,
    slate = 0x394659,
    glow = 0xffbc41;
  const pineColors = [
    [0x10372a, 0x195939, 0x28703c, 0x458637, 0x77a743],
    [0x112f33, 0x16483d, 0x226052, 0x39846a, 0x61a36b],
    [0x18321a, 0x345821, 0x4f7829, 0x6d9532, 0x9eb54a],
  ];
  function treeCrown(type) {
    const xyz = [],
      rgb = [],
      c = new T.Color();
    const tri = (a, b, d, col, k) => {
      xyz.push(...a, ...b, ...d);
      c.setHex(col).multiplyScalar(k);
      for (let j = 0; j < 3; j++) rgb.push(c.r, c.g, c.b);
    };
    const colors = pineColors[type];
    for (let j = 0; j < 5; j++) {
      const radius = 0.297 - j * 0.043,
        base = 0.112 + j * 0.149,
        phase = 0.83 * j + type;
      const ring = Array.from({ length: 16 }, (_, k) => {
        const a = phase + (pi * k) / 8,
          r = radius * (k % 2 ? 0.737 : 0.936 + rand() * 0.121);
        return [r * cos(a), base + (k % 2 ? 0.076 : 0.048 * rand()), r * sin(a)];
      });
      for (let k = 0; k < 16; k++) {
        const a = ring[k],
          b = ring[(k + 1) % 16];
        tri(b, a, [0.012 * sin(j), base + 0.342, 0], colors[j], k % 2 ? 0.76 : 1.04);
        tri(a, b, [0, base + 0.061, 0], colors[j], 0.45);
      }
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    geom.computeVertexNormals();
    const obj = new T.Group();
    mesh(obj, geom, paint);
    return geom;
  }
  const conifers = [0, 1, 2].map(treeCrown);
  const forestMat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    flatShading: true,
    roughness: 1,
  });
  const trunks = [[], [], []];
  function pine(p, x, z, h, index = 0, y = 0) {
    const i = p.userData.site;
    cy(p, bark, x, y + h * 0.175, z, h * 0.032, h * 0.35, h * 0.052, 5);
    const m = new T.Object3D();
    m.position.set(xz[i][0] + x, y, xz[i][1] + z);
    m.rotation.set((rand() - 0.5) * 0.11, rand() * 6, (rand() - 0.5) * 0.087);
    const girth = K.map[i].terrain === 'Wald' ? 0.782 : 0.793;
    m.scale.set(h * girth * (0.89 + rand() * 0.1), h, h * girth);
    m.updateMatrix();
    trunks[index].push({ i, matrix: m.matrix });
  }
  function plant() {
    trunks.forEach((list, k) => {
      const trees = new T.InstancedMesh(conifers[k], forestMat, list.length);
      trees.frustumCulled = false;
      trees.userData.ids = list.map((t) => t.i);
      list.forEach((t, j) => trees.setMatrixAt(j, t.matrix));
      world.add(trees);
      groves.push(trees);
      sceneryHits.push(trees);
    });
  }
  function oak(p, x, z, h, autumn = false) {
    const q = g(p, x, 0, z);
    q.scale.setScalar(h);
    cy(q, bark, 0, 0.32, 0, 0.043, 0.64, 0.087, 6);
    for (let j = 0; j < 6; j++) {
      let a = j * 2.4,
        r = j === 5 ? 0 : 0.221;
      const u = cos(a) * r,
        v = sin(a) * r,
        y = 0.55 + 0.066 * j;
      rod(q, bark, [0, 0.28, 0], [u, y, v], 0.04, 0.02);
      ball(
        q,
        (autumn
          ? [0x972918, 0xc24c18, 0xed7819, 0xa73712, 0xff9834, 0xffbf49]
          : [0x1c5128, 0x317126, 0x498629, 0x5a902d, 0x88aa3c, 0xb5c936])[j],
        u,
        y,
        v,
        0.267,
        0.226,
        0.261,
      );
    }
  }
  // A whole range around a small valley: ridged peaks, foothills, snow, scree, woods and a waterfall.
  // One height field with shared grid vertices keeps the saddles continuous.
  const ease01 = (v) => {
    v = Math.min(1, Math.max(0, v));
    return v * v * (3 - 2 * v);
  };
  function massif(p, i, lava) {
    const verts = [],
      colors = [],
      grid = [],
      N = 44,
      R1 = 1.03,
      phase = i * 2.37,
      flip = i % 2 ? 1 : -1;
    const rng = (a, b) => {
      const v = sin(a * 127.1 + b * 311.7 + i * 47.3) * 43758.54;
      return v - Math.floor(v);
    };
    const peaks = [
      [-0.09 + 0.17 * sin(phase), -0.5, 1.26 + 0.26 * rng(0, 1), 0.7],
      [flip * 0.52, -0.32 + 0.1 * cos(phase), 0.84 + 0.2 * rng(1, 1), 0.47],
      [-flip * 0.57, -0.2, 0.64 + 0.2 * rng(2, 1), 0.43],
      [flip * 0.18, -0.72, 0.72 + 0.14 * rng(3, 1), 0.34],
      [0.68, 0.12, 0.3 + 0.16 * rng(4, 1), 0.34],
      [-0.68, 0.14, 0.3 + 0.16 * rng(5, 1), 0.34],
    ];
    const heightAt = (x, z) => {
      let h = 0,
        heat = 0;
      for (let l = 0; l < peaks.length; l++) {
        const [a, b, size, w] = peaks[l],
          dx = x - a,
          dz = z - b,
          theta = Math.atan2(dz, dx),
          distance = Math.hypot(dx, dz * 1.1) / w;
        const ridge =
          (0.17 * cos(5 * theta + phase + l) + 0.08 * sin(11 * theta + l + phase) + 0.045 * sin(19 * theta - l)) *
          Math.min(1, distance * 2.4);
        let slope = Math.max(0, 1 - distance * (1 + ridge));
        slope = Math.pow(slope, 1.22);
        if (lava && l === 0) {
          slope = Math.min(slope, 0.56 + distance * 0.95);
          heat =
            distance < 0.2
              ? 1
              : Math.max(0, 1 - Math.abs(sin(theta * 3 + distance * 2 + phase)) / 0.3) *
                Math.max(0, 1 - distance * 0.6);
        }
        h = Math.max(h, size * slope);
      }
      // keep the valley for the garrison, the flag and the tile's rim free
      h *=
        ease01((Math.hypot(x, (z - 0.3) * 1.04) - 0.33) / 0.26) *
        ease01((Math.hypot(x - 0.68, z - 0.48) - 0.09) / 0.15) *
        Math.min(1, Math.max(0, (R1 - Math.hypot(x, z)) * 6));
      return { h, heat };
    };
    const cell = (2 * R1) / N;
    for (let n = 0; n <= N; n++) {
      const row = [];
      for (let m = 0; m <= N; m++) {
        const x = -R1 + cell * (m + 0.42 * (rng(m, n) - 0.5)),
          z = -R1 + cell * (n + 0.42 * (rng(n, m) - 0.5));
        const { h, heat } = heightAt(x, z);
        row.push({ x, y: h > 0.006 ? h * (0.95 + 0.11 * rng(n + 8, m)) + 0.022 * rng(m + 4, n) : -0.01, z, heat });
      }
      grid.push(row);
    }
    const c = new T.Color();
    function face(a, b, d, k) {
      if (Math.max(a.y, b.y, d.y) < 0) return;
      const h = (a.y + b.y + d.y) / 3,
        incline = Math.max(a.y, b.y, d.y) - Math.min(a.y, b.y, d.y),
        steep = incline > cell * 1.7;
      const snow = h + 0.11 * sin(21 * a.x + 3 * a.z) + 0.08 * cos(32 * b.x + 7 * b.z) - incline * 0.9;
      const heat = (a.heat + b.heat + d.heat) / 3;
      const color = lava
        ? heat > 0.6
          ? 0xffbe38
          : heat > 0.26
            ? 0xf04713
            : h > 0.5
              ? steep
                ? 0x3d2830
                : 0x5c3a40
              : h > 0.12
                ? steep
                  ? 0x33242a
                  : 0x4a3438
                : 0x3b2c2c
        : snow > 0.72
          ? 0xfbfdff
          : snow > 0.62
            ? 0xc6d9ee
            : h > 0.48
              ? steep
                ? 0x58627a
                : 0x8089a0
              : h > 0.27
                ? steep
                  ? 0x514f57
                  : 0x7b7a76
                : h > 0.11
                  ? steep
                    ? 0x67604e
                    : 0x6f7f44
                  : 0x567234;
      c.setHex(color).multiplyScalar(0.84 + 0.3 * k);
      for (const v of [a, b, d]) {
        verts.push(v.x, v.y, v.z);
        colors.push(c.r, c.g, c.b);
      }
    }
    for (let n = 0; n < N; n++)
      for (let m = 0; m < N; m++) {
        const a = grid[n][m],
          b = grid[n + 1][m],
          d = grid[n + 1][m + 1],
          e = grid[n][m + 1];
        if (rng(m, n) > 0.5) {
          face(a, b, e, rng(m + 4, n));
          face(e, b, d, rng(n, m + 1));
        } else {
          face(a, b, d, rng(n, m));
          face(a, d, e, rng(n + 6, m));
        }
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    mesh(p, geo, paint);

    // a fall down the front of the main peak into a pool in the valley
    const falls = !lava && i % 3 !== 0;
    const [px, pz] = peaks[0],
      end = [flip * 0.3, -0.03];
    const course = Array.from({ length: 22 }, (_, k) => {
      const u = 0.27 + (0.73 * k) / 21,
        x = px + (end[0] - px) * u + 0.045 * sin(u * 11 + phase),
        z = pz + (end[1] - pz) * u;
      return [x, heightAt(x, z).h, z];
    });
    if (falls) {
      const xyz = [],
        uv = [];
      for (let k = 0; k < course.length - 1; k++) {
        const [a, b] = [course[k], course[k + 1]],
          wa = 0.022 + k * 0.0018,
          wb = wa + 0.0018;
        const quad = [
          [a[0] - wa, a[1] + 0.035, a[2], 0, k / 4],
          [a[0] + wa, a[1] + 0.035, a[2], 1, k / 4],
          [b[0] + wb, b[1] + 0.035, b[2], 1, (k + 1) / 4],
          [b[0] - wb, b[1] + 0.035, b[2], 0, (k + 1) / 4],
        ];
        for (const j of [0, 1, 2, 0, 2, 3]) {
          const [x, y, z, u, v] = quad[j];
          xyz.push(x, y, z);
          uv.push(u, -v);
        }
      }
      const ribbon = new T.BufferGeometry();
      ribbon.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      ribbon.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      mesh(extra(i), ribbon, water);
      cy(p, 0x1f7f9e, end[0], 0.018, end[1] + 0.03, 0.13, 0.02, 0.14, 12);
      for (let k = 0; k < 7; k++)
        ball(p, 0xeefcff, end[0] + 0.07 * cos(k * 2.3), 0.038, end[1] + 0.05 * sin(k * 2.9), 0.034, 0.026, 0.032);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * pi * 2;
        ball(p, 0x8b8c86, end[0] + 0.155 * cos(a), 0.035, end[1] + 0.03 + 0.145 * sin(a), 0.043, 0.04, 0.045);
      }
    }
    // boulders and pinewoods on the lower slopes
    let rocks = 0,
      woods = 0;
    for (let k = 0; k < 260 && (rocks < 14 || woods < 22); k++) {
      const a = rng(k, 3) * pi * 2,
        r = 0.3 + 0.68 * rng(3, k),
        x = cos(a) * r,
        z = sin(a) * r,
        { h } = heightAt(x, z);
      if (Math.hypot(x - 0.68, z - 0.48) < 0.16 || Math.hypot(x, z - 0.3) < 0.36) continue;
      if (falls && course.some((v) => Math.hypot(v[0] - x, v[2] - z) < 0.11)) continue;
      if (!lava && h < 0.3 && woods < 22 && Math.hypot(x, z) < 0.96) {
        pine(p, x, z, 0.2 + 0.2 * rng(k, 9), k % 2, Math.max(0, h - 0.02));
        woods++;
      } else if (h < 0.22 && rocks < 14) {
        const size = 0.035 + 0.055 * rng(9, k);
        ball(p, lava ? 0x3a2a30 : k % 3 ? 0x747a7c : 0x969a94, x, h + size * 0.5, z, size, size * 0.85, size * 1.1);
        rocks++;
      }
    }
    if (lava) {
      const [a, b, size] = peaks[0];
      const top = extra(i);
      const puff = new T.IcosahedronGeometry(1, 0);
      const puffs = Array.from({ length: 6 }, (_, k) =>
        mesh(top, puff, new T.MeshBasicMaterial({ color: 0x8d7f86, transparent: true, depthWrite: false })),
      );
      const crater = mesh(top, new T.CircleGeometry(0.12, 10), new T.MeshBasicMaterial({ color: 0xffd35a }), a, heightAt(a, b).h + 0.03, b);
      crater.rotation.x = -pi / 2;
      extras[extras.length - 1].move = (t) =>
        puffs.forEach((m, k) => {
          const u = (t * 0.17 + k / 6) % 1;
          m.position.set(a + 0.22 * u * u + 0.03 * sin(t + k * 2), size * 0.62 + u * 0.9, b - 0.05 * u);
          m.scale.setScalar(0.05 + 0.15 * u);
          m.material.opacity = 0.7 * (1 - u) * Math.min(1, u * 5);
        });
    }
  }
  function cottage(p, x, z, rotation, size, style) {
    const q = g(p, x, 0, z);
    q.rotation.y = rotation;
    q.scale.setScalar(size);
    const roof = [0xb2391c, 0x285177, 0xb87229][style],
      trim = [0xe76726, 0x507896, 0xe9b341][style];
    box(q, 0x756257, 0, 0.055, 0, 0.45, 0.11, 0.41);
    box(q, cream, 0, 0.254, 0, 0.423, 0.318, 0.39);
    plate(
      q,
      cream,
      [
        [-0.196, 0.397],
        [0, 0.618],
        [0.196, 0.397],
      ],
      0,
      0.377,
    );
    for (const j of [-1, 1]) {
      const side = g(q, j * 0.135, 0.516, 0);
      side.rotation.z = -j * 0.819;
      box(side, roof, 0, 0, 0, 0.402, 0.055, 0.527);
      for (let k = -1; k <= 1; k++) box(side, trim, k * 0.117, 0.031, 0, 0.018, 0.012, 0.531);
      for (let k of [-1, 1]) {
        box(q, bark, 0.201 * j, 0.262, 0.19 * k, 0.041, 0.356, 0.046);
        box(q, bark, 0.125 * j, 0.301, 0.197 * k, 0.086, 0.117, 0.024);
        box(q, glow, 0.125 * j, 0.3, 0.214 * k, 0.052, 0.079, 0.014);
        box(q, bark, 0.214 * j, 0.277, 0.076 * k, 0.018, 0.125, 0.095);
        box(q, glow, 0.227 * j, 0.28, 0.076 * k, 0.013, 0.087, 0.059);
      }
      box(q, bark, 0, 0.403, j * 0.202, 0.451, 0.04, 0.031);
      box(q, bark, 0, 0.502, j * 0.197, 0.036, 0.189, 0.03);
      box(q, bark, j * 0.21, 0.398, 0, 0.032, 0.04, 0.42);
    }
    box(q, bark, 0, 0.168, 0.206, 0.11, 0.202, 0.024);
    box(q, 0xab8063, 0, 0.076, 0.246, 0.156, 0.047, 0.08);
    box(q, roof, 0, 0.67, 0, 0.066, 0.059, 0.553);
    box(q, 0x79584a, -0.161, 0.566, -0.094, 0.069, 0.256, 0.078);
    box(q, slate, -0.161, 0.707, -0.094, 0.09, 0.04, 0.094);
    chimneys.push(add(q, new T.Object3D(), -0.161, 0.74, -0.094));
  }
  function tower(p, x, z, h, color, stone = 0xbda288) {
    const q = g(p, x, 0, z);
    cy(q, stone, 0, h * 0.5, 0, 0.174, h, 0.218, 8);
    cy(q, slate, 0, h * 0.09, 0, 0.222, 0.12, 0.233, 8);
    for (let j = 0; j < 6; j++) {
      let v = g(q);
      v.rotation.y = (j * pi) / 3;
      box(v, dark, 0, h * 0.737, 0.178, 0.058, 0.134, 0.034);
      box(v, glow, 0, h * 0.742, 0.199, 0.029, 0.098, 0.012);
    }
    cy(q, slate, 0, h, 0, 0.235, 0.086, 0.193, 8);
    cy(q, gold, 0, h + 0.062, 0, 0.242, 0.029, 0.242, 8);
    cy(q, color, 0, h + 0.211, 0, 0.021, 0.263, 0.236, 8);
    cy(q, gold, 0, h + 0.373, 0, 0.001, 0.111, 0.036, 6);
  }
  function windmill(p, i, x, z) {
    const q = g(p, x, 0, z);
    cy(q, ivory, 0, 0.353, 0, 0.174, 0.706, 0.279, 10);
    for (let k = 0; k < 3; k++) cy(q, bark, 0, 0.112 + 0.224 * k, 0, 0.271 - k * 0.033, 0.035, 0.275 - k * 0.033, 10);
    cy(q, 0xab3b20, 0, 0.82, 0, 0.016, 0.274, 0.251, 10);
    box(q, bark, 0, 0.144, 0.247, 0.131, 0.224, 0.037);
    const spindle = cy(q, bark, 0, 0.674, 0.229, 0.04, 0.235, 0.04, 8);
    spindle.rotation.x = pi / 2;
    for (let j = 0; j < 8; j++) {
      const v = g(q);
      v.rotation.y = (j * pi) / 4;
      box(v, bark, 0, 0.433, 0.219, 0.069, 0.102, 0.023);
      box(v, glow, 0, 0.432, 0.232, 0.036, 0.068, 0.011);
    }
    const axle = g(world, xz[i][0] + x, 0.674, xz[i][1] + z + 0.32);
    axle.scale.setScalar(0.81);
    for (let j = 0; j < 4; j++) {
      const v = g(axle);
      v.rotation.z = (j * pi) / 2;
      box(v, bark, 0, 0.291, 0, 0.023, 0.569, 0.032);
      box(v, ivory, 0.062, 0.371, 0, 0.108, 0.381, 0.017);
      for (let k = 0; k < 5; k++) box(v, bark, 0.063, 0.193 + 0.09 * k, 0.012, 0.125, 0.013, 0.014);
    }
    ball(axle, gold, 0, 0, 0.025, 0.073, 0.071, 0.061);
    bake(axle);
    mills.push({ i, axle, speed: 0.31 });
  }
  // A continuous pitched roof, with a timber ridge and contrasting eaves.
  function pitched(q, y, width, rise, depth, roof, trim) {
    const length = Math.hypot(width / 2, rise);
    for (const j of [-1, 1]) {
      const half = g(q, (j * width) / 4, y + rise / 2, 0);
      half.rotation.z = -j * Math.atan2(rise, width / 2);
      box(half, roof, 0, 0, 0, length, 0.019, depth);
      for (const row of [-1, 1]) box(half, trim, length * row * 0.207, 0.011, 0, 0.009, 0.006, depth);
      for (const edge of [-1, 1]) box(half, bark, 0, -0.006, edge * depth * 0.5, length, 0.026, 0.011);
    }
    box(q, trim, 0, y + rise, 0, 0.026, 0.026, depth + 0.025);
  }
  function townhouse(p, x, z, a, style, id, h) {
    const q = g(p, x, 0.041, z);
    q.rotation.y = a;
    const roof = [0x96361e, 0x245773, 0x863321, 0x303e55, 0xad5723, 0x267171][style];
    const trim = [0xcc6036, 0x4c8799, 0xc96a32, 0x5f7893, 0xe29b49, 0x53a693][style];
    const plaster = [0xffe6b5, 0xe9a960, 0xffd5ab, 0xe2d6c1][id % 4];
    box(q, 0x776451, 0, 0.05, 0, 0.215, 0.1, 0.243);
    box(q, plaster, 0, h / 2 + 0.033, 0, 0.21, h - 0.048, 0.235);
    for (const j of [-1, 1]) {
      box(q, bark, j * 0.099, h / 2, 0, 0.017, h, 0.241);
      box(q, bark, 0, h * 0.53, j * 0.12, 0.224, 0.017, 0.011);
      for (const y of [0.29, 0.762]) {
        box(q, bark, j * 0.107, y * h, 0, 0.012, 0.06, 0.044);
        box(q, glow, j * 0.114, y * h, 0, 0.005, 0.046, 0.026);
      }
      for (const u of [-1, 1]) {
        box(q, bark, u * 0.049, 0.76 * h, j * 0.12, 0.045, 0.072, 0.014);
        box(q, glow, u * 0.049, 0.76 * h, j * 0.129, 0.026, 0.048, 0.009);
        box(q, bark, u * 0.049, 0.76 * h, j * 0.135, 0.031, 0.006, 0.003);
      }
    }
    box(q, bark, 0, 0.053, 0.124, 0.058, 0.108, 0.014);
    box(q, 0xa09279, 0, 0.013, 0.141, 0.082, 0.026, 0.024);
    box(q, plaster, 0, h + 0.029, 0, 0.118, 0.118, 0.21).rotation.z = pi / 4;
    box(q, bark, 0, h, 0.119, 0.218, 0.019, 0.016);
    box(q, bark, 0, h + 0.051, 0.112, 0.017, 0.101, 0.017);
    pitched(q, h - 0.018, 0.259, 0.148, 0.286, roof, trim);
    box(q, 0x736359, 0.068, h + 0.079, -0.062, 0.037, 0.172, 0.042);
    box(q, 0x44332f, 0.068, h + 0.168, -0.062, 0.049, 0.026, 0.049);
    chimneys.push(add(q, new T.Object3D(), 0.068, h + 0.19, -0.062));
    if (id % 3 === 0) {
      box(q, bark, 0, h * 0.628, 0.153, 0.187, 0.016, 0.07);
      box(q, 0x507635, 0, h * 0.66, 0.18, 0.176, 0.025, 0.02);
      for (let k = -2; k <= 2; k++)
        box(q, k % 2 ? 0xe43827 : 0xffc241, k * 0.034, h * 0.695, 0.183, 0.021, 0.022, 0.021);
    }
  }
  function town(p, i, style) {
    const district = (i - 20) / 3,
      slateRoof = [0x9e341c, 0x205477, 0x397d78, 0x664465, 0x974027, 0x305068][district];
    cy(p, 0xb29978, 0, 0.019, 0, 0.532, 0.04, 0.573, 18);
    for (let k = 0; k < 12; k++) {
      const a = (k * pi) / 6;
      box(p, 0x927157, 0.771 * sin(a), 0.018 + k * 0.00012, 0.771 * cos(a), 0.396, 0.038, 0.461).rotation.y = a;
    }
    // Three intersecting lanes of staggered pale stone setts.
    for (let n = 0; n < 3; n++) {
      const road = g(p, 0, 0.045 + n * 0.003, 0);
      road.rotation.y = (n * pi) / 3;
      for (let k = -7; k <= 7; k++)
        for (let j of [-1, 1])
          box(
            road,
            [0xe7d2ab, 0xc9ae89, 0xe1c297][(k + j + 12) % 3],
            j * 0.048,
            0,
            k * 0.128 + j * 0.022,
            0.091,
            0.008,
            0.121,
          );
    }
    for (let k = 0; k < 24; k++) {
      const a = (k * pi) / 12;
      box(p, k % 2 ? 0xa38a68 : 0xccaf89, 0.403 * sin(a), 0.053, 0.403 * cos(a), 0.099, 0.015, 0.066).rotation.y = a;
    }
    // Radial streets meet the market. Leave an open approach at the south gate.
    for (const j of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const a = j * (0.66 + k * 0.425 + 0.022 * sin(i + k));
        const r = 0.804 + 0.012 * cos(k * 8 + i);
        const id = k + district + (j > 0 ? 4 : 0);
        townhouse(
          p,
          r * sin(a),
          -r * cos(a),
          -a,
          (id % 3 === 1 ? district + 1 : district) % 6,
          id,
          0.219 + 0.156 * (0.5 + 0.5 * cos(k * 4 + j + i)),
        );
      }
      const awning = g(p, 0.443 * j, 0.048, -0.089);
      awning.rotation.y = -j * 1.12;
      for (let k of [-1, 1]) cy(awning, bark, k * 0.105, 0.101, 0.048, 0.009, 0.207, 0.01, 5);
      for (let k = -2; k <= 2; k++) {
        const textile = k % 2 ? ivory : j > 0 ? 0xac2922 : 0x266889;
        box(awning, textile, k * 0.05, 0.205, 0, 0.05, 0.016, 0.17).rotation.x = 0.26;
        box(awning, textile, k * 0.05, 0.168, 0.081, 0.05, 0.037, 0.011);
      }
      box(awning, bark, 0, 0.041, 0.013, 0.228, 0.082, 0.093);
      for (let k = -2; k <= 2; k++)
        ball(awning, k % 2 ? 0x9da739 : 0xf07117, k * 0.041, 0.091, 0.021, 0.023, 0.02, 0.023);
      const sapling = g(p, 0.555 * j, 0.05, 0.323);
      cy(sapling, bark, 0, 0.078, 0, 0.014, 0.154, 0.021, 5);
      for (let k = -1; k <= 1; k++)
        ball(sapling, k ? 0x719833 : 0x9ab136, 0.042 * k, 0.199 - 0.042 * Math.abs(k), 0.019 * k, 0.073, 0.092, 0.084);
    }
    const hall = g(p, 0, 0.042, -0.612);
    box(hall, 0x937961, 0, 0.077, 0, 0.52, 0.154, 0.458);
    box(hall, cream, 0, 0.262, 0, 0.481, 0.236, 0.412);
    for (let j of [-1, 1]) {
      for (let k = -2; k <= 2; k++) {
        box(hall, bark, k * 0.094, 0.252, j * 0.208, 0.017, 0.246, 0.021);
        if (k !== 0) {
          box(hall, slate, k * 0.094, 0.219, j * 0.22, 0.061, 0.118, 0.015);
          box(hall, glow, k * 0.094, 0.221, j * 0.23, 0.036, 0.096, 0.008);
        }
      }
      box(hall, bark, 0, 0.349, j * 0.212, 0.514, 0.025, 0.033);
    }
    box(hall, bark, 0, 0.073, 0.238, 0.098, 0.146, 0.039);
    const roof = g(hall);
    roof.rotation.y = pi / 2;
    pitched(roof, 0.37, 0.481, 0.179, 0.583, slateRoof, 0xda9a59);
    for (const j of [-1, 1]) box(hall, cream, 0.229 * j, 0.379, 0, 0.019, 0.236, 0.236).rotation.x = pi / 4;
    const belfry = g(hall, district % 2 ? 0.103 : -0.103, 0, 0.02);
    box(belfry, 0xe6ca96, 0, 0.569, 0, 0.202, 0.355, 0.195);
    for (let k = 0; k < 4; k++) {
      const face = g(belfry);
      face.rotation.y = (k * pi) / 2;
      box(face, bark, 0, 0.702, 0.1, 0.212, 0.025, 0.017);
      cy(face, 0x483225, 0, 0.609, 0.106, 0.075, 0.016, 0.075, 14).rotation.x = pi / 2;
      cy(face, ivory, 0, 0.609, 0.117, 0.06, 0.009, 0.06, 14).rotation.x = pi / 2;
      box(face, bark, 0.014, 0.624, 0.124, 0.011, 0.051, 0.007).rotation.z = -0.736;
      box(face, bark, -0.014, 0.612, 0.125, 0.033, 0.01, 0.006);
    }
    cy(belfry, gold, 0, 0.753, 0, 0.173, 0.035, 0.173, 4).rotation.y = pi / 4;
    if (style === 0) {
      cy(belfry, slateRoof, 0, 0.842, 0, 0.072, 0.15, 0.169, 8);
      for (let k = 0; k < 6; k++)
        cy(belfry, bark, 0.059 * cos((k * pi) / 3), 0.95, 0.059 * sin((k * pi) / 3), 0.011, 0.102, 0.011, 5);
      cy(belfry, gold, 0, 1.052, 0, 0.003, 0.12, 0.099, 8);
    } else if (style === 1) {
      cy(belfry, slateRoof, 0, 0.923, 0, 0.014, 0.32, 0.172, 4).rotation.y = pi / 4;
      for (const j of [-1, 1]) cy(hall, slateRoof, 0.219 * j, 0.579, -0.157, 0.006, 0.254, 0.082, 6);
    } else {
      ball(belfry, slateRoof, 0, 0.827, 0, 0.148, 0.143, 0.148);
      cy(belfry, gold, 0, 0.99, 0, 0.007, 0.12, 0.049, 7);
    }
    ball(belfry, gold, 0, 1.081, 0, 0.025, 0.041, 0.025);
    // Pack the outer corners with street furniture, leaving the gate accessible.
    for (const j of [-1, 1]) {
      const lamp = g(p, j * 0.311, 0.04, 0.62);
      cy(lamp, slate, 0, 0.112, 0, 0.011, 0.233, 0.017, 5);
      cy(lamp, bark, 0, 0.032, 0, 0.034, 0.064, 0.043, 6);
      cy(lamp, glow, 0, 0.249, 0, 0.031, 0.064, 0.021, 5);
      cy(lamp, slate, 0, 0.308, 0, 0.005, 0.056, 0.046, 5);
      box(lamp, gold, 0, 0.189, 0, 0.094, 0.013, 0.017);
      const store = g(p, j * 0.449, 0.043, 0.57);
      store.rotation.y = -j * 0.642;
      for (let k = 0; k < 3; k++) {
        const u = (k - 1) * 0.067,
          h = 0.076 + k * 0.014;
        cy(store, bark, u, h / 2, 0.016, 0.029, h, 0.032, 8);
        for (const y of [0.24, 0.76]) cy(store, iron, u, h * y, 0.016, 0.033, 0.009, 0.034, 8);
      }
      for (let k = 0; k < 5; k++) {
        const a = 0.38 + k * 0.116;
        const x = 0.869 * j * sin(a),
          z = 0.869 * cos(a);
        ball(p, k % 2 ? 0x75943a : 0x51673a, x, 0.077, z, 0.068, 0.074, 0.061);
        ball(p, k % 2 ? 0xf9aa42 : 0xe0502d, x, 0.14, z, 0.021, 0.022, 0.021);
      }
    }
    // Reflecting well between the two merchant stalls.
    for (let k = 0; k < 12; k++) {
      const a = (k * pi) / 6;
      box(
        p,
        k % 2 ? 0xc1ac8e : 0xd9c298,
        0.105 * cos(a),
        0.084,
        -0.174 + 0.105 * sin(a),
        0.04,
        0.074,
        0.054,
      ).rotation.y = -a;
    }
    for (const [from, to] of [
      [[0, 0.46, -0.4], [-0.68, 0.37, 0.12]],
      [[0, 0.46, -0.4], [0.68, 0.37, 0.12]],
      [[-0.68, 0.37, 0.12], [-0.31, 0.3, 0.62]],
      [[0.68, 0.37, 0.12], [0.31, 0.3, 0.62]],
    ]) {
      const on = (u) => from.map((v, k) => v + (to[k] - v) * u - (k === 1 ? 0.075 * sin(pi * u) : 0));
      const turn = Math.atan2(from[2] - to[2], to[0] - from[0]);
      for (let k = 0; k < 9; k++) {
        rod(p, bark, on(k / 9), on((k + 1) / 9), 0.0035);
        const flag = g(p, ...on((k + 0.5) / 9));
        flag.rotation.y = turn;
        plate(flag, [0xe0402f, 0xf4c32f, 0x2f86c9, 0x5da63c][k % 4], [[-0.024, 0], [0.024, 0], [0, -0.055]], 0, 0.006);
      }
    }
    cy(p, 0x329898, 0, 0.105, -0.174, 0.092, 0.012, 0.092, 12);
    cy(p, 0xbda381, 0, 0.153, -0.174, 0.014, 0.108, 0.03, 8);
    cy(p, 0xd1ae62, 0, 0.209, -0.174, 0.059, 0.02, 0.021, 8);
  }
  function parapet(p) {
    for (let j = -3; j <= 3; j++) {
      const a = j * 0.255,
        v = g(p, 0.977 * sin(a), 0, 0.977 * cos(a));
      v.rotation.y = a;
      for (const k of [-1, 1]) {
        cy(v, bark, k * 0.058, 0.163, 0, 0.051, 0.326, 0.065, 6);
        cy(v, 0xe9bd81, k * 0.058, 0.37, 0, 0.002, 0.091, 0.053, 6);
      }
      box(v, iron, 0, 0.23, 0.056, 0.235, 0.064, 0.039);
    }
  }
  function cityRamparts(p) {
    for (let n = 0; n < 6; n++) {
      const a = (n * pi) / 3;
      const towerGroup = g(p, 1.116 * cos(a), 0, 1.116 * sin(a));
      cy(towerGroup, 0x96775d, 0, 0.215, 0, 0.14, 0.437, 0.151, 8);
      cy(towerGroup, ivory, 0, 0.439, 0, 0.157, 0.046, 0.16, 8);
      cy(towerGroup, 0x36587c, 0, 0.589, 0, 0.011, 0.274, 0.17, 8);
      shard(towerGroup, 0, 0.736, 0, 0.059, gold);
      const mid = a + pi / 6;
      for (let j = -3; j <= 3; j++) {
        if (n === 1 && Math.abs(j) < 2) continue;
        const v = g(p, 1.016 * cos(mid) - j * 0.149 * sin(mid), 0, 1.016 * sin(mid) + j * 0.149 * cos(mid));
        v.rotation.y = pi / 2 - mid;
        box(v, 0xa78364, 0, 0.11, 0, 0.15, 0.221, 0.067);
        box(v, 0xe3c9a0, 0, 0.234, 0, 0.151, 0.031, 0.083);
        box(v, 0xd4b997, 0, 0.279, 0, 0.082, 0.069, 0.083);
        box(v, dark, 0, 0.158, 0.036, 0.023, 0.079, 0.011);
      }
    }
    for (const j of [-1, 1]) {
      const q = g(p, j * 0.26, 0, 0.942);
      q.scale.set(0.628, 0.841, 0.628);
      tower(q, 0, 0, 0.441, 0x365578);
      box(q, 0x365578, 0, 0.221, 0.216, 0.142, 0.222, 0.024);
      box(q, gold, 0, 0.231, 0.237, 0.066, 0.066, 0.015).rotation.z = pi / 4;
    }
    voussoirs(p, 0, 0.178, 0.96, 0.175, 0.101, 0xd7b589, gold, 0, pi, 9);
  }
  // Orient the whole clearing, including its garrison and fort, to the grove.
  function forestAngle(i) {
    return i * 2.39996323 + pi / 2;
  }
  function fromCamp(i, x, z) {
    const a = forestAngle(i);
    return [x * cos(a) - z * sin(a), x * sin(a) + z * cos(a)];
  }
  function deer(p, x, z, a) {
    const q = g(p, x, 0, z);
    q.rotation.y = a;
    const hide = 0xb0713c;
    ball(q, hide, 0, 0.13, 0, 0.052, 0.05, 0.095);
    ball(q, ivory, 0, 0.13, -0.09, 0.026, 0.03, 0.018);
    for (const u of [-1, 1])
      for (const v of [-1, 1]) rod(q, 0x6d4428, [u * 0.028, 0.11, v * 0.055], [u * 0.032, 0, v * 0.062], 0.012, 0.007);
    rod(q, hide, [0, 0.145, 0.065], [0, 0.23, 0.105], 0.025, 0.018);
    ball(q, hide, 0, 0.245, 0.125, 0.028, 0.028, 0.045);
    ball(q, dark, 0, 0.243, 0.17, 0.01, 0.01, 0.01);
    for (const u of [-1, 1]) {
      ball(q, hide, u * 0.032, 0.272, 0.105, 0.012, 0.024, 0.008);
      rod(q, ivory, [u * 0.012, 0.27, 0.115], [u * 0.055, 0.34, 0.09], 0.006, 0.004);
      rod(q, ivory, [u * 0.034, 0.305, 0.103], [u * 0.04, 0.345, 0.125], 0.004, 0.002);
      rod(q, ivory, [u * 0.046, 0.326, 0.096], [u * 0.085, 0.35, 0.1], 0.004, 0.002);
    }
  }
  function toadstools(p, x, z, roll) {
    for (let k = 0; k < 3; k++) {
      const u = x + (roll() - 0.5) * 0.09,
        v = z + (roll() - 0.5) * 0.09,
        h = 0.035 + roll() * 0.035;
      cy(p, ivory, u, h / 2, v, 0.009, h, 0.012, 6);
      cy(p, 0xc4341b, u, h + 0.012, v, 0.006, 0.028, 0.033, 8);
      ball(p, ivory, u + 0.012, h + 0.022, v + 0.008, 0.006, 0.005, 0.006);
    }
  }
  // A dense wood with a clearing for the garrison: tall firs at the back, thicket, deadwood and game.
  function woodland(p, i) {
    let seed = (i + 11) * 27917;
    function roll() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const trees = [];
    const free = (x, z, r, tight = 0.55) => {
      if (Math.hypot(x, z) + r * 0.6 > 1.02) return false;
      const a = forestAngle(i),
        u = x * cos(a) + z * sin(a),
        v = z * cos(a) - x * sin(a);
      if (Math.hypot(u - 0.68, v - 0.48) < r + 0.09) return false;
      if (Math.hypot(u, v - 0.245) < 0.36 + r || Math.hypot(u, v - 0.594) < 0.2 + r) return false;
      if (v > 0.44 && Math.abs(u) < 0.79 && Math.hypot(u, v) > 0.877 - r) return false;
      return trees.every((t) => Math.hypot(x - t.x, z - t.z) > (t.r + r) * tight);
    };
    const spot = (r, tight) => {
      for (let attempt = 0; attempt < 70; attempt++) {
        const a = roll() * 2 * pi,
          d = Math.sqrt(0.03 + 0.97 * roll()),
          x = d * cos(a),
          z = d * sin(a);
        if (free(x, z, r, tight)) return [x, z];
      }
      return null;
    };
    const [cx, cz] = xz[i];
    wash(cx, cz, 1.5, '#1f3d1aa0');
    const kind = (i * 7) % 3;
    for (let k = 0; k < 48; k++) {
      const r = k < 9 ? 0.135 + 0.075 * roll() : 0.062 + 0.062 * roll();
      const at = spot(r);
      if (!at) continue;
      const [x, z] = at;
      trees.push({ x, z, r });
      wash(cx + x + 0.02, cz + z + 0.02, r * 1.7, '#0b160990');
      const leafy = roll() < (i % 4 === 0 ? 0.3 : 0.07);
      if (leafy) oak(p, x, z, r * 2.1, i % 3 === 0);
      else pine(p, x, z, r * 4.35, roll() < 0.75 ? kind : (kind + 1) % 3);
    }
    // thicket between the trunks
    for (let k = 0; k < 70; k++) {
      const at = spot(0.04, 0.45);
      if (!at) continue;
      const [x, z] = at;
      if (k % 5) ball(p, [0x4f7a2a, 0x356927, 0x8a9c38, 0x2e5a2c][k % 4], x, 0.04, z, 0.055, 0.04 + roll() * 0.055, 0.055);
      else {
        for (let l = -2; l <= 2; l++)
          cy(p, l % 2 ? 0x9dbb4b : 0x6f9a37, x + l * 0.016, 0.046, z, 0.001, 0.07 + 0.035 * roll(), 0.012, 4).rotation.z =
            -0.34 * l;
        if (k % 3 === 0) ball(p, k % 2 ? 0xe6541a : 0xf4d24a, x, 0.095, z + 0.012, 0.02, 0.016, 0.02);
      }
    }
    for (let k = 0; k < 3; k++) {
      const at = spot(0.07, 1);
      if (!at) continue;
      const [x, z] = at;
      trees.push({ x, z, r: 0.07 });
      if (k === 0) {
        const a = roll() * pi,
          u = cos(a) * 0.1,
          v = sin(a) * 0.1;
        rod(p, 0x6d4320, [x - u, 0.04, z - v], [x + u, 0.042, z + v], 0.034);
        rod(p, 0xd9a866, [x + u, 0.042, z + v], [x + u * 1.05, 0.042, z + v * 1.05], 0.027);
        ball(p, 0x6f9a37, x - u * 0.4, 0.072, z - v * 0.4, 0.04, 0.012, 0.032);
      } else if (k === 1) toadstools(p, x, z, roll);
      else {
        cy(p, 0x6d4320, x, 0.035, z, 0.042, 0.07, 0.052, 8);
        cy(p, 0xd9a866, x, 0.073, z, 0.034, 0.008, 0.034, 8);
      }
    }
    if (i % 3 === 1) {
      const a = forestAngle(i);
      for (const [u, v, turn] of [
        [-0.34, 0.5, 0.8],
        [-0.48, 0.3, 2.2],
      ])
        deer(p, u * cos(a) - v * sin(a), v * cos(a) + u * sin(a), turn - a);
    }
  }
  function bridges() {
    const all = g(world);
    for (const [n, { x, z, angle }] of crossings.entries()) {
      const q = g(all, x, 0, z);
      q.rotation.y = angle;
      q.scale.set(0.843, 0.93, 0.91);
      const stone = n % 2 ? 0xa89885 : 0xc2a376;
      // Build every stone from shared spring-line samples, so that both
      // parapets meet exactly even at the sharpest part of the curve.
      const rise = (u) => 0.037 + 0.103 * (1 - u * u);
      const span = (color, u, v, y, h, depth, z) => {
        const geo = boxG.clone(),
          pos = geo.attributes.position;
        for (let l = 0; l < pos.count; l++) {
          const a = pos.getX(l) < 0 ? u : v;
          pos.setXYZ(l, 0.282 * a, rise(a) + y + pos.getY(l) * h, z + pos.getZ(l) * depth);
        }
        mesh(q, geo, color);
      };
      for (let m = 0; m < 12; m++) {
        const a = m / 6 - 1,
          b = (m + 1) / 6 - 1;
        span(m % 2 ? stone : 0x998267, a, b, -0.023, 0.081, 0.217, 0);
        span(m % 2 ? 0xa16435 : 0xc28348, a, b, 0.023, 0.024, 0.195, 0);
        for (const j of [-1, 1]) {
          span(m % 2 ? stone : 0xd9c298, a, b, -0.024, 0.09, 0.028, j * 0.112);
          span(0x5d351a, a, b, 0.119, 0.021, 0.022, j * 0.103);
          if (m % 2 === 0 && m > 0) {
            box(q, 0x714225, 0.282 * a, rise(a) + 0.075, j * 0.103, 0.018, 0.091, 0.022);
            box(q, 0xd39844, 0.282 * a, rise(a) + 0.102, j * 0.103, 0.022, 0.009, 0.026);
          }
        }
      }
      for (const j of [-1, 1]) {
        box(q, stone, j * 0.248, 0.021, 0, 0.087, 0.051, 0.239);
        for (const sign of [-1, 1]) {
          box(q, 0x75553f, j * 0.272, 0.097, 0.11 * sign, 0.037, 0.179, 0.038);
          cy(q, gold, j * 0.272, 0.202, 0.11 * sign, 0.012, 0.038, 0.03, 4);
        }
      }
    }
    bake(all);
    return all;
  }
  function district(p, i, castle) {
    const f = (i - 37) / 4;
    const stone = castle ? [0xe5ca9b, 0xffe6ba, 0x645154, 0x72381e, 0x675779, 0x462938][f] : 0xb49270;
    const cap = castle
      ? [0x194485, 0x148976, 0xb86a29, 0x992d17, 0x281e41, 0x982811][f]
      : [0xad4c27, 0x285378, 0x447275][((i - 20) / 3) % 3];
    // Six corners keep services out of the street leading to the gate.
    for (let k = 0; k < 6; k++) {
      const a = (k * pi) / 3,
        q = g(p, 1.116 * cos(a), 0, 1.116 * sin(a));
      q.rotation.y = pi * 1.5 - a;
      const h = k === 1 || k === 2 ? 0.18 : 0.283 + 0.065 * cos(i + k);
      if (castle) {
        if (f === 1) {
          cy(q, bark, 0, 0.162, 0, 0.032, 0.324, 0.058, 6);
          for (let n = 0; n < 3; n++)
            ball(
              q,
              [0x288134, 0x72ad32, 0xc0cf43][n],
              0.046 * sin(n * 3),
              0.271 + 0.081 * n,
              0.033 * cos(n * 3),
              0.126 - n * 0.016,
              0.099,
              0.094,
            );
          shard(q, 0, 0.532, 0, 0.059, 0x56ffcf);
        } else {
          cy(q, stone, 0, h * 0.52, 0, 0.102, h, 0.123, 8);
          cy(q, 0x51392d, 0, h, 0, 0.124, 0.048, 0.118, 8);
          for (const j of [-1, 1]) box(q, glow, 0, h * 0.633, 0.101 * j, 0.028, 0.075, 0.016);
          cy(q, cap, 0, h + 0.116, 0, 0.012, 0.198, 0.136, 8);
          cy(q, gold, 0, h + 0.235, 0, 0.003, 0.065, 0.019, 6);
        }
      } else {
        box(q, stone, 0, 0.029, 0, 0.199, 0.058, 0.177);
        box(q, cream, 0, h / 2 + 0.032, 0, 0.181, h - 0.044, 0.156);
        for (const j of [-1, 1]) {
          box(q, bark, 0.081 * j, h * 0.5, 0, 0.016, h, 0.171);
          for (const u of [-1, 1]) box(q, bark, 0.037 * u, h * 0.647, 0.082 * j, 0.031, 0.048, 0.014);
        }
        pitched(q, h - 0.014, 0.206, 0.103, 0.188, cap, 0xdd9553);
      }
    }
    if (!castle) return;
    // Rear curtain wall, outer wards and a broad paved approach.
    for (const j of [-1, 1]) {
      const flank = g(p, 0.805 * j, 0, -0.482);
      flank.rotation.y = j * 0.523;
      box(flank, stone, 0, 0.132, 0, 0.092, 0.259, 0.831);
      box(flank, cap, 0, 0.268, 0, 0.115, 0.033, 0.844);
      for (let k = -3; k <= 3; k++) box(flank, stone, 0, 0.326, 0.117 * k, 0.094, 0.084, 0.062);
      for (let k = 0; k < 2; k++) {
        const q = g(p, j * (0.768 - 0.114 * k), 0, 0.317 + 0.201 * k);
        q.rotation.y = -j * 1.013;
        box(q, stone, 0, 0.104, 0, 0.174, 0.208, 0.146);
        pitched(q, 0.198, 0.188, 0.095, 0.17, cap, gold);
        box(q, dark, 0, 0.064, 0.076, 0.056, 0.127, 0.014);
      }
      for (let k = 0; k < 4; k++) {
        const u = g(p, j * (0.237 + 0.042 * k), 0, 0.729 + 0.083 * k);
        cy(u, stone, 0, 0.069, 0, 0.033, 0.138, 0.047, 6);
        cy(u, cap, 0, 0.148, 0, 0.053, 0.025, 0.048, 6);
        shard(u, 0, 0.216, 0, 0.059, f === 4 ? 0xb672f0 : glow);
      }
    }
    for (let k = 0; k < 6; k++)
      box(p, k % 2 ? 0xd4b485 : 0xae916a, 0, 0.014, 0.681 + 0.067 * k, 0.399 + 0.034 * k, 0.026, 0.057);
  }
  // Stepped sanctuaries share a levitating relic. Their crests identify
  // the six sites even when the faction colour changes hands.
  function voussoirs(p, x, y, z, r, depth, stone, trim, start = 0, end = pi, n = 13) {
    const step = (end - start) / n;
    for (let k = 0; k < n; k++) {
      const a = start + (k + 0.5) * step;
      box(
        p,
        k === Math.floor(n / 2) ? trim : stone,
        x + r * cos(a),
        y + r * sin(a),
        z,
        0.103,
        2 * r * Math.tan(step * 0.5) * 0.972,
        depth,
      ).rotation.z = a;
    }
  }
  function eagle(p, x, y, z, s, color) {
    const q = g(p, x, y, z);
    q.scale.setScalar(s);
    ball(q, color, 0, 0.03, 0, 0.105, 0.206, 0.083);
    ball(q, ivory, 0, 0.209, 0.051, 0.081, 0.086, 0.084);
    for (const j of [-1, 1]) {
      ball(q, dark, 0.043 * j, 0.222, 0.111, 0.013, 0.012, 0.014);
      rod(q, color, [0, 0.081, 0], [j * 0.237, 0.174, 0], 0.083, 0.062);
      rod(q, color, [j * 0.237, 0.174, 0], [j * 0.452, 0.328, -0.036], 0.063, 0.014);
      for (let k = 0; k < 6; k++) {
        const a = 0.11 + 0.056 * k;
        rod(
          q,
          k % 2 ? color : 0xe5a34b,
          [j * a, 0.105 + 0.032 * k, 0],
          [j * (a + 0.094 + 0.016 * k), -0.156 + 0.051 * k, -0.079],
          0.048,
          0.006,
        );
      }
      rod(q, gold, [j * 0.045, -0.061, 0], [j * 0.084, -0.184, 0.054], 0.025, 0.018);
    }
    rod(q, gold, [0, 0.202, 0.119], [0, 0.176, 0.242], 0.047, 0.003);
  }
  // an eagle with layered plumage, hooked beak and talons; wings rise by `lift`
  function raptor(p, x, y, z, s, coat, lift = 0.45, spread = 1) {
    const q = g(p, x, y, z);
    q.scale.setScalar(s);
    const [dusk, main, light] = coat;
    ball(q, main, 0, 0, -0.01, 0.12, 0.125, 0.19).rotation.x = -0.42;
    for (let row = 0; row < 4; row++)
      for (let k = -1; k <= 1; k++)
        ball(q, row % 2 ? light : main, k * 0.052, 0.035 - row * 0.048, 0.125 - row * 0.022 - Math.abs(k) * 0.02, 0.038, 0.042, 0.022);
    ball(q, ivory, 0, 0.13, 0.1, 0.09, 0.09, 0.09);
    ball(q, ivory, 0, 0.185, 0.15, 0.072, 0.068, 0.078);
    for (let k = -2; k <= 2; k++)
      rod(q, ivory, [k * 0.028, 0.12, 0.09], [k * 0.05, 0.02, 0.115 - Math.abs(k) * 0.016], 0.02, 0.002);
    rod(q, gold, [0, 0.19, 0.205], [0, 0.18, 0.28], 0.034, 0.017);
    rod(q, gold, [0, 0.182, 0.275], [0, 0.128, 0.292], 0.017, 0.002);
    rod(q, 0xc98a1d, [0, 0.152, 0.2], [0, 0.145, 0.262], 0.017, 0.006);
    for (const j of [-1, 1]) {
      ball(q, gold, j * 0.05, 0.2, 0.192, 0.017, 0.017, 0.013);
      ball(q, dark, j * 0.055, 0.2, 0.203, 0.009, 0.009, 0.008);
      box(q, main, j * 0.047, 0.227, 0.19, 0.045, 0.014, 0.04).rotation.z = j * 0.28;
      // shoulder, elbow and wrist, then coverts, secondaries and the fingered primaries
      const wing = g(q, j * 0.095, 0.045, -0.01);
      wing.rotation.z = j * lift;
      wing.scale.x = j * spread;
      rod(wing, dusk, [0, 0, 0], [0.2, 0.06, 0.01], 0.042, 0.03);
      rod(wing, dusk, [0.2, 0.06, 0.01], [0.4, 0.035, -0.01], 0.03, 0.016);
      const feather = (color, fx, fy, len, width, turn, depth) => {
        const f = g(wing, fx, fy, depth);
        f.rotation.z = turn;
        plate(f, color, [[-width * 0.5, 0], [width * 0.5, 0], [width * 0.6, -len * 0.62], [0, -len], [-width * 0.55, -len * 0.7]], 0, 0.009);
      };
      for (let k = 0; k < 9; k++) feather(light, 0.02 + k * 0.043, 0.02 + 0.045 * sin((k / 8) * pi), 0.11, 0.058, 0.06 * k, 0.038);
      for (let k = 0; k < 9; k++) feather(main, 0.025 + k * 0.043, 0.015 + 0.04 * sin((k / 8) * pi), 0.23 - k * 0.004, 0.056, 0.05 * k, 0.012);
      for (let k = 0; k < 6; k++) feather(k % 2 ? dusk : main, 0.34 + k * 0.022, 0.045 - k * 0.006, 0.24 + k * 0.014, 0.042, 0.55 + k * 0.24, -0.008 - k * 0.002);
      // talons
      rod(q, light, [j * 0.052, -0.07, 0.02], [j * 0.062, -0.16, 0.045], 0.032, 0.015);
      for (const [dx, dz] of [
        [-0.035, 0.055],
        [0, 0.07],
        [0.035, 0.055],
        [0, -0.05],
      ])
        rod(q, gold, [j * 0.062, -0.16, 0.045], [j * 0.062 + dx, -0.182, 0.045 + dz], 0.012, 0.003);
    }
    for (let k = -3; k <= 3; k++) {
      const f = g(q, k * 0.02, -0.06, -0.16);
      f.rotation.set(-1.95, 0, k * 0.17);
      plate(f, k % 2 ? dusk : main, [[-0.022, 0], [0.022, 0], [0.03, 0.17], [0, 0.21], [-0.03, 0.17]], 0, 0.008);
    }
    return q;
  }
  // a crag behind the eagle shrine with the nest, the brood and the pair circling above it
  function eyrie(p) {
    const stone = [0x6b6f7d, 0x848998, 0x595c69];
    for (const [x, y, z, w, h, d] of [
      [-0.42, 0.22, -0.66, 0.22, 0.34, 0.16],
      [-0.45, 0.66, -0.68, 0.19, 0.44, 0.15],
      [-0.41, 1.1, -0.68, 0.17, 0.4, 0.13],
      [-0.44, 1.46, -0.68, 0.15, 0.32, 0.12],
      [0.42, 0.22, -0.66, 0.2, 0.36, 0.15],
      [0.46, 0.6, -0.68, 0.15, 0.42, 0.12],
      [0, 0.3, -0.79, 0.3, 0.42, 0.14],
    ]) {
      const m = ball(p, stone[Math.floor(rand() * 3)], x, y, z, w, h, d);
      m.rotation.set(rand() * 0.4, rand() * 3, rand() * 0.3 - 0.15);
    }
    const nest = g(p, -0.43, 1.76, -0.67);
    for (let k = 0; k < 46; k++) {
      const a = k * 2.39,
        b = a + 0.9 + (k % 3) * 0.25,
        r = 0.2 + (k % 4) * 0.014,
        y = (k % 5) * 0.016;
      rod(nest, k % 3 ? 0x8a5a2b : 0xb98944, [r * cos(a), y, r * sin(a)], [r * cos(b), y + 0.022, r * sin(b)], 0.011, 0.007);
    }
    cy(nest, 0x6d4320, 0, 0.005, 0, 0.19, 0.03, 0.16, 12);
    for (let k = 0; k < 3; k++) ball(nest, ivory, -0.09 + k * 0.055, 0.075, 0.1 - (k % 2) * 0.035, 0.032, 0.044, 0.032);
    ball(nest, 0xd9d4c8, 0.11, 0.09, 0.05, 0.048, 0.05, 0.048);
    ball(nest, 0xeeeae0, 0.11, 0.15, 0.072, 0.034, 0.033, 0.034);
    rod(nest, gold, [0.11, 0.148, 0.1], [0.11, 0.138, 0.135], 0.012, 0.002);
    raptor(p, -0.44, 2.07, -0.69, 1.25, [0x4a2a12, 0x8a5220, 0xc48a3a], 1.05, 0.8);
    const sky = extra(p.userData.site);
    const pair = [0, 1].map((k) => {
      const q = g(sky);
      const bird = raptor(q, 0, 0, 0, 0.6, [0x3b2512, 0x6e451f, 0xa9772f], 0.1);
      const wings = bird.children.filter((c) => c.isGroup && c.position.y > 0);
      for (const w of wings) {
        w.removeFromParent();
        bake(w);
        bird.add(w);
      }
      return { q, wings };
    });
    extras[extras.length - 1].move = (t) =>
      pair.forEach(({ q, wings }, k) => {
        const a = t * (0.42 + k * 0.05) + k * 3.4,
          r = 0.85 + k * 0.3;
        q.position.set(r * cos(a), 2.55 + k * 0.32 + 0.1 * sin(t * 0.9 + k), -0.55 + r * 0.7 * sin(a));
        q.rotation.set(0, Math.atan2(-sin(a), 0.7 * cos(a)), -0.22);
        const beat = 0.12 + 0.34 * sin(t * 5.2 + k) * Math.max(0, sin(t * 0.7 + k * 2));
        for (const w of wings) w.rotation.z = Math.sign(w.scale.x) * beat;
      });
  }
  function sanctuary(p, i) {
    const kind = (i - 8) / 2;
    const gem = [0x59deff, 0xa0ff89, 0xffac37, 0x68eaff, 0xd78aff, 0xff6261][kind];
    const tile = [0x276493, 0x248261, 0x93492b, 0x3c6475, 0x634980, 0x8e3039][kind];
    const marble = kind === 4 ? 0x998eab : 0xe7d5ab,
      base = 0x5e5959;
    const q = g(p, 0, 0, -0.413);
    for (let k = 0; k < 4; k++) {
      const r = 0.741 - k * 0.055;
      cy(q, [base, marble, gold, ivory][k], 0, 0.036 + 0.073 * k, 0, r, 0.077, r + 0.029, 12).scale.z = 0.741;
    }
    for (let k = 0; k < 5; k++)
      box(q, k % 2 ? marble : base, 0, 0.037 + k * 0.053, 0.71 - 0.096 * k, 0.456, 0.072, 0.097);
    // Ablution pool, gold inlay and a pedestal cut from contrasting stone.
    cy(q, tile, 0, 0.298, 0, 0.31, 0.019, 0.32, 16);
    for (let n = 0; n < 16; n++) {
      const a = (n * pi) / 8;
      box(q, n % 2 ? marble : gold, 0.294 * cos(a), 0.324, 0.294 * sin(a), 0.039, 0.044, 0.11).rotation.y = -a;
    }
    for (let k = 0; k < 3; k++)
      cy(q, [gold, tile, gold][k], 0, 0.338 + 0.052 * k, 0, [0.147, 0.126, 0.184][k], 0.056, 0.154, 8);
    for (const j of [-1, 1]) {
      const col = g(q, j * 0.434, 0, -0.071);
      cy(col, base, 0, 0.226, 0, 0.135, 0.449, 0.162, 8);
      cy(col, marble, 0, 0.693, 0, 0.076, 0.549, 0.105, 10);
      for (let n = 0; n < 6; n++) {
        const a = (n * pi) / 3;
        cy(col, ivory, 0.083 * sin(a), 0.686, 0.083 * cos(a), 0.013, 0.475, 0.019, 5);
      }
      for (const h of [0.427, 0.469, 0.934, 0.989])
        cy(col, h === 0.427 || h === 0.989 ? tile : gold, 0, h, 0, 0.133, 0.039, 0.127, 8);
      shard(col, 0, 0.696, 0.106, 0.091, gem);
      const side = g(q, j * 0.758, 0, 0.184);
      cy(side, base, 0, 0.143, 0, 0.119, 0.292, 0.169, 7);
      cy(side, gold, 0, 0.305, 0, 0.152, 0.056, 0.104, 7);
      cy(side, tile, 0, 0.377, 0, 0.063, 0.113, 0.148, 7);
      shard(side, 0, 0.514, 0, 0.133, gem);
      for (let k = 0; k < 4; k++) {
        const v = g(q, j * (0.393 + 0.118 * k), 0, 0.473 + 0.064 * k);
        ball(v, k % 2 ? 0x58722e : 0x779736, 0, 0.079, 0, 0.107, 0.116, 0.103);
        for (let l = 0; l < 3; l++)
          ball(v, l === 0 ? ivory : gem, 0.043 * cos(l * 2), 0.16, 0.045 * sin(l * 2), 0.026, 0.03, 0.027);
      }
    }
    voussoirs(q, 0, 0.993, -0.074, 0.436, 0.154, marble, gold);
    for (let n = 0; n < 13; n++) {
      const a = ((n + 0.5) * pi) / 13;
      box(q, tile, 0.517 * cos(a), 0.993 + 0.517 * sin(a), -0.074, 0.058, 0.129, 0.19).rotation.z = a;
      if (n % 2 === 0) ball(q, gold, 0.504 * cos(a), 0.993 + 0.504 * sin(a), 0.031, 0.029, 0.028, 0.021);
    }
    if (kind === 3) eagle(q, 0, 1.694, -0.066, 0.92, gold);
    else if (kind === 1) {
      for (let k = -3; k <= 3; k++)
        ball(q, k % 2 ? 0x559323 : 0x87bd34, 0.131 * k, 1.579 - 0.045 * k * k, -0.066, 0.143, 0.122, 0.139);
      shard(q, 0, 1.704, -0.069, 0.162, gem);
    } else if (kind === 0) {
      for (let k = -3; k <= 3; k++) {
        const a = k * 0.304;
        rod(
          q,
          gold,
          [0.531 * sin(a), 0.993 + 0.531 * cos(a), -0.074],
          [0.715 * sin(a), 0.993 + 0.715 * cos(a), -0.074],
          0.049,
          0.003,
        );
      }
      ball(q, gold, 0, 1.545, 0.021, 0.111, 0.111, 0.059);
    } else if (kind === 4) {
      voussoirs(q, 0, 1.698, -0.062, 0.186, 0.061, gold, ivory, pi * 0.794, pi * 2.206, 11);
      shard(q, 0, 1.712, -0.062, 0.089, gem);
    } else {
      for (let k = -2; k <= 2; k++)
        shard(q, k * 0.134, 1.572 - 0.055 * k * k, -0.066, 0.236 - 0.047 * Math.abs(k), k % 2 ? gold : gem);
    }
    // Each reliquary has a different garden and a pair of ceremonial markers.
    for (const j of [-1, 1]) {
      const marker = g(p, j * 0.731, 0, 0.487);
      marker.rotation.y = -j * 0.534;
      cy(marker, base, 0, 0.051, 0, 0.115, 0.098, 0.141, 7);
      cy(marker, tile, 0, 0.117, 0, 0.101, 0.042, 0.119, 7);
      if (kind === 3) {
        eagle(marker, 0, 0.237, 0, 0.4, ivory);
      } else if (kind === 1) {
        for (let l = -1; l < 2; l++)
          ball(marker, l ? 0x50852c : 0x84b448, l * 0.053, 0.21 + 0.053 * cos(l * 2), 0, 0.085, 0.136, 0.092);
      } else if (kind === 4) {
        cy(marker, marble, 0, 0.235, 0, 0.066, 0.187, 0.089, 6);
        cy(marker, tile, 0, 0.419, 0, 0.001, 0.194, 0.091, 6);
        shard(marker, 0, 0.252, 0.073, 0.068, gem);
      } else {
        cy(marker, gold, 0, 0.211, 0, 0.123, 0.119, 0.052, 8);
        for (let l = -1; l < 2; l++) shard(marker, l * 0.044, 0.296, 0, l ? 0.054 : 0.117, l ? glow : gem);
      }
    }
    // balustrade round the back of the top step
    for (let k = 0; k < 13; k++) {
      const a = pi + (k / 12) * pi,
        x = 0.545 * cos(a),
        z = 0.405 * sin(a);
      cy(q, marble, x, 0.36, z, 0.016, 0.105, 0.022, 6);
      ball(q, gold, x, 0.428, z, 0.022, 0.022, 0.022);
      if (k < 12) {
        const b = pi + ((k + 1) / 12) * pi;
        rod(q, marble, [x, 0.4, z], [0.545 * cos(b), 0.4, 0.405 * sin(b)], 0.012);
      }
    }
    for (const j of [-1, 1]) {
      // banners in the shrine's colour
      const pole = g(q, j * 0.66, 0, -0.19);
      cy(pole, bark, 0, 0.62, 0, 0.014, 1.24, 0.018, 6);
      ball(pole, gold, 0, 1.27, 0, 0.033, 0.045, 0.033);
      rod(pole, gold, [-0.115, 1.19, 0], [0.115, 1.19, 0], 0.011);
      plate(pole, tile, [[-0.1, 1.18], [0.1, 1.18], [0.1, 0.74], [0, 0.82], [-0.1, 0.74]], 0.018, 0.012);
      plate(pole, gold, [[-0.1, 1.18], [0.1, 1.18], [0.1, 1.145], [-0.1, 1.145]], 0.026, 0.012);
      shard(pole, 0, 1.02, 0.036, 0.075, gem);
      // fire bowls by the stairs
      const bowl = g(q, j * 0.38, 0, 0.56);
      cy(bowl, base, 0, 0.11, 0, 0.022, 0.22, 0.04, 8);
      cy(bowl, gold, 0, 0.245, 0, 0.085, 0.052, 0.045, 10);
      for (let k = 0; k < 5; k++)
        shard(bowl, 0.035 * cos(k * 1.9), 0.3 + (k % 2) * 0.025, 0.035 * sin(k * 1.9), 0.05 + (k % 3) * 0.015, k % 2 ? 0xffd36a : 0xff8a24);
      for (const [x, z, h] of [
        [0.86, -0.34, 0.58],
        [0.68, -0.6, 0.72],
        [0.93, 0.02, 0.4],
      ]) {
        pine(p, j * x, z - 0.1, h, kind % 3);
        ball(p, 0x4f7a2a, j * (x - 0.09), 0.045, z + 0.02, 0.07, 0.06, 0.07);
      }
    }
    if (kind === 3) eyrie(p);
    const relic = g(world, xz[i][0], 0.826, xz[i][1] - 0.413);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      shard(relic, 0.36 * cos(a), -0.12 + k * 0.07, 0.36 * sin(a), 0.026, k % 2 ? gem : ivory);
    }
    shard(relic, 0, 0, 0, 0.304, gem);
    for (let k = 0; k < 4; k++) {
      const a = (k * pi) / 2;
      shard(relic, 0.172 * cos(a), 0, 0.172 * sin(a), 0.076, gold);
    }
    bake(relic);
    beacons.push({ i, q: relic });
  }
  function coronation(p) {
    // Recessed floor of the coronation court, with radial inlay and six
    // stones in the faction colours surrounding the vacant throne.
    for (let n = 0; n < 3; n++)
      cy(
        p,
        [0x302a39, 0xad8143, 0x253550][n],
        0,
        0.014 + 0.028 * n,
        0,
        1.055 - 0.044 * n,
        0.031,
        1.081 - 0.044 * n,
        24,
      );
    for (let j = 0; j < 24; j++) {
      const a = (j * pi) / 12,
        q = g(p);
      q.rotation.y = a;
      box(q, j % 2 ? 0xa88851 : 0xf4d898, 0, 0.088, 0.652, 0.022, 0.007, 0.532);
      box(q, ivory, 0, 0.091, 0.849, 0.182, 0.014, 0.033);
      if (j % 4 === 0) {
        box(q, gold, 0, 0.108, 0.781, 0.156, 0.02, 0.156).rotation.y = pi / 4;
        box(q, palette[j / 4], 0, 0.122, 0.781, 0.109, 0.016, 0.109).rotation.y = pi / 4;
      }
    }
    const dais = g(p, 0, 0.087, -0.393);
    for (let k = 0; k < 4; k++)
      cy(dais, k % 2 ? gold : ivory, 0, 0.034 + 0.062 * k, 0, 0.487 - 0.065 * k, 0.07, 0.513 - 0.065 * k, 10);
    cy(dais, 0x154258, 0, 0.268, 0, 0.257, 0.027, 0.257, 12);
    box(dais, 0x733838, 0, 0.396, -0.021, 0.336, 0.179, 0.248);
    box(dais, 0x962325, 0, 0.615, -0.164, 0.316, 0.569, 0.056);
    for (const j of [-1, 1]) {
      box(dais, gold, j * 0.172, 0.58, -0.159, 0.032, 0.644, 0.079);
      box(dais, gold, j * 0.177, 0.531, 0.011, 0.044, 0.048, 0.29);
      cy(dais, gold, j * 0.177, 0.418, 0.133, 0.018, 0.213, 0.026, 6);
      shard(dais, j * 0.171, 0.929, -0.161, 0.074, gold);
    }
    shard(dais, 0, 0.779, -0.114, 0.114, gold);
    for (let k = -3; k <= 3; k++) {
      const a = k * 0.503,
        x = 0.89 * sin(a),
        z = -0.888 * cos(a),
        h = 1.145 - 0.14 * Math.abs(k);
      const q = g(p, x, 0.074, z);
      q.rotation.y = -a;
      cy(q, 0x625464, 0, 0.158, 0, 0.137, 0.317, 0.169, 8);
      cy(q, ivory, 0, h * 0.5 + 0.116, 0, 0.074, h - 0.163, 0.113, 8);
      for (let n = 0; n < 6; n++)
        cy(
          q,
          0xdebe80,
          0.084 * sin((n * pi) / 3),
          h * 0.5 + 0.131,
          0.084 * cos((n * pi) / 3),
          0.012,
          h - 0.217,
          0.016,
          5,
        );
      for (const y of [0.311, h, h + 0.079]) cy(q, y === h ? ivory : gold, 0, y, 0, 0.14, 0.051, 0.138, 8);
      cy(q, 0x315278, 0, h + 0.222, 0, 0.019, 0.263, 0.157, 8);
      shard(q, 0, h + 0.403, 0, 0.09, gold);
      if (k < 3) {
        const b = (k + 1) * 0.503,
          H = 1.145 - 0.14 * Math.abs(k + 1);
        const vault = g(p, 0.445 * (sin(a) + sin(b)), 0.052 + h * 0.5 + H * 0.5 - 0.216, -0.444 * (cos(a) + cos(b)));
        vault.rotation.y = -(a + b) / 2;
        voussoirs(vault, 0, 0, 0, 0.218, 0.088, ivory, gold, 0, pi, 9);
        const banner = g(vault, 0, -0.03, 0);
        box(banner, palette[k + 3], 0, -0.117, 0, 0.176, 0.272, 0.024);
        box(banner, gold, 0, 0.031, 0, 0.252, 0.024, 0.036);
        box(banner, gold, 0, -0.094, 0.018, 0.071, 0.071, 0.013).rotation.z = pi / 4;
      }
    }
    for (const j of [-1, 1]) {
      const q = g(p, j * 0.736, 0.061, 0.469);
      cy(q, 0x7d685e, 0, 0.165, 0, 0.13, 0.331, 0.174, 8);
      cy(q, gold, 0, 0.354, 0, 0.157, 0.052, 0.149, 8);
      eagle(q, 0, 0.486, 0, 0.474, ivory);
    }
  }
  function landscape(p, i, terrain) {
    p.userData.site = i;
    const style = Math.floor((i - 20) / 3) % 3;
    if (terrain === 'Burg') {
      const f = (i - 37) / 4;
      fortress(p, f);
    } else if (terrain === 'Wald') {
      woodland(p, i);
    } else if (terrain === 'Dorf') town(p, i, style);
    else if (terrain === 'Berg') {
      const volcanic = xz[i][0] < -4 && xz[i][1] < 0;
      massif(p, i, volcanic);
    } else if (terrain === 'Ebene') {
      const sign = i % 8 === 3 ? -1 : 1;
      windmill(p, i, -sign * 0.346, -0.596);
      cottage(p, sign * 0.425, -0.564, -sign * 0.37, 0.74, (i + 1) % 3);
      for (const side of [-1, 1]) {
        const field = g(p, side * 0.662, 0, 0.108);
        field.scale.set(1.055, 1, 1.31);
        field.rotation.y = side * (0.09 + 0.055 * sin(i));
        const green = side === (i % 2 === 0 ? -1 : 1);
        // Front edges follow the hexagon, leaving the central deployment lane clear.
        const end = (x) => 0.292 - 0.39 * (side * x + 0.18);
        const outer = side * 0.19,
          inner = -outer;
        const soil = plate(
          field,
          0x825127,
          [
            [inner, -0.225],
            [outer * 0.7, -0.221],
            [outer, -0.155],
            [outer, end(outer)],
            [inner, end(inner)],
          ],
          0,
          0.016,
        );
        soil.rotation.x = pi / 2;
        soil.position.y = 0.012;
        for (let row = 0; row < 7; row++) {
          const x = (row - 3) * 0.052,
            start = side * x > 0.13 ? -0.144 : -0.196,
            len = end(x) - start - 0.024,
            mid = start + len * 0.5;
          const shade = (green ? [0x789037, 0x94b442, 0x587431] : [0xe0a12a, 0xf4c548, 0xc58220])[(row + i) % 3];
          const mound = cy(field, shade, x, 0.047, mid, 0.032, len, 0.025, 5);
          mound.rotation.x = pi / 2;
          for (let k = 0; k < 7; k++) {
            const phase = row * 15 + i * 11 + k * 4.77,
              z = mid + ((k - 3) * len) / 7;
            const h = 0.053 + 0.019 * sin(phase);
            const tuft = cy(
              field,
              green ? 0xc6ce58 : 0xffdf7c,
              x + 0.009 * sin(3 * phase),
              0.061 + h * 0.42,
              z,
              0.004,
              h,
              0.019,
              3,
            );
            tuft.rotation.z = 0.25 * sin(phase);
          }
        }
        for (const x of [-0.187, 0, 0.187]) box(field, bark, x, 0.081, end(x) + 0.004, 0.027, 0.161, 0.029);
        for (const y of [0.068, 0.127])
          box(field, 0xd1934c, 0, y, end(0) + 0.012, 0.412, 0.019, 0.016).rotation.y = side * 0.372;
        if (side === sign) {
          const hay = g(field, -0.108 * side, 0.076, 0.371);
          hay.scale.set(1, 1, 0.762);
          hay.rotation.z = pi / 2;
          cy(hay, 0xde942b, 0, 0, 0, 0.079, 0.181, 0.079, 10);
          for (const j of [-1, 1]) cy(hay, 0x94532a, 0, j * 0.055, 0, 0.081, 0.015, 0.081, 10);
        }
      }
      for (const d of [-1, 1]) {
        for (let l = 0; l < 5; l++) {
          const stone = cy(
            p,
            l % 2 ? 0xc6975b : 0xd9bb7a,
            sign * d * (0.083 + l * 0.061),
            0.012,
            -0.055 - l * 0.058,
            0.066,
            0.015,
            0.069,
            6,
          );
          stone.scale.z = 0.66;
        }
      }
      oak(p, -sign * 0.862, -0.296, 0.313);
    } else if (terrain === 'Schrein') sanctuary(p, i);
    else coronation(p);
  }
  const wood = grain('#673724', true);
  const pins = [];
  function inhabit() {
    const tunics = ['#c0392b', '#2e7d8c', '#7a9c3a', '#d79a26', '#7b559c', '#b5651d', '#3f63a8'];
    const loop = (cx, cz, rx, rz, speed, phase, y) => (t) => {
      const a = phase + t * speed;
      return [cx + rx * cos(a), y + Math.abs(sin(t * 9 + phase)) * 0.009, cz + rz * sin(a), Math.atan2(-rx * sin(a) * speed, rz * cos(a) * speed)];
    };
    const march = (ax, az, bx, bz, speed, phase, y) => (t) => {
      const u = (t * speed + phase) % 2,
        v = u < 1 ? u : 2 - u,
        back = u < 1 ? 1 : -1;
      return [ax + (bx - ax) * v, y + Math.abs(sin(t * 10 + phase * 5)) * 0.008, az + (bz - az) * v, Math.atan2((bx - ax) * back, (bz - az) * back)];
    };
    const stand = (x, z, y, turn) => () => [x, y, z, turn];
    const graze = (cx, cz, r, phase) => (t) => {
      // amble a little, then stop to eat
      const s = t * 0.22 + phase,
        u = s - 0.85 * sin(s),
        x = cos(u + phase),
        z = sin(u * 1.3 + phase);
      return [cx + r * x, 0.012, cz + r * z, Math.atan2(-sin(u + phase), 1.3 * cos(u * 1.3 + phase))];
    };
    for (const { i, terrain } of K.map) {
      const [x, z] = xz[i];
      if (terrain === 'Dorf') {
        for (let k = 0; k < 7; k++) {
          const r = 0.3 + 0.03 * (k % 5);
          life.walker(i, 'folk', tunics[(i + k) % 7], loop(x, z + 0.02, r, r, (k % 2 ? -1 : 1) * (0.14 + 0.03 * (k % 4)), k * 0.9 + i, 0.062));
        }
        for (const j of [-1, 1]) life.walker(i, 'folk', tunics[(i + j + 8) % 7], march(x + j * 0.07, z + 0.38, x + j * 0.09, z + 1, 0.17, i + j * 0.6 + 1, 0.055));
      } else if (terrain === 'Burg') {
        const color = K.colors[(i - 37) / 4];
        for (let k = 0; k < 4; k++)
          life.walker(i, 'guard', color, march(x - 0.42, z + 1.03 + (k % 2) * 0.07, x + 0.42, z + 1.03 + (k % 2) * 0.07, 0.16, (k < 2 ? 0 : 1) + (k % 2) * 0.09, 0.012));
        for (const j of [-1, 1]) {
          life.walker(i, 'guard', color, stand(x + j * 0.29, z + 0.79, 0.035, j * 0.25));
          life.flag(i, x + j * 0.74, z + 0.74, 0.92, 0.46, color);
          life.fire(i, x + j * 0.267, 0.3, z + 0.61, 0.042);
        }
      } else if (terrain === 'Schrein') {
        for (let k = 0; k < 4; k++) life.walker(i, 'folk', k % 2 ? '#efe6cf' : '#c9b48a', loop(x, z - 0.1, 0.8, 0.68, 0.09, (k * pi) / 2 + i, 0.02));
        for (const j of [-1, 1]) life.fire(i, x + j * 0.38, 0.27, z + 0.147, 0.04);
      } else if (terrain === 'Thron') {
        for (let k = 0; k < 6; k++) life.walker(i, 'guard', '#e2a93a', loop(x, z, 1.04, 1.04, 0.1, (k * pi) / 3, 0.02));
      } else if (terrain === 'Ebene') {
        for (const [dx, dz, k] of [
          [-0.25, 0.52, 0],
          [0.24, 0.58, 2],
          [0.02, 0.74, 4],
          [-0.14, -0.14, 5],
        ])
          life.walker(i, 'sheep', '#ffffff', graze(x + dx, z + dz, 0.085, i + k));
        life.walker(i, 'folk', tunics[i % 7], march(x + 0.4, z - 0.3, x + 0.36, z + 0.45, 0.11, i % 2, 0.012));
      }
    }
    const v = new T.Vector3();
    for (const marker of chimneys) {
      let owner = marker;
      while (owner && owner.userData.site === undefined) owner = owner.parent;
      if (!owner) continue;
      const i = owner.userData.site,
        [x, z] = xz[i],
        shrink = places[i].children[places[i].children.length - 1].scale.x;
      marker.updateWorldMatrix(true, false);
      world.worldToLocal(marker.getWorldPosition(v));
      life.smoke(i, x + (v.x - x) * shrink, v.y, z + (v.z - z) * shrink);
    }
    life.build();
  }
  function token(i) {
    const a = K.map[i],
      [x, z] = xz[i],
      p = g(world, x, 0, z);
    province(i, p);
    const site = g(p);
    site.userData.site = i;
    const urban = a.terrain === 'Dorf' || a.terrain === 'Burg';
    if (urban) {
      const core = g(site);
      core.scale.setScalar(a.terrain === 'Burg' ? 1.085 : 1.034);
      landscape(core, i, a.terrain);
      district(site, i, a.terrain === 'Burg');
    } else landscape(site, i, a.terrain);
    const solid = bake(site);
    solid.matrixAutoUpdate = false;
    solid.userData.id = i;
    sceneryHits.push(solid);
    places.push(site);
    const fort = g(p);
    if (a.terrain === 'Dorf') cityRamparts(fort);
    else parapet(fort);
    const barrier = bake(fort);
    barrier.matrixAutoUpdate = false;
    // Keep even the outermost foundations clear of both riverbanks.
    const maxRadius = (m) => {
      const verts = m.geometry.attributes.position;
      let radius = 0;
      for (let j = 0; j < verts.count; j++) radius = Math.max(radius, Math.hypot(verts.getX(j), verts.getZ(j)));
      return radius;
    };
    // Match each built-up edge to its neighbour. Only the river side of a
    // town retreats from the water. Keep roads leading to abutments clear.
    const nearby = crossings.filter((c) => Math.hypot(c.x - x, c.z - z) < 1.56);
    const clearance = Math.min(1.036, ...nearby.map((c) => Math.hypot(c.x - x, c.z - z) - 0.293));
    if (urban) {
      for (let k = 0; k < 6; k++) {
        const a = ((k + 0.5) * pi) / 3,
          nx = cos(a),
          nz = sin(a);
        const edge = outlines[i][k * 12 + 6];
        const wet = streams.some((s) => s.route.some((v) => Math.hypot(v[0] - edge[0], v[1] - edge[1]) < 0.001));
        const bridge = nearby.find((c) => Math.hypot(c.x - edge[0], c.z - edge[1]) < 0.11);
        const safe = bridge ? (bridge.x - x) * nx + (bridge.z - z) * nz - 0.283 : wet ? 1.031 : 1.142;
        if (!wet && !bridge) continue;
        for (const m of [solid, barrier]) {
          const v = m.geometry.attributes.position;
          const t = Math.min(0.761, safe - 0.235);
          for (let l = 0; l < v.count; l++) {
            const u = v.getX(l),
              w = v.getZ(l),
              d = u * nx + w * nz;
            if (d <= t) continue;
            const move = (d - t) * (1 - (safe - t) / (1.153 - t));
            v.setXYZ(l, u - move * nx, v.getY(l), w - move * nz);
          }
        }
      }
    }
    const scaleXZ = urban ? 1 : Math.min(1, clearance / Math.max(maxRadius(solid), maxRadius(barrier)));
    solid.scale.set(scaleXZ, 1, scaleXZ);
    barrier.scale.set(scaleXZ, 1, scaleXZ);
    if (a.terrain === 'Wald') barrier.rotation.y = -forestAngle(i);
    for (const { i: id, axle } of mills)
      if (id === i) {
        axle.position.x = x + (axle.position.x - x) * scaleXZ;
        axle.position.z = z + (axle.position.z - z) * scaleXZ;
        axle.scale.multiplyScalar(scaleXZ);
      }
    for (const { i: id, q } of beacons) if (id === i) q.position.z = z + (q.position.z - z) * scaleXZ;
    for (const { i: id, obj } of extras) if (id === i) obj.scale.set(scaleXZ, 1, scaleXZ);
    for (const list of trunks)
      for (const tree of list)
        if (tree.i === i) {
          const e = tree.matrix.elements;
          e[12] = x + (e[12] - x) * scaleXZ;
          e[14] = z + (e[14] - z) * scaleXZ;
          tree.matrix.scale(new T.Vector3(scaleXZ, 1, scaleXZ));
        }
    fort.visible = false;
    let pin =
      a.terrain === 'Burg'
        ? g(p, -0.759, 0.045, 0.268)
        : a.terrain === 'Dorf'
          ? g(p, 0.33, 0.044, 0.389)
          : g(p, 0.68, 0, 0.48);
    if (i === 0) pin.position.set(-0.542, 0.091, 0.389);
    if (a.terrain === 'Schrein') pin.position.set(0.491, 0, 0.495);
    pin.rotation.y = a.terrain === 'Burg' ? -2.13 : a.terrain === 'Dorf' ? -0.07 : 0.79;
    if (a.terrain === 'Wald') {
      const [x, z] = fromCamp(i, 0.68, 0.48);
      pin.position.set(x, 0, z);
      pin.rotation.y -= forestAngle(i);
    }

    cy(pin, gold, 0, 0.495, 0, 0.027, 0.99);
    ball(pin, gold, 0, 1.04, 0, 0.062, 0.1, 0.062);
    let cloth = plate(
      pin,
      red,
      [
        [0, 0.96],
        [0.58, 0.96],
        [0.45, 0.78],
        [0.58, 0.58],
        [0, 0.58],
      ],
      0,
      0.021,
    );
    cloth.scale.x = a.terrain === 'Dorf' ? 0.45 : 0.695;
    pins.push({ pin, cloth, fort });

    let b = document.createElement('button');
    b.className = 'badge';
    b.style.left = b.style.top = '0';
    b.onclick = () => pick(i);
    b.oncontextmenu = (e) => {
      e.preventDefault();
      if (!fight) inspect(i);
    };
    $('labels').append(b);
    badges.push(b);
  }
  K.map.forEach((a) => token(a.i));
  inhabit();
  bridges();
  plant();
  finishMap();

  // the sea, the sky and what drifts about in them (world.js)
  const weather = window.realmSea(T, S, outlines.map((ring) => ring.map(([x, z]) => [x * scale, z * scale])), rand);
  const trim = g(S);
  // Six tiny sailing ships guard the inlaid compass points.
  for (let i = 0; i < 6; i++) {
    const c = g(trim);
    c.rotation.y = ((i + 0.5) * pi) / 3;
    const v = g(c, 0, -0.264, -8.81);
    // Clinker planking, raised sterncastle and a pair of curved sails.
    for (let k = 0; k < 4; k++) {
      const len = 0.38 + 0.042 * k,
        w = 0.116 + 0.022 * k;
      const plank = plate(
        v,
        [0x41232a, 0x874325, 0xbb6a32, 0xf5c15f][k],
        [
          [-len, 0.0],
          [-len * 0.66, -w],
          [len * 0.58, -w * 0.92],
          [len + 0.047, 0],
          [len * 0.58, w * 0.92],
          [-len * 0.66, w],
        ],
        0,
        0.032,
      );
      plank.rotation.x = -pi / 2;
      plank.position.y = 0.024 + 0.046 * k;
    }
    box(v, leather, -0.265, 0.212, 0, 0.2, 0.08, 0.23);
    box(v, 0xdb9554, -0.265, 0.258, 0, 0.205, 0.019, 0.24);
    for (const j of [-1, 1]) {
      rod(v, gold, [-0.34, 0.27, j * 0.112], [-0.17, 0.27, j * 0.112], 0.011);
      rod(v, leather, [-0.32, 0.26, j * 0.096], [0, 0.91, 0], 0.007);
      for (let k = 0; k < 4; k++) box(v, iron, -0.16 + k * 0.117, 0.118, j * 0.163, 0.054, 0.034, 0.012);
    }
    rod(v, bark, [0.29, 0.17, 0], [0.607, 0.318, 0], 0.024, 0.012);
    rod(v, bark, [0, 0.15, 0], [0, 1.015, 0], 0.026, 0.015);
    rod(v, gold, [0, 0.95, 0], [0.55, 0.29, 0], 0.006);
    cy(v, gold, 0, 0.89, 0, 0.07, 0.043, 0.05, 8);
    plate(
      v,
      palette[i],
      [
        [-0.01, 1.028],
        [-0.219, 1.05],
        [-0.157, 0.995],
        [-0.22, 0.951],
        [-0.01, 0.944],
      ],
      0,
      0.008,
    );
    for (const side of [-1, 1]) {
      const geo = new T.PlaneGeometry(1, 1, 6, 6),
        pos = geo.attributes.position;
      for (let j = 0; j < pos.count; j++) {
        const u = pos.getX(j) + 0.5,
          h = pos.getY(j) + 0.5;
        pos.setXYZ(
          j,
          side * (0.033 + 0.384 * u * (1 - 0.96 * h)),
          0.302 + h * (side < 0 ? 0.544 : 0.496) + 0.021 * u,
          0.101 * sin(pi * u) * sin(pi * h),
        );
      }
      geo.computeVertexNormals();
      mesh(v, geo, side < 0 ? ivory : palette[i]);
      // Reverse winding for the inner face before baking into the shared mesh.
      const idx = Array.from(geo.index.array);
      geo.setIndex(idx.concat([...idx].reverse()));
      rod(v, leather, [0, 0.292, 0], [side * 0.428, 0.316, 0], 0.013);
    }
    for (let j of [-1, 1]) {
      rod(v, gold, [-0.27, 0.214, j * 0.142], [0.227, 0.214, j * 0.142], 0.009);
      for (let k = 0; k < 4; k++) box(v, bark, -0.268 + 0.164 * k, 0.19, j * 0.142, 0.012, 0.061, 0.014);
    }
    for (let j of [-1, 1]) rod(v, 0x91e4d7, [-0.16, 0.02, j * 0.17], [-0.77, 0.02, j * 0.309], 0.016, 0.005);
  }
  bake(trim);
  const crown = g(S, 0, 1.36, -0.62),
    pieces = [];
  for (let j = 0; j < 8; j++) {
    let a = (j * pi) / 4,
      p = g(crown);
    p.rotation.y = a;
    let v = g(p, 0, 0, 0.43);
    box(v, 0xab6213, 0, 0, 0, 0.356, 0.169, 0.071);
    for (const j of [-1, 1]) {
      box(v, gold, 0, 0.084 * j, 0, 0.366, 0.038, 0.102);
      ball(v, ivory, 0.13 * j, 0, 0.045, 0.018, 0.023, 0.015);
      rod(v, gold, [0.127 * j, 0.076, 0], [0.033 * j, 0.203, 0], 0.021, 0.013);
    }
    const h = j % 2 ? 0.168 : 0.278;
    cy(v, gold, 0, 0.086 + h * 0.5, 0, 0.012, h, 0.117, 4);
    shard(v, 0, 0.103 + h, 0, 0.056, j % 2 ? 0x88f9ff : ivory);
    box(v, gold, 0, 0, 0.045, 0.128, 0.128, 0.017).rotation.z = pi / 4;
    shard(v, 0, 0, 0.077, 0.081, j % 2 ? 0x27b7e5 : 0xb01828);
    for (const j of [-1, 1]) {
      const bud = g(v, j * 0.071, 0.173, 0.039);
      bud.rotation.z = -j * 0.615;
      shard(bud, 0, 0, 0, 0.084, gold);
    }
    bake(v);
    pieces.push(v);
  }
  add(S, new T.HemisphereLight(0xdcefff, 0x8a7a58, 1.55));
  add(S, new T.DirectionalLight(0xffe4b0, 2.5), 5.5, 6.2, 4.2);
  add(S, new T.DirectionalLight(0x9fd4ff, 1.25), -4, 5, -4);
  const flare = add(world, new T.PointLight(0xffad43, 0, 3));
  const champions = palette.map((c, f) => {
    const fig = fighter(f);
    fig.arm.rotation.z = -0.26;
    let m = bake(fig.p);
    fig.root.removeFromParent();
    return m;
  });
  const closeUps = [];
  const fineOf = (f) =>
    (closeUps[f] ??= (() => {
      const fig = fighter(f, true);
      fig.arm.rotation.z = -0.26;
      const m = bake(fig.p);
      fig.root.removeFromParent();
      return m;
    })());
  // the garrison of the place being looked at wears its fine model
  const dress = () =>
    units.forEach((u, i) => {
      const f = u.userData.f;
      if (f === undefined || !u.children.length) return;
      const src = i === closeSite ? fineOf(f) : champions[f];
      for (const m of u.children) {
        m.geometry = src.geometry;
        m.material = src.material;
      }
    });
  for (let i = 0; i < K.map.length; i++) {
    const [x, z] = xz[i],
      p = g(world, x, 0, z + 0.1);
    units.push(p);
  }
  // A turntable at the front of the council table shows the selected miniature.
  const stand = g(S, 3.54, 0.035, 6.52),
    exhibit = g(stand, 0, 0.49, 0);
  stand.visible = false;
  cy(stand, leather, 0, 0.174, 0, 1.98, 0.345, 2.1, 48);
  cy(stand, gold, 0, 0.344, 0, 1.99, 0.062, 2.03, 48);
  cy(stand, iron, 0, 0.427, 0, 1.87, 0.113, 1.94, 48);
  for (let i = 0; i < 32; i++) {
    const j = (2 * pi * i) / 32;
    box(stand, gold, 1.78 * sin(j), 0.489, 1.78 * cos(j), 0.044, 0.02, i % 4 ? 0.081 : 0.17).rotation.y = j;
  }
  bake(stand);
  let displayed = -1;
  const podium = g(S, 0, 0, 0);
  cy(podium, iron, 0, 0.328, 0, 1.16, 0.65, 1.4, 16);
  cy(podium, gold, 0, 0.671, 0, 1.22, 0.07, 1.26, 16);
  const hero = g(podium, 0, 0.71, 0);
  // One fine duellist per faction; the other side of the table gets a copy sharing its geometry.
  const duos = [[], []];
  const duellist = (f) => {
    const a = fighter(f, true);
    // One draw per articulated part, including moving wings.
    for (const part of [a.arm, ...a.wings]) {
      part.removeFromParent();
      bake(part);
    }
    a.body.removeFromParent();
    bake(a.p);
    bake(a.body);
    a.p.add(a.body);
    a.body.add(a.arm, ...a.wings);
    a.p.userData.part = 'p';
    a.body.userData.part = 'body';
    a.arm.userData.part = 'arm';
    a.wings.forEach((w, k) => (w.userData.part = 'wing' + k));
    a.root.visible = false;
    return a;
  };
  const twin = (a) => {
    const root = a.root.clone(),
      part = {};
    root.traverse((o) => o.userData.part && (part[o.userData.part] = o));
    world.add(root);
    return { root, f: a.f, p: part.p, body: part.body, arm: part.arm, wings: a.wings.map((_, k) => part['wing' + k]) };
  };
  const duo = (side, f) => (duos[side][f] ??= side ? twin(duo(0, f)) : duellist(f));
  // sculpt them one by one while the table is quiet, so a first battle does not stutter
  let warmed = false;
  const warm = (s) => {
    if (warmed || s.phase !== 'play') return;
    warmed = true;
    [...new Set(s.players.map((v) => v.f).concat(6))].forEach((f, k) => setTimeout(() => duo(1, f), 1500 + k * 700));
  };
  for (let i = 0; i < 47; i++) sparks.push(ball(world, i % 2 ? plain : ice, 0, 0, 0, 0.02, 0.02, 0.02));
  const arrow = g(world),
    breath = g(world);
  rod(arrow, leather, [-0.39, 0, 0], [0.15, 0, 0], 0.014);
  rod(arrow, steel, [0.13, 0, 0], [0.256, 0, 0], 0.069, 0.003);
  for (let j of [-1, 1]) rod(arrow, green, [-0.23, 0, 0], [-0.387, j * 0.053, 0], 0.022);
  arrow.visible = breath.visible = false;
  for (let j = 0; j < 21; j++)
    ball(breath, new T.MeshBasicMaterial({ color: [0xff7931, 0xffce52, 0xffef99][j % 3] }), 0, 0, 0, 1, 1, 1);
  const trail = new T.Mesh(
    new T.RingGeometry(0.82, 0.93, 32, 1, 0, 1.77),
    new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }),
  );
  world.add(trail);
  trail.visible = false;
  const shock = mesh(
    world,
    new T.RingGeometry(0.885, 1, 48),
    new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }),
  );
  shock.rotation.x = -pi / 2;
  shock.visible = false;
  const path = g(world),
    steps = [];
  for (let j = 0; j < 5; j++) {
    const p = g(path);
    for (const q of [-1, 1]) rod(p, plain, [-0.093, 0, 0.105 * q], [0.05, 0, 0], 0.032);
    steps.push(p);
  }
  // Animate reinforcements, friendly movement and fort construction on the actual tiles.
  let arrival = null,
    focusBlend = new T.Vector3(),
    effectiveZoom = 1;
  let state,
    sel = -1,
    goals = [],
    target = -1,
    mode = 'Tisch',
    zoom = 1,
    angle = 0,
    fight = null,
    previous = 0,
    stamp = 0,
    dirty = true;
  const badgeCamera = new T.Matrix4(),
    badgeProjection = new T.Matrix4(),
    point = new T.Vector3();
  let labelsDirty = true;
  function update(s, from = -1, legal = [], to = -1, me) {
    labelsDirty = true;
    if (me !== undefined) mine = me;
    if (state && s.seq === state.seq + 1 && !s.battle && s.phase === 'play' && s.current === state.current) {
      const i = s.tiles.findIndex((v, i) => v.n > state.tiles[i].n || (v.fort && !state.tiles[i].fort));
      if (i >= 0) {
        if (arrival) {
          const { i: j, fort } = arrival,
            prev = fort ? pins[j].fort : units[j];
          prev.scale.setScalar(1);
          prev.position.set(fort ? 0 : xz[j][0], 0, fort ? 0 : xz[j][1] + 0.1);
        }
        const from = s.tiles.findIndex((v, i) => v.n < state.tiles[i].n);
        arrival = { i, from, fort: s.tiles[i].fort && !state.tiles[i].fort, start: performance.now() };
      }
    }
    if (state && s.seq > state.seq) {
      const i = s.tiles.findIndex((v, j) => v.owner >= 0 && v.owner !== state.tiles[j].owner);
      if (i >= 0) claim = { i, start: performance.now() };
    }
    state = s;
    warm(s);
    sel = from;
    podium.visible = s.phase === 'gameOver';
    if (podium.visible) {
      const winner = s.players.map((v, i) => ({ f: v.f, value: K.rank(s, i) })).sort((a, b) => b.value - a.value)[0];
      hero.clear();
      hero.add(fineOf(winner.f).clone());
      hero.rotation.y = -1.05;
    }

    world.visible = !podium.visible;
    target = to;
    goals = legal;
    dirty = true;
    paintMap(s, from, legal, to);
    s.tiles.forEach((v, i) => {
      const f = s.players[v.owner]?.f ?? 6,
        u = units[i],
        q = pins[i];
      q.pin.visible = f !== 6;
      q.fort.visible = v.fort;
      q.cloth.material = mats[palette[f]] ??= new T.MeshStandardMaterial({ color: palette[f] });

      const home = K.map[i].terrain === 'Burg',
        count = f === 6 ? 0 : Math.min(v.n, home ? 2 : 3);
      u.userData.f = f;
      if (u.userData.key !== f + '-' + count) {
        u.clear();
        u.userData.key = f + '-' + count;
        for (let k = 0; k < count; k++) {
          const m = (i === closeSite ? fineOf(f) : champions[f]).clone();
          u.add(m);
          m.scale.setScalar((count === 1 ? 0.438 : count === 2 ? 0.36 : 0.29) * (f === 5 ? 0.85 : 1));
          m.position.set(
            count === 1 ? 0 : k === 0 ? -0.231 : k === 1 ? 0.231 : 0,
            K.map[i].terrain === 'Dorf' ? 0.065 : 0,
            k === 2 ? 0.54 : count === 3 ? 0.155 : 0.285,
          );
          if (K.map[i].terrain === 'Wald') {
            const [x, z] = fromCamp(i, m.position.x, k === 2 ? 0.594 : count === 3 ? 0.245 : 0.34);
            m.position.set(x, 0, z - 0.1);
          }
          if (K.map[i].terrain === 'Dorf') {
            m.scale.multiplyScalar(0.71);
            m.position.x *= 0.735;
            m.position.z = k === 2 ? 0.404 : count === 3 ? 0.103 : 0.172;
          }
          if (i === 0) {
            m.scale.multiplyScalar(0.81);
            m.position.y = 0.095;
            m.position.z = k === 2 ? 0.482 : count === 3 ? 0.154 : 0.235;
          }
          if (K.map[i].terrain === 'Schrein') {
            m.position.z += 0.106;
            m.scale.multiplyScalar(0.835);
          }
          if (home) {
            m.position.set(k ? 0.489 : -0.489, 0, 0.548);
            m.scale.setScalar(f === 5 ? 0.26 : 0.315);
          }
          m.rotation.y = -1.94 + (k === 1 ? -0.61 : 0);
        }
      }
      u.visible = v.n > 0;
      let b = badges[i],
        owner = K.factions[f];
      b.textContent = (v.fort ? '▥ ' : '') + v.n;
      b.dataset.kind = owner ? 'realm' : v.n === 1 ? 'quiet' : 'guard';
      b.dataset.place = K.map[i].terrain;
      b.title = K.map[i].name + ' · ' + K.map[i].terrain + ' · ' + (owner?.[0] || 'Frei') + ' · ' + v.n;
      if (i === 0) {
        const ward = K.protectedThrone(s);
        b.style.boxShadow = ward ? '0 0 0 2px #fff3ac, 0 0 12px #61dfff' : '';
        if (ward) {
          b.textContent = '⛨ ' + v.n;
          b.title += ' · Geschützt bis Ende Runde ' + s.throneUntil;
        }
      }
      b.setAttribute('aria-label', b.title);
      b.style.setProperty('--ink', owner?.[1] || '#e4d7b6');
      b.className = 'badge ' + (i === from || i === to ? 'picked' : legal.includes(i) ? 'legal' : owner ? 'owned' : '');
    });
  }
  const caster = new T.Raycaster(),
    canvas = R.domElement;

  const ripple = mesh(
    world,
    new T.RingGeometry(0.947, 1, 48),
    new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false }),
  );
  ripple.rotation.x = -pi / 2;
  ripple.visible = false;
  let drag = null,
    closeSite = -1,
    detailAngle = 0,
    desiredAngle = 0,
    desiredDistance = 4.2,
    detailDistance = 4.2,
    claim = null,
    hiddenKey = '';
  let crossing = -1;
  const connections = crossings.map(({ x, z }) =>
    K.map
      .map((a) => a.i)
      .sort((a, b) => Math.hypot(xz[a][0] - x, xz[a][1] - z) - Math.hypot(xz[b][0] - x, xz[b][1] - z))
      .slice(0, 2),
  );
  function setSite(id, preview = false, span = -1) {
    const changed = crossing !== span;
    crossing = span;
    if (closeSite >= 0) {
      pins[closeSite].fort.visible = state.tiles[closeSite].fort;
      if (id >= 0) {
        units[id].visible = state.tiles[id].n > 0;
        pins[id].fort.visible = state.tiles[id].fort;
        pins[id].pin.visible = state.tiles[id].owner >= 0;
      }
    }
    if (preview) pins[id].fort.visible = true;
    if (id !== closeSite || changed) {
      detailAngle = 0.19;
      detailDistance =
        id < 0
          ? 5
          : K.map[id].terrain === 'Burg'
            ? 7.52
            : K.map[id].terrain === 'Dorf'
              ? 5.81
              : id === 0
                ? 8.23
                : K.map[id].terrain === 'Schrein'
                  ? 7.68
                  : 5.72;
    }
    if (span >= 0) {
      detailAngle = crossings[span].angle + 0.28;
      detailDistance = 1.64;
    }
    desiredAngle = detailAngle;
    desiredDistance = detailDistance;
    closeSite = id;
    dress();
    drag = null;
    dirty = true;
  }
  function rayPick(e) {
    caster.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, C);
    const hit = caster.intersectObjects([...sceneryHits, ...hits], false)[0];
    return hit ? (hit.object.userData.ids?.[hit.instanceId] ?? hit.object.userData.id) : -1;
  }
  // One moving mesh for all wildlife. Wings pivot around each bird's
  // shoulder and the path tangent determines its heading.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const breeze = { value: 0 };
  forestMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = breeze;
    shader.vertexShader =
      'uniform float uWind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          'vec2 root=instanceMatrix[3].xz;',
          'float phase=dot(root,vec2(1.47,0.83));',
          'float gust=sin(uWind*1.6+phase)*0.024+sin(2.23*uWind+phase*1.4)*0.012;',
          'transformed.xz+=vec2(gust,0.53*gust)*position.y*position.y;',
        ].join('\n'),
      );
  };
  relief.solid(forestMat, { freq: 2.4, bump: 0.022, rough: 0, tone: 0.34 });
  meadow = window.realmScatter(T, world, K.map, xz, streams, breeze, relief);
  function distantFir(k) {
    const pts = [],
      rgb = [],
      c = new T.Color();
    for (let n = 0; n < 3; n++) {
      const radius = 0.291 - 0.077 * n,
        h = 0.101 + 0.241 * n;
      c.setHex(pineColors[k][1 + n]);
      for (let j = 0; j < 7; j++) {
        const a = (2 * pi * j) / 7,
          b = (2 * pi * (j + 1)) / 7;
        pts.push(radius * cos(a), h, radius * sin(a), 0, h + 0.421, 0, radius * cos(b), h, radius * sin(b));
        for (let l = 0; l < 3; l++) rgb.push(c.r, c.g, c.b);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    geo.computeVertexNormals();
    return geo;
  }
  const distantTrees = conifers.map((_, k) => distantFir(k));
  function wildlife() {
    const flock = K.map.filter((a) => ['Wald', 'Berg'].includes(a.terrain) || a.i === 14);
    const geo = new T.BufferGeometry(),
      cap = flock.length * 3 * 27;
    // typed arrays made by three itself: one from this frame is foreign to the page that draws
    const xyz = new T.Float32BufferAttribute(cap * 3, 3).setUsage(T.DynamicDrawUsage);
    const rgb = new T.Float32BufferAttribute(cap * 3, 3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position', xyz);
    geo.setAttribute('color', rgb);
    const wing = mesh(world, geo, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }));
    wing.frustumCulled = false;
    const ember = new T.Color(0xff8424),
      snow = new T.Color(0xe4f6ff);
    const white = new T.Color(0xffefd0),
      black = new T.Color(0x2a2022),
      amber = new T.Color(0xffad25),
      blue = new T.Color(0x6aedff);
    return function (t, hide) {
      wing.visible = !economy && !reduced && !fight && state.phase !== 'gameOver';
      if (!wing.visible) return;
      let n = 0;
      for (const { i, terrain } of flock) {
        const detail = closeSite === i,
          forest = terrain === 'Wald';
        if (hide(i) || (!detail && (closeSite >= 0 || (i !== 14 && (forest ? i % 3 : i % 4) !== 1)))) continue;
        const [cx, cz] = xz[i];
        if (terrain === 'Berg' && detail) {
          const hot = cx < -4 && cz < 0;
          for (let k = 0; k < 40; k++) {
            const phase = k * 2.39,
              u = (0.218 * t + k * 0.472) % 1;
            const x = cx + (0.72 * sin(phase) + 0.093 * sin(u * 6 + phase)) * (hot ? 0.46 : 1);
            const z = cz - 0.3 + 0.41 * cos(phase * 3);
            const y = hot ? 0.78 + 0.926 * u : 1.75 - 1.6 * u;
            const r = (hot ? 0.017 : 0.012) * sin(pi * u),
              color = hot ? ember : snow;
            xyz.setXYZ(n, x - r, y, z);
            xyz.setXYZ(n + 1, x + r, y, z);
            xyz.setXYZ(n + 2, x, y + r * 2, z);
            for (let l = 0; l < 3; l++) rgb.setXYZ(n++, color.r, color.g, color.b);
          }
        }
        for (let j = 0; j < (detail ? 3 : 2); j++) {
          const phase = i * 1.627 + j * 2.091,
            u = t * (forest ? 0.61 + 0.14 * j : 0.448 + j * 0.035) + phase;
          const rx = 0.654 + 0.103 * j,
            rz = 0.524 + 0.06 * j;
          const x = cx + cos(u) * rx,
            z = cz + sin(u) * rz;
          const yaw = Math.atan2(rx * sin(u), rz * cos(u)),
            bank = forest ? 0.04 : 0.19 + 0.092 * sin(u * 2 + phase);
          const heading = cos(yaw),
            a = sin(yaw);
          const y =
            (forest ? 0.538 + 0.096 * j : i === 14 ? 1.47 + j * 0.099 : 1.524 + j * 0.09) + 0.106 * sin(2 * u + j);
          const flap = forest
            ? sin(13 * t + phase)
            : 0.15 + 0.05 * sin(u * 4) + 0.56 * sin(8.15 * t + phase) * Math.pow(0.5 + 0.5 * cos(u * 3.1), 3);
          const size = forest ? 0.042 : detail ? 0.117 : 0.096;
          const dot = (l, h, d, c) => {
            const side = l * cos(bank) - h * sin(bank);
            xyz.setXYZ(
              n,
              x + size * (side * heading - d * a),
              y + size * (h * cos(bank) + l * sin(bank)),
              z + size * (side * a + d * heading),
            );
            rgb.setXYZ(n++, c.r, c.g, c.b);
          };
          for (const j of [-1, 1]) {
            const col = forest ? (i % 2 ? amber : blue) : black;
            dot(0, 0, 0.37, col);
            dot(j * 0.58, flap * 0.71, 0.132, col);
            dot(0, 0, -0.269, col);
            dot(0, 0, -0.269, col);
            dot(j * 0.58, flap * 0.71, 0.132, col);
            dot(j, flap, forest ? 0.27 : -0.319, forest ? white : col);
            if (!forest) {
              dot(-0.122, 0, 0.044, white);
              dot(j * 0.19, 0.01, -0.614, white);
              dot(0.122, 0, 0.044, white);
            }
          }
        }
      }
      geo.setDrawRange(0, n);
      for (const a of [xyz, rgb]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * 3);
        a.needsUpdate = true;
      }
    };
  }
  const fly = wildlife();
  function landscapeFrame(now, t, dt) {
    const duelSite = fight && fight.k > 0.135 && fight.k < 0.885 ? fight.e.to : -1;
    const foreground = (i) => {
      if (crossing >= 0) {
        const c = crossings[crossing],
          x = xz[i][0] - c.x,
          z = xz[i][1] - c.z;
        return Math.hypot(x, z) < 2 && x * sin(detailAngle) + z * cos(detailAngle) > 0.89;
      }
      if (closeSite < 0 || i === closeSite) return false;
      const x = xz[i][0] - xz[closeSite][0],
        z = xz[i][1] - xz[closeSite][1];
      return (
        x * sin(detailAngle) + z * cos(detailAngle) > 1 &&
        Math.abs(x * cos(detailAngle) - z * sin(detailAngle)) < 1.89 &&
        Math.hypot(x, z) < 4.2
      );
    };
    const hide = (i) =>
      foreground(i) ||
      (duelSite >= 0 &&
        (duelSite === i ||
          (xz[i][1] > xz[duelSite][1] &&
            Math.abs(xz[i][0] - xz[duelSite][0]) < 2.1 &&
            xz[i][1] - xz[duelSite][1] < 5)));
    breeze.value = economy || reduced ? 0 : t;
    fly(t, hide);
    const key =
      crossing +
      '/' +
      duelSite +
      '/' +
      closeSite +
      '/' +
      (closeSite < 0 ? '' : Math.round(detailAngle * 80)) +
      '/' +
      economy;
    const moved = key !== hiddenKey;
    if (moved || meadow.stale)
      meadow.pack(
        (i) =>
          hide(i) || (closeSite >= 0 && Math.hypot(xz[i][0] - xz[closeSite][0], xz[i][1] - xz[closeSite][1]) > 5.3),
        economy,
      );
    if (moved) {
      hiddenKey = key;
      places.forEach((v, i) => {
        v.visible = !hide(i);
        const geo = v.children[v.children.length - 1].geometry;
        if (geo?.userData.low) geo.setIndex(economy && i !== closeSite ? geo.userData.low : null);
        if (closeSite >= 0 && (i !== closeSite || crossing >= 0)) {
          units[i].visible = !foreground(i) && state.tiles[i].n > 0;
          pins[i].pin.visible = !foreground(i) && state.tiles[i].owner >= 0;
          pins[i].fort.visible = !foreground(i) && state.tiles[i].fort;
        }
      });
      groves.forEach((v, k) => {
        v.geometry = economy && closeSite < 0 ? distantTrees[k] : conifers[k];
        let count = 0;
        for (const { i, matrix } of trunks[k]) {
          if (hide(i) || (closeSite >= 0 && Math.hypot(xz[i][0] - xz[closeSite][0], xz[i][1] - xz[closeSite][1]) > 5.3))
            continue;
          v.setMatrixAt(count, matrix);
          v.userData.ids[count++] = i;
        }
        v.count = count;
        v.boundingSphere = null;
        v.instanceMatrix.needsUpdate = true;
      });
    }
    mills.forEach((mill) => {
      const { i, axle } = mill;
      axle.visible = !hide(i);
      const goal =
        (state.tiles[i].owner >= 0 ? 0.71 : 0.34) * (1 + 0.12 * sin(t * 0.68 + i) + 0.06 * sin(t * 1.27 - i));
      mill.speed += (goal - mill.speed) * (1 - Math.exp(-dt * 2));
      axle.rotation.z += mill.speed * dt;
    });
    life.update(t, hide, !economy);
    streaks.offset.y = (t * 0.75) % 1;
    extras.forEach(({ i, obj, move }) => {
      obj.visible = !hide(i);
      move?.(t);
    });
    beacons.forEach(({ i, q }) => {
      q.visible = !hide(i);
      q.rotation.y = t * 0.56 + i + 0.072 * sin(t * 0.93 + i);
      q.position.y = 0.824 + 0.039 * sin(t * 1.37 + i);
    });
    if (claim) {
      const { i, start } = claim,
        k = clamp((now - start) / 1050),
        tile = state.tiles[i];
      if (!fight) {
        const flag = pins[i].pin;
        flag.scale.y = smooth(k * 2.7) + 0.096 * sin(pi * clamp((k - 0.38) * 3.3));
        ripple.position.set(xz[i][0], 0.067, xz[i][1]);
        ripple.scale.setScalar(0.32 + 1.12 * smooth(k));
        ripple.material.color.setHex(palette[state.players[tile.owner]?.f ?? 6]);
        ripple.material.opacity = 1 - k;
        ripple.visible = k < 1;
      } else ripple.visible = false;
      if (k === 1) claim = null;
    }
  }
  canvas.oncontextmenu = (e) => {
    e.preventDefault();
    if (fight || mode === 'Halle' || state.phase !== 'play') return;
    if (closeSite >= 0) return;
    const i = rayPick(e);
    if (i >= 0) inspect(i);
  };
  canvas.onpointerdown = (e) => {
    if (fight || e.button !== 0) return;
    drag = [e.clientX, e.clientY, closeSite >= 0 ? detailAngle : angle];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag && Math.abs(e.clientX - drag[0]) > 5) {
      if (closeSite >= 0) desiredAngle = detailAngle = drag[2] + (drag[0] - e.clientX) * 0.011;
      else angle = drag[2] + (drag[0] - e.clientX) * 0.006;
      dirty = true;
    }
  };
  canvas.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 6 && !fight) {
      if (closeSite < 0) {
        const id = rayPick(e);
        if (id >= 0) pick(id);
      }
    }
    drag = null;
  };
  canvas.onpointercancel = () => (drag = null);
  function wheel(e) {
    if (fight || mode === 'Halle' || state.phase !== 'play' || e.ctrlKey) return;
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    const factor = Math.exp(Math.max(-0.19, Math.min(0.19, px * 0.00105)));
    if (closeSite >= 0) {
      desiredDistance = Math.min(9, Math.max(crossing >= 0 ? 1.18 : 3, desiredDistance * factor));
      dirty = true;
    } else setZoom(zoom * factor);
  }
  for (const node of [canvas, $('labels')]) node.addEventListener('wheel', wheel, { passive: false });
  function setZoom(v) {
    if (fight) return;
    zoom = Math.max(0.45, Math.min(v, 1.4));
    dirty = true;
  }
  let economy = lightDevice;
  function resize() {
    C.aspect = innerWidth / innerHeight;
    C.updateProjectionMatrix();
    R.setPixelRatio(
      Math.min(
        economy ? 1 : 1.45,
        devicePixelRatio,
        Math.sqrt((economy ? 850000 : 2200000) / (innerWidth * innerHeight)),
      ),
    );
    R.setSize(innerWidth, innerHeight);
    dirty = true;
  }
  onresize = resize;
  resize();
  function finish() {
    if (!fight) return;
    shock.visible = trail.visible = false;
    fight.a.root.visible = fight.b.root.visible = arrow.visible = breath.visible = false;

    fight = null;
    flare.intensity = 0;
    sparks.forEach((m) => (m.visible = false));
    pins.forEach((p) => {
      p.pin.scale.setScalar(1);
      p.pin.rotation.z = 0;
    });
    update(state, sel, goals, target);
  }
  function duel(e) {
    finish();
    const a = duo(0, state.players[e.att].f),
      b = duo(1, state.players[e.def]?.f ?? 6);
    fight = { e, a, b, k: 0 };
    drag = null;
    dirty = true;
    $('labels').hidden = true;
  }
  const clamp = (v) => Math.min(1, Math.max(0, v)),
    smooth = (v) => {
      v = clamp(v);
      return v * v * (3 - 2 * v);
    };
  const focus = new T.Vector3(),
    eye = new T.Vector3();
  let motionTime = 0,
    deadline = 0;
  document.addEventListener('visibilitychange', () => {
    previous = deadline = 0;
    dirty = true;
  });
  function animate(now) {
    requestAnimationFrame(animate);
    if (!state || document.hidden) return;
    // Follow every display refresh during interaction and in normal quality.
    const ms = reduced ? 1000 / 15 : economy ? 1000 / 30 : 0;
    if (ms && !dirty && !fight && !claim && !arrival && now + 0.6 < deadline) return;
    deadline = dirty || now - deadline > ms ? now + ms : deadline + ms;
    const dt = previous ? Math.min(0.08, Math.max(0, now - previous) / 1000) : 1 / 60;
    previous = now;
    motionTime += dt;
    const easeCamera = reduced ? 1 : 1 - Math.exp(-dt * 21);
    if (closeSite >= 0) {
      detailAngle += (desiredAngle - detailAngle) * easeCamera;
      detailDistance += (desiredDistance - detailDistance) * easeCamera;
      if (Math.abs(desiredAngle - detailAngle) < 0.0005) detailAngle = desiredAngle;
      if (Math.abs(desiredDistance - detailDistance) < 0.00015) detailDistance = desiredDistance;
    }
    dirty = closeSite >= 0 && (detailAngle !== desiredAngle || detailDistance !== desiredDistance);
    if (arrival) {
      const { i, from, fort, start } = arrival,
        m = fort ? pins[i].fort : units[i];
      const u = fight ? 1 : clamp((now - start) / 510),
        a = smooth(u);
      const [x, z] = xz[i],
        [fx, fz] = xz[from] || xz[i];
      m.position.set(fort ? 0 : x + (fx - x) * (1 - a), 0.62 * sin(pi * u), fort ? 0 : z + 0.1 + (fz - z) * (1 - a));
      m.scale.setScalar(0.68 + 0.32 * a + 0.13 * sin(pi * u));
      if (fort) {
        m.position.y = 0;
        m.scale.set(1, Math.max(0.001, a), 1);
      }
      if (u === 1) arrival = null;
    }
    let t = reduced ? 0 : motionTime;
    weather(t, state.phase === 'gameOver');
    trim.rotation.y = t * 0.012;
    const end = state.phase === 'gameOver',
      lobby = mode === 'Halle',
      flat = mode === 'Karte';
    focus.set(0, 0, 0);
    effectiveZoom *= Math.pow(zoom / effectiveZoom, easeCamera);
    if (Math.abs(effectiveZoom - zoom) < 0.00006) effectiveZoom = zoom;
    else dirty = true;
    const fit = Math.max(1, (innerWidth < 760 ? 1.04 : 1.42) / C.aspect),
      dist = effectiveZoom * fit * (flat ? 36.8 : innerWidth < 700 ? 33.1 : 31.3);
    let pitch = flat ? 1.561 : innerWidth < 700 ? 1.14 : 0.805;
    if (sel >= 0 && zoom < 1) focus.set(xz[sel][0], 0, xz[sel][1]).multiplyScalar(scale * (1 - zoom ** 2));
    focusBlend.lerp(focus, easeCamera);
    if (focusBlend.distanceToSquared(focus) > 0.0000001) dirty = true;
    else focusBlend.copy(focus);
    focus.copy(focusBlend);
    eye.set(sin(angle) * dist * cos(pitch), dist * sin(pitch), cos(angle) * dist * cos(pitch)).add(focus);
    stand.visible = lobby && displayed >= 0 && innerWidth > 850;
    if (stand.visible) exhibit.rotation.y = -2.17 + 0.235 * sin(t * 0.71);
    if (lobby) {
      // low over the water, so the horizon and the sky are in the picture
      eye.set(4.5 * sin(t * 0.06), 8.4, 25);
      focus.set(state && innerWidth > 850 ? -0.96 : 0, 2.9, -3);
    }
    if (end) {
      eye.set(1.4 * sin(t * 0.46), 4.1, 8.52);
      focus.set(0, 1.61, 0);
      hero.rotation.y = -1.05 + 0.28 * sin(t * 0.65);
    }
    if (closeSite >= 0) {
      const [x, z] = xz[closeSite];
      const d = detailDistance * Math.max(1, 0.895 / C.aspect, Math.min(1.38, 540 / innerHeight)),
        city = K.map[closeSite].terrain === 'Dorf',
        r = (city ? 0.612 : 0.782) * d;
      focus
        .set(
          x,
          K.map[closeSite].terrain === 'Burg'
            ? 0.564
            : K.map[closeSite].terrain === 'Dorf'
              ? 0.339
              : closeSite === 0
                ? 0.88
                : K.map[closeSite].terrain === 'Schrein'
                  ? 0.758
                  : 0.41,
          z,
        )
        .multiplyScalar(scale);
      eye
        .set(x + r * sin(detailAngle), 0.41 + (city ? 0.79 : 0.615) * d, z + r * cos(detailAngle))
        .multiplyScalar(scale);
    }
    if (crossing >= 0) {
      const { x, z } = crossings[crossing],
        d = detailDistance * Math.max(1, 0.782 / C.aspect);
      focus.set(x, 0.121, z).multiplyScalar(scale);
      eye
        .set(x + d * 0.91 * sin(detailAngle), 0.121 + 0.421 * d, z + d * 0.91 * cos(detailAngle))
        .multiplyScalar(scale);
    }
    let currentZoom = 0;
    if (fight) {
      const { e, a, b, k } = fight;
      const ease = (v, w) => smooth((k - v) / w),
        pulse = (v, w) => sin(pi * clamp((k - v) / w));
      currentZoom = ease(0.04, 0.29) - ease(0.83, 0.17);
      const [x, z] = xz[e.to],
        [fx, fz] = xz[e.from];
      const drift = ease(0.34, 0.45);
      const cam = new T.Vector3(
        x - 0.42 + 0.85 * drift,
        2.02 + 0.18 * drift,
        z + (4.55 - 0.25 * drift) * Math.max(1, 1.09 / C.aspect),
      ).multiplyScalar(scale);
      eye.lerp(cam, currentZoom);
      focus.lerp(new T.Vector3(x, 0.5, z).multiplyScalar(scale), currentZoom);
      let close = ease(0.01, 0.27),
        win = e.taken ? ease(0.689, 0.147) : 0,
        impact = pulse(0.489, 0.062) + pulse(0.626, 0.064);
      pins[e.to].fort.visible = state.tiles[e.to].fort && (k < 0.13 || (k > 0.89 && !e.taken && e.attack !== 2));
      eye.y += 0.018 * impact;
      const hammer = e.attack === 2 || a.f === 2;
      const wave = clamp((k - 0.489) / 0.129);
      shock.visible = wave > 0 && wave < 1;
      shock.position.set(x + 0.29, 0.057, z + 0.2);
      shock.scale.setScalar((hammer ? 1.41 : 0.93) * Math.sqrt(wave));
      shock.material.opacity = 0.88 * (1 - wave) ** 2;
      shock.material.color.setHex(hammer ? 0xffbe4d : palette[a.f]);
      const slash = clamp((k - 0.445) / 0.093);
      trail.visible = slash > 0 && slash < 1 && a.f !== 1 && a.f !== 5;
      trail.position.set(x - 0.527, 0.731, z + 0.451);
      trail.rotation.z = 0.81 - slash * 2.35;
      trail.material.opacity = 0.49 * sin(slash * pi);
      trail.material.color.setHex(a.f === 4 ? 0x9abaff : a.f === 3 ? 0xff933e : 0xffeba1);

      units.forEach((v, i) => {
        if (i === e.from || i === e.to || (k > 0.095 && k < 0.855 && Math.hypot(xz[i][0] - x, xz[i][1] - z) < 5))
          v.visible = false;
        else v.visible = !!state.tiles[i].n;
      });
      pins.forEach(({ pin, fort }, i) => {
        if (i === e.to) return;
        const near = Math.hypot(xz[i][0] - x, xz[i][1] - z) < 4;
        pin.visible = K.map[i].terrain !== 'Burg' && state.tiles[i].owner >= 0 && (!near || k < 0.095 || k > 0.855);
        fort.visible = state.tiles[i].fort && (!near || k < 0.095 || k > 0.855);
      });
      const flag = pins[e.to].pin;
      flag.visible = (e.def >= 0 && (k < 0.125 || k > 0.84)) || (!!e.taken && k > 0.76);

      pins[e.to].cloth.material =
        mats[palette[state.players[k < 0.757 || !e.taken ? e.def : e.att]?.f ?? 6]] || mats[iron];
      flag.scale.setScalar(e.taken ? 1 - ease(0.62, 0.119) + ease(0.76, 0.11) : 1);
      flag.rotation.z = e.taken ? -(ease(0.62, 0.119) - ease(0.74, 0.02)) : 0;
      a.root.visible = b.root.visible = true;
      const back = !e.taken ? ease(0.74, 0.22) : 0,
        af = a.f;
      const reach = af === 5 || af === 1 ? 1.03 : 0.678;
      // Bend the approach around the sentry when coming from camera right.
      const bend = fx > x + 0.4 ? (fz < z ? -0.96 : 1.04) : 0;
      let step = close - back,
        ax =
          fx +
          (x - reach - fx) * step +
          win * reach +
          (af === 1 || af === 5 ? 0 : af === 3 ? 0.255 : 0.184) * pulse(0.431, 0.121) -
          0.08 * pulse(0.37, 0.09) -
          (e.lost ? 0.15 : 0) * pulse(0.63, 0.1);
      a.root.position.set(
        ax,
        (0.21 + (K.distance(e.from, e.to) > 1 ? 1.57 : 0)) * pulse(0.01, 0.27) + 0.14 * pulse(0.69, 0.146),
        fz + (z + 0.19 - fz) * step + bend * sin(pi * step),
      );
      a.root.rotation.y =
        -Math.atan2(z - fz, x - reach - fx) * (1 - close) - (af === 3 ? 0.095 : 0.28) * close - 0.9 * win;
      for (const who of [a, b])
        who.wings.forEach((w, i) => (w.rotation.x = (i ? 1 : -1) * (0.51 + 0.23 * sin(t * 5) + 0.28 * impact)));
      a.p.rotation.z = e.lost === e.left ? ease(0.64, 0.082) * 1.44 : 0;
      a.root.scale.setScalar(0.626 * (1 - (e.lost === e.left ? ease(0.6, 0.16) : 0)));
      const load = pulse(0.35, 0.133),
        strike = pulse(0.446, 0.11),
        recover = pulse(0.602, 0.122);
      const swing =
        (af === 2 ? 1.43 : af === 3 ? 1.24 : 0.98) * load - (af === 2 ? 1.14 : 0.94) * strike + 0.45 * recover;
      a.arm.rotation.z =
        af === 5
          ? 0.18 * load - 0.26 * strike
          : af === 1
            ? 0.4 + 0.35 * load - 0.54 * strike
            : (af === 3 ? -0.46 : -0.22) + swing;
      const shot = (k - 0.427) / 0.065;
      arrow.visible = af === 1 && shot >= 0 && shot < 1;
      arrow.position.set(ax + 0.34 + shot * 0.89, 0.79 + 0.07 * sin(shot * pi), z + 0.29);
      breath.visible = af === 5 && shot >= 0 && shot < 1.6;
      if (breath.visible)
        breath.children.forEach((v, i) => {
          const distance = clamp(shot * 1.5 - i * 0.036);
          v.position.set(
            ax + 0.66 + distance * 0.88,
            0.87 + 0.115 * cos(i + t * 28),
            z + 0.18 + 0.141 * sin(i + t * 18),
          );
          v.scale.setScalar((0.032 + 0.086 * distance) * sin(pi * clamp(shot / 1.6)));
        });
      a.body.rotation.z = swing * 0.161 + 0.022 * sin(t * 3) + (e.lost ? 0.29 * pulse(0.628, 0.093) : 0);
      const fell = e.kills === e.right ? ease(0.645, 0.099) : 0;
      b.root.position.set(
        x + 0.59 + (e.kills ? 0.21 : 0.07) * pulse(0.49, 0.11) - 0.125 * pulse(0.573, 0.1) + 0.2 * fell,
        0.34 * fell,
        z + 0.19,
      );
      b.root.rotation.y = pi + 0.28;
      b.body.rotation.z = 0.022 * sin(t * 3 + 1) - 0.113 * pulse(0.565, 0.101);
      b.arm.rotation.z =
        b.f === 1 ? 0.31 - 0.72 * pulse(0.57, 0.104) : -0.29 + 0.95 * pulse(0.498, 0.111) - 0.91 * pulse(0.57, 0.11);
      b.p.rotation.z = 0.27 * pulse(0.49, 0.092) + fell * 1.35;
      b.root.scale.setScalar(0.61 * (1 - (fell ? ease(0.665, 0.08) : 0)));
      const p = k < 0.626 ? 0.489 : 0.626,
        h = (k - p) / 0.157;
      flare.position.set(x + 0.12, 0.93, z + 0.58);
      flare.color.setHex(k < 0.61 ? [0xffedb5, 0xa0ffce, 0xffbb39, 0xff6a28, 0xb183ff, 0xff5221][af] : 0xffc369);
      flare.intensity = impact * (hammer ? 4.5 : 2.9);
      sparks.forEach((m, j) => {
        m.visible = h > 0 && h < 1;
        if (m.visible) {
          m.position.set(
            x + (p < 0.6 ? 0.19 : -0.26) + sin(j * 38) * h,
            0.87 + cos(j) * h + h * 0.8 - h * h,
            z + 0.34 + sin(j) * h,
          );
          m.scale.setScalar((hammer ? 0.07 : 0.048) * (1 - h));
          m.rotation.z = h * 5;
        }
      });
    }
    S.fog.density = 0.011 * Math.min(1, 35 / Math.max(1, eye.length())) + 0.074 * currentZoom;
    C.position.copy(eye);
    C.lookAt(focus);
    const lift =
      (closeSite >= 0
        ? innerWidth < 600
          ? 0.042
          : crossing >= 0 || ['Burg', 'Schrein', 'Thron'].includes(K.map[closeSite].terrain)
            ? 0.012
            : 0.045
        : lobby || end || innerWidth < 600
          ? 0
          : flat
            ? 0.063
            : 0.098) *
        (1 - currentZoom) +
      currentZoom * (innerHeight < 550 ? 0.068 : 0.049);
    const offset = lift * innerHeight;
    if (!C.view || C.view.offsetY !== offset || C.view.width !== innerWidth || C.view.height !== innerHeight)
      C.setViewOffset(innerWidth, innerHeight, 0, offset, innerWidth, innerHeight);
    C.updateMatrixWorld();
    landscapeFrame(now, t, reduced ? 0 : dt);
    crown.rotation.y = t * 0.365 + 0.054 * sin(t * 0.83);
    crown.position.z = end ? 0 : -0.62;
    crown.position.y = (end ? 3.47 : 1.31) + sin(t * 1.73) * 0.077;
    crown.scale.setScalar(end ? 1.28 : 1);
    let progress = Math.max(...state.players.map((p) => p.score)) / K.target;
    pieces.forEach((p, i) => {
      const goal = end || progress >= (i + 1) / 8 ? 0 : 1;
      const separation = p.userData.gap ?? goal;
      const gap = (p.userData.gap = separation + (goal - separation) * (reduced ? 1 : 1 - Math.exp(-4.3 * dt)));
      p.position.z = 0.43 + gap * (0.075 + 0.017 * sin(t * 1.13 + (i * pi) / 4));
      p.position.y = gap * 0.049 * sin(t * 1.39 + (i * pi) / 4);
    });
    crown.visible = end;
    if (!end) {
      crown.visible = !fight && closeSite <= 0 && crossing < 0;
      crown.position.set(0, 1.519 + 0.039 * sin(t * 1.28), 0.03);
      crown.scale.setScalar(0.762);
    }
    path.visible = closeSite < 0 && sel >= 0 && target >= 0 && !fight && !end && !lobby;
    if (path.visible) {
      let [x, z] = xz[sel],
        [u, v] = xz[target],
        high = K.distance(sel, target) > 1 ? 1.84 : 0.93;
      steps.forEach((m, j) => {
        const k = 0.242 + ((j + motionTime * 1.52) % 5) * 0.11;
        m.position.set(x + (u - x) * k, 0.34 + high * sin(k * pi), z + (v - z) * k);
        m.rotation.y = -Math.atan2(v - z, u - x);
        m.scale.setScalar(sin(((k - 0.242) * pi) / 0.55));
      });
    }
    $('labels').hidden = !!fight || lobby || end || closeSite >= 0;
    if (
      !$('labels').hidden &&
      (labelsDirty || !badgeCamera.equals(C.matrixWorld) || !badgeProjection.equals(C.projectionMatrix))
    ) {
      labelsDirty = false;
      badgeCamera.copy(C.matrixWorld);
      badgeProjection.copy(C.projectionMatrix);
      badges.forEach((b, i) => {
        let v = point
          .set(xz[i][0], 0.26, xz[i][1] + (state.tiles[i].owner === -1 ? 0.75 : 0.87))
          .multiplyScalar(scale)
          .project(C);
        const hidden = Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.12 || v.z > 1 || v.z < -1;
        if (b.hidden !== hidden) b.hidden = hidden;
        if (!hidden)
          b.style.translate =
            ((v.x + 1) * innerWidth * 0.5).toFixed(2) + 'px ' + ((1 - v.y) * innerHeight * 0.5).toFixed(2) + 'px';
      });
    }
    R.render(S, C);
  }
  animate(0);
  return {
    update,
    setSite,
    connections,
    rotateSite(delta) {
      desiredAngle += delta;
      dirty = true;
    },
    duel,
    pose(k, e) {
      if (fight) {
        fight.k = k;
        fight.e = e;
        dirty = true;
      }
    },
    finish,
    display(f) {
      if (!champions[f]) return;
      displayed = f;
      exhibit.clear();
      exhibit.add(fineOf(f).clone());
      exhibit.scale.setScalar(f === 5 ? 2.16 : 2.44);
    },
    setView(v) {
      if (v !== 'Halle') displayed = -1;
      mode = v;
      angle = 0;
      zoom = 1;
      dirty = true;
    },
    scale(f) {
      setZoom(zoom * f);
    },
    get economy() {
      return economy;
    },
    toggleQuality() {
      economy = !economy;
      resize();
    },
    camera: () => C,
    units,
  };
};
