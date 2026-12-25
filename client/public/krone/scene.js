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
      distant = [],
      remove = [],
      v = new T.Vector3();
    group.traverse((o) => {
      if (!o.isMesh || o.material.map || o.material.transparent || o.material.isMeshBasicMaterial) return;
      const m = inverse.clone().multiply(o.matrixWorld),
        pos = o.geometry.attributes.position,
        idx = o.geometry.index,
        c = o.material.color;
      const start = xyz.length / 3;
      for (let i = 0; i < (idx ? idx.count : pos.count); i++) {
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
    geom.computeVertexNormals();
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
    if (group.userData.site !== undefined || group === room) prune(group);
    return mesh(group, geom, figures.has(group) ? enamel : paint);
  }
  const world = g(S),
    room = g(S),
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
    mesh(world, geo, new T.MeshBasicMaterial({ map: chart }));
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
    sceneryHits = [];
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
  function pine(p, x, z, h, index = 0) {
    const i = p.userData.site;
    cy(p, bark, x, h * 0.175, z, h * 0.032, h * 0.35, h * 0.052, 5);
    const m = new T.Object3D();
    m.position.set(xz[i][0] + x, 0, xz[i][1] + z);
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
  // A single ridged height field, including the snow line, scree and crater.
  // Shared grid vertices keep the saddles continuous between summits.
  function massif(p, i, lava) {
    const verts = [],
      colors = [],
      grid = [],
      N = 28,
      phase = i * 2.37,
      flip = i % 2 ? 1 : -1;
    const rng = (a, b) => {
      const v = sin(a * 127.1 + b * 311.7 + i * 47.3) * 43758.54;
      return v - Math.floor(v);
    };
    const peaks = [
      [-0.095 + 0.174 * sin(phase), -0.537, 1.12 + 0.293 * rng(0, 1), 0.681],
      [flip * 0.439, -0.438 + 0.118 * cos(phase), 0.81 + 0.198 * rng(1, 1), 0.494],
      [-flip * 0.524, -0.329, 0.632 + 0.23 * rng(2, 1), 0.427],
    ];
    for (let n = 0; n <= N; n++) {
      const row = [];
      for (let m = 0; m <= N; m++) {
        const u = ((m + 0.37 * (rng(m, n) - 0.5)) / N) * 2 - 1,
          v = ((n + 0.39 * (rng(n, m) - 0.5)) / N) * 2 - 1;
        const x = u * 0.985 * Math.sqrt(Math.max(0, 1 - v * v * 0.44)),
          z = -0.376 + v * 0.602 * Math.sqrt(Math.max(0, 1 - u * u * 0.58)) + 0.129 * u * u;
        let h = 0,
          heat = 0;
        for (let l = 0; l < 3; l++) {
          const [a, b, size, w] = peaks[l],
            dx = x - a,
            dz = z - b,
            theta = Math.atan2(dz, dx);
          const ridge = 0.107 * cos(7 * theta + phase + l) + 0.058 * sin(12 * theta + l + phase);
          const distance = Math.hypot(dx, dz * 1.17) / w;
          let slope = 1 - distance * (1 + ridge);
          if (lava && l === 0) {
            slope = Math.min(slope, 0.596 + distance * 1.13);
            heat =
              distance < 0.236
                ? 1
                : Math.max(0, 1 - Math.abs(sin(theta * 3 + distance * 2 + phase)) / 0.291) *
                  Math.max(0, 1 - distance * 0.54);
          }
          h = Math.max(h, size * slope);
        }
        const fade = Math.min(1, Math.max(0, (1 - Math.abs(u)) * 5.3), Math.max(0, (1 - Math.abs(v)) * 5.3));
        const foot = Math.min(1, Math.max(0, (Math.abs(x) * 0.32 - z + 0.048) * 7));
        h = (h * (0.96 + 0.092 * rng(n + 8, m)) + 0.043 * rng(m + 4, n)) * fade * foot - 0.008;
        row.push({ x, y: h, z, heat });
      }
      grid.push(row);
    }
    const c = new T.Color();
    function face(a, b, d, k) {
      const h = (a.y + b.y + d.y) / 3;
      if (h < -0.004) return;
      const incline = Math.max(a.y, b.y, d.y) - Math.min(a.y, b.y, d.y);
      const snow = h + 0.13 * sin(21 * a.x + 3 * a.z) + 0.094 * cos(32 * b.x + 7 * b.z) - incline * 0.65;
      const heat = (a.heat + b.heat + d.heat) / 3;
      const color = lava
        ? heat > 0.59
          ? 0xffbe38
          : heat > 0.257
            ? 0xf04713
            : h > 0.49
              ? 0x54323b
              : 0x372932
        : snow > 0.716
          ? 0xfffaff
          : snow > 0.552
            ? 0xc1d4e5
            : h > 0.51
              ? 0x69788d
              : h > 0.289
                ? 0x535e69
                : h > 0.137
                  ? 0x7d8171
                  : 0x667339;
      c.setHex(color).multiplyScalar(0.789 + 0.35 * k);
      for (const v of [a, b, d]) {
        verts.push(v.x, v.y, v.z);
        colors.push(c.r, c.g, c.b);
      }
    }
    for (let n = 0; n < N; n++)
      for (let m = 0; m < N; m++) {
        const a = grid[n][m],
          b = grid[n + 1][m],
          c = grid[n + 1][m + 1],
          d = grid[n][m + 1];
        if (rng(m, n) > 0.5) {
          face(a, b, d, rng(m + 4, n));
          face(d, b, c, rng(n, m + 1));
        } else {
          face(a, b, c, rng(n, m));
          face(a, c, d, rng(n + 6, m));
        }
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    mesh(p, geo, paint);
    for (const j of [-1, 1])
      for (let n = 0; n < 6; n++) {
        const x = j * (0.515 + 0.087 * (n % 3) + 0.121 * Math.floor(n / 3)),
          z = 0.256 - 0.11 * (n % 3) + 0.038 * rng(n, j);
        if (!lava && n % 2 === 0) pine(p, x, z, 0.276 + 0.218 * rng(n + 1, j), 1);
        else ball(p, lava ? 0x472934 : 0x5c6363, x, 0.046, z, 0.088, 0.083, 0.093);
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
  function woodland(p, i) {
    let seed = (i + 11) * 27917;
    function roll() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const direction = forestAngle(i) - pi / 2,
      count = 15 + Math.floor(roll() * 6),
      trees = [];
    const free = (x, z, r) => {
      if (Math.hypot(x, z) + r > 1.038) return false;
      const a = forestAngle(i),
        u = x * cos(a) + z * sin(a),
        v = z * cos(a) - x * sin(a);
      if (Math.hypot(u - 0.68, v - 0.48) < r + 0.11) return false;
      if (Math.hypot(u, v - 0.245) < 0.447 + r || Math.hypot(u, v - 0.594) < 0.226 + r) return false;
      if (v > 0.44 && Math.abs(u) < 0.79 && Math.hypot(u, v) > 0.877 - r) return false;
      return trees.every((t) => Math.hypot(x - t.x, z - t.z) > t.r + r + 0.012);
    };
    for (let k = 0; k < count; k++) {
      let best = null,
        score = -Infinity;
      for (let attempt = 0; attempt < 110; attempt++) {
        const a = roll() * 2 * pi,
          d = 0.163 + 0.782 * roll(),
          x = d * cos(a),
          z = d * sin(a);
        const deciduous = roll() < (i % 4 === 0 ? 0.36 : 0.105);
        const r = k < 6 ? 0.158 + 0.093 * roll() : 0.077 + 0.072 * roll();
        if (!free(x, z, r)) continue;
        const value =
          cos(a - direction) * (k < 6 ? 1.06 : 0.18) +
          r * 3.1 +
          roll() * 0.71 -
          0.85 * Math.abs(d - (k % 2 ? 0.54 : 0.787));
        if (value > score) {
          best = { x, z, r, deciduous };
          score = value;
        }
      }
      if (!best) continue;
      const { x, z, r, deciduous } = best;
      trees.push(best);
      const [cx, cz] = xz[i];
      wash(cx + x, cz + z, r * 2.36, '#203c18d4');
      wash(cx + x + 0.023, cz + z + 0.019, r * 1.41, '#0c150ad4');
      for (let j = 0; j < 3; j++) {
        const a = roll() * pi * 2;
        ball(
          p,
          [0x65841f, 0x356927, 0x9ca839][j],
          x + cos(a) * r * 0.56,
          0.057,
          z + sin(a) * r * 0.56,
          r * 0.47,
          r * 0.56,
          r * 0.48,
        );
      }
      if (deciduous) oak(p, x, z, r * 1.98, i % 3 === 0);
      else pine(p, x, z, r * 4.09, (k + i) % 3);
    }
    for (let j = 0; j < 142; j++) {
      const a = roll() * 2 * pi,
        d = 0.41 + roll() * 0.56,
        x = cos(a) * d,
        z = sin(a) * d;
      if (!free(x, z, 0.061)) continue;
      if (j % 3 !== 0) ball(p, j % 8 ? 0x627f34 : 0x405725, x, 0.061, z, 0.074, 0.088 + roll() * 0.086, 0.072);
      else {
        for (let k = -1; k <= 1; k++)
          cy(p, k ? 0x92ad43 : 0xd9ba52, x + k * 0.023, 0.048, z, 0.001, 0.088 + 0.035 * roll(), 0.014, 4).rotation.z =
            -0.42 * k;
        if (j % 5 === 0) ball(p, 0xe6541a, x, 0.099, z, 0.036, 0.024, 0.036);
      }
      trees.push({ x, z, r: 0.052 });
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
    const relic = g(world, xz[i][0], 0.826, xz[i][1] - 0.413);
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
  bridges();
  plant();
  finishMap();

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
  const fixturesBase = g(S);
  for (let j = 0; j < 6; j++) {
    let a = (j * pi) / 3;
    cy(fixturesBase, leather, 8 * sin(a), -3.54, 8 * cos(a), 0.62, 4.42, 0.84, 8);
    ball(fixturesBase, gold, 11.39 * sin(a), -0.31, 11.39 * cos(a), 0.15, 0.072, 0.15);
  }
  bake(fixturesBase);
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
  // The library occupies the same coordinate system as the playing surface.
  // A cutaway library. Each wall has its own bounds and can be culled separately.
  const sides = [],
    back = g(S),
    fixtures = g(S),
    candleLights = [],
    candleTips = [];
  // Light and contact shadows are painted once, with no live shadow map.
  const floorMap = tex(1024, (ctx) => {
    ctx.fillStyle = '#19151c';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 24; j++)
      for (let k = -1; k < 16; k++) {
        const x = 64 * k + 32 * (j % 2),
          y = (1024 * j) / 24;
        const col = ctx.createLinearGradient(x, y, x + 64, y + 43);
        col.addColorStop(0, ['#443338', '#453539', '#372c33', '#403138'][Math.round(1.5 + 1.5 * sin(71 * k + j * 3))]);
        col.addColorStop(1, '#30252a');
        ctx.fillStyle = col;
        ctx.fillRect(x + 0.65, y + 0.7, 62.7, 41.23);
        ctx.fillStyle = '#b5947b33';
        ctx.fillRect(x + 1, y + 1, 61, 1);
      }
    ctx.translate(512, 512);
    for (const [r, w, c] of [
      [342, 39, '#281e27'],
      [361, 2, '#aa8049'],
      [323, 2, '#886131'],
      [351, 1, '#a57642'],
      [333, 1, '#a57642'],
    ]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, pi * 2);
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.stroke();
    }
    for (let l = 0; l < 96; l++) {
      ctx.rotate(pi / 48);
      ctx.beginPath();
      ctx.moveTo(-8, 342);
      ctx.lineTo(0, 336);
      ctx.lineTo(8, 342);
      ctx.lineTo(0, 348);
      ctx.closePath();
      ctx.fillStyle = l % 4 ? '#654732' : '#c79752';
      ctx.fill();
    }
    function occlusion(x, z, r) {
      const gr = ctx.createRadialGradient(x, z, r * 0.35, x, z, r);
      gr.addColorStop(0, '#090415cd');
      gr.addColorStop(1, '#0a051400');
      ctx.fillStyle = gr;
      ctx.fillRect(x - r, z - r, r * 2, r * 2);
    }
    occlusion(0, 0, 368);
    for (let i = 0; i < 6; i++)
      occlusion(((8 * 512) / 17) * sin((i * pi) / 3), ((8 * 512) / 17) * cos((i * pi) / 3), 59);
    for (let d of [-1, 1]) occlusion(d * 292, -154, 46);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(pi / 2);
      const gr = ctx.createLinearGradient(0, 408, 0, 504);
      gr.addColorStop(0, '#120b1600');
      gr.addColorStop(1, '#100814cc');
      ctx.fillStyle = gr;
      ctx.fillRect(-512, 408, 1024, 105);
    }
  });
  mesh(S, new T.PlaneGeometry(34, 34), new T.MeshBasicMaterial({ map: floorMap }), 0, -5.81, 0).rotation.x = -pi / 2;
  box(fixtures, 0x1b141d, 0, -6.03, 0, 85, 0.38, 85);
  for (let k = 0; k < 4; k++) {
    const wall = g(S);
    wall.rotation.y = (k * pi) / 2;
    sides.push(wall);
    box(wall, 0x322736, 0, 6, -17, 33.98, 24, 1);
    for (const y of [-4.6, 0.1, 9.7, 14.4]) {
      box(wall, leather, 0, y, -16.13, 32.96, 0.42, 0.76);
      box(wall, 0xc18842, 0, y + 0.15, -15.73, 32.94, 0.04, 0.063);
    }
    if (k) {
      for (let j = -2; j <= 2; j++) {
        const arch = g(wall, j * 6.28, 0, -16.3);
        box(arch, 0x162938, 0, 4.2, 0, 5.63, 9.5, 0.51);
        for (let l = -2; l <= 2; l++) {
          box(arch, 0x284460, l * 0.98, 4.12, 0.272, 0.918, 7.88, 0.085);
          for (let d of [-1, 1]) box(arch, 0x90623a, l * 0.98 + d * 0.462, 4.12, 0.36, 0.039, 8.05, 0.094);
        }
        for (const y of [0.2, 3.8, 7.92]) box(arch, 0x594032, 0, y, 0.49, 5.18, 0.19, 0.3);
        for (let d of [-1, 1]) {
          box(arch, 0x523129, d * 2.88, 4, 0.28, 0.485, 19.5, 0.74);
          box(arch, 0x7d4827, d * 2.88, 4, 0.68, 0.31, 19.5, 0.111);
          for (let y of [-0.2, 8.6]) box(arch, 0xb58043, d * 2.88, y, 0.4, 0.62, 0.34, 0.81);
          rod(arch, 0x725031, [d * 2.69, 6.83, 0.56], [d * 0.55, 9.3, 0.56], 0.164);
        }
        for (let y = 0; y < 3; y++) box(arch, 0x593226, 0, -1 - y * 1.6, 0.36, 5.38, 1.48, 0.46);
        const ring = mesh(arch, new T.TorusGeometry(1.25, 0.076, 5, 24), gold, 0, 5.8, 0.52);
        for (let d = 0; d < 8; d++)
          rod(arch, 0xe6ac5a, [0, 5.8, 0.52], [1.23 * sin((d * pi) / 4), 5.8 + 1.23 * cos((d * pi) / 4), 0.52], 0.036);
      }
    }
    bake(wall);
  }
  const leafPlane = new T.PlaneGeometry(1, 1);
  function binding(book, c, y, z, w, h) {
    shape(book, leafPlane, c, 0, y, z, w, h, 1);
  }
  // Bindings, headbands and page blocks share a single shelf mesh per bank.
  for (let side of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const shelves = g(back, side * (7.05 + 5.25 * k), 0, -15.63);
      box(shelves, dark, 0, 3, -0.54, 5.21, 17, 0.19);
      for (let j = -3; j < 9; j++) {
        const y = j * 1.48;
        box(shelves, 0x633822, 0, y, 0, 5.22, 0.175, 1.18);
        box(shelves, 0xbb7941, 0, y - 0.025, 0.61, 5.17, 0.064, 0.05);
        let x = -2.32;
        for (let l = 0; l < 14; l++) {
          const w = 0.265 + 0.12 * rand(),
            h = 0.72 + rand() * 0.52,
            z = 0.045 + rand() * 0.121;
          if (x + w > 2.34) break;
          const cover = [0x90352c, 0x1e4552, 0x336048, 0x4e2c47, 0x935229, 0x372435][Math.floor(rand() * 6)];
          const book = g(shelves, x + w / 2, y + 0.09, z);
          box(book, cover, 0, h * 0.5, 0, w - 0.017, h, 0.731);
          shape(book, leafPlane, 0xe0bd82, 0, h + 0.006, -0.021, w - 0.077, 0.579, 1).rotation.x = -pi / 2;
          for (const t of [0.135, 0.83]) binding(book, 0xd3984b, t * h, 0.376, w - 0.014, 0.033);
          if (l % 3 !== 1) {
            binding(book, 0x341e21, h * 0.63, 0.377, w * 0.79, 0.213);
            for (let a = 0; a < 2; a++)
              binding(book, 0xe2bb6b, h * 0.63 + a * 0.057 - 0.028, 0.389, w * (0.58 - 0.18 * a), 0.019);
          }
          x += w;
        }
      }
      for (const d of [-1, 1]) box(shelves, 0x4a2c25, d * 2.49, 3.9, 0.024, 0.274, 18.42, 1.29);
      bake(shelves);
    }
    for (let j = 0; j < 3; j++) {
      let f = j + (side > 0 ? 3 : 0),
        p = g(room, side * (5.84 + j * 3.8), 4, -14.53);
      for (const end of [-1, 1]) rod(p, iron, [end * 1.42, 4.6, 0], [end * 1.42, 4.6, -1.7], 0.052);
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
    // Floor-standing brass candelabra with a central stem, drip trays and wicks.
    const stand = g(fixtures, side * 9.71, -5.81, -5.12);
    cy(stand, iron, 0, 0.175, 0, 0.45, 0.35, 0.72, 8);
    cy(stand, gold, 0, 0.455, 0, 0.238, 0.21, 0.47, 8);
    cy(stand, leather, 0, 2.964, 0, 0.113, 4.82, 0.198, 10);
    for (const h of [0.65, 4.76, 5.12, 5.36]) cy(stand, gold, 0, h, 0, 0.238, 0.113, 0.265, 10);
    for (let j = -1; j < 2; j++) {
      const x = side * j * 0.251,
        z = j * 0.59,
        top = 6.01 + (j === 0 ? 0.34 : 0);
      rod(stand, gold, [0, 5.19, 0], [x, 5.63, z], 0.081);
      rod(stand, gold, [x, 5.62, z], [x, top, z], 0.078);
      cy(stand, leather, x, top, z, 0.316, 0.145, 0.144, 12);
      cy(stand, gold, x, top + 0.077, z, 0.325, 0.061, 0.325, 12);
      const h = 0.71 + 0.117 * j;
      cy(stand, 0xffdb94, x, top + 0.106 + h / 2, z, 0.177, h, 0.193, 12);
      cy(stand, ivory, x, top + 0.119 + h, z, 0.145, 0.03, 0.178, 12);
      for (let a = 0; a < 5; a++) {
        const length = 0.067 + 0.168 * (0.5 + 0.5 * cos(a * 7 + j));
        ball(
          stand,
          ivory,
          x + 0.168 * sin(a * 2.4),
          top + h + 0.092 - length * 0.5,
          z + 0.168 * cos(a * 2.4),
          0.042,
          length * 0.62,
          0.042,
        );
      }
      rod(stand, dark, [x, top + h + 0.116, z], [x + 0.014, top + h + 0.265, z], 0.021);
      const fy = top + h + 0.206;
      const wick = cy(stand, plain, x, fy + 0.173, z, 0.006, 0.374, 0.088, 7);
      wick.userData.wick = side * 6 + j;
      ball(stand, plain, x, fy + 0.036, z, 0.092, 0.116, 0.092);
      candleTips.push(wick);
      candleLights.push([side * 9.71 + x, fy - 5.67, z - 5.12]);
    }
    add(S, new T.PointLight(0xff9239, 41, 12), side * 9.52, 2, -5);
  }
  bake(fixtures);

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
  for (let i = -1; i <= 1; i++)
    for (let j of [-1, 1]) box(room, iron, j * (1.32 + i * 2.39), 6.56, -16.09, 0.135, 13, 0.22);
  for (let y of [2, 6, 11.5]) box(room, iron, 0, y, -16, 7.89, 0.16, 0.29);
  for (let j = 0; j < 15; j++) {
    let a = (j * pi) / 14;
    box(room, 0x776259, 4.09 * cos(a), 9.98 + 4.09 * sin(a), -15.56, 1, 0.84, 1).rotation.z = a;
  }
  for (let j of [-1, 1]) box(room, 0x604d49, 4.09 * j, 3, -15.56, 1, 14, 1);
  // Hearth under the window, with a hood, stone jambs and twisted logs.
  const masonry = [0x574440, 0x746055, 0x68544d, 0x443738];
  // Continuous stone plinth from floor to hearth, then ledge and recessed firebox.
  box(room, 0x34282b, 0, -3.04, -14.53, 5.87, 5.56, 3.19);
  for (let j = 0; j < 8; j++) {
    const count = j % 2 ? 5 : 4;
    for (let k = 0; k < count; k++)
      box(
        room,
        masonry[(j * 3 + k) % 4],
        ((k - (count - 1) / 2) * 5.82) / count,
        -5.464 + j * 0.691,
        -12.935,
        5.82 / count - 0.022,
        0.665,
        0.14,
      );
  }
  box(room, 0x715242, 0, -0.139, -14.38, 6.27, 0.31, 3.85);
  box(room, 0x291b1c, 0, 1.35, -14.82, 5.43, 2.72, 1.27);
  for (let j = 0; j < 6; j++)
    for (let k = -2; k <= 2; k++)
      box(
        room,
        (k + j) % 2 ? 0x422426 : 0x552c24,
        k * 0.798 + (j % 2) * 0.2,
        0.219 + j * 0.438,
        -14.154,
        0.773,
        0.416,
        0.105,
      );
  for (const d of [-1, 1]) {
    for (let j = 0; j < 5; j++)
      box(room, masonry[(j + 1) % 4], d * 2.354, 0.283 + j * 0.535, -13.939, 1.032, 0.514, 2.106);
    box(room, 0x98603c, d * 2.36, 2.66, -13.96, 1.22, 0.204, 2.24);
    box(room, iron, d * 1.13, 0.19, -13.248, 0.132, 0.368, 1.39);
    cy(room, gold, d * 1.13, 0.458, -12.602, 0.065, 0.222, 0.102, 8);
    ball(room, gold, d * 1.13, 0.601, -12.6, 0.118, 0.123, 0.118);
  }
  for (let j = -4; j <= 4; j++) box(room, masonry[(j + 4) % 4], j * 0.408, 2.458, -13.661, 0.394, 0.57, 1.374);
  box(room, leather, 0, 2.94, -14.006, 6.23, 0.408, 2.43);
  box(room, gold, 0, 2.84, -12.772, 6.14, 0.056, 0.069);
  box(room, 0x9a623b, 0, 3.14, -14.006, 6.46, 0.13, 2.53);
  for (let i = -1; i <= 1; i++)
    rod(room, 0x472719, [-1.42, 0.39, -13.31 + i * 0.358], [1.4, 0.39, -13.31 + i * 0.358], 0.182);
  for (let j = -5; j <= 5; j++) box(room, iron, j * 0.265, 0.207, -13.24, 0.083, 0.086, 1.15);
  rod(room, iron, [-1.38, 0.271, -12.648], [1.38, 0.271, -12.648], 0.065);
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
      0.46,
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
    box(room, 0x443031, side * 3.13, -1.58, -14.64, 0.58, 8.85, 1.56);
    const pedestal = g(room, side * 3.98, -5.81, -13.75);
    box(pedestal, iron, 0, 4.15, 0, 1.015, 8.3, 1.23);
    for (const y of [0.22, 5.51, 7.99, 8.43]) box(pedestal, 0x95623c, 0, y, 0, 1.28, 0.326, 1.38);
    box(pedestal, gold, 0, 8.611, 0, 1.31, 0.062, 1.4);
    let globe = g(room, side * 3.98, 3.63, -13.75);
    cy(globe, iron, 0, -0.728, 0, 0.298, 0.137, 0.431, 12);
    cy(globe, gold, 0, -0.636, 0, 0.306, 0.068, 0.308, 12);
    rod(globe, gold, [0, -0.617, 0], [0, 0.66, 0], 0.028);
    for (let d of [-1, 1]) ball(globe, gold, 0, d * 0.672, 0, 0.092, 0.093, 0.092);
    for (let j = 0; j < 3; j++) {
      let m = mesh(globe, new T.TorusGeometry(0.704 - 0.081 * j, 0.041, 6, 36), gold);
      m.rotation.set(j * 0.97, 0.32 * j, j * 0.25);
    }
    ball(globe, ice, 0, 0, 0, 0.268, 0.268, 0.268);
    cy(globe, gold, 0, -0.545, 0, 0.08, 0.32, 0.24);
    const lamp = g(room, side * 3.16, 5.63, -13.31);
    box(room, iron, side * 4.04, 8.79, -14.96, 0.29, 0.676, 0.29);
    rod(room, iron, [side * 4.04, 8.79, -15.31], [side * 3.16, 8.79, -13.31], 0.084);
    rod(room, gold, [side * 4.04, 8.07, -15.31], [side * 3.16, 8.79, -13.31], 0.045);
    for (let l = 0; l < 13; l++) {
      let link = mesh(lamp, new T.TorusGeometry(0.117, 0.025, 4, 8), l % 2 ? iron : gold, 0, 0.902 + 0.181 * l, 0);
      link.rotation.y = l % 2 ? pi / 2 : 0;
    }
    cy(lamp, plain, 0, 0, 0, 0.329, 0.962, 0.299, 8);
    for (const d of [-1, 1]) {
      cy(lamp, iron, 0, d * 0.597, 0, d > 0 ? 0.114 : 0.468, 0.242, d > 0 ? 0.468 : 0.114, 8);
      for (const h of [0.446, 0.522]) cy(lamp, gold, 0, d * h, 0, 0.421, 0.048, 0.419, 8);
      ball(lamp, gold, 0, d * 0.756, 0, 0.12, 0.143, 0.12);
    }
    for (let j = 0; j < 8; j++) {
      const l = g(lamp);
      l.rotation.y = (j * pi) / 4;
      box(l, leather, 0, 0, 0.342, 0.047, 0.91, 0.05);
      for (const d of [-1, 1]) rod(l, gold, [0, d * 0.222, 0.351], [0.129, d * 0.43, 0.298], 0.022);
    }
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
    halo(3.98 * q, 3.63, -13.43, 0x65cfff, 2.85, 0.56);
  }
  for (const [x, y, z] of candleLights) halo(x, y, z, 0xffac43, 1.62, 0.63);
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
  // One instanced draw for the moving hearth.
  const tongues = new T.InstancedMesh(flameShape, new T.MeshBasicMaterial(), flames.length);
  tongues.instanceMatrix.setUsage(T.DynamicDrawUsage);
  flames.forEach((f, i) => {
    f.removeFromParent();
    tongues.setColorAt(i, f.material.color);
    f.updateMatrix();
    tongues.setMatrixAt(i, f.matrix);
  });
  tongues.boundingSphere = new T.Sphere(new T.Vector3(0, 1.2, -13), 2.5);
  room.add(tongues);
  // Keep the architecture out of the per-frame transform traversal.
  for (const root of [room, back, fixtures, fixturesBase, trim, ...sides]) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (obj.userData.wick !== undefined) return;
      obj.matrixAutoUpdate = false;
      obj.matrixWorldAutoUpdate = false;
    });
  }
  const rearGlows = S.children.filter((o) => o.isSprite && o.position.z < -11);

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
  bake(stand);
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
  const badgeCamera = new T.Matrix4(),
    badgeProjection = new T.Matrix4(),
    point = new T.Vector3();
  let labelsDirty = true;
  function update(s, from = -1, legal = [], to = -1) {
    labelsDirty = true;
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
      q.pin.visible = f !== 6;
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
      wing.visible = !economy && !reduced && !fight && state.phase === 'play' && mode !== 'Halle';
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
    if (key !== hiddenKey) {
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
    fireflies.position.y = 0.4 * sin(t * 0.41);
    fireflies.rotation.y = 0.048 * sin(t * 0.22);
    warmth.material.opacity = 0.76 + 0.052 * sin(t * 9);
    fire.intensity = 62 + sin(t * 12) * 7;
    candleTips.forEach((m) => {
      const a = m.userData.wick;
      m.scale.y = 0.954 + 0.093 * sin(t * 6.3 + a) + 0.043 * sin(11 * t - a);
      m.rotation.z = 0.116 * sin(5 * t + a);
    });
    if (room.visible)
      flames.forEach((m, i) => {
        m.scale.y = m.userData.height * (0.94 + 0.16 * sin(t * 6 + i));
        m.rotation.z = 0.15 * cos(i + t * 5);
        m.updateMatrix();
        tongues.setMatrixAt(i, m.matrix);
      });
    if (room.visible) tongues.instanceMatrix.needsUpdate = true;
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
      eye.set(1.3 * sin(t * 0.097), 10.75, 23.5);
      focus.set(state && innerWidth > 850 ? -0.96 : 0, 1.44, -3);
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
    // Cut away walls behind the viewer, leaving the opposite bays closed.
    sides[0].visible = eye.z > -11.9;
    sides[1].visible = eye.x > -13.6;
    sides[2].visible = eye.z < 13.6;
    sides[3].visible = eye.x < 13.6;
    room.visible = back.visible = sides[0].visible;
    for (const light of rearGlows) light.visible = room.visible;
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
