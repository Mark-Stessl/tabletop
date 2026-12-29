// The open world round the island: sky, sea with surf along the coast, passing cloud shadows, clouds and a few
// islets. `coast` is one outline per province in scene coordinates; returns what moves it all.
// wide: the seven islands take up far more of the sea than the one; dark: 0 by day, 1 at night
window.realmSea = function (T, S, coast, rand, wide, dark) {
  const HORIZON = new T.Color('#cfe4ea'),
    SEA_Y = -0.26,
    SPAN = wide ? 72 : 48,
    OUT = wide ? 1.55 : 1,
    DOTS = wide ? 1536 : 1024,
    time = { value: 0 },
    main = { value: 1 },
    sun = new T.Vector3(0.55, 0.62, 0.42).normalize(),
    // what the sun, or the moon, puts on the waves
    glitter = { value: new T.Color(1, 0.92, 0.72) },
    foam = { value: new T.Color(0.93, 0.98, 0.96) };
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
  ].map(([x, z, s]) => [x * OUT, z * OUT, s]);

  // how close every spot of the sea is to land: white on land, fading out over the shallows
  const shore = document.createElement('canvas');
  shore.width = shore.height = DOTS;
  const g = shore.getContext('2d');
  const px = (v) => (v / SPAN + 0.5) * DOTS;
  g.fillStyle = '#000';
  g.fillRect(0, 0, DOTS, DOTS);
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
    g.arc(px(x), px(z), (s * 1.02 * DOTS) / SPAN, 0, Math.PI * 2);
    g.fill();
  }
  const shoreMap = new T.CanvasTexture(shore);
  shoreMap.flipY = false;
  // smaller copies would draw a line of surf along the edge of this chart
  shoreMap.generateMipmaps = false;
  shoreMap.minFilter = T.LinearFilter;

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
        uGlitter: glitter,
        uFoam: foam,
      },
      vertexShader: AT_WORLD,
      fragmentShader: `
        uniform vec3 uGlitter, uFoam;
        uniform float uTime, uMain;
        uniform sampler2D uShore;
        uniform vec3 uSun, uDeep, uMid, uShallow, uHorizon;
        varying vec3 vAt;
        ${NOISE}
        void main() {
          vec2 p = vAt.xz;
          float near = abs(p.x) < ${SPAN / 2}.0 && abs(p.y) < ${SPAN / 2}.0 ? texture2D(uShore, p / ${SPAN}.0 + 0.5).r : 0.0;
          // at the crowning the island gives way to a small rock under the victor
          if (uMain < 0.5 && length(p) < ${wide ? 18 : 11}.0) near = 1.0 - smoothstep(1.9, 4.4, length(p) + noise(p * 1.7) * 0.5);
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
          color += uGlitter * spec * 0.9 * (1.0 - shade);
          float glint = step(0.985, noise(p * 7.0 + vec2(uTime * 0.9, -uTime * 0.7))) * noise(p * 2.0 - uTime);
          color += uGlitter * glint * 0.45 * (1.0 - shade);
          // surf: waves rise in the shallows and run in to the coast, steep in front with a thin veil trailing behind;
          // on the rocks they break into a white seam that swells with every wave
          float ragged = noise(p * 2.6 + uTime * 0.12);
          float beat = near * 5.4 - uTime * 0.2 + (noise(p * 0.8) - 0.5) * 0.9 + (ragged - 0.5) * 0.3;
          float wave = fract(beat);
          float front = smoothstep(0.7, 0.93, wave) * (1.0 - smoothstep(0.95, 1.0, wave));
          float veil = smoothstep(0.15, 0.9, wave) * (1.0 - smoothstep(0.93, 1.0, wave)) * smoothstep(0.42, 0.7, noise(p * 7.0 + uTime * 0.1));
          float rise = smoothstep(0.1, 0.42, near) * (1.0 - smoothstep(0.52, 0.58, near));
          float seam = smoothstep(0.4, 0.475, near + (ragged - 0.5) * 0.11 + 0.025 * sin(6.2832 * (uTime * 0.2 - 2.4 - (noise(p * 0.8) - 0.5) * 0.9)));
          color = mix(color, uFoam, clamp(rise * (front * (0.45 + 0.5 * ragged) + veil * 0.3) + seam * mix(0.85, 0.4, smoothstep(0.5, 0.6, near)), 0.0, 1.0));

          float far = smoothstep(${wide ? '75.0, 190.0' : '45.0, 170.0'}, distance(cameraPosition.xz, p));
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
    new T.PlaneGeometry(wide ? 34 : 19, wide ? 34 : 19),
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
      uniforms: { uTime: time, uSun: { value: sun }, uHorizon: { value: HORIZON }, uHigh: { value: new T.Color('#4f9ad8') }, uPuff: { value: new T.Color(1, 0.97, 0.94) }, uDark: dark },
      vertexShader: AT_WORLD,
      fragmentShader: `
        uniform float uTime;
        uniform float uDark;
        uniform vec3 uSun, uHorizon, uHigh, uPuff;
        varying vec3 vAt;
        ${NOISE}
        void main() {
          vec3 d = normalize(vAt);
          vec3 color = mix(uHorizon, uHigh, smoothstep(-0.02, 0.2, d.y));
          vec2 q = d.xz / (d.y + 0.18) * 2.2 + uTime * 0.008;
          float puff = noise(q) * 0.55 + noise(q * 2.4) * 0.3 + noise(q * 6.0) * 0.15;
          color = mix(color, uPuff, smoothstep(0.52, 0.82, puff) * smoothstep(0.02, 0.2, d.y));
          float toSun = max(dot(d, uSun), 0.0);
          color += vec3(1.0, 0.86, 0.6) * (pow(toSun, 600.0) + pow(toSun, 9.0) * 0.18) * (1.0 - uDark);
          // at night the moon stands there, with its seas, and the stars come out
          float disc = smoothstep(0.99925, 0.99945, toSun);
          color += (vec3(0.95, 0.96, 0.88) * disc * (0.75 + 0.25 * noise(d.xy * 90.0)) + vec3(0.42, 0.52, 0.8) * pow(toSun, 60.0) * 0.4) * uDark;
          vec2 cell = vec2(atan(d.x, d.z) * 60.0, d.y * 72.0), at = fract(cell) - 0.5;
          float seed = hash(floor(cell));
          float star = step(0.9, seed) * smoothstep(0.16, 0.0, length(at + (vec2(hash(floor(cell) + 7.0), hash(floor(cell) + 3.0)) - 0.5) * 0.6));
          color += vec3(0.85, 0.92, 1.0) * star * (0.55 + 0.45 * sin(uTime * 1.6 + seed * 900.0)) * smoothstep(0.02, 0.16, d.y) * uDark;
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
    return { cloud, angle: (i / 9) * Math.PI * 2 + rand(), far: (38 + rand() * 22) * OUT, high: 1.5 + rand() * 6, speed: 0.004 + rand() * 0.004 };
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

  // the coronation is held at sunset, so the fireworks have a dark sky to shine on
  // [what, at sunset, at night]
  const tints = [
    [dome.material.uniforms.uHorizon.value, '#f2a468', '#22375f'],
    [dome.material.uniforms.uHigh.value, '#2b2c62', '#0a1230'],
    [dome.material.uniforms.uPuff.value, '#c8708a', '#2c4272'],
    [sea.material.uniforms.uMid.value, '#34527e', '#123a62'],
    [sea.material.uniforms.uDeep.value, '#1a2550', '#0a2145'],
    [sea.material.uniforms.uShallow.value, null, '#2a7590'],
    [glitter.value, null, '#8fa9dc'],
    [foam.value, null, '#7d98c4'],
    [white.color, '#e8a0a4', '#5a70a0'],
    [white.emissive, null, '#1c2a4c'],
    [S.background, null, '#22375f'],
    [S.fog.color, null, '#22375f'],
  ].map(([color, dusk, night]) => ({ color, day: color.clone(), dusk: dusk ? new T.Color(dusk) : color.clone(), night: new T.Color(night) }));
  let evening = false,
    shown = 0;

  const step = (t, crowning) => {
    time.value = t;
    if (evening !== crowning || shown !== dark.value) {
      evening = crowning;
      shown = dark.value;
      for (const v of tints) crowning ? v.color.copy(v.dusk) : v.color.lerpColors(v.day, v.night, shown);
    }
    main.value = crowning ? 0 : 1;
    shadows.visible = !crowning;
    crag.visible = crowning;
    for (const c of clouds) {
      const a = c.angle + t * c.speed;
      c.cloud.position.set(Math.cos(a) * c.far, c.high, Math.sin(a) * c.far);
      c.cloud.rotation.y = -a;
    }
  };
  // the water a sailing ship leaves behind: foam at the bow, two arms opening from it and a churned track astern.
  // It lies flat on the sea, bow towards +x, in the measures of the ship.
  const wakeG = new T.PlaneGeometry(2.6, 1.7).rotateX(-Math.PI / 2).translate(-0.7, 0, 0),
    wakeM = new T.ShaderMaterial({
      uniforms: { uTime: time, uFoam: foam },
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 uFoam;
        uniform float uTime;
        varying vec2 vAt;
        ${NOISE}
        void main() {
          float side = abs(vAt.y), aft = 0.44 - vAt.x, run = vAt.x + uTime * 0.42;
          // everything on the water drifts astern
          float curd = noise(vec2(run * 9.0, vAt.y * 13.0)) * 0.6 + noise(vec2(run * 21.0, vAt.y * 27.0)) * 0.4;
          float open = step(0.0, aft);
          float arm = side - (0.03 + 0.2 * sqrt(max(aft, 0.0)) + 0.17 * aft);
          float wide = 0.02 + 0.045 * aft;
          float arms = open * (1.0 - smoothstep(wide * 0.3, wide, abs(arm + (curd - 0.5) * 0.05))) * exp(-aft * 1.35);
          // smaller ripples inside the arms
          float ripple = open * smoothstep(0.55, 0.95, sin(aft * 26.0 - side * 34.0)) * step(arm, 0.0) * smoothstep(0.1, 0.3, side) * exp(-aft * 1.7) * 0.45;
          float stern = -0.38 - vAt.x;
          float track = smoothstep(0.0, 0.1, stern) * (1.0 - smoothstep(0.05 + stern * 0.05, 0.13 + stern * 0.1, side)) * exp(-stern * 1.5) * smoothstep(0.34, 0.62, curd);
          float bow = (1.0 - smoothstep(0.02, 0.11, length(vec2((vAt.x - 0.43) * 0.7, vAt.y)))) * 0.8;
          float a = clamp(arms * (0.45 + 0.7 * curd) + ripple * curd + track * 0.85 + bow, 0.0, 1.0);
          // nothing ends at the edge of the sheet
          a *= (1.0 - smoothstep(0.7, 0.85, side)) * smoothstep(-2.0, -1.5, vAt.x);
          gl_FragColor = vec4(uFoam, a * 0.9);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  step.wake = () => {
    const m = new T.Mesh(wakeG, wakeM);
    m.position.y = SEA_Y + 0.015;
    m.renderOrder = 1;
    return m;
  };
  return step;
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
    // smoke is not lit by anything, so the night has to be told to it
    night: (v) => smokeMesh.material.color.set('#f3eee6').lerp(new T.Color('#56658a'), v),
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

// Surface detail without a single texture file: one small block of noise gives stone, timber, plaster and
// armour their bumps, patchy shine and mottled colour, and lets the sun model the ground.
window.realmRelief = function (T) {
  let seed = 977;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const size = 32,
    data = new Uint8Array(size * size * size);
  for (let i = 0; i < data.length; i++) data[i] = rnd() * 255;
  const noise = new T.Data3DTexture(data, size, size, size);
  noise.format = T.RedFormat;
  noise.minFilter = noise.magFilter = T.LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = T.RepeatWrapping;
  noise.unpackAlignment = 1;
  noise.needsUpdate = true;

  // 0 by day, 1 at night
  const dark = { value: 0 };
  const varying = 'varying vec3 vGrain;\n';
  const place = `#include <begin_vertex>
#ifdef USE_INSTANCING
  vGrain = position * length(instanceMatrix[1].xyz) + instanceMatrix[3].xyz;
#else
  vGrain = position;
#endif`;
  function patch(material, key, uniforms, edit) {
    const before = material.onBeforeCompile,
      base = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, { uGrain: { value: noise } }, uniforms);
      shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', place);
      shader.fragmentShader = 'uniform highp sampler3D uGrain;\n' + varying + edit(shader.fragmentShader);
    };
    material.customProgramCacheKey = () => base + key;
    material.needsUpdate = true;
    return material;
  }
  return {
    dark,
    // windows, lanterns and embers: whatever the `lamp` attribute marks shines once it is dark
    lamps(material) {
      const before = material.onBeforeCompile,
        base = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer);
        shader.uniforms.uDark = dark;
        shader.vertexShader = 'attribute float lamp;\nvarying float vLamp;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLamp = lamp;');
        shader.fragmentShader =
          'uniform float uDark;\nvarying float vLamp;\n' +
          shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vLamp * uDark * 1.9;');
      };
      material.customProgramCacheKey = () => base + '|lamps';
      return material;
    },
    // bumps and roughness variation for lit surfaces
    solid(material, { freq = 1, bump = 0.012, rough = 0.45, tone = 0.22 } = {}) {
      return patch(
        material,
        '|grain',
        { uFreq: { value: freq }, uBump: { value: bump }, uRough: { value: rough }, uTone: { value: tone } },
        (fragment) =>
          'uniform float uFreq, uBump, uRough, uTone;\nfloat grainH;\n' +
          fragment
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
  vec3 gq = vGrain * uFreq;
  // the finest grain fades out before it could shimmer in the distance
  float gfade = 1.0 - smoothstep(0.45, 1.3, length(fwidth(gq)) * 32.0);
  float gpatch = texture(uGrain, gq * 0.29).r - 0.5;
  grainH = mix(0.5, texture(uGrain, gq).r * 0.65 + texture(uGrain, gq * 2.3).r * 0.35, gfade);
  diffuseColor.rgb *= 1.0 + gpatch * uTone + (grainH - 0.5) * uTone * 0.6;`,
            )
            .replace(
              '#include <lights_physical_fragment>',
              `{
    vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
    vec2 slope = vec2(dFdx(grainH), dFdy(grainH)) * uBump;
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
    float det = dot(dpx, r1);
    normal = normalize(abs(det) * normal - sign(det) * (slope.x * r1 + slope.y * r2));
    roughnessFactor = clamp(roughnessFactor + gpatch * uRough, 0.1, 1.0);
  }
  #include <lights_physical_fragment>`,
            ),
      );
    },
    // the land itself is unlit paint, so the sun is applied to its height noise by hand
    // before and flood: the map as it was, and how far a new owner's colour has spread (x, z, radius, on)
    ground(material, before, flood) {
      return patch(material, '|ground', { uBefore: { value: before }, uFlood: flood, uDark: dark }, (fragment) =>
        `uniform sampler2D uBefore;
uniform float uDark;
uniform vec4 uFlood;
float landHeight(vec2 p) {
  return texture(uGrain, vec3(p * 0.26, 0.2)).r * 0.68 + texture(uGrain, vec3(p * 0.83, 0.6)).r * 0.32;
}
` +
        fragment.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
  vec2 gp = vGrain.xz;
  if (uFlood.w > 0.5) {
    float reach = distance(gp, uFlood.xy);
    float front = reach + (texture(uGrain, vec3(gp * 0.7, 0.4)).r - 0.5) * 0.34;
    float fresh = max(1.0 - smoothstep(uFlood.z - 0.2, uFlood.z, front), smoothstep(1.95, 2.1, reach));
    diffuseColor.rgb = mix(texture2D(uBefore, vMapUv).rgb, diffuseColor.rgb, fresh);
    float brim = smoothstep(uFlood.z - 0.42, uFlood.z - 0.1, front) * (1.0 - smoothstep(uFlood.z - 0.1, uFlood.z, front));
    diffuseColor.rgb += vec3(1.0, 0.78, 0.36) * brim * 0.5 * (1.0 - smoothstep(1.1, 1.7, uFlood.z));
  }
  float h0 = landHeight(gp);
  vec2 rise = vec2(landHeight(gp + vec2(0.025, 0.0)) - h0, landHeight(gp + vec2(0.0, 0.025)) - h0) / 0.025;
  float near = 1.0 - smoothstep(0.035, 0.09, length(fwidth(gp)));
  // broad swells only: close up the ground stays as calm as painted wood
  float lit = clamp(-dot(rise, vec2(0.8, 0.6)) * 0.026, -0.13, 0.15) * (1.0 - 0.6 * near);
  float meadow = texture(uGrain, vec3(gp * 0.085, 0.7)).r - 0.5;
  diffuseColor.rgb *= 1.0 + lit + meadow * 0.34;
  diffuseColor.r *= 1.0 + meadow * 0.12;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.38, 0.49, 0.76), uDark);`,
        ),
      );
    },
  };
};

// Grass, flowers and loose stone scattered over the open country, three instanced draws in all.
window.realmScatter = function (T, parent, map, xz, streams, wind, relief) {
  let seed = 4211;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const geometry = (points, normals) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    if (normals) g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    else g.computeVertexNormals();
    return g;
  };
  const up = (n) => Array.from({ length: n }, () => [0, 1, 0]).flat();
  // five bent blades; normals point up so a tuft is lit like the meadow it grows from
  const blades = [];
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3,
      out = 0.22 + (k % 3) * 0.13,
      h = 1 - (k % 3) * 0.2,
      dx = Math.cos(a),
      dz = Math.sin(a);
    blades.push(dx * 0.1 - dz * 0.09, 0, dz * 0.1 + dx * 0.09, dx * 0.1 + dz * 0.09, 0, dz * 0.1 - dx * 0.09);
    blades.push(dx * out * 1.9, h, dz * out * 1.9);
  }
  const petals = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2,
      b = a + 0.75;
    petals.push(0, 0.92, 0, Math.cos(b) * 0.42, 1, Math.sin(b) * 0.42, Math.cos(a) * 0.42, 1, Math.sin(a) * 0.42);
  }
  petals.push(-0.05, 0, 0, 0.05, 0, 0, 0, 0.95, 0);
  const sway = (material) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWind = wind;
      shader.vertexShader =
        'uniform float uWind;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
  float phase = dot(instanceMatrix[3].xz, vec2(2.1, 1.3));
  transformed.xz += (sin(uWind * 2.1 + phase) * 0.22 + sin(uWind * 3.4 + phase * 1.7) * 0.1) * position.y * position.y;`,
        );
    };
    material.customProgramCacheKey = () => 'krone-meadow';
    return material;
  };
  const kinds = {
    tuft: {
      geometry: geometry(blades, up(blades.length / 3)),
      material: sway(new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.95 })),
      list: [],
    },
    flower: {
      geometry: geometry(petals, up(petals.length / 3)),
      material: sway(new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.8 })),
      list: [],
    },
    pebble: {
      geometry: new T.IcosahedronGeometry(1, 0),
      material: relief.solid(new T.MeshStandardMaterial({ flatShading: true, roughness: 0.85 }), { freq: 0.6 }),
      list: [],
    },
  };
  const water = streams.flatMap((s) => s.route);
  const dry = (x, z) => water.every(([u, v]) => (u - x) * (u - x) + (v - z) * (v - z) > 0.05);
  const dummy = new T.Object3D();
  function sow(kind, i, x, z, w, h, color) {
    dummy.position.set(x, kind === 'pebble' ? h * 0.35 : 0.004, z);
    dummy.rotation.set(0, rnd() * 6.3, kind === 'pebble' ? rnd() * 0.5 : 0);
    dummy.scale.set(w, h, w * (0.8 + rnd() * 0.4));
    dummy.updateMatrix();
    kinds[kind].list.push({ i, matrix: dummy.matrix.clone(), color: new T.Color(color) });
  }
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const mixes = {
    Ebene: {
      tuft: [34, ['#8d9b3a', '#a9a743', '#c2b454', '#77903a']],
      flower: [9, ['#fff1c4', '#ffd24a', '#ef7d5a', '#c9a6ff']],
      pebble: [6, ['#a99c84', '#8d836f']],
    },
    Wald: {
      tuft: [26, ['#3f6b2a', '#56822f', '#2f5828']],
      flower: [3, ['#fff1c4', '#8fb8ff']],
      pebble: [10, ['#6d7560', '#857c68']],
    },
    Berg: {
      tuft: [12, ['#7c8a4a', '#959156']],
      flower: [2, ['#fff1c4']],
      pebble: [30, ['#8f8980', '#aaa297', '#6f6a66']],
    },
    Mine: { tuft: [9, ['#7c8a4a', '#959156']], pebble: [34, ['#8f8980', '#aaa297', '#6f6a66', '#c79a3c']] },
    Hafen: { tuft: [16, ['#8d9b3a', '#a9a743', '#c2b454']], pebble: [12, ['#d8c9a0', '#b9aa86']] },
    Ruine: {
      tuft: [30, ['#5f8a35', '#7f9d3e', '#93ad4a']],
      flower: [10, ['#fff1c4', '#c9a6ff', '#8fb8ff']],
      pebble: [12, ['#cfc6ae', '#a59d88']],
    },
  };
  for (const tile of map) {
    const mix = mixes[tile.terrain];
    if (!mix) continue;
    const [cx, cz] = xz[tile.i];
    for (const [kind, [clumps, colors]] of Object.entries(mix)) {
      for (let c = 0; c < clumps; c++) {
        // clumps stay inside the realm border that runs along the edge of the province
        const a = rnd() * 6.3,
          r = 0.2 + Math.sqrt(rnd()) * 0.82,
          x = cx + Math.cos(a) * r,
          z = cz + Math.sin(a) * r,
          color = pick(colors);
        const count = kind === 'pebble' ? 2 : 3;
        for (let k = 0; k < count; k++) {
          const u = x + (rnd() - 0.5) * 0.2,
            v = z + (rnd() - 0.5) * 0.2;
          if (!dry(u, v)) continue;
          if (kind === 'tuft') sow(kind, tile.i, u, v, 0.05 + rnd() * 0.035, 0.07 + rnd() * 0.075, color);
          else if (kind === 'flower') sow(kind, tile.i, u, v, 0.045 + rnd() * 0.015, 0.075 + rnd() * 0.05, color);
          else {
            const s = 0.018 + rnd() ** 3 * 0.075;
            sow(kind, tile.i, u, v, s, s * 0.65, color);
          }
        }
      }
    }
  }
  const meshes = Object.values(kinds).map(({ geometry, material, list }) => {
    const mesh = new T.InstancedMesh(geometry, material, list.length);
    mesh.frustumCulled = false;
    list.forEach((item, j) => {
      mesh.setMatrixAt(j, item.matrix);
      mesh.setColorAt(j, item.color);
    });
    parent.add(mesh);
    return { mesh, list };
  });
  let stale = true,
    realm = () => null,
    shade = 0;
  const tinted = new T.Color(),
    banner = new T.Color();
  return {
    // the meadow takes on the colour of its owner, or sinks into shade with the free country
    claim(colorOf, dim) {
      realm = colorOf;
      shade = dim;
      stale = true;
    },
    get stale() {
      return stale;
    },
    pack(hidden, economy) {
      stale = false;
      for (const { mesh, list } of meshes) {
        let count = 0;
        if (!economy)
          for (const { i, matrix, color } of list) {
            if (hidden(i)) continue;
            const owner = realm(i);
            tinted.copy(color);
            if (owner) tinted.lerp(banner.set(owner), 0.55);
            else tinted.multiplyScalar(1 - shade);
            mesh.setMatrixAt(count, matrix);
            mesh.setColorAt(count++, tinted);
          }
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    },
  };
};

// Troop shields as sprites inside the scene. They cost next to nothing while the camera moves,
// where sixty-one HTML elements sliding over the canvas did not.
window.realmMarks = function (T, scene) {
  const group = new T.Group(),
    marks = [];
  scene.add(group);
  const { tone, drawNumber } = window.realmLook,
    OUT = new Path2D('M64 9C76 17 93 20 108 19C112 52 106 94 64 120C22 94 16 52 20 19C35 20 52 17 64 9Z'),
    GLINT = new Path2D('M64 19C75 25 89 28 100 28C101 38 101 47 98 57C80 47 48 47 30 57C27 47 27 38 28 28C39 28 53 25 64 19Z'),
    WALL = new Path2D('M0 0H7V6H13V0H21V6H27V0H34V22Q34 25 31 25H3Q0 25 0 22Z');
  let hovered = -1,
    last = 0;
  function shield(c, { n, fort, level, color, tone: state, ward, owned, prize }) {
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, 128, 128);
    const rim = c.createLinearGradient(20, 9, 100, 120),
      body = c.createLinearGradient(0, 12, 0, 120);
    const metal = state
      ? ['#fffbe0', '#ffd95c']
      : ward
        ? ['#e6fbff', '#61cfee']
        : owned
          ? ['#fbe3a6', '#dfa944', '#a9742a']
          : prize
            ? ['#ffe9ae', '#e0a93f', '#a9742a']
            : ['#e9dfc6', '#a8977a'];
    metal.forEach((v, k) => rim.addColorStop(k / (metal.length - 1), v));
    body.addColorStop(0, tone(color, 0.12));
    // white stays white down to the point
    body.addColorStop(0.45, tone(color, prize ? -0.03 : -0.12));
    body.addColorStop(1, tone(color, prize ? -0.2 : -0.5));
    c.save();
    c.shadowColor = state ? '#ffe680' : ward ? '#61dfff' : '#000000a0';
    c.shadowBlur = state || ward ? 16 : 10;
    c.shadowOffsetY = state || ward ? 0 : 5;
    c.lineJoin = 'round';
    c.lineWidth = 9;
    c.strokeStyle = rim;
    c.stroke(OUT);
    c.restore();
    c.fillStyle = body;
    c.fill(OUT);
    c.fillStyle = '#ffffff1f';
    c.fill(GLINT);
    drawNumber(c, String(n), 64, 60, 46, 70, ...(prize ? ['#3b2412', '#fffaf0'] : []));
    // one gold stud for every stage
    for (let k = 0; k < level; k++) {
      c.beginPath();
      c.arc(64 + (k - (level - 1) / 2) * 12.5, 104 - Math.abs(k - (level - 1) / 2) * 4, 5, 0, 7);
      c.lineWidth = 3.5;
      c.strokeStyle = '#22110a';
      c.stroke();
      c.fillStyle = '#ffd766';
      c.fill();
    }
    if (!fort) return;
    c.save();
    c.translate(47, 97);
    c.lineJoin = 'round';
    c.lineWidth = 5;
    c.strokeStyle = '#22110a';
    c.stroke(WALL);
    c.fillStyle = '#f3e6c8';
    c.fill(WALL);
    c.restore();
  }
  return {
    set(i, x, y, z, info) {
      let m = marks[i];
      if (!m) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const map = new T.CanvasTexture(canvas);
        map.colorSpace = T.SRGBColorSpace;
        const sprite = new T.Sprite(
          new T.SpriteMaterial({
            map,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            sizeAttenuation: false,
            toneMapped: false,
            fog: false,
          }),
        );
        sprite.renderOrder = 20;
        group.add(sprite);
        m = marks[i] = { sprite, map, c: canvas.getContext('2d'), sig: '', size: 0 };
      }
      m.sprite.position.set(x, y, z);
      const sig = JSON.stringify(info);
      if (sig === m.sig) return;
      m.sig = sig;
      m.info = info;
      shield(m.c, info);
      m.sprite.material.opacity = info.dim ? 0.38 : 1;
      m.map.needsUpdate = true;
    },
    // px: what one screen pixel measures for a sprite that ignores distance
    show(visible, all, px) {
      group.visible = visible;
      const now = performance.now(),
        ease = 1 - Math.exp(-Math.min(60, now - last) / 55);
      last = now;
      if (!visible) {
        // they grow back in instead of popping up
        for (const m of marks) m.size = 0.01;
        return;
      }
      marks.forEach((m, i) => {
        const { info } = m;
        m.sprite.visible = all || !!info.tone || !info.quiet || i === hovered;
        const goal = (info.owned ? 58 : 42) * (info.tone === 'picked' ? 1.16 : info.tone ? 1.06 : 1) * (i === hovered ? 1.14 : 1);
        m.size = m.size ? m.size + (goal - m.size) * ease : goal;
        m.sprite.scale.setScalar(px * m.size);
      });
    },
    hover(i) {
      hovered = i;
    },
  };
};

/* A blow that lands, painted like the dragon's fire. Every weapon tears up its own stuff: steel throws sparks, a war hammer
   stone dust, a scythe grave mist, an arrow leaves. All of it bursts out at the moment of contact and is gone within a
   second; only a little dust rises at the feet of whoever was hit. One draw call, worked out on the graphics card. */
window.realmImpact = function (T, parent) {
  let seed = 9001;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  // drawn in this order: dust at the feet, cloud, splinters, flash, sparks
  const parts = [[3, 12], [0, 22], [4, 14], [1, 7], [2, 60]],
    seeds = [],
    kinds = [];
  for (const [kind, n] of parts)
    for (let i = 0; i < n; i++) {
      // the first number is spread evenly, so a share of 0.5 shows exactly half of them
      seeds.push((i + rnd()) / n, rnd(), rnd(), rnd());
      kinds.push(kind);
    }
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, list, size] of [['seed', seeds, 4], ['kind', kinds, 1]])
    geo.setAttribute(name, new T.InstancedBufferAttribute(new T.Float32BufferAttribute(list, size).array, size));
  geo.instanceCount = kinds.length;
  /* dust: four painted steps from shadow to light. hot: a spark when young and when old. chips: the two sides of a splinter.
     cloud, flash, sparks, feet, bits: how much of each, 0 to 1. fall: how heavy the splinters are. lift: how far the cloud rises. */
  const steel = {
      dust: [0x7a7f85, 0x9da2a6, 0xc3c6c6, 0xe8e8e2],
      hot: [0xffd98a, 0xff8f2e],
      chips: [0x7f8790, 0xd5dbe0],
      ...{ cloud: 0.5, flash: 0.7, sparks: 1, feet: 0.6, bits: 0.25, fall: 1, lift: 0.08 },
    },
    look = [
      steel,
      // an arrow does not strike sparks
      { ...steel, dust: [0x5c7f58, 0x89a97c, 0xb6cfa2, 0xe2eccb], hot: [0xe9f5b8, 0xa3cf68], chips: [0x3f7f3c, 0x86bd52], leaf: 1, cloud: 0.4, flash: 0.35, sparks: 0.12, feet: 0.4, bits: 0.9, fall: 0.35 },
      { ...steel, dust: [0x66584a, 0x8c7b68, 0xb5a48d, 0xdccfb8], chips: [0x66625e, 0xa19b93], cloud: 1, flash: 0.9, sparks: 0.7, feet: 1, bits: 1 },
      { ...steel, dust: [0x4b382b, 0x6f543f, 0x977657, 0xc0a07b], hot: [0xffc070, 0xe8602a], chips: [0x4d3524, 0x87633f], cloud: 0.95, flash: 0.5, sparks: 0.5, feet: 0.9, bits: 0.7 },
      { ...steel, dust: [0x2c1457, 0x5c309e, 0x8c59d6, 0xcca8fa], hot: [0xdcb8ff, 0x7f35f0], chips: [0xa8a18c, 0xe9e3d0], mist: 1, cloud: 1, flash: 0.55, sparks: 0.12, feet: 1, bits: 0.15, lift: 0.22 },
      steel,
      steel,
      steel,
      { ...steel, dust: [0xa08a58, 0xc9b174, 0xe8d7a2, 0xfff6da], hot: [0xffeeb0, 0xffb53c], chips: [0xc9983a, 0xffeab0], cloud: 0.55, flash: 1 },
    ];
  const names = ['h', 'side', 'power', 'blocked', 'cloud', 'flash', 'sparks', 'feet', 'bits', 'fall', 'lift', 'leaf', 'mist'],
    colours = ['dust0', 'dust1', 'dust2', 'dust3', 'hot0', 'hot1', 'chips0', 'chips1'],
    uniforms = { origin: { value: new T.Vector3() } };
  for (const n of names) uniforms[n] = { value: 0 };
  for (const n of colours) uniforms[n] = { value: new T.Color() };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    // colour is already multiplied by its cover, as in the fire
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `
      uniform float h, side, power, blocked, cloud, flash, sparks, feet, bits, fall, lift, mist;
      uniform vec3 origin;
      attribute vec4 seed;
      attribute float kind;
      varying vec2 at, lay; // place in the puff, and the same place as the viewer sees it
      varying vec4 look; // age, kind, two seeds
      // thrown off, slowed by the air, pulled down
      vec3 thrown(vec3 d, float speed, float drag, float weight, float t) {
        vec3 p = origin + d * speed * (1.0 - exp(-drag * t)) / drag;
        p.y = max(0.04, p.y - 1.6 * t * t * weight);
        return p;
      }
      void main() {
        float turn = seed.z * 6.2832, age = -1.0, s = 0.0, spin = turn, size = length(modelMatrix[0].xyz);
        vec3 p = origin;
        vec2 squash = vec2(1.0);
        // a hit bursts on past the victim, a parry fans back towards the attacker
        float push = side * mix(1.0, -0.6, blocked);
        at = lay = position.xy;
        if (kind < 0.5) {
          age = seed.x > cloud ? -1.0 : (h - 0.03 * seed.y) / ((0.28 + 0.42 * seed.w) * (1.0 + 0.5 * mist));
          float run = 1.0 - pow(1.0 - clamp(age, 0.0, 1.0), 3.0);
          vec3 d = vec3(push * (0.25 + 0.75 * seed.y) + 0.22 * cos(turn), 0.42 * sin(turn) + 0.16, 0.5 * (seed.w - 0.5));
          p += d * run * (0.3 + 0.4 * seed.w) * power;
          p.y += clamp(age, 0.0, 1.0) * lift;
          s = (0.04 + 0.1 * run) * (0.65 + 0.7 * seed.y) * power;
          // grave mist does not burst, it billows and coils
          p += mist * 0.13 * run * vec3(sin(turn + h * 6.0), 0.5 * cos(turn + h * 5.0), 0.0);
          s *= 1.0 + 0.55 * mist;
          spin = atan(d.y, d.x) + (seed.w - 0.5) * 1.4 + mist * (seed.y - 0.5) * 3.0 * h;
          squash = vec2(1.4, 0.85);
        } else if (kind < 1.5) {
          age = seed.x > flash ? -1.0 : h / (0.07 + 0.07 * seed.y);
          float run = 1.0 - pow(1.0 - clamp(age, 0.0, 1.0), 2.0);
          p += vec3(push * 0.05 + 0.08 * cos(turn), 0.08 * sin(turn), 0.05) * run * power;
          s = (0.05 + 0.055 * run) * (0.6 + 0.7 * seed.w) * power;
          squash = vec2(1.8, 0.6);
        } else if (kind < 2.5) {
          age = seed.x > sparks ? -1.0 : h / (0.1 + 0.34 * seed.y * seed.y);
          float t = h * 1.2, speed = (1.1 + 3.2 * seed.w * seed.w) * power;
          vec3 d = normalize(vec3(push * (0.35 + seed.y) + 0.4 * cos(turn), 0.75 * sin(turn) + 0.3, 0.8 * (fract(seed.x * 37.0) - 0.5)));
          // a streak from where it was a moment ago to where it is
          vec4 v0 = modelViewMatrix * vec4(thrown(d, speed, 1.8, 1.0, max(0.0, t - 0.035)), 1.0), v1 = modelViewMatrix * vec4(thrown(d, speed, 1.8, 1.0, t), 1.0);
          vec2 way = v1.xy - v0.xy;
          way /= max(length(way), 0.0001);
          s = (0.0028 + 0.004 * seed.z * seed.z) * size * (age > 0.0 && age < 1.0 ? 1.0 : 0.0);
          vec4 v = mix(v0, v1, position.y * 0.5 + 0.5);
          v.xy += (vec2(way.y, -way.x) * position.x + way * position.y) * s;
          look = vec4(age, kind, seed.yw);
          gl_Position = projectionMatrix * v;
          return;
        } else if (kind < 3.5) {
          // whoever is hit is driven back, and his boots raise the dust
          age = seed.x > feet ? -1.0 : (h - 0.05 - 0.09 * seed.y) / (0.45 + 0.35 * seed.w);
          float run = 1.0 - pow(1.0 - clamp(age, 0.0, 1.0), 2.4);
          p = vec3(origin.x + side * (0.26 + 0.13 * step(0.5, fract(seed.x * 6.0))), 0.0, origin.z - 0.14);
          p += vec3(cos(turn) + 0.7 * side, 0.0, 0.5 * sin(turn)) * (0.04 + 0.16 * run * (0.5 + seed.y)) * power;
          s = (0.025 + 0.075 * run) * (0.7 + 0.5 * seed.w) * power * (1.0 + 0.5 * mist);
          p.y = 0.5 * s + 0.05 * run;
          spin = (seed.y - 0.5) * 0.7;
          squash = vec2(1.5, 0.8);
        } else {
          age = seed.x > bits ? -1.0 : h / (0.32 + 0.3 * seed.w);
          vec3 d = normalize(vec3(push * (0.4 + seed.y) + 0.35 * cos(turn), 0.5 + 0.7 * seed.w, 0.8 * (seed.z - 0.5)));
          p = thrown(d, (1.0 + 1.5 * seed.w) * power, 1.8, fall, h * 1.1);
          s = (0.009 + 0.017 * seed.y * seed.y) * sqrt(power) * (1.0 - smoothstep(0.7, 1.0, age));
          spin += h * 9.0 * (seed.y - 0.4);
          squash = vec2(0.3 + 0.7 * abs(cos(turn + h * 14.0 * seed.w)), 1.0);
        }
        if (age <= 0.0 || age >= 1.0) s = 0.0;
        look = vec4(age, kind, seed.yw);
        lay = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * (position.xy * squash);
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        v.xy += lay * s * size;
        // most of the cloud hangs behind the fighters, so their weapons stay in sight
        if (kind < 0.5) v.z -= 0.34 * step(0.35, seed.w) * size;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 dust0, dust1, dust2, dust3, hot0, hot1, chips0, chips1;
      uniform float leaf, mist;
      varying vec2 at, lay;
      varying vec4 look;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
      }
      void main() {
        float r = length(at), age = look.x, kind = look.y;
        if (kind > 1.5 && kind < 2.5) {
          float a = (1.0 - at.x * at.x) * smoothstep(-1.0, 0.7, at.y) * (1.0 - smoothstep(0.5, 1.0, age));
          vec3 c = mix(vec3(1.0, 0.97, 0.82), hot0, smoothstep(0.0, 0.2, age));
          gl_FragColor = vec4(mix(c, hot1, smoothstep(0.25, 0.7, age)) * a * 1.15, 0.75 * a);
          return;
        }
        if (kind > 3.5) {
          if (leaf > 0.5 ? abs(at.x) > 0.55 * (1.0 - at.y * at.y) : max(abs(at.x) * 1.35 + at.y * 0.7, at.x * 0.2 - at.y * 1.1) > 0.75) discard;
          gl_FragColor = vec4(mix(chips0, chips1, step(0.0, at.x + 0.3 * at.y)), 1.0);
          return;
        }
        if (r > 1.0) discard;
        vec2 q = at * 1.7 + vec2(look.z * 37.0, look.w * 53.0 - age * 0.9);
        float n = 0.62 * noise(q) + 0.38 * noise(q * 2.4);
        if (kind > 0.5 && kind < 1.5) {
          float f = 1.0 - r + (n - 0.5) * 1.1 - 0.1 - 0.8 * age * age, a = smoothstep(0.0, 0.1, f), heat = f + 0.75 * (1.0 - age);
          vec3 c = mix(hot1, hot0, smoothstep(0.42, 0.54, heat));
          gl_FragColor = vec4(mix(c, vec3(1.0, 0.98, 0.9), smoothstep(0.86, 1.0, heat)) * a, a * 0.7);
          return;
        }
        // dust: the older, the more it is torn into wisps; lit from the upper left in four clear steps
        // what the boots raise is plain earth, softer than the cloud, or it looks like pebbles
        float soil = step(2.5, kind), f = 1.0 - r + (n - 0.5) * mix(1.0 + 1.2 * age, 0.7, soil) - 0.1 - 0.7 * age, a = smoothstep(0.0, mix(0.2, 0.55, max(soil, mist)), f), lit = 0.5 + 0.36 * dot(lay, vec2(-0.5, 0.86)) + (n - 0.5) * 0.9;
        vec3 c = mix(dust0, dust1, smoothstep(0.22, 0.32, lit));
        c = mix(c, dust2, smoothstep(0.44, 0.54, lit));
        c = mix(c, dust3, smoothstep(0.66, 0.78, lit));
        c = mix(c, mix(vec3(0.5, 0.44, 0.34), vec3(0.74, 0.67, 0.54), smoothstep(0.2, 0.8, lit)), 0.8 * soil * (1.0 - mist));
        a *= mix(0.74 + 0.12 * mist, 0.5 * smoothstep(0.0, 0.25, age), soil) * (1.0 - 0.4 * age) * (1.0 - smoothstep(0.55, 1.0, age));
        gl_FragColor = vec4(c * a, a);
      }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  parent.add(mesh);
  let dressed = null;
  return {
    hide() {
      mesh.visible = false;
    },
    /* h runs from the moment of contact (0) to the last wisp of dust (1). f: whose weapon it was. side: where the blow came
       from. paired: the other side strikes too, so each burst keeps back or nobody sees the weapons */
    show(x, y, z, h, { f, blocked, heavy, smash, side, paired }) {
      mesh.visible = h > 0 && h < 1;
      if (!mesh.visible) return;
      const l = look[f] || steel,
        set = (name, v) => (uniforms[name].value = v);
      if (dressed !== l) {
        dressed = l;
        for (const n of ['fall', 'lift', 'flash']) set(n, l[n]);
        set('leaf', l.leaf || 0);
        set('mist', l.mist || 0);
        for (const n of colours) uniforms[n].value.setHex(l[n.slice(0, -1)][+n.at(-1)], T.LinearSRGBColorSpace);
      }
      uniforms.origin.value.set(x, y, z);
      set('h', h);
      set('side', side);
      set('blocked', blocked ? 1 : 0);
      set('power', (smash ? 1.45 : heavy ? 1.15 : 1) * (paired ? 0.88 : 1));
      // a shield rings and throws sparks, but little is torn loose and nobody is driven back far
      set('cloud', l.cloud * (blocked ? 0.35 : 1));
      set('sparks', l.sparks * (blocked ? 1 : 0.6));
      set('bits', l.bits * (blocked ? 0.25 : 1));
      set('feet', l.feet * (blocked ? 0.35 : 1));
    },
  };
};

/* An elf's arrow that is stopped comes apart in the air: along the whole shaft it turns to motes of green and golden light
   that fly on a little, whirl up and go out. One draw call, worked out on the graphics card. */
window.realmSparkle = function (T, parent) {
  let seed = 6121;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    N = 90,
    seeds = [],
    more = [];
  for (let i = 0; i < N; i++) seeds.push((i + rnd()) / N, rnd(), rnd(), rnd()), more.push(rnd(), rnd());
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, list, size] of [['seed', seeds, 4], ['more', more, 2]])
    geo.setAttribute(name, new T.InstancedBufferAttribute(new T.Float32BufferAttribute(list, size).array, size));
  geo.instanceCount = N;
  const uniforms = { time: { value: 0 }, way: { value: 1 }, at: { value: new T.Vector3() } };
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: `
        uniform float time, way;
        uniform vec3 at;
        attribute vec4 seed;
        attribute vec2 more;
        varying vec2 uvs;
        varying vec4 look;
        void main() {
          // the tip goes first, the feathers last
          float born = 0.13 * (1.0 - seed.x), life = 0.55 + 0.6 * seed.w, t = max(time - born, 0.0), age = t / life, turn = seed.z * 6.2832;
          float slow = (1.0 - exp(-3.6 * t)) / 3.6;
          vec3 p = at + vec3(way * (0.48 * seed.x - 0.3), 0.0, 0.0);
          p.x += way * slow * (1.5 * more.x - 0.35);
          p.y += slow * (1.3 * more.y - 0.4) + 0.16 * t * t;
          p.z += slow * 0.9 * (seed.y - 0.5);
          float curl = 0.09 * smoothstep(0.05, 0.6, t);
          p += curl * vec3(cos(turn + t * 7.0), sin(turn + t * 7.0), 0.4 * sin(turn * 2.0 + t * 5.0));
          float s = (seed.w > 0.72 ? 0.032 : 0.017) * (0.7 + 0.6 * more.x) * smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.45, 1.0, age));
          uvs = position.xy;
          look = vec4(age, seed.yz, step(0.72, seed.w));
          float size = length(modelMatrix[0].xyz);
          vec4 v = modelViewMatrix * vec4(p, 1.0);
          v.xy += position.xy * s * size;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `
        varying vec2 uvs;
        varying vec4 look;
        void main() {
          float r = length(uvs);
          if (r > 1.0) discard;
          // big ones are little four-pointed stars, small ones soft motes
          float star = max(0.0, 1.0 - 4.5 * sqrt(abs(uvs.x * uvs.y)) - r * 0.55), mote = (1.0 - r) * (1.0 - r);
          float core = mix(mote * 1.5, star, look.w), glow = 0.5 * mote;
          vec3 c = mix(vec3(0.36, 0.92, 0.42), vec3(1.0, 0.86, 0.36), step(0.6, look.y));
          c = mix(c, vec3(1.0, 1.0, 0.86), smoothstep(0.45, 1.0, core));
          float a = min(1.0, core + glow);
          gl_FragColor = vec4(c * a, a * 0.55);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  parent.add(mesh);
  return {
    mesh,
    // t: seconds since it came apart. way: 1 if it flew to the right
    show(t, x, y, z, way) {
      mesh.visible = t > 0 && t < 1.4;
      uniforms.time.value = t;
      uniforms.way.value = way;
      uniforms.at.value.set(x, y, z);
    },
  };
};
/* Leaves cut like everything on the island: a few flat facets folded along a pale rib, arched, with a stalk. Whoever an elf
   shoots turns to leaves where he lies. They drop to the ground as a heap, and a gust takes each from its own place: half of
   them fly off, some only tumble on a little, a few stay where they are. */
function realmLeaves(T, uniforms) {
  let seed = 9203;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    N = 230,
    xyz = [],
    normal = [],
    // one half from stalk to tip: how far along, how wide
    rim = [[-0.86, 0], [-0.5, 0.4], [0.06, 0.5], [0.62, 0.3], [1.12, 0]],
    arch = (x) => 0.14 - 0.2 * x * x;
  const facet = (...corners) => {
    const [a, b, c] = corners.map((v) => new T.Vector3(...v)),
      n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (const v of [a, b, c]) xyz.push(v.x, v.y, v.z), normal.push(n.x, n.y, n.z);
  };
  for (const s of [1, -1])
    for (let i = 0; i < 4; i++) {
      const [a, b] = [rim[i], rim[i + 1]],
        rib = (v) => [v[0], arch(v[0]), 0],
        edge = (v) => [v[0], arch(v[0]) + 0.34 * v[1], s * v[1]];
      // both halves face up
      const add = (p, q, r) => (s > 0 ? facet(p, q, r) : facet(p, r, q));
      if (b[1]) add(rib(a), edge(b), rib(b));
      if (a[1]) add(rib(a), edge(a), b[1] ? edge(b) : rib(b));
    }
  facet([-1.34, arch(-0.86) + 0.06, 0.03], [-0.84, arch(-0.86), 0.05], [-0.84, arch(-0.86), -0.05]);
  // the greens of the woods, but as if the sun stood behind them, and gold among them; the last two are the autumn oaks
  const shades = [0x4f9a3a, 0x6fb23f, 0x93c64a, 0xb9d85a, 0x3f8a4c, 0x5aa65a, 0xdccb52, 0xf0b93c, 0xee8a2a, 0xd65a24],
    share = [0.17, 0.35, 0.53, 0.67, 0.76, 0.85, 0.91, 0.95, 0.98, 1],
    seeds = [],
    more = [],
    tint = [];
  for (let i = 0; i < N; i++) {
    seeds.push((i + rnd()) / N, rnd(), rnd(), rnd());
    more.push(rnd(), rnd(), rnd());
    const pick = rnd(),
      c = shades[share.findIndex((v) => pick <= v)];
    tint.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
  }
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  for (const [name, list, size] of [['seed', seeds, 4], ['more', more, 3], ['tint', tint, 3]])
    geo.setAttribute(name, new T.InstancedBufferAttribute(new T.Float32BufferAttribute(list, size).array, size));
  geo.instanceCount = N;
  const mat = new T.ShaderMaterial({
    uniforms: { ...uniforms, shadow: { value: 0 } },
    side: T.DoubleSide,
    vertexShader: `
      uniform float time, side;
      uniform vec3 feet;
      attribute vec4 seed;
      attribute vec3 more, tint;
      uniform float shadow;
      varying vec3 vTint;
      varying vec2 vPlace;
      varying float vLight, vDeep;
      mat3 about(vec3 a, float w) {
        float c = cos(w), s = sin(w), o = 1.0 - c;
        return mat3(o * a.x * a.x + c, o * a.x * a.y + s * a.z, o * a.x * a.z - s * a.y,
          o * a.x * a.y - s * a.z, o * a.y * a.y + c, o * a.y * a.z + s * a.x,
          o * a.x * a.z + s * a.y, o * a.y * a.z - s * a.x, o * a.z * a.z + c);
      }
      void main() {
        // it goes from the feet to the head, the way the wind blows: leaves cover him, he is gone, they drop to the ground
        float along = seed.x, phi = (seed.w - 0.5) * 2.7,
          born = 0.02 + 0.42 * along + 0.1 * more.x,
          fall = clamp((time - 0.3 - 0.48 * along - 0.12 * more.x) / 0.36, 0.0, 1.0);
        fall *= fall;
        float girth = mix(0.08, 0.17, smoothstep(0.1, 0.6, along)) - 0.05 * smoothstep(0.8, 0.95, along);
        vec3 p = vec3(side * 1.12 * along, mix(0.03 + girth * (0.8 + 0.9 * cos(phi)), 0.014 + 0.05 * seed.y * seed.y, fall), girth * 1.55 * sin(phi) * (1.0 + (0.35 + 0.9 * more.y) * fall));
        // no straight edge once it lies on the ground
        p.xz += fall * vec2(0.16 * (more.z - 0.5) * (1.0 + seed.y), 0.07 * sin(9.0 * along + 1.0));
        // then a gust runs through the heap and takes every leaf from its own place
        float lift = 0.76 + 0.46 * along + 0.8 * more.y * more.y, u = max(time - lift, 0.0), go = u * u / (u + 0.4), a = 6.2832 * seed.z, b = 6.2832 * more.x;
        float flies = step(more.z, 0.52), stays = step(0.84, more.z), hops = 1.0 - flies - stays;
        // over the ground a few times its length, once or twice over itself, and it lies again
        float h = clamp(u / (0.6 + 0.5 * seed.y), 0.0, 1.0), stride = h * h * (3.0 - 2.0 * h);
        float air = flies * smoothstep(0.0, 0.45, u) + hops * sin(3.1416 * h);
        vec3 off = flies * vec3(side * go * (0.35 + 0.85 * seed.y), go * (0.12 + 0.8 * more.x * more.x + 0.14 * seed.w), go * 0.5 * (seed.w - 0.75))
          + hops * vec3(side * (0.25 + 0.6 * more.x) * stride, (0.06 + 0.26 * more.x) * sin(3.1416 * h), 0.3 * (seed.w - 0.4) * stride)
          + stays * vec3(side * 0.07 * stride, 0.0, 0.0);
        p += off;
        // all of them ride the same air, each a little out of step
        float wave = 2.7 * time - 1.9 * side * p.x;
        p += air * vec3(0.05 * sin(wave * 0.8 + a), 0.055 * sin(wave + 0.7 * sin(a)) + 0.03 * sin(2.3 * u + b), 0.08 * sin(wave * 0.7 + b));
        p.y = max(p.y, 0.012 + 0.012 * seed.y);
        float end = flies > 0.5 ? lift + 1.45 + 0.7 * seed.w : 2.75 + 0.7 * more.x;
        float s = mix(0.045, 0.088, seed.y * more.x + 0.25 * seed.w) * smoothstep(born, born + 0.22, time) * (1.0 - smoothstep(end - 0.5, end, time));
        // it trembles before it goes, tumbles and rocks in the air and comes to rest flat
        float quiver = 0.22 * sin(time * 21.0 + a) * smoothstep(lift - 0.3, lift, time) * (1.0 - smoothstep(lift, lift + 0.4, time)),
          heading = a + air * 0.9 * sin(1.7 * u + b),
          roll = flies * (2.2 + 3.4 * more.x) * go * (seed.w > 0.5 ? 1.0 : -1.0) + air * 0.7 * sin(3.3 * u + a) + hops * 6.2832 * floor(1.0 + 1.6 * more.x) * stride,
          pitch = quiver + 0.35 * (seed.y - 0.5) * (1.0 - air) + air * 0.6 * sin(2.6 * u + b);
        mat3 m = about(vec3(1.0, 0.0, 0.0), 0.85 * phi * (1.0 - fall)) * about(vec3(0.0, 1.0, 0.0), heading) * about(vec3(0.0, 0.0, 1.0), pitch) * about(vec3(1.0, 0.0, 0.0), roll);
        vec3 n = normalize(mat3(modelMatrix) * (m * normal));
        vLight = dot(n, normalize(vec3(-0.45, 0.8, 0.5)));
        vTint = tint;
        vPlace = position.xz;
        vec3 spot = p + m * position * s;
        // what lies deeper in the heap gets less light
        vDeep = (1.0 - air) * (1.0 - smoothstep(0.01, 0.075, spot.y));
        // the shadow falls to the right of the leaf, fainter the higher it flies
        if (shadow > 0.5) {
          vDeep = 1.0 - smoothstep(0.0, 0.7, spot.y);
          spot = vec3(spot.x + 0.45 * spot.y, -0.012, spot.z - 0.4 * spot.y);
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(feet + spot, 1.0);
      }`,
    fragmentShader: `
      uniform float shadow;
      varying vec3 vTint;
      varying vec2 vPlace;
      varying float vLight, vDeep;
      void main() {
        if (shadow > 0.5) {
          gl_FragColor = vec4(0.05, 0.07, 0.1, 0.2 * vDeep);
          return;
        }
        // lit like the woods: a bright side and a side in shade. Seen against the light a leaf glows, so its shade stays warm.
        float l = gl_FrontFacing ? vLight : -vLight;
        vec3 c = mix(vTint * vec3(0.6, 0.66, 0.56), vTint * 1.12 + vec3(0.05, 0.05, 0.0), smoothstep(-0.35, 0.75, l));
        c *= 0.88 + 0.16 * smoothstep(-0.8, 1.0, vPlace.x);
        c = mix(c, vec3(0.93, 0.93, 0.62), 0.5 * (1.0 - smoothstep(0.02, 0.05, abs(vPlace.y))));
        gl_FragColor = vec4(c * (1.0 - 0.32 * vDeep), 1.0);
      }`,
  });
  const mesh = new T.Mesh(geo, mat),
    ground = mat.clone();
  ground.uniforms = { ...uniforms, shadow: { value: 1 } };
  Object.assign(ground, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const cast = new T.Mesh(geo, ground);
  cast.frustumCulled = mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.add(cast);
  return mesh;
}
/* What is left of whoever falls. mode 0: motes rise from the body while it comes apart. mode 1, a dragon did it: flames run
   along the body, embers and smoke go up. mode 2, the undead did it: grave mist creeps in from all sides, closes over the
   figure and sinks into the ground with it. mode 3, an elf did it: once he lies there he turns to a heap of leaves
   that the wind carries away. Worked out on the graphics card. */
window.realmEnd = function (T, parent) {
  let seed = 3517;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const seeds = [],
    kinds = [];
  for (const [kind, n] of [[0, 44], [1, 40]])
    for (let i = 0; i < n; i++) {
      seeds.push((i + rnd()) / n, rnd(), rnd(), rnd());
      kinds.push(kind);
    }
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, list, size] of [['seed', seeds, 4], ['kind', kinds, 1]])
    geo.setAttribute(name, new T.InstancedBufferAttribute(new T.Float32BufferAttribute(list, size).array, size));
  geo.instanceCount = kinds.length;
  const uniforms = { time: { value: 0 }, mode: { value: 0 }, side: { value: 1 }, feet: { value: new T.Vector3() } };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    // colour is already multiplied by its cover, as in the fire
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `
      uniform float time, mode, side;
      uniform vec3 feet;
      attribute vec4 seed;
      attribute float kind;
      varying vec2 at;
      varying vec4 look; // age, what it is (0 mote, 1 flame, 2 smoke, 3 mist), two seeds
      void main() {
        float turn = seed.z * 6.2832, age = -1.0, s = 0.0, spin = turn, what = 0.0, size = length(modelMatrix[0].xyz), near = 0.0;
        vec2 squash = vec2(1.0);
        // somewhere on the body as it lies there
        vec3 p = feet + vec3(side * 1.12 * seed.y, 0.07 + 0.1 * seed.w, 0.2 * (seed.z - 0.5));
        if (kind > 0.5) {
          float life = 0.7 + 0.7 * seed.w;
          age = (time - 0.1 - 1.0 * seed.x) / life;
          float a = clamp(age, 0.0, 1.0);
          if (mode > 1.5) p = feet + vec3(0.4 * cos(turn), 0.1 + 0.7 * seed.w, 0.3 * sin(turn));
          p += vec3(side * 0.22 * a + 0.05 * sin(time * 2.6 + turn), a * (0.35 + 0.5 * seed.y), 0.08 * cos(time * 2.1 + turn));
          s = (0.006 + 0.009 * seed.z) * sin(3.1416 * a) * (seed.x > (mode > 1.5 ? 0.3 : 0.85) ? 0.0 : 1.0);
          near = 0.1;
        } else if (mode < 0.5) {
          // a breath of dust where the body lay
          what = 2.0;
          age = seed.x > 0.2 ? -1.0 : (time - 0.25 * seed.w) / 1.3;
          s = 0.08 + 0.1 * max(age, 0.0);
          squash = vec2(1.5, 0.7);
          spin = (seed.y - 0.5) * 0.6;
        } else if (mode < 1.5) {
          if (seed.x < 0.72) {
            what = 1.0;
            // it catches, burns along the whole body and dies down
            float on = smoothstep(0.35 * seed.w, 0.35 * seed.w + 0.3, time) * (1.0 - smoothstep(0.85, 1.55, time + 0.45 * seed.y));
            age = on <= 0.0 ? -1.0 : fract(time * (1.5 + 0.7 * seed.w) + seed.z);
            p.y += 0.24 * max(age, 0.0);
            s = (0.075 + 0.075 * seed.w) * on * (1.0 - 0.45 * max(age, 0.0));
            spin = 0.3 * sin(turn + time * 6.0);
            squash = vec2(0.8, 1.25);
          } else {
            what = 2.0;
            age = (time - 0.5 - 0.7 * seed.w) / 1.3;
            float a = clamp(age, 0.0, 1.0);
            p += vec3(side * 0.15 * a, 0.15 + 0.6 * a, 0.0);
            s = 0.07 + 0.15 * a;
          }
          near = 0.12 * step(0.5, seed.z);
        } else {
          what = 3.0;
          float t = time - 0.22 * seed.w;
          age = t / 2.0;
          // creeps in along the ground, winds up round the figure, then sinks and runs out over the grass
          float rise = smoothstep(0.05, 0.75, t), sink = smoothstep(0.85, 1.75, t), round = turn + 2.6 * t + 1.2 * seed.y;
          float r = mix(mix(0.62, 0.1 + 0.2 * seed.y, rise), 0.3 + 0.3 * seed.y, sink);
          float up = mix(1.22 * seed.x * rise, 0.05 + 0.12 * seed.x, sink);
          p = feet + vec3(r * cos(round) + side * 0.06, 0.07 + up, 0.62 * r * sin(round));
          s = (0.11 + 0.11 * seed.y) * (0.6 + 0.5 * rise + 0.35 * sink);
          squash = vec2(1.0 + 0.5 * (1.0 - rise) + 0.6 * sink, 1.0 - 0.3 * sink);
          spin = 0.5 * sin(round);
          near = 0.2 * sin(round);
        }
        if (age <= 0.0 || age >= 1.0) s = 0.0;
        look = vec4(age, what, seed.yw);
        at = position.xy;
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        v.xy += mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * (position.xy * squash) * s * size;
        v.z += near * size;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform float mode;
      varying vec2 at;
      varying vec4 look;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
      }
      void main() {
        float r = length(at), age = look.x, what = look.y;
        if (r > 1.0) discard;
        if (what < 0.5) {
          float g = 1.0 - r * r;
          vec3 c = mode < 0.5 ? mix(vec3(1.0, 0.93, 0.72), vec3(0.95, 0.72, 0.38), age) : mode < 1.5 ? mix(vec3(1.0, 0.85, 0.45), vec3(1.0, 0.33, 0.05), age) : vec3(0.78, 0.55, 1.0);
          gl_FragColor = vec4(c * g, 0.4 * g);
          return;
        }
        vec2 q = at * 1.5 + vec2(look.z * 37.0, look.w * 53.0 - age * (what > 2.5 ? 2.2 : 1.4));
        float n = 0.64 * noise(q) + 0.36 * noise(q * 2.3);
        if (what < 1.5) {
          r = length(vec2(at.x * (1.25 + 0.75 * at.y), at.y));
          float f = 1.0 - r + (n - 0.5) * 1.05 - 0.08 - 0.75 * age * age, a = smoothstep(0.0, 0.09, f), heat = f * 0.95 + 0.62 * (1.0 - age) - 0.12;
          vec3 c = mix(vec3(0.55, 0.07, 0.02), vec3(0.93, 0.25, 0.05), smoothstep(0.16, 0.24, heat));
          c = mix(c, vec3(1.0, 0.55, 0.1), smoothstep(0.4, 0.5, heat));
          c = mix(c, vec3(1.0, 0.82, 0.32), smoothstep(0.66, 0.78, heat));
          c = mix(c, vec3(1.0, 0.97, 0.8), smoothstep(0.92, 1.06, heat));
          a *= 1.0 - smoothstep(0.8, 1.0, age);
          gl_FragColor = vec4(c * a, a * 0.8);
          return;
        }
        float a = smoothstep(0.0, 0.5, 1.0 - r + (n - 0.5) * 1.0 - 0.18), lit = 0.5 + 0.3 * at.y + (n - 0.5) * 1.1;
        if (what < 2.5) {
          a *= (mode < 0.5 ? 0.3 : 0.4) * smoothstep(0.0, 0.2, age) * (1.0 - age);
          gl_FragColor = vec4((mode < 0.5 ? mix(vec3(0.5, 0.44, 0.34), vec3(0.74, 0.67, 0.54), lit) : vec3(0.2, 0.17, 0.17)) * a, a);
          return;
        }
        // mist: four painted steps of violet, glowing a little where it is thin
        vec3 c = mix(vec3(0.17, 0.08, 0.34), vec3(0.36, 0.19, 0.62), smoothstep(0.25, 0.4, lit));
        c = mix(c, vec3(0.55, 0.35, 0.84), smoothstep(0.48, 0.62, lit));
        c = mix(c, vec3(0.8, 0.66, 0.98), smoothstep(0.72, 0.9, lit));
        a *= 0.74 * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.62, 1.0, age));
        gl_FragColor = vec4(c * a, a * 0.92);
      }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  parent.add(mesh);
  const leaves = realmLeaves(T, uniforms);
  parent.add(leaves);
  return {
    mesh,
    hide() {
      mesh.visible = leaves.visible = false;
    },
    // t: seconds since it began. side: the way the body fell
    show(t, mode, x, z, side) {
      mesh.visible = mode < 3 && t > 0 && t < 3.4;
      leaves.visible = mode === 3 && t > 0 && t < 3.6;
      uniforms.time.value = t;
      uniforms.mode.value = mode;
      uniforms.side.value = side;
      uniforms.feet.value.set(x, 0.03, z);
    },
  };
};
// The coronation: splinters stream in from the victor's lands, then confetti and fireworks over the podium.
window.realmParty = function (T, scene) {
  let seed = 4711;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    clamp = (v) => Math.min(1, Math.max(0, v)),
    smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d'),
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, '#ffffffd8');
  g.addColorStop(1, '#ffffff00');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const spark = new T.CanvasTexture(canvas);
  const root = new T.Group();
  root.visible = false;
  scene.add(root);
  const veil = document.createElement('div');
  veil.id = 'veil';
  document.body.append(veil);
  const dummy = new T.Object3D(),
    color = new T.Color();
  // splinters
  const N = 84,
    shards = new T.InstancedMesh(
      new T.OctahedronGeometry(1, 0),
      new T.MeshStandardMaterial({ color: 0xffc64a, emissive: 0xc27a10, roughness: 0.4, metalness: 0.2, flatShading: true }),
      N,
    );
  // the pillar of light: brightest along its axis, gone at its rim, thinning towards the sky
  const beam = (r0, r1) =>
    new T.Mesh(
      new T.CylinderGeometry(r0, r1, 16, 32, 1, true),
      new T.ShaderMaterial({
        uniforms: { opacity: { value: 0 } },
        vertexShader:
          'varying vec3 vN, vV; varying float vUp; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); vUp = uv.y; gl_Position = projectionMatrix * p; }',
        fragmentShader:
          'uniform float opacity; varying vec3 vN, vV; varying float vUp; void main() { float a = pow(abs(dot(normalize(vN), normalize(vV))), 3.0); gl_FragColor = vec4(1.0, 0.82, 0.5, a * opacity * smoothstep(0.0, 0.12, vUp) * (1.0 - smoothstep(0.35, 1.0, vUp))); }',
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
  const light = beam(0.5, 0.9),
    core = beam(0.14, 0.26),
    halo = new T.Sprite(new T.SpriteMaterial({ map: spark, color: 0xffe2a0, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  light.position.y = core.position.y = 11;
  halo.position.y = 3.7;
  // confetti
  const M = 230,
    paper = new T.InstancedMesh(
      new T.PlaneGeometry(0.085, 0.13),
      new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.7 }),
      M,
    );
  // fireworks
  const SHELLS = 7,
    EACH = 58,
    points = new T.BufferGeometry(),
    at = new T.Float32BufferAttribute(SHELLS * EACH * 3, 3).setUsage(T.DynamicDrawUsage),
    tint = new T.Float32BufferAttribute(SHELLS * EACH * 3, 3).setUsage(T.DynamicDrawUsage);
  points.setAttribute('position', at);
  points.setAttribute('color', tint);
  const sky = new T.Points(
    points,
    new T.PointsMaterial({ map: spark, size: 0.5, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
  );
  for (const m of [shards, paper, sky]) m.frustumCulled = false;
  root.add(shards, light, core, halo, paper, sky);
  let from = [],
    tones = [];
  const seeds = Array.from({ length: M }, () => [rnd(), rnd(), rnd(), rnd(), rnd()]);
  const rays = Array.from({ length: EACH }, () => {
    const y = 1 - 2 * rnd(),
      a = rnd() * 6.283,
      r = Math.sqrt(1 - y * y),
      s = 0.8 + 0.25 * rnd();
    return [r * Math.cos(a) * s, y * s, r * Math.sin(a) * s];
  });
  const burst = [0xffd257, 0xff7a4d, 0x7fe3ff, 0xfff1c4, 0x9dff9a, 0xff9ad5];
  return {
    start(lands, house) {
      from = lands;
      tones = [house, '#ffd257', '#fff1cf', house];
      seeds.forEach((s, i) => paper.setColorAt(i, color.set(tones[i % 4])));
      paper.instanceColor.needsUpdate = true;
    },
    update(now, show) {
      root.visible = !!show;
      if (!show) {
        if (veil.style.opacity !== '0') veil.style.opacity = '0';
        return;
      }
      const { gather, party, end } = show;
      veil.style.opacity = String(end ? 1 - smooth(party / 0.9) : smooth((gather - 4.55) / 0.6));
      shards.visible = light.visible = core.visible = halo.visible = !end;
      paper.visible = sky.visible = end;
      if (!end) {
        for (let i = 0; i < N; i++) {
          const [a, b, d, e] = seeds[i],
            [x, z] = from[i % from.length] || [0, 0],
            u = clamp((gather - 0.35 - 1.75 * a) / 1.35),
            k = u * u * (3 - 2 * u),
            turn = (1 - k) * (1.1 + b) + Math.atan2(z, x),
            far = Math.hypot(x, z) * (1 - k);
          dummy.position.set(
            Math.cos(turn - 1.1 - b) * far + (d - 0.5) * 0.5 * (1 - k),
            0.3 + 3.35 * k + 1.5 * Math.sin(Math.PI * k) * (0.5 + e),
            Math.sin(turn - 1.1 - b) * far + (e - 0.5) * 0.5 * (1 - k),
          );
          dummy.rotation.set(now * 0.004 * (0.5 + a), now * 0.005 * b, 0);
          const s = (0.045 + 0.05 * d) * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.4;
          dummy.scale.set(s, u > 0 && u < 1 ? s * 1.9 : 0, s);
          dummy.updateMatrix();
          shards.setMatrixAt(i, dummy.matrix);
        }
        shards.instanceMatrix.needsUpdate = true;
        const join = smooth((gather - 3.3) / 0.45),
          flash = join * (1 - smooth((gather - 3.75) / 0.8));
        light.material.uniforms.opacity.value = 0.42 * join + 0.4 * flash;
        core.material.uniforms.opacity.value = 0.7 * join + 0.3 * flash;
        light.scale.set(0.3 + 0.7 * join + 0.9 * flash, 1, 0.3 + 0.7 * join + 0.9 * flash);
        halo.material.opacity = 0.3 * smooth(gather / 2.5) + 0.4 * flash;
        halo.scale.setScalar(2.2 + 1.4 * smooth(gather / 3) + 3 * flash);
        return;
      }
      for (let i = 0; i < M; i++) {
        const [a, b, d, e, f] = seeds[i],
          speed = 0.55 + 0.5 * a,
          fall = party - 1.9 - 2.6 * f,
          y = 7.4 - ((Math.max(0, fall) * speed) % 7.9);
        dummy.position.set(
          (b - 0.5) * 11 + 0.35 * Math.sin(now * 0.0013 * (0.6 + d) + i),
          y - 0.4,
          (e - 0.5) * 7 - 0.6 + 0.3 * Math.cos(now * 0.0011 + i),
        );
        dummy.rotation.set(now * 0.003 * (0.4 + a) + i, now * 0.0022 * (0.4 + b) + i, now * 0.0015 * d);
        dummy.scale.setScalar(fall > 0 ? clamp(fall * 3) * clamp((y + 0.4) * 2) : 0);
        dummy.updateMatrix();
        paper.setMatrixAt(i, dummy.matrix);
      }
      paper.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < SHELLS; j++) {
        const clock = (party - 2.1 - j * 0.47) / 3.3,
          round = Math.floor(clock),
          u = clock - round,
          pick = (k) => ((Math.sin((round * 7 + j) * 12.99 + k * 78.2) * 43758.5) % 1 + 1) % 1;
        const X = (pick(1) - 0.5) * 17,
          Y = 5.2 + pick(2) * 3.6,
          Z = -6 - pick(3) * 5,
          size = 1.7 + pick(4) * 1.3,
          rise = clamp(u / 0.24),
          open = clamp((u - 0.24) / 0.56);
        color.set(burst[Math.floor(pick(5) * burst.length)]);
        for (let i = 0; i < EACH; i++) {
          const n = j * EACH + i,
            [x, y, z] = rays[i];
          if (clock < 0 || open >= 1) {
            at.setXYZ(n, 0, -50, 0);
            continue;
          }
          if (!open) {
            // the climbing rocket and its short tail
            const k = Math.max(0, 1 - (1 - rise) ** 2 - i * 0.011);
            at.setXYZ(n, X + 0.04 * Math.sin(i * 9), i < 14 ? Y * k : -50, Z);
            const tail = 0.34 * (1 - i / 14) ** 2;
            tint.setXYZ(n, tail, 0.8 * tail, 0.45 * tail);
            continue;
          }
          const r = size * (1 - (1 - open) ** 3);
          // each spark goes out on its own; one that has gone out waits below the sea
          const alive = open < 0.55 + 0.45 * ((i * 0.618) % 1);
          at.setXYZ(n, X + x * r, alive ? Y + y * r - 1.1 * open * open : -50, Z + z * r);
          const heat = 1 - open * 0.55;
          tint.setXYZ(n, Math.min(1, color.r + 0.6 * (1 - open) ** 4) * heat, Math.min(1, color.g + 0.6 * (1 - open) ** 4) * heat, Math.min(1, color.b + 0.6 * (1 - open) ** 4) * heat);
        }
      }
      at.needsUpdate = tint.needsUpdate = true;
    },
  };
};

/* The dragon's fire: puffs of flame that leave the mouth, reach the enemy, wash round it and climb, with embers and
   smoke after them. One draw call; the graphics card works out every puff from the seconds since the breath began. */
window.realmFire = function (T, parent) {
  let seed = 4711;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  // drawn in this order: smoke, tongues at the feet, the jet, embers, the glow in the throat
  const parts = [[2, 26], [3, 34], [0, 170], [1, 60], [4, 2]],
    seeds = [],
    kinds = [];
  for (const [kind, n] of parts)
    for (let i = 0; i < n; i++) {
      // the birth is spread evenly, so the jet has no holes
      seeds.push((i + rnd()) / n, rnd(), rnd(), rnd());
      kinds.push(kind);
    }
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  // three.js lives in the page around this frame and only takes its own kind of arrays
  for (const [name, list, size] of [['seed', seeds, 4], ['kind', kinds, 1]])
    geo.setAttribute(name, new T.InstancedBufferAttribute(new T.Float32BufferAttribute(list, size).array, size));
  geo.instanceCount = kinds.length;
  const uniforms = { time: { value: 0 }, lasts: { value: 1.3 }, mouth: { value: new T.Vector3() }, target: { value: new T.Vector3() }, size: { value: 1 } };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    // colour is already multiplied by its cover: bright puffs shine through, smoke darkens
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `
      uniform float time, lasts, size;
      uniform vec3 mouth, target;
      attribute vec4 seed;
      attribute float kind;
      varying vec2 at;
      varying vec4 look; // age, kind, seed, heat
      void main() {
        vec3 way = target - mouth, ahead = normalize(way), side = normalize(cross(ahead, vec3(0.0, 1.0, 0.0))), up = cross(side, ahead), p = mouth;
        float turn = seed.z * 6.2832, age, s = 0.0, spin = turn, lean = 0.0;
        vec3 rim = cos(turn) * side + sin(turn) * up;
        if (kind < 0.5) {
          float life = 0.5 + 0.22 * seed.y;
          age = (time - seed.x * lasts) / life;
          float q = 1.75 * (1.0 - pow(1.0 - clamp(age, 0.0, 1.0), 1.7)), run = min(q, 1.0), past = max(0.0, q - 1.0);
          p += way * run + ahead * past * 0.34;
          // the cone opens and licks about, then the fire is pushed aside and climbs
          p += rim * (0.012 + 0.13 * run * run * sqrt(seed.w)) + rim * past * (0.42 + 0.3 * seed.w);
          p.y += 0.02 * sin(time * 17.0 + run * 7.0) * run + past * past * 0.95;
          s = (0.045 + 0.2 * run + 0.13 * past) * (0.75 + 0.5 * seed.y);
          spin += age * (seed.y - 0.5) * 5.0;
        } else if (kind < 1.5) {
          float life = 0.6 + 0.8 * seed.y;
          age = (time - 0.12 - seed.x * lasts) / life;
          float a = clamp(age, 0.0, 1.0);
          p = mix(mouth, target, 0.45 + 0.55 * seed.w) + rim * (0.1 + 0.75 * a * seed.z) + ahead * 0.45 * a * seed.y;
          p.y += a * (0.35 + 0.8 * seed.w) - 0.25 * a * a + 0.03 * sin(time * 9.0 + turn);
          p.x += 0.05 * sin(time * 6.0 + turn * 3.0) * a;
          s = 0.017 * (0.6 + seed.w) * (1.0 - a);
        } else if (kind < 2.5) {
          age = (time - 0.4 - seed.x * lasts) / 1.15;
          float a = clamp(age, 0.0, 1.0);
          p = target + rim * (0.1 + 0.25 * a) + ahead * 0.16;
          p.y += -0.05 + a * (0.75 + 0.35 * seed.w);
          s = 0.1 + 0.27 * a;
          spin += a * (seed.y - 0.5) * 2.5;
        } else if (kind < 3.5) {
          // tongues that go on burning on the ground rim the enemy's feet
          float when = time - 0.3 - 0.35 * seed.x, on = smoothstep(0.0, 0.25, when) * (1.0 - smoothstep(lasts + 0.05, lasts + 0.55, time + 0.3 * seed.w));
          age = when < 0.0 || on <= 0.0 ? -1.0 : fract(when * (1.4 + 0.6 * seed.y) + seed.z);
          p = vec3(target.x, 0.04, target.z) + vec3(cos(turn), 0.0, sin(turn)) * (0.08 + 0.3 * sqrt(seed.w));
          p.y += 0.3 * max(age, 0.0);
          s = 0.1 * on * (0.7 + 0.6 * seed.w) * (1.0 - 0.45 * max(age, 0.0));
          spin = 0.35 * sin(turn + time * 5.0);
        } else {
          age = 0.5;
          s = (seed.x < 0.5 ? 0.2 : 0.09) * smoothstep(-0.95, 0.0, time) * (1.0 - smoothstep(lasts - 0.15, lasts + 0.1, time)) * (1.0 + 0.14 * sin(time * 47.0));
          p += ahead * 0.02;
        }
        if (age <= 0.0 || age >= 1.0) s = 0.0;
        look = vec4(age, kind, seed.y, seed.w);
        at = position.xy;
        vec2 c = position.xy * s * size;
        c = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * c;
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        v.xy += c;
        // half of it burns in front of the enemy
        v.z += (kind == 4.0 ? 0.06 : 0.16 * step(0.45, seed.w)) * size;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      varying vec2 at;
      varying vec4 look;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
      }
      void main() {
        float r = length(at), age = look.x, kind = look.y;
        if (r > 1.0) discard;
        if (kind > 3.5) {
          float g = pow(1.0 - r, 2.2);
          gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.93, 0.7), g) * g, 0.0);
          return;
        }
        if (kind > 0.5 && kind < 1.5) {
          float g = 1.0 - r * r;
          gl_FragColor = vec4(mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.85, 0.45), 1.0 - age) * g, 0.25 * g);
          return;
        }
        vec2 q = at * 1.7 + vec2(look.z * 37.0, look.w * 53.0 - age * 1.6);
        float n = 0.65 * noise(q) + 0.35 * noise(q * 2.3);
        if (kind > 1.5 && kind < 2.5) {
          float a = smoothstep(0.0, 0.45, 1.0 - r + (n - 0.5) * 0.9 - 0.25) * 0.34 * smoothstep(0.0, 0.2, age) * (1.0 - age);
          gl_FragColor = vec4(mix(vec3(0.2, 0.12, 0.1), vec3(0.3, 0.28, 0.28), age) * a, a);
          return;
        }
        // a tongue is pointed at the top
        if (kind > 2.5) r = length(vec2(at.x * (1.25 + 0.75 * at.y), at.y));
        float f = 1.0 - r + (n - 0.5) * 1.05 - 0.08 - 0.75 * age * age,
          a = smoothstep(0.0, 0.09, f),
          heat = f * 0.95 + 0.62 * (1.0 - age) - 0.12;
        if (a <= 0.0) discard;
        // four clear steps of colour, like the rest of the painted world
        vec3 c = vec3(0.55, 0.07, 0.02);
        c = mix(c, vec3(0.93, 0.25, 0.05), smoothstep(0.16, 0.24, heat));
        c = mix(c, vec3(1.0, 0.55, 0.1), smoothstep(0.4, 0.5, heat));
        c = mix(c, vec3(1.0, 0.82, 0.32), smoothstep(0.66, 0.78, heat));
        c = mix(c, vec3(1.0, 0.97, 0.8), smoothstep(0.92, 1.06, heat));
        a *= 1.0 - smoothstep(0.8, 1.0, age);
        gl_FragColor = vec4(c * a, a * 0.8);
      }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  parent.add(mesh);
  return {
    uniforms,
    hide() {
      mesh.visible = false;
    },
    // t: seconds since the fire left the mouth, below 0 while the throat begins to glow
    show(t, mouth, target, size) {
      mesh.visible = t > -0.95 && t < uniforms.lasts.value + 1.6;
      uniforms.time.value = t;
      uniforms.mouth.value.copy(mouth);
      uniforms.target.value.copy(target);
      uniforms.size.value = size;
    },
  };
};
