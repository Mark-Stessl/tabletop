// The open world round the island: sky, sea with surf along the coast, passing cloud shadows, clouds and a few
// islets. `coast` is one outline per province in scene coordinates; returns what moves it all.
window.realmSea = function (T, S, coast, rand) {
  const HORIZON = new T.Color('#cfe4ea'),
    SEA_Y = -0.26,
    SPAN = 48,
    time = { value: 0 },
    main = { value: 1 },
    sun = new T.Vector3(0.55, 0.62, 0.42).normalize();
  S.background = HORIZON.clone();
  S.fog = new T.FogExp2(HORIZON.getHex(), 0.0042);

  // a few islets out at sea: [x, z, size]
  const islets = [
    [-15.5, -6, 1.5],
    [-12, -15, 2.3],
    [4, -19, 1.8],
    [16.5, -10, 1.3],
    [18, 6, 2.1],
    [-19, 8, 1.7],
    [-8, 19, 1.1],
  ];

  // how close every spot of the sea is to land: white on land, fading out over the shallows
  const shore = document.createElement('canvas');
  shore.width = shore.height = 1024;
  const g = shore.getContext('2d');
  const px = (v) => (v / SPAN + 0.5) * 1024;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 1024);
  g.filter = 'blur(15px)';
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineWidth = 5;
  for (const ring of coast) {
    g.beginPath();
    ring.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), px(z)));
    g.closePath();
    g.fill();
    g.stroke();
  }
  for (const [x, z, s] of islets) {
    g.beginPath();
    g.arc(px(x), px(z), (s * 1.02 * 1024) / SPAN, 0, Math.PI * 2);
    g.fill();
  }
  const shoreMap = new T.CanvasTexture(shore);
  shoreMap.flipY = false;

  const NOISE = `
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
    }
    float cloudShade(vec2 p, float t) {
      vec2 q = p * 0.085 + vec2(t * 0.022, t * 0.011);
      return smoothstep(0.52, 0.78, noise(q) * 0.66 + noise(q * 2.3) * 0.34);
    }`;
  const AT_WORLD = `
    varying vec3 vAt;
    void main() {
      vec4 at = modelMatrix * vec4(position, 1.0);
      vAt = at.xyz;
      gl_Position = projectionMatrix * viewMatrix * at;
    }`;

  const sea = new T.Mesh(
    new T.PlaneGeometry(420, 420),
    new T.ShaderMaterial({
      uniforms: {
        uTime: time,
        uMain: main,
        uShore: { value: shoreMap },
        uSun: { value: sun },
        uDeep: { value: new T.Color('#0d4a6e') },
        uMid: { value: new T.Color('#14789a') },
        uShallow: { value: new T.Color('#4fd0c4') },
        uHorizon: { value: HORIZON },
      },
      vertexShader: AT_WORLD,
      fragmentShader: `
        uniform float uTime, uMain;
        uniform sampler2D uShore;
        uniform vec3 uSun, uDeep, uMid, uShallow, uHorizon;
        varying vec3 vAt;
        ${NOISE}
        void main() {
          vec2 p = vAt.xz;
          float near = abs(p.x) < ${SPAN / 2}.0 && abs(p.y) < ${SPAN / 2}.0 ? texture2D(uShore, p / ${SPAN}.0 + 0.5).r : 0.0;
          // at the crowning the island gives way to a small rock under the victor
          if (uMain < 0.5 && length(p) < 11.0) near = 1.0 - smoothstep(1.9, 4.4, length(p) + noise(p * 1.7) * 0.5);
          // long swell and short chop, as a slope
          vec2 slope = vec2(0.0);
          vec2 dirs[4];
          dirs[0] = vec2(0.9, 0.44); dirs[1] = vec2(-0.35, 0.94); dirs[2] = vec2(0.6, -0.8); dirs[3] = vec2(-0.99, -0.1);
          for (int i = 0; i < 4; i++) {
            float k = 0.9 + float(i) * 1.15;
            slope += dirs[i] * cos(dot(dirs[i], p) * k + uTime * (0.9 + float(i) * 0.45) + noise(p * 0.35) * 4.0) * (0.085 - float(i) * 0.013);
          }
          slope += (vec2(noise(p * 3.1 + uTime * 0.6), noise(p * 3.1 + 40.0 - uTime * 0.5)) - 0.5) * 0.16;
          vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
          vec3 view = normalize(cameraPosition - vAt);

          vec3 color = mix(uDeep, uMid, noise(p * 0.11 + uTime * 0.015) * 0.7);
          color = mix(color, uMid, smoothstep(0.02, 0.2, near));
          color = mix(color, uShallow, smoothstep(0.14, 0.46, near));
          color *= 0.9 + 0.16 * max(dot(n, uSun), 0.0);
          color = mix(color, uHorizon, pow(1.0 - max(dot(n, view), 0.0), 4.0) * 0.55);
          float shade = cloudShade(p, uTime);
          color *= 1.0 - 0.2 * shade;
          // glitter where the sun stands in the water
          float spec = pow(max(dot(reflect(-uSun, n), view), 0.0), 90.0);
          color += vec3(1.0, 0.92, 0.72) * spec * 0.9 * (1.0 - shade);
          float glint = step(0.985, noise(p * 7.0 + vec2(uTime * 0.9, -uTime * 0.7))) * noise(p * 2.0 - uTime);
          color += glint * 0.45 * (1.0 - shade);
          // surf: rings running in to the coast, and a white seam on the rocks
          float ragged = noise(p * 2.6 + uTime * 0.25);
          float rings = smoothstep(0.72, 0.98, sin(near * 46.0 + uTime * 2.1 + ragged * 3.0)) * smoothstep(0.16, 0.34, near) * (1.0 - smoothstep(0.5, 0.56, near));
          float seam = smoothstep(0.38, 0.47, near + (ragged - 0.5) * 0.12);
          color = mix(color, vec3(0.93, 0.98, 0.96), clamp(rings * (0.35 + 0.45 * ragged) + seam * 0.85, 0.0, 1.0));

          float far = smoothstep(45.0, 170.0, distance(cameraPosition.xz, p));
          gl_FragColor = vec4(mix(color, uHorizon, far), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA_Y;
  S.add(sea);

  // the shadows of passing clouds, lying just above the ground
  const shadows = new T.Mesh(
    new T.PlaneGeometry(19, 19),
    new T.ShaderMaterial({
      uniforms: { uTime: time, uShore: { value: shoreMap } },
      vertexShader: AT_WORLD,
      fragmentShader: `
        uniform float uTime;
        uniform sampler2D uShore;
        varying vec3 vAt;
        ${NOISE}
        void main() {
          float land = smoothstep(0.46, 0.56, texture2D(uShore, vAt.xz / ${SPAN}.0 + 0.5).r);
          gl_FragColor = vec4(0.03, 0.07, 0.12, cloudShade(vAt.xz, uTime) * 0.3 * land);
        }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadows.rotation.x = -Math.PI / 2;
  shadows.position.y = 0.014;
  S.add(shadows);

  const dome = new T.Mesh(
    new T.SphereGeometry(210, 32, 20),
    new T.ShaderMaterial({
      uniforms: { uTime: time, uSun: { value: sun }, uHorizon: { value: HORIZON }, uHigh: { value: new T.Color('#4f9ad8') } },
      vertexShader: AT_WORLD,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSun, uHorizon, uHigh;
        varying vec3 vAt;
        ${NOISE}
        void main() {
          vec3 d = normalize(vAt);
          vec3 color = mix(uHorizon, uHigh, smoothstep(-0.02, 0.2, d.y));
          vec2 q = d.xz / (d.y + 0.18) * 2.2 + uTime * 0.008;
          float puff = noise(q) * 0.55 + noise(q * 2.4) * 0.3 + noise(q * 6.0) * 0.15;
          color = mix(color, vec3(1.0, 0.97, 0.94), smoothstep(0.52, 0.82, puff) * smoothstep(0.02, 0.2, d.y));
          float toSun = max(dot(d, uSun), 0.0);
          color += vec3(1.0, 0.86, 0.6) * (pow(toSun, 600.0) + pow(toSun, 9.0) * 0.18);
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  S.add(dome);

  const stone = (color) => new T.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true });
  // clouds hang low far out, never between the table's camera and the island
  const puff = new T.IcosahedronGeometry(1, 1);
  const white = new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#8fa8bc', emissiveIntensity: 0.5, roughness: 1, flatShading: true });
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const cloud = new T.Group();
    for (let k = 0; k < 7; k++) {
      const m = new T.Mesh(puff, white),
        r = 1.5 - Math.abs(k - 3) * 0.27 + rand() * 0.4;
      m.position.set((k - 3) * 1.15 + rand() * 0.5, rand() * 0.45, (rand() - 0.5) * 1.5);
      m.scale.set(r, r * 0.62, r * 0.85);
      cloud.add(m);
    }
    S.add(cloud);
    return { cloud, angle: (i / 9) * Math.PI * 2 + rand(), far: 38 + rand() * 22, high: 1.5 + rand() * 6, speed: 0.004 + rand() * 0.004 };
  });

  const rockG = new T.DodecahedronGeometry(1, 0),
    pineG = new T.ConeGeometry(0.34, 0.5, 9),
    rock = stone('#8c7a6b'),
    turf = stone('#5f9442'),
    needles = [stone('#24573a'), stone('#34733c'), stone('#4c8c3e')];
  for (const [x, z, s] of islets) {
    const isle = new T.Group();
    const part = (geo, mat, a, b, c, w, h, d) => {
      const m = new T.Mesh(geo, mat);
      m.position.set(a, b, c);
      m.scale.set(w, h, d);
      m.rotation.y = rand() * 6;
      isle.add(m);
    };
    part(rockG, rock, 0, -0.1, 0, s, s * 0.46, s * 0.9);
    part(rockG, turf, 0, s * 0.27, 0, s * 0.74, s * 0.16, s * 0.68);
    part(rockG, rock, s * 0.75, -0.05, s * 0.35, s * 0.3, s * 0.3, s * 0.3);
    for (let k = 0; k < 11; k++) {
      const a = rand() * 6.28,
        r = rand() * s * 0.55,
        h = 0.55 + rand() * 0.6,
        needle = needles[k % 3];
      for (let j = 0; j < 3; j++) {
        const w = h * (1 - j * 0.24);
        part(pineG, needle, Math.cos(a) * r, s * 0.36 + h * (0.24 + j * 0.25), Math.sin(a) * r, w, h, w);
      }
    }
    isle.position.set(x, SEA_Y, z);
    S.add(isle);
  }

  // the victor's rock
  const crag = new T.Group();
  const piece = (geo, mat, x, y, z, w, h, d, turn = 0) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.y = turn;
    crag.add(m);
  };
  piece(rockG, rock, 0, -0.42, 0, 2.7, 0.62, 2.5, 0.3);
  piece(rockG, turf, 0, -0.07, 0, 2.2, 0.16, 2.05, 1.1);
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7;
    piece(rockG, rock, Math.cos(a) * 2.6, -0.2, Math.sin(a) * 2.3, 0.45, 0.34, 0.4, a * 3);
  }
  for (let k = 0; k < 14; k++) {
    const a = Math.PI + (k / 13) * Math.PI,
      r = 1.75 + (k % 3) * 0.22,
      h = 0.7 + (k % 4) * 0.18;
    for (let j = 0; j < 3; j++) {
      const w = h * (1 - j * 0.24);
      piece(pineG, needles[(k + j) % 3], Math.cos(a) * r, h * (0.24 + j * 0.25), Math.sin(a) * r * 0.9, w, h, w);
    }
  }
  crag.visible = false;
  S.add(crag);

  return (t, crowning) => {
    time.value = t;
    main.value = crowning ? 0 : 1;
    shadows.visible = !crowning;
    crag.visible = crowning;
    for (const c of clouds) {
      const a = c.angle + t * c.speed;
      c.cloud.position.set(Math.cos(a) * c.far, c.high, Math.sin(a) * c.far);
      c.cloud.rotation.y = -a;
    }
  };
};

// Small life on the tiles: people, guards, sheep, chimney smoke, flickering fire and waving banners.
// All coordinates are in `parent` space; every item belongs to a province so it can be hidden with it.
window.realmLife = function (T, parent, rand) {
  const time = { value: 0 },
    m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    at = new T.Vector3(),
    size = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    none = new T.Matrix4().makeScale(0, 0, 0);
  const walkers = { folk: [], guard: [], sheep: [] },
    smoke = [],
    fires = [],
    flags = [];

  // one geometry out of coloured solids: [geometry, colour, x, y, z, sx, sy, sz, turnZ]
  function merge(parts) {
    const xyz = [],
      rgb = [],
      c = new T.Color();
    for (const [geo, color, x, y, z, sx, sy, sz, turn = 0] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(m4.compose(at.set(x, y, z), q.setFromAxisAngle(new T.Vector3(0, 0, 1), turn), size.set(sx, sy, sz)));
      c.set(color);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        xyz.push(p.getX(k), p.getY(k), p.getZ(k));
        rgb.push(c.r, c.g, c.b);
      }
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    out.computeVertexNormals();
    return out;
  }
  const ball = new T.IcosahedronGeometry(1, 1),
    box = new T.BoxGeometry(),
    cone = new T.ConeGeometry(1, 1, 9),
    tube = new T.CylinderGeometry(0.72, 1, 1, 9);
  const skin = '#f0c393',
    wood = '#6d4320';
  const legs = [-1, 1].map((j) => [box, '#3b2b25', j * 0.012, 0.018, 0, 0.016, 0.036, 0.02]);
  const shapes = {
    folk: [
      [[tube, '#ffffff', 0, 0.068, 0, 0.034, 0.066, 0.028], [box, '#ffffff', -0.033, 0.072, 0, 0.012, 0.045, 0.016, -0.35], [box, '#ffffff', 0.033, 0.072, 0, 0.012, 0.045, 0.016, 0.35]],
      [...legs, [ball, skin, 0, 0.124, 0, 0.027, 0.027, 0.027], [ball, '#5a3218', 0, 0.138, -0.006, 0.028, 0.02, 0.028], [cone, '#8a5a2b', 0, 0.156, 0, 0.036, 0.022, 0.036], [ball, '#2b1c14', -0.009, 0.126, 0.025, 0.004, 0.004, 0.004], [ball, '#2b1c14', 0.009, 0.126, 0.025, 0.004, 0.004, 0.004], [box, '#a8763c', 0.036, 0.048, 0.004, 0.022, 0.026, 0.026]],
    ],
    guard: [
      [[tube, '#ffffff', 0, 0.072, 0, 0.038, 0.074, 0.03], [ball, '#ffffff', -0.044, 0.08, 0.012, 0.009, 0.032, 0.028]],
      [...legs, [ball, skin, 0, 0.132, 0, 0.026, 0.026, 0.026], [ball, '#c9d6dd', 0, 0.146, 0, 0.031, 0.024, 0.031], [cone, '#f5b94c', 0, 0.172, 0, 0.012, 0.034, 0.012], [ball, '#f5b94c', -0.053, 0.08, 0.012, 0.005, 0.01, 0.009], [tube, wood, 0.044, 0.11, 0.008, 0.005, 0.2, 0.005], [cone, '#dfe9ee', 0.044, 0.232, 0.008, 0.012, 0.045, 0.012]],
    ],
    sheep: [
      [],
      [...[-1, 1].flatMap((j) => [-1, 1].map((k) => [box, '#3a2d28', j * 0.026, 0.018, k * 0.032, 0.012, 0.038, 0.012])), [ball, '#f6f1e4', 0, 0.064, 0, 0.046, 0.042, 0.064], [ball, '#fffaf0', 0.016, 0.082, -0.02, 0.028, 0.026, 0.03], [ball, '#fffaf0', -0.018, 0.08, 0.018, 0.026, 0.024, 0.03], [ball, '#3a2d28', 0, 0.075, 0.068, 0.022, 0.022, 0.028], [ball, '#3a2d28', -0.022, 0.09, 0.062, 0.012, 0.006, 0.008], [ball, '#3a2d28', 0.022, 0.09, 0.062, 0.012, 0.006, 0.008], [ball, '#f6f1e4', 0, 0.07, -0.066, 0.015, 0.015, 0.015]],
    ],
  };
  const solid = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 });
  const meshes = [];
  const flame = new T.OctahedronGeometry(1, 0),
    puffGeo = new T.IcosahedronGeometry(1, 0);
  let smokeMesh, fireMesh, fireCore;

  const instanced = (geo, mat, count) => {
    const m = new T.InstancedMesh(geo, mat, count);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    m.raycast = () => {};
    parent.add(m);
    return m;
  };

  const cloth = {};
  function banner(color) {
    if (cloth[color]) return cloth[color];
    const mat = new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.6 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.vertexShader =
        'uniform float uTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float loose = position.x * 4.0;
           transformed.z += sin(position.x * 17.0 - uTime * 5.5 + position.y * 4.0) * 0.035 * loose;
           transformed.y += sin(position.x * 11.0 - uTime * 4.0) * 0.012 * loose;`,
        );
    };
    mat.customProgramCacheKey = () => 'krone-banner';
    return (cloth[color] = mat);
  }

  return {
    // path(t) -> [x, y, z, heading]
    walker(i, kind, color, path) {
      walkers[kind].push({ i, color, path });
    },
    smoke(i, x, y, z) {
      smoke.push({ i, x, y, z, phase: rand() });
    },
    fire(i, x, y, z, s) {
      fires.push({ i, x, y, z, s, phase: rand() * 6 });
    },
    flag(i, x, z, height, width, color) {
      const g = new T.Group();
      g.position.set(x, 0, z);
      const pole = new T.Mesh(tube, new T.MeshStandardMaterial({ color: wood, flatShading: true }));
      pole.scale.set(0.014, height, 0.014);
      pole.position.y = height / 2;
      const knob = new T.Mesh(ball, new T.MeshStandardMaterial({ color: '#f5b94c', metalness: 0.4, roughness: 0.4 }));
      knob.scale.setScalar(0.026);
      knob.position.y = height + 0.016;
      const geo = new T.PlaneGeometry(width, width * 0.62, 10, 3);
      geo.translate(width / 2, 0, 0);
      const sheet = new T.Mesh(geo, banner(color));
      sheet.position.y = height - width * 0.34;
      g.add(pole, knob, sheet);
      parent.add(g);
      flags.push({ i, g });
    },
    build() {
      for (const [kind, list] of Object.entries(walkers)) {
        if (!list.length) continue;
        const [tinted, fixed] = shapes[kind];
        const parts = [];
        if (tinted.length) {
          const m = instanced(merge(tinted), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 }), list.length);
          list.forEach((w, k) => m.setColorAt(k, new T.Color(w.color)));
          parts.push(m);
        }
        parts.push(instanced(merge(fixed), solid, list.length));
        meshes.push({ list, parts });
      }
      smokeMesh = instanced(puffGeo, new T.MeshBasicMaterial({ color: '#f3eee6', transparent: true, opacity: 0.55, depthWrite: false }), smoke.length * 3);
      fireMesh = instanced(flame, new T.MeshBasicMaterial({ color: '#ff8a1e' }), fires.length);
      fireCore = instanced(flame, new T.MeshBasicMaterial({ color: '#ffe27a' }), fires.length);
    },
    update(t, hide, on) {
      time.value = t;
      for (const { i, g } of flags) g.visible = !hide(i);
      for (const { list, parts } of meshes) {
        list.forEach(({ i, path }, k) => {
          let m = none;
          if (on && !hide(i)) {
            const [x, y, z, heading] = path(t);
            m = m4.compose(at.set(x, y, z), q.setFromAxisAngle(up, heading), size.set(1, 1, 1));
          }
          for (const p of parts) p.setMatrixAt(k, m);
        });
        for (const p of parts) p.instanceMatrix.needsUpdate = true;
      }
      if (!smokeMesh) return;
      smoke.forEach((s, k) => {
        for (let j = 0; j < 3; j++) {
          const u = (t * 0.3 + s.phase + j / 3) % 1;
          let m = none;
          if (on && !hide(s.i)) {
            const r = (0.014 + 0.038 * u) * (1 - u * u * u);
            m = m4.compose(
              at.set(s.x + 0.1 * u * u + 0.012 * Math.sin(t * 2 + j + k), s.y + 0.02 + 0.28 * u, s.z - 0.03 * u),
              q.identity(),
              size.set(r, r, r),
            );
          }
          smokeMesh.setMatrixAt(k * 3 + j, m);
        }
      });
      smokeMesh.instanceMatrix.needsUpdate = true;
      fires.forEach((f, k) => {
        const seen = !hide(f.i),
          beat = 1 + 0.22 * Math.sin(t * 11 + f.phase) + 0.12 * Math.sin(t * 17 - f.phase);
        fireMesh.setMatrixAt(k, seen ? m4.compose(at.set(f.x, f.y + f.s * beat, f.z), q.setFromAxisAngle(up, t * 2 + f.phase), size.set(f.s * 0.62, f.s * 1.25 * beat, f.s * 0.62)) : none);
        fireCore.setMatrixAt(k, seen ? m4.compose(at.set(f.x, f.y + f.s * 0.72, f.z + f.s * 0.42), q.identity(), size.set(f.s * 0.34, f.s * 0.66 * beat, f.s * 0.34)) : none);
      });
      fireMesh.instanceMatrix.needsUpdate = true;
      fireCore.instanceMatrix.needsUpdate = true;
    },
  };
};
