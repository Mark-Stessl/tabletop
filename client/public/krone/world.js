// The open world round the island: sky, sea with surf along the coast, passing cloud shadows, clouds and a few
// islets. `coast` is one outline per province in scene coordinates; returns what moves it all.
window.realmSea = function (T, S, coast, rand) {
  const HORIZON = new T.Color('#cfe4ea'),
    SEA_Y = -0.26,
    SPAN = 48,
    time = { value: 0 },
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
        uShore: { value: shoreMap },
        uSun: { value: sun },
        uDeep: { value: new T.Color('#0d4a6e') },
        uMid: { value: new T.Color('#14789a') },
        uShallow: { value: new T.Color('#4fd0c4') },
        uHorizon: { value: HORIZON },
      },
      vertexShader: AT_WORLD,
      fragmentShader: `
        uniform float uTime;
        uniform sampler2D uShore;
        uniform vec3 uSun, uDeep, uMid, uShallow, uHorizon;
        varying vec3 vAt;
        ${NOISE}
        void main() {
          vec2 p = vAt.xz;
          float near = abs(p.x) < ${SPAN / 2}.0 && abs(p.y) < ${SPAN / 2}.0 ? texture2D(uShore, p / ${SPAN}.0 + 0.5).r : 0.0;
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

  return (t) => {
    time.value = t;
    for (const c of clouds) {
      const a = c.angle + t * c.speed;
      c.cloud.position.set(Math.cos(a) * c.far, c.high, Math.sin(a) * c.far);
      c.cloud.rotation.y = -a;
    }
  };
};
