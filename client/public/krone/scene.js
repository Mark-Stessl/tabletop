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
  let mats = {},
    geos = {};
  function mesh(p, geo, c, ...v) {
    let m =
      typeof c == 'number'
        ? (mats[c] ??= new T.MeshStandardMaterial({
            color: c,
            flatShading: true,
            metalness: c === gold || c === steel ? 0.38 : 0.05,
            roughness: 0.54,
          }))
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
    ball = (p, c, ...v) => shape(p, ballG, c, ...v),
    box = (p, c, ...v) => shape(p, boxG, c, ...v);
  function cy(p, c, x, y, z, r, h, b = r, n = 16) {
    let k = [r, h, b, n];
    return mesh(p, (geos[k] ??= new T.CylinderGeometry(r, b, h, n)), c, x, y, z);
  }
  function rod(p, c, a, b, r, t = r) {
    let u = new T.Vector3(...a),
      v = new T.Vector3(...b),
      m = cy(p, c, ...u.clone().lerp(v, 0.5).toArray(), t, u.distanceTo(v), r, 8);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(u).normalize());
    return m;
  }
  function plate(p, c, points, z, d) {
    let s = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return mesh(
      p,
      new T.ExtrudeGeometry(s, { depth: d, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 }),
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
  function fighter(f) {
    let orc = f === 3,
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
      rod(p, iron, [0, 0.86, s * 0.15], [x, 0.34, s * 0.23], 0.149, 0.12);
      ball(p, leather, x, 0.31, s * 0.23, 0.24, 0.14, 0.155);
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
      for (let i = 0; i < 3; i++) rod(body, ivory, [-0.33, 0.5, i * 0.075], [-0.59 - i * 0.066, 1.15, i * 0.075], 0.021);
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
      let weapon = g(arm, 0.45, -0.22, 0);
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
        for (let i = 0; i < 4; i++) ball(body, 0xd18c45, -0.08 - i * 0.114, 0.27 - i * 0.042, j * 0.229, 0.096, 0.095, 0.07);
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
        ball(p, steel, 0.19 * q + 0.158, 0.329, 0.23 * q, 0.119, 0.097, 0.149);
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
    for (const group of [p, body, arm, ...wings]) figures.add(group);
    return { root, p, body, arm, f, wings };
  }
  // Bake static painted details into a single draw per assembly.
  const paint = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72 });
  const enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.43, metalness: 0.18 });
  const figures = new WeakSet();
  function bake(group) {
    group.updateWorldMatrix(true, true);
    const inverse = group.matrixWorld.clone().invert(),
      xyz = [],
      rgb = [],
      remove = [],
      v = new T.Vector3();
    group.traverse((o) => {
      if (!o.isMesh || o.material.map || o.material.transparent || o.material.isMeshBasicMaterial) return;
      const m = inverse.clone().multiply(o.matrixWorld),
        pos = o.geometry.attributes.position,
        idx = o.geometry.index,
        c = o.material.color;
      for (let i = 0; i < (idx ? idx.count : pos.count); i++) {
        v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m);
        xyz.push(v.x, v.y, v.z);
        let tint = 1;
        if (figures.has(group)) {
          const normal = o.geometry.attributes.normal;
          const up = normal ? normal.getY(idx ? idx.getX(i) : i) : 0;
          tint = 0.92 + 0.22 * up + 0.045 * sin(v.x * 74 + v.y * 129 + v.z * 43);
        }
        rgb.push(c.r * tint, c.g * tint, c.b * tint);
      }
      remove.push(o);
    });
    remove.forEach((o) => o.removeFromParent());
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    geom.computeVertexNormals();
    return mesh(group, geom, figures.has(group) ? enamel : paint);
  }
  const world = g(S),
    room = g(S),
    woods = g(world),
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
    return [
      x +
        0.22 * sin(1.81 * z + 0.57 * x) +
        0.126 * cos(2.84 * x - 2 * z) +
        0.069 * sin(7 * x + 4 * z) +
        0.032 * sin(15 * z - 9 * x),
      z +
        0.21 * cos(1.81 * x - 0.67 * z) +
        0.13 * sin(2.5 * z + 2.3 * x) +
        0.068 * cos(6 * z - 5 * x) +
        0.033 * sin(12 * x + 7 * z),
    ];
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
  // Two spring-fed rivers, gravel banks and timber crossings.
  for (const [x, z, rot] of [
    [-2.8, 2.05, 0.48],
    [3.08, -2.25, -0.245],
  ]) {
    land.save();
    land.translate(x, z);
    land.rotate(rot);
    const p = new Path2D();
    p.moveTo(-0.42, -6.14);
    p.bezierCurveTo(-1.83, -2.41, 1.1, -1.46, 0, 0);
    p.bezierCurveTo(-1.27, 2.27, x > 0 ? 4.1 : 1.3, 2.9, 0.26, 7.8);
    p.bezierCurveTo(0.12, 8.52, -1.12, 9.12, -0.36, 11.8);
    for (const [w, col] of [
      [0.49, '#463319'],
      [0.438, '#b3af68'],
      [0.34, '#95dfc7'],
      [0.295, '#25898c'],
      [0.189, '#115970'],
    ])
      stroke(land, p, w, col);
    wash(-0.42, -6.14, 0.64, '#10536b');
    for (let j = 0; j < 5; j++) {
      land.fillStyle = ['#aaca95', '#379999', '#156472', '#196677', '#4ba2a3'][j];
      land.beginPath();
      land.ellipse(-0.42, -6.14, 0.39 - 0.036 * j, 0.53 - 0.053 * j, 0.57, 0, pi * 2);
      land.fill();
    }
    land.rotate(0.5);
    land.fillStyle = '#482517';
    land.fillRect(-0.44, -0.16, 0.88, 0.32);
    for (let i = 0; i < 12; i++) {
      land.fillStyle = i % 2 ? '#be8149' : '#daa05c';
      land.fillRect(-0.434 + 0.073 * i, -0.126, 0.065, 0.252);
    }
    land.restore();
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
  for (const [x, z] of xz) wash(x + 0.09, z - 0.05, 1.02, '#1a110a74');
  for (const p of paths) stroke(land, p, 0.128, '#25160a');
  for (const p of paths) stroke(land, p, 0.059, '#b87828');
  for (const p of paths) stroke(land, p, 0.055, '#ffe089');
  const chart = tex(side, (c) => c.drawImage(base, 0, 0));
  chart.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
  let painted = '';
  function paintMap(s, from, legal, to) {
    const key = [...s.tiles.map((t) => t.owner), from, to, ...legal].join('/');
    if (painted === key) return;
    painted = key;
    const c = chart.image.getContext('2d');
    c.resetTransform();
    c.drawImage(base, 0, 0);
    coords(c);
    s.tiles.forEach(({ owner }, i) => {
      const own = owner >= 0,
        active = i === from || i === to,
        open = legal.includes(i);
      if (!own && !active && !open) return;
      const p = paths[i],
        color = own ? K.colors[s.players[owner].f] : '#ffdb65';
      c.save();
      c.clip(p);
      c.fillStyle = color + (own ? '49' : '36');
      c.fill(p);
      if (own) {
        stroke(c, p, 0.364, '#140c1890');
        stroke(c, p, 0.294, color);
        stroke(c, p, 0.094, '#fff0ad');
      }
      if (open || active) {
        const inset = own ? 0.846 : 0.95;
        const [x, z] = xz[i];
        c.translate(x, z);
        c.scale(inset, inset);
        c.translate(-x, -z);
        stroke(c, p, 0.114, '#493318');
        stroke(c, p, 0.081, i === to ? '#ff6027' : active ? '#fffccd' : '#ffe94f');
      }
      c.restore();
    });
    chart.needsUpdate = true;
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
      for (const f of [1, 0.84, 0.18, 1, 0.18, 0.21]) cliffColor.push(0.45 * shade * f, 0.34 * shade * f, 0.25 * shade * f);
      if (k % 2 === 0) ball(rock, rand() < 0.5 ? 0x448c87 : 0x9bd6cc, u, -0.325, v, 0.23, 0.033, 0.188);
      if (rand() < 0.21) ball(rock, 0x645648, u * 1.03, -0.33, v * 1.03, 0.15, 0.13 + rand() * 0.19, 0.13);
    }
  }
  function finishMap() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(top, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    mesh(world, geo, new T.MeshBasicMaterial({ map: chart }));
    const wall = new T.BufferGeometry();
    wall.setAttribute('position', new T.Float32BufferAttribute(cliffs, 3));
    wall.setAttribute('color', new T.Float32BufferAttribute(cliffColor, 3));
    mesh(world, wall, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }));
    bake(rock);
  }
  // The atlas is a single draw. Each landmark is anchored to its own province.
  const landmarks = [];
  const atlas = document.createElement('canvas'),
    cell = lightDevice ? 768 : 1254;
  atlas.width = cell * 2;
  atlas.height = cell;
  const art = new T.CanvasTexture(atlas);
  art.colorSpace = T.SRGBColorSpace;
  const loadArt = (url, index) => {
    const image = new Image();
    image.onload = () => {
      atlas.getContext('2d').drawImage(image, cell * index, 0, cell, cell);
      art.needsUpdate = true;
    };
    image.src = url;
  };
  loadArt('realms.webp', 0);
  loadArt('grove.webp', 1);
  const scenery = new T.BufferGeometry(),
    verts = [],
    uvs = [],
    indices = [];
  function place(i, id, dx, dz, size, flip = false) {
    const [x, z] = xz[i],
      k = landmarks.length * 4;
    landmarks.push({ i, id, x: x + dx, z: z + dz, size });
    const u = (id % 3) / 3 + (id >= 9 ? 1 : 0),
      v = 1 - Math.floor((id % 9) / 3) / 3;
    for (let j = 0; j < 4; j++) {
      verts.push(0, 0, 0);
      uvs.push((u + ((j % 2 === 1) !== flip ? 0.33 : 0.003)) / 2, v - (j < 2 ? 0.33 : 0.003));
    }
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  const sceneryGroup = mesh(world, scenery, new T.MeshBasicMaterial({ map: art, alphaTest: 0.43, side: T.DoubleSide }));
  sceneryGroup.frustumCulled = false;
  function mount() {
    scenery.setAttribute('position', new T.Float32BufferAttribute(verts, 3).setUsage(T.DynamicDrawUsage));
    scenery.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    scenery.setIndex(indices);
  }
  function orient() {
    const pos = scenery.attributes.position,
      cam = C.matrixWorld.elements;
    landmarks.forEach(({ i, x, z, size, id }, n) => {
      const occupied = state.tiles[i].owner >= 0;
      let w = occupied && id >= 6 ? size * 0.73 : size;
      if (fight && Math.hypot(x - xz[fight.e.to][0], z - xz[fight.e.to][1]) < 3.6)
        w *= 1 - smooth((fight.k - 0.065) / 0.126) + smooth((fight.k - 0.835) / 0.14);
      for (let j = 0; j < 4; j++) {
        const a = ((j % 2) - 0.5) * w,
          b = (Math.floor(j / 2) - 0.25) * w;
        pos.setXYZ(
          4 * n + j,
          x + cam[0] * a + cam[4] * b,
          0.031 + cam[5] * w * 0.25 + cam[5] * b,
          z + cam[2] * a + cam[6] * b,
        );
      }
    });
    pos.needsUpdate = true;
  }
  const wood = grain('#673724', true);
  const pins = [];
  function token(i) {
    const a = K.map[i],
      [x, z] = xz[i],
      p = g(world, x, 0, z);
    province(i, p);
    let deco = g(woods, x, 0, z);
    if (a.terrain === 'Burg') place(i, (i - 37) / 4, 0, -0.06, 2.35);
    if (a.terrain === 'Dorf') place(i, [8, 15, 16][Math.floor((i - 20) / 3) % 3], 0, 0.04, 1.65, i % 2 === 0);
    if (a.terrain === 'Berg') place(i, x < -4 && z < 1 ? 17 : i % 2 ? 7 : 11, 0, 0.01, 1.47 + rand() * 0.53, i % 2 === 0);
    if (a.terrain === 'Wald') {
      place(
        i,
        x > 2 && z < 0 ? 13 : z > 3 && i % 2 ? 14 : i % 3 === 0 ? 6 : 12,
        rand() * 0.58 - 0.29,
        0.06,
        1.04 + rand() * 0.53,
        i % 2 === 0,
      );
      if (i % 3 !== 0) place(i, i % 3 === 1 ? 6 : 12, i % 2 ? 0.53 : -0.53, 0.28, 0.59 + rand() * 0.31);
    }
    if (a.terrain === 'Ebene') place(i, 14, 0.45, -0.25, 0.78);
    if (a.terrain === 'Schrein') place(i, 10, 0, -0.025, 1.29, i % 4 === 0);
    if (!i) place(i, 9, 0, 0.16, 2.55);
    for (let j = 0; j < 6; j++)
      ball(
        deco,
        j % 2 ? 0xa38b64 : 0x735b40,
        (j % 2 ? 1 : -1) * (0.78 + rand() * 0.15),
        0.015,
        rand() - 0.5,
        0.064,
        0.03 + 0.09 * rand(),
        0.067,
      );
    let fort = g(p);
    for (let j = -2; j <= 2; j++) {
      let v = j * 0.39;
      cy(fort, iron, 0.8 * sin(v), 0.132, 0.8 * cos(v), 0.154, 0.26, 0.17, 6);
      cy(fort, gold, 0.8 * sin(v), 0.272, 0.8 * cos(v), 0.16, 0.045, 0.16, 6);
    }
    bake(fort);
    fort.visible = false;
    let pin = g(p, 0.65, 0, -0.26);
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
    pins.push({ pin, cloth, fort });

    let b = document.createElement('button');
    b.className = 'badge';
    b.onclick = () => pick(i);
    b.oncontextmenu = (e) => {
      e.preventDefault();
      if (!fight) inspect(i);
    };
    $('labels').append(b);
    badges.push(b);
  }
  K.map.forEach((a) => token(a.i));
  bake(woods);
  finishMap();
  mount();
  const sea = tex(1024, (c) => {
    c.fillStyle = '#064859';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 18500; i++) {
      const x = rand() * 1024,
        y = rand() * 1024;
      c.strokeStyle = rand() < 0.47 ? '#38bcb5' : '#081b37';
      c.globalAlpha = 0.05 + rand() * 0.21;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 7, y - 4, x + 13, y);
      c.lineWidth = 0.6 + rand() * 2.6;
      c.stroke();
    }
  });
  const ocean = new T.MeshStandardMaterial({ map: sea, roughness: 0.48 });
  cy(S, 0x331915, 0, -1.16, 0, 11.7, 1.28, 11.55, 6);
  cy(S, wood, 0, -0.55, 0, 11.62, 0.37, 11.72, 6);
  for (const [r, h, c] of [
    [11.43, -0.36, gold],
    [11.3, -0.338, iron],
    [10.98, -0.31, gold],
    [10.89, -0.29, ocean],
  ])
    cy(S, c, 0, h, 0, r, 0.032, r, 6);
  // Fine shoreline marks and a graduated compass around the board.
  const trim = g(S);
  for (let j = 0; j < 6; j++) {
    const p = g(trim);
    p.rotation.y = (j * pi) / 3;
    for (let k = 0; k < 32; k++) {
      const m = box(
        p,
        k % 4 === 0 ? gold : 0xc79551,
        0,
        -0.303,
        -5.43 + k * 0.348,
        k % 4 === 0 ? 0.19 : 0.072,
        0.015,
        0.022,
      );
      m.position.x = 9.65;
    }
    for (let k = 0; k < 78; k++) {
      const x = 7.65 + rand() * 1.64,
        z = rand() * 10 - 5;
      box(p, rand() > 0.5 ? 0x2a6671 : 0x468284, x, -0.265, z, 0.022, 0.007, 0.08 + rand() * 0.21);
    }
  }
  // Six tiny sailing ships guard the inlaid compass points.
  for (let i = 0; i < 6; i++) {
    const c = g(trim);
    c.rotation.y = ((i + 0.5) * pi) / 3;
    const v = g(c, 0, -0.264, -8.81);
    ball(v, leather, 0, 0.115, 0, 0.482, 0.144, 0.186);
    rod(v, gold, [0, 0.157, 0], [0, 0.948, 0], 0.025);
    plate(
      v,
      ivory,
      [
        [-0.032, 0.867],
        [-0.331, 0.318],
        [-0.024, 0.306],
      ],
      0,
      0.018,
    );
    plate(
      v,
      palette[i],
      [
        [0.038, 0.763],
        [0.341, 0.332],
        [0.038, 0.309],
      ],
      0,
      0.018,
    );
    for (let j of [-1, 1]) rod(v, 0x91e4d7, [-0.16, 0.02, j * 0.17], [-0.77, 0.02, j * 0.309], 0.016, 0.005);
  }
  bake(trim);
  for (let j = 0; j < 6; j++) {
    let a = (j * pi) / 3;
    cy(room, leather, 8 * sin(a), -3.54, 8 * cos(a), 0.62, 4.42, 0.84, 8);
    ball(room, gold, 11.39 * sin(a), -0.31, 11.39 * cos(a), 0.15, 0.072, 0.15);
  }
  const crown = g(S, 0, 1.36, -0.62),
    pieces = [];
  for (let j = 0; j < 8; j++) {
    let a = (j * pi) / 4,
      p = g(crown);
    p.rotation.y = a;
    let v = g(p, 0, 0, 0.43);
    box(v, gold, 0, 0, 0, 0.354, 0.24, 0.086);
    cy(v, gold, 0, 0.21, 0, 0.008, 0.38, 0.174, 4);
    ball(v, plain, 0, 0.4, 0, 0.039, 0.056, 0.039);
    ball(v, j % 2 ? 0xb22418 : 0x0fbfc4, 0, 0, 0.06, 0.05, 0.077, 0.032);
    pieces.push(v);
  }
  // The library occupies the same coordinate system as the playing surface.
  box(room, 0x2d2330, 0, -6, 0, 75, 0.38, 75);
  box(room, 0x263346, 0, 6, -17, 60, 28, 1);
  for (let side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const shelves = g(room, side * (6.55 + 5.23 * k), 0, -15.58);
      for (let j = -3; j < 9; j++) {
        box(shelves, 0x593323, 0, j * 1.48, 0, 5.25, 0.17, 1.09);
        for (let l = 0; l < 15; l++) {
          let h = 0.75 + rand() * 0.51,
            x = (l - 7) * 0.313;
          box(
            shelves,
            [0x792f27, 0x263c51, 0x355045, 0x583442, 0x986039][Math.floor(rand() * 5)],
            x,
            j * 1.48 + h / 2 + 0.1,
            0,
            0.28,
            h,
            0.77,
          );
          box(shelves, gold, x, j * 1.48 + h * 0.82, 0.395, 0.27, 0.044, 0.036);
        }
      }
      for (let s of [-1, 1]) box(shelves, 0x4c3027, s * 2.5, 3, 0, 0.29, 16, 1.16);
    }
    box(room, 0x252035, side * 16, 3, 0, 0.8, 25, 36);
    for (let j = -2; j < 3; j++) {
      box(room, 0x533024, side * 15.3, 4, j * 6, 0.68, 23, 0.68);
      box(room, 0x1a3246, side * 15, 5, j * 6 + 3, 0.3, 12, 4.6);
    }
    for (let j = 0; j < 3; j++) {
      let f = j + (side > 0 ? 3 : 0),
        p = g(room, side * (5.68 + j * 4.5), 4, -14.53);
      plate(
        p,
        palette[f],
        [
          [-1.21, 4.6],
          [1.21, 4.6],
          [1.21, -0.5],
          [0, -1.74],
          [-1.21, -0.5],
        ],
        0,
        0.08,
      );
      rod(p, gold, [-1.5, 4.6, 0], [1.5, 4.6, 0], 0.089);
      for (let s of [-1, 1]) box(p, gold, s * 1.05, 2, 0.07, 0.051, 5.05, 0.05);
      const crest = tex(128, (c) => {
        c.font = '90px Georgia';
        c.fillStyle = '#ffe29e';
        c.textAlign = 'center';
        c.fillText(K.factions[f][4], 64, 92);
      });
      mesh(p, new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: crest, transparent: true }), 0, 2, 0.09);
    }
    for (let j = -1; j < 2; j++) {
      let x = side * (8.84 + j * 0.26),
        z = -4.85 + j * 0.64;
      cy(room, gold, x, 0.03, z, 0.276, 0.9, 0.42);
      cy(room, ivory, x, 0.94, z, 0.21, 1.04 + j * 0.36);
      ball(room, plain, x, 1.69 + j * 0.18, z, 0.118, 0.297, 0.118);
    }
    add(S, new T.PointLight(0xff9239, 41, 12), side * 8.6, 2, -5);
  }
  let night = tex(512, (c) => {
    let l = c.createLinearGradient(0, 0, 0, 512);
    l.addColorStop(0, '#101642');
    l.addColorStop(1, '#5892bd');
    c.fillStyle = l;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 470; i++) {
      c.fillStyle = '#fffddd';
      c.fillRect(rand() * 512, rand() * 462, rand() * 2, 1.55);
    }
    c.beginPath();
    c.arc(256, 165, 73, 0, 7);
    c.fill();
    for (let j = 0; j < 3; j++) {
      c.fillStyle = ['#455d96', '#2c4773', '#192e55'][j];
      c.beginPath();
      c.moveTo(0, 512);
      for (let x = 0; x <= 544; x += 32) c.lineTo(x, 364 + 53 * j - 93 * rand());
      c.lineTo(512, 512);
      c.fill();
    }
  });
  mesh(room, new T.PlaneGeometry(7.5, 13), new T.MeshBasicMaterial({ map: night }), 0, 6.6, -16.3);
  for (let i = -1; i <= 1; i++) for (let j of [-1, 1]) box(room, iron, j * (1.32 + i * 2.39), 6.56, -16.09, 0.135, 13, 0.22);
  for (let y of [2, 6, 11.5]) box(room, iron, 0, y, -16, 7.89, 0.16, 0.29);
  for (let j = 0; j < 15; j++) {
    let a = (j * pi) / 14;
    box(room, 0x776259, 4.09 * cos(a), 9.98 + 4.09 * sin(a), -15.56, 1, 0.84, 1).rotation.z = a;
  }
  for (let j of [-1, 1]) box(room, 0x604d49, 4.09 * j, 3, -15.56, 1, 14, 1);
  // Hearth under the window, with a hood, stone jambs and twisted logs.
  box(room, 0x413537, 0, -3.76, -14.47, 5.57, 4.12, 2.45);
  box(room, 0x30222a, 0, 0.39, -14.74, 5.48, 4.81, 1.58);
  box(room, 0x1a1117, 0, 0.35, -13.93, 3.8, 3.4, 0.15);
  for (let j of [-1, 1])
    for (let i = 0; i < 9; i++) {
      box(room, [0x614d42, 0x8c7665, 0x51474a][(i + 1) % 3], j * 2.28, i * 0.593 - 2.27, -13.85, 1, 0.57, 1.2);
    }
  box(room, leather, 0, 2.94, -13.95, 6.17, 0.41, 1.8);
  box(room, gold, 0, 2.72, -13.11, 5.92, 0.082, 0.08);
  for (let i = -1; i <= 1; i++) rod(room, 0x472719, [-1.42, 0.12, -13.36 + i * 0.3], [1.4, 0.23, -13.37 - i * 0.3], 0.24);
  const flameShape = new T.LatheGeometry(
    [
      new T.Vector2(0.03, 0),
      new T.Vector2(0.21, 0.12),
      new T.Vector2(0.25, 0.33),
      new T.Vector2(0.16, 0.61),
      new T.Vector2(0.115, 0.83),
      new T.Vector2(0.055, 1.05),
      new T.Vector2(0.001, 1.33),
    ],
    9,
  );
  const flames = Array.from({ length: 29 }, (_, i) => {
    const h = i < 16 ? 1.3 : 0.71;
    const m = mesh(
      room,
      flameShape,
      new T.MeshBasicMaterial({ color: [0xff531e, 0xff8823, 0xffc635, 0xffe994][(i < 16 ? 0 : 2) + (i % 2)] }),
      rand() * 2.9 - 1.45,
      0.32,
      -13.21 + rand() * 0.31 + (i < 16 ? 0 : 0.32),
    );
    m.userData.height = h * (rand() * 0.5 + 0.63);
    return m;
  });
  const fire = add(S, new T.PointLight(0xff7621, 70, 10), 0, 1.25, -12.49);
  for (let side of [-1, 1]) {
    const stairs = g(room, side * 7.7, -2.94, -13.69);
    stairs.rotation.x = -0.188;
    stairs.rotation.z = 0;
    for (let l of [-1, 1]) box(stairs, leather, l * 0.47, 2, 0, 0.12, 10, 0.18);
    for (let j = 0; j < 15; j++) box(stairs, 0xb57b37, 0, j * 0.63 - 2.6, 0, 0.99, 0.102, 0.164);
  }
  for (let side of [-1, 1]) {
    let globe = g(room, side * 3.94, 3.54, -13.75);
    for (let j = 0; j < 3; j++) {
      let m = mesh(globe, new T.TorusGeometry(0.704 - 0.081 * j, 0.041, 6, 36), gold);
      m.rotation.set(j * 0.97, 0.32 * j, j * 0.25);
    }
    ball(globe, ice, 0, 0, 0, 0.268, 0.268, 0.268);
    cy(globe, gold, 0, -0.545, 0, 0.08, 0.32, 0.24);
    const lamp = g(room, side * 3.16, 5.63, -13.31);
    cy(lamp, gold, 0, 2.52, 0, 0.032, 4.22);
    cy(lamp, plain, 0, 0, 0, 0.315, 0.776, 0.307, 8);
    for (let j of [-1, 1]) cy(lamp, leather, 0, j * 0.461, 0, j === 1 ? 0.137 : 0.413, 0.214, j === 1 ? 0.413 : 0.137, 8);
    for (let i = 0; i < 6; i++) cy(lamp, gold, 0.321 * cos((i * pi) / 3), 0, 0.321 * sin((i * pi) / 3), 0.025, 0.824);
    rod(room, gold, [side * 3.73, 2.93, -15.88], [side * 3.73, 9.74, -15.88], 0.06);
  }
  const glowMap = tex(128, (c) => {
    const f = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    f.addColorStop(0, 'rgba(255,255,255,.9)');
    f.addColorStop(0.23, 'rgba(255,255,255,.44)');
    f.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = f;
    c.fillRect(0, 0, 128, 128);
  });
  function halo(x, y, z, c, size, opacity) {
    const sprite = add(
      S,
      new T.Sprite(
        new T.SpriteMaterial({
          color: c,
          map: glowMap,
          blending: T.AdditiveBlending,
          opacity,
          transparent: true,
          depthWrite: false,
        }),
      ),
      x,
      y,
      z,
    );
    sprite.scale.setScalar(size);
    return sprite;
  }
  for (const q of [-1, 1]) {
    halo(3.16 * q, 5.63, -13.16, 0xffad39, 4.4, 0.79);
    halo(3.94 * q, 3.54, -13.43, 0x65cfff, 2.85, 0.56);
    for (let j = -1; j < 2; j++) halo(q * (8.84 + j * 0.26), 1.67 + j * 0.18, -4.85 + j * 0.64, 0xff9f29, 2.16, 0.71);
  }
  const warmth = halo(0, 1.13, -12.63, 0xff5d12, 6, 0.8);
  halo(0, 8.66, -15.45, 0x6abfff, 11, 0.48);
  const motes = new T.BufferGeometry(),
    dust = [];
  for (let j = 0; j < 158; j++) dust.push(rand() * 23 - 11.5, 0.4 + rand() * 7.65, rand() * 8 - 13);
  motes.setAttribute('position', new T.Float32BufferAttribute(dust, 3));
  const fireflies = add(
    S,
    new T.Points(
      motes,
      new T.PointsMaterial({
        color: 0xffe890,
        size: 0.12,
        transparent: true,
        opacity: 0.82,
        map: glowMap,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  bake(room);
  add(S, new T.HemisphereLight(0xfff1de, 0x8e7491, 1.18));
  add(S, new T.DirectionalLight(0xffdc9e, 2.08), 5, 7, 3);
  add(S, new T.DirectionalLight(0x78cdff, 2.2), -4, 5, -4);
  const flare = add(world, new T.PointLight(0xffad43, 0, 3));
  const champions = palette.map((c, f) => {
    const fig = fighter(f);
    fig.arm.rotation.z = -0.26;
    let m = bake(fig.p);
    fig.root.removeFromParent();
    return m;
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
  let displayed = -1;
  const podium = g(S, 0, 0, 0);
  cy(podium, iron, 0, 0.328, 0, 1.16, 0.65, 1.4, 16);
  cy(podium, gold, 0, 0.671, 0, 1.22, 0.07, 1.26, 16);
  const hero = g(podium, 0, 0.71, 0);
  const duos = [0, 1].map(() =>
    palette.map((c, f) => {
      const a = fighter(f);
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

      a.root.visible = false;
      return a;
    }),
  );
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
  function update(s, from = -1, legal = [], to = -1) {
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
    state = s;
    sel = from;
    podium.visible = s.phase === 'gameOver';
    if (podium.visible) {
      const winner = s.players.map((v, i) => ({ f: v.f, value: K.rank(s, i) })).sort((a, b) => b.value - a.value)[0];
      hero.clear();
      hero.add(champions[winner.f].clone());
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
      q.pin.visible = f !== 6 && K.map[i].terrain !== 'Burg';
      q.fort.visible = v.fort;
      q.cloth.material = mats[palette[f]] ??= new T.MeshStandardMaterial({ color: palette[f] });

      const home = K.map[i].terrain === 'Burg',
        count = f === 6 ? 0 : Math.min(v.n, home ? 2 : 3);
      if (u.userData.key !== f + '-' + count) {
        u.clear();
        u.userData.key = f + '-' + count;
        for (let k = 0; k < count; k++) {
          const m = champions[f].clone();
          u.add(m);
          m.scale.setScalar((count === 1 ? 0.554 : count === 2 ? 0.455 : 0.373) * (f === 5 ? 0.85 : 1));
          m.position.set(
            count === 1 ? 0 : k === 0 ? -0.395 : k === 1 ? 0.395 : 0,
            0,
            k === 2 ? 0.46 : count === 3 ? -0.176 : 0,
          );
          if (home) {
            m.position.set(k ? 0.68 : -0.68, 0, 0.62);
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
      b.setAttribute('aria-label', b.title);
      b.style.setProperty('--ink', owner?.[1] || '#e4d7b6');
      b.className = 'badge ' + (i === from || i === to ? 'picked' : legal.includes(i) ? 'legal' : owner ? 'owned' : '');
    });
  }
  const caster = new T.Raycaster(),
    canvas = R.domElement;
  let drag = null;
  canvas.oncontextmenu = (e) => {
    e.preventDefault();
    if (fight || mode === 'Halle' || state.phase !== 'play') return;
    caster.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, C);
    const m = caster.intersectObjects(hits, false)[0];
    if (m) inspect(m.object.userData.id);
  };
  canvas.onpointerdown = (e) => {
    if (fight || e.button !== 0) return;
    drag = [e.clientX, e.clientY, angle];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag && Math.abs(e.clientX - drag[0]) > 5) {
      angle = drag[2] + (drag[0] - e.clientX) * 0.006;
      dirty = true;
    }
  };
  canvas.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 6 && !fight) {
      caster.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, C);
      let m = caster.intersectObjects(hits, false)[0];
      if (m) pick(m.object.userData.id);
    }
    drag = null;
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onwheel = (e) => setZoom(zoom * Math.exp(e.deltaY * 0.001));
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
      Math.min(economy ? 1 : 1.45, devicePixelRatio, Math.sqrt((economy ? 850000 : 2200000) / (innerWidth * innerHeight))),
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
    const a = duos[0][state.players[e.att].f],
      b = duos[1][state.players[e.def]?.f ?? 6];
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
  function animate(now) {
    requestAnimationFrame(animate);
    if (
      !state ||
      document.hidden ||
      (!dirty &&
        now - previous < (fight || arrival || target >= 0 ? 16 : mode === 'Halle' || state.phase === 'gameOver' ? 48 : 95))
    )
      return;
    previous = now;
    dirty = false;
    if (arrival) {
      const { i, from, fort, start } = arrival,
        m = fort ? pins[i].fort : units[i];
      const u = fight ? 1 : clamp((now - start) / 510),
        a = smooth(u);
      const [x, z] = xz[i],
        [fx, fz] = xz[from] || xz[i];
      m.position.set(fort ? 0 : x + (fx - x) * (1 - a), 0.62 * sin(pi * u), fort ? 0 : z + 0.1 + (fz - z) * (1 - a));
      m.scale.setScalar(0.68 + 0.32 * a + 0.13 * sin(pi * u));
      if (u === 1) arrival = null;
    }
    let t = now * 0.001;
    fireflies.position.y = 0.4 * sin(t * 0.41);
    fireflies.rotation.y = 0.048 * sin(t * 0.22);
    warmth.material.opacity = 0.76 + 0.052 * sin(t * 9);
    fire.intensity = 62 + sin(t * 12) * 7;
    flames.forEach((m, i) => {
      m.scale.y = m.userData.height * (0.94 + 0.16 * sin(t * 6 + i));
      m.rotation.z = 0.15 * cos(i + t * 5);
    });
    const end = state.phase === 'gameOver',
      lobby = mode === 'Halle',
      flat = mode === 'Karte';
    const focus = new T.Vector3(),
      eye = new T.Vector3();
    effectiveZoom += (zoom - effectiveZoom) * 0.23;
    if (Math.abs(effectiveZoom - zoom) < 0.001) effectiveZoom = zoom;
    else dirty = true;
    const fit = Math.max(1, (innerWidth < 760 ? 1.04 : 1.42) / C.aspect),
      dist = effectiveZoom * fit * (flat ? 36.8 : innerWidth < 700 ? 33.1 : 31.3);
    let pitch = flat ? 1.561 : innerWidth < 700 ? 1.14 : 0.805;
    if (sel >= 0 && zoom < 1) focus.set(xz[sel][0], 0, xz[sel][1]).multiplyScalar(scale * (1 - zoom ** 2));
    focusBlend.lerp(focus, 0.21);
    if (focusBlend.distanceToSquared(focus) > 0.0001) dirty = true;
    focus.copy(focusBlend);
    eye.set(sin(angle) * dist * cos(pitch), dist * sin(pitch), cos(angle) * dist * cos(pitch)).add(focus);
    stand.visible = lobby && displayed >= 0 && innerWidth > 850;
    if (stand.visible) exhibit.rotation.y = -2.17 + 0.235 * sin(t * 0.71);
    if (lobby) {
      eye.set(1.3 * sin(t * 0.097), 10.75, 23.5);
      focus.set(state && innerWidth > 850 ? -0.96 : 0, 1.44, -3);
    }
    if (end) {
      eye.set(1.4 * sin(t * 0.46), 4.1, 8.52);
      focus.set(0, 1.61, 0);
      hero.rotation.y = -1.05 + 0.28 * sin(t * 0.65);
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
      pins[e.to].fort.visible = state.tiles[e.to].fort && !(e.attack === 2 && k > 0.49);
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
      flag.visible = e.def >= 0 || (e.taken && k > 0.76);

      pins[e.to].cloth.material = mats[palette[state.players[k < 0.757 || !e.taken ? e.def : e.att]?.f ?? 6]] || mats[iron];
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
      a.root.rotation.y = -Math.atan2(z - fz, x - reach - fx) * (1 - close) - (af === 3 ? 0.095 : 0.28) * close - 0.9 * win;
      for (const who of [a, b])
        who.wings.forEach((w, i) => (w.rotation.x = (i ? 1 : -1) * (0.51 + 0.23 * sin(t * 5) + 0.28 * impact)));
      a.p.rotation.z = e.lost === e.left ? ease(0.64, 0.082) * 1.44 : 0;
      a.root.scale.setScalar(0.626 * (1 - (e.lost === e.left ? ease(0.6, 0.16) : 0)));
      const load = pulse(0.35, 0.133),
        strike = pulse(0.446, 0.11),
        recover = pulse(0.602, 0.122);
      const swing = (af === 2 ? 1.43 : af === 3 ? 1.24 : 0.98) * load - (af === 2 ? 1.14 : 0.94) * strike + 0.45 * recover;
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
          v.position.set(ax + 0.66 + distance * 0.88, 0.87 + 0.115 * cos(i + t * 28), z + 0.18 + 0.141 * sin(i + t * 18));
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
      (lobby || end || innerWidth < 600 ? 0 : flat ? 0.063 : 0.098) * (1 - currentZoom) +
      currentZoom * (innerHeight < 550 ? 0.068 : 0.049);
    C.setViewOffset(innerWidth, innerHeight, 0, Math.round(lift * innerHeight), innerWidth, innerHeight);
    C.updateMatrixWorld();
    orient();
    crown.rotation.y = t * 0.51;
    crown.position.z = end ? 0 : -0.62;
    crown.position.y = (end ? 3.47 : 1.31) + sin(t * 1.73) * 0.077;
    crown.scale.setScalar(end ? 1.28 : 1);
    let progress = Math.max(...state.players.map((p) => p.score)) / K.target;
    pieces.forEach((p, i) => {
      p.position.z = 0.43 + (end || progress >= (i + 1) / 8 ? 0 : 0.19 + 0.03 * sin(i + t));
      p.position.y = end || progress >= (i + 1) / 8 ? 0 : 0.12 * sin(t + i * 3);
    });
    crown.visible = end;
    path.visible = sel >= 0 && target >= 0 && !fight && !end && !lobby;
    if (path.visible) {
      let [x, z] = xz[sel],
        [u, v] = xz[target],
        high = K.distance(sel, target) > 1 ? 1.84 : 0.93;
      steps.forEach((m, j) => {
        const k = 0.242 + ((j + t * 1.52) % 5) * 0.11;
        m.position.set(x + (u - x) * k, 0.34 + high * sin(k * pi), z + (v - z) * k);
        m.rotation.y = -Math.atan2(v - z, u - x);
        m.scale.setScalar(sin(((k - 0.24) * pi) / 0.56));
      });
    }
    $('labels').hidden = !!fight || lobby || end;
    if (!$('labels').hidden)
      badges.forEach((b, i) => {
        let v = new T.Vector3(xz[i][0], 0.26, xz[i][1] + (state.tiles[i].owner === -1 ? 0.75 : 0.87))
          .multiplyScalar(scale)
          .project(C);
        b.style.left = (v.x + 1) * 50 + '%';
        b.style.top = (1 - v.y) * 50 + '%';
        b.hidden = v.z > 1;
      });
    R.render(S, C);
  }
  animate(0);
  return {
    update,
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
      exhibit.add(champions[f].clone());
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
