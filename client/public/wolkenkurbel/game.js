// Wolkenkurbel: the floating islands, the pilots and everything that moves on the table.
// The rules run at the host (packages/shared/src/wolkenkurbel); this only shows what happened.
window.boot = async (T, K, Coat, Loader) => {
  // The menu starts this page while you still look at the game, so it is built between the frames. Once somebody waits, at once.
  let since = performance.now();
  async function breathe() {
    if (performance.now() - since < 6 || parent.document.querySelector("[data-passage]")) return;
    await new Promise((r) => (document.hidden ? setTimeout(r, 30) : requestAnimationFrame(() => setTimeout(r))));
    since = performance.now();
  }
  // three belongs to the app around this page and only knows the number arrays of that window
  const { Float32Array } = parent, three = T, rules = K;
const {Vector2, LatheGeometry, Shape, ExtrudeGeometry, WebGLRenderer, PerspectiveCamera, Group, BoxGeometry, IcosahedronGeometry, MeshStandardMaterial, MeshBasicMaterial, Mesh, CylinderGeometry, TorusGeometry, Vector3, CanvasTexture, SRGBColorSpace, Sprite, SpriteMaterial, BufferAttribute, Scene, HemisphereLight, DirectionalLight, OrthographicCamera, PointLight, MathUtils, PlaneGeometry, BufferGeometry, PointsMaterial, Points, SphereGeometry, TubeGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Quaternion, Raycaster, PCFSoftShadowMap, AdditiveBlending, DoubleSide} = T;
function mergeAttributes(i) {
    let e, t, n, s = -1, r = 0;
    for (let c = 0; c < i.length; ++c) {
      let h = i[c];
      if (e === void 0 && (e = h.array.constructor), e !== h.array.constructor) return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."), null;
      if (t === void 0 && (t = h.itemSize), t !== h.itemSize) return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."), null;
      if (n === void 0 && (n = h.normalized), n !== h.normalized) return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."), null;
      if (s === -1 && (s = h.gpuType), s !== h.gpuType) return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."), null;
      r += h.count * t;
    }
    let a = new e(r), o = new BufferAttribute(a, t, n), l = 0;
    for (let c = 0; c < i.length; ++c) {
      let h = i[c];
      if (h.isInterleavedBufferAttribute) {
        let u = l / t;
        for (let f = 0, d = h.count; f < d; f++) for (let g = 0; g < t; g++) {
          let x = h.getComponent(f, g);
          o.setComponent(f + u, g, x);
        }
      } else a.set(h.array, l);
      l += h.count * t;
    }
    return s !== void 0 && (o.gpuType = s), o;
  }
function mergeGeometries(i, e = false) {
    let t = i[0].index !== null, n = new Set(Object.keys(i[0].attributes)), s = new Set(Object.keys(i[0].morphAttributes)), r = {}, a = {}, o = i[0].morphTargetsRelative, l = new BufferGeometry(), c = 0;
    for (let h = 0; h < i.length; ++h) {
      let u = i[h], f = 0;
      if (t !== (u.index !== null)) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + h + ". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."), null;
      for (let d in u.attributes) {
        if (!n.has(d)) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + h + '. All geometries must have compatible attributes; make sure "' + d + '" attribute exists among all geometries, or in none of them.'), null;
        r[d] === void 0 && (r[d] = []), r[d].push(u.attributes[d]), f++;
      }
      if (f !== n.size) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + h + ". Make sure all geometries have the same number of attributes."), null;
      if (o !== u.morphTargetsRelative) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + h + ". .morphTargetsRelative must be consistent throughout all geometries."), null;
      for (let d in u.morphAttributes) {
        if (!s.has(d)) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + h + ".  .morphAttributes must be consistent throughout all geometries."), null;
        a[d] === void 0 && (a[d] = []), a[d].push(u.morphAttributes[d]);
      }
      if (e) {
        let d;
        if (t) d = u.index.count;
        else if (u.attributes.position !== void 0) d = u.attributes.position.count;
        else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " + h + ". The geometry must have either an index or a position attribute"), null;
        l.addGroup(c, d, h), c += d;
      }
    }
    if (t) {
      let h = 0, u = [];
      for (let f = 0; f < i.length; ++f) {
        let d = i[f].index;
        for (let g = 0; g < d.count; ++g) u.push(d.getX(g) + h);
        h += i[f].attributes.position.count;
      }
      l.setIndex(u);
    }
    for (let h in r) {
      let u = mergeAttributes(r[h]);
      if (!u) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + h + " attribute."), null;
      l.setAttribute(h, u);
    }
    for (let h in a) {
      let u = a[h][0].length;
      if (u === 0) break;
      l.morphAttributes = l.morphAttributes || {}, l.morphAttributes[h] = [];
      for (let f = 0; f < u; ++f) {
        let d = [];
        for (let x = 0; x < a[h].length; ++x) d.push(a[h][x][f]);
        let g = mergeAttributes(d);
        if (!g) return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " + h + " morphAttribute."), null;
        l.morphAttributes[h].push(g);
      }
    }
    return l;
  }
function Jn(i, e, t, n, s, r) {
    let a = 2 * Math.PI * s / 4, o = Math.max(r - 2 * s, 0), l = Math.PI / 4;
    const Ea = new Vector3();
    Ea.copy(e), Ea[n] = 0, Ea.normalize();
    let c = 0.5 * a / (a + o), h = 1 - Ea.angleTo(i) / l;
    return Math.sign(Ea[t]) === 1 ? h * c : o / (a + o) + c + c * (1 - h);
  }
let RoundedBox = class extends BoxGeometry {
    constructor(e = 1, t = 1, n = 1, s = 2, r = 0.1) {
      if (s = s * 2 + 1, r = Math.min(e / 2, t / 2, n / 2, r), super(e, t, n, s, s, s), s === 1) return;
      let a = this.toNonIndexed();
      this.index = null, this.attributes.position = a.attributes.position, this.attributes.normal = a.attributes.normal, this.attributes.uv = a.attributes.uv;
      let o = new Vector3(), l = new Vector3(), c = new Vector3(e, t, n).divideScalar(2).subScalar(r), h = this.attributes.position.array, u = this.attributes.normal.array, f = this.attributes.uv.array, d = h.length / 6, g = new Vector3(), x = 0.5 / s;
      for (let m = 0, p = 0; m < h.length; m += 3, p += 2) switch (o.fromArray(h, m), l.copy(o), l.x -= Math.sign(l.x) * x, l.y -= Math.sign(l.y) * x, l.z -= Math.sign(l.z) * x, l.normalize(), h[m + 0] = c.x * Math.sign(o.x) + l.x * r, h[m + 1] = c.y * Math.sign(o.y) + l.y * r, h[m + 2] = c.z * Math.sign(o.z) + l.z * r, u[m + 0] = l.x, u[m + 1] = l.y, u[m + 2] = l.z, Math.floor(m / d)) {
        case 0:
          g.set(1, 0, 0), f[p + 0] = Jn(g, l, "z", "y", r, n), f[p + 1] = 1 - Jn(g, l, "y", "z", r, t);
          break;
        case 1:
          g.set(-1, 0, 0), f[p + 0] = 1 - Jn(g, l, "z", "y", r, n), f[p + 1] = 1 - Jn(g, l, "y", "z", r, t);
          break;
        case 2:
          g.set(0, 1, 0), f[p + 0] = 1 - Jn(g, l, "x", "z", r, e), f[p + 1] = Jn(g, l, "z", "x", r, n);
          break;
        case 3:
          g.set(0, -1, 0), f[p + 0] = 1 - Jn(g, l, "x", "z", r, e), f[p + 1] = 1 - Jn(g, l, "z", "x", r, n);
          break;
        case 4:
          g.set(0, 0, 1), f[p + 0] = 1 - Jn(g, l, "x", "y", r, e), f[p + 1] = 1 - Jn(g, l, "y", "x", r, t);
          break;
        case 5:
          g.set(0, 0, -1), f[p + 0] = Jn(g, l, "x", "y", r, e), f[p + 1] = 1 - Jn(g, l, "y", "x", r, t);
          break;
      }
    }
  };
  function trophy(i, e, t, n, s) {
    let r = group(i, e, t, n);
    r.scale.setScalar(s), cylinder(r, 1382706, 0, 0.086, 0, 0.285, 0.17, 0.35, 32), ring(r, GOLD, 0, 0.16, 0, 0.288, 0.025), cylinder(r, GOLD, 0, 0.26, 0, 0.072, 0.191, 0.226, 24), cylinder(r, GOLD, 0, 0.412, 0, 0.195, 0.19, 0.076, 24);
    let a = [[0.018, 0.39], [0.17, 0.429], [0.281, 0.516], [0.376, 0.652], [0.418, 0.889], [0.45, 0.95], [0.391, 0.95], [0.329, 0.719], [0.18, 0.56], [0.018, 0.516]].map((l) => new Vector2(...l));
    mesh(r, new LatheGeometry(a, 36), 15773506, 0, 0, 0), ring(r, 16768389, 0, 0.954, 0, 0.428, 0.035), cylinder(r, 8931862, 0, 0.815, 0, 0.358, 0.022, 0.351, 32);
    for (let l of [-1, 1]) {
      let c = ring(r, GOLD, l * 0.434, 0.738, 0, 0.188, 0.038);
      c.rotation.x = 0, c.scale.y = 0.94;
    }
    let o = new Shape();
    for (let l = 0; l < 10; l++) {
      let c = l % 2 ? 0.075 : 0.157;
      o[l ? "lineTo" : "moveTo"](c * sin(l * PI / 5), c * cos(l * PI / 5));
    }
    o.closePath(), mesh(r, new ExtrudeGeometry(o, { depth: 0.021, bevelEnabled: false }), shine(16773540), 0, 0.74, 0.412).rotation.x = -0.31;
  }
  var $ = (i) => document.querySelector(i), _h = [null, { 13: 16763742 }], canvas = $("#game"), sky = $("#sky"), skyPen = sky.getContext("2d"), PI = Math.PI, { sin: sin, cos: cos } = Math, renderer;
  try {
    renderer = new WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    // asking after every shader makes the page wait for the graphics card
    renderer.debug.checkShaderErrors = false;
  } catch (i) {
    throw $("#err").hidden = false, i;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  var camera = new PerspectiveCamera(33, 1, 0.75, 125);
  var GOLD = 15182163, WOOD = 6370861, DARK = 2366770, CREAM = 16770734, COPPER = 11823666, world;
  var seed, Tr = 1, yaw = 0, pitch = 0.67, zoom = 1, zoomNow = 1;
  var clock = 0, lastFrame = 0;
  var rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function group(i, e = 0, t = 0, n = 0) {
    let s = new Group();
    return i.add(s), s.position.set(e, t, n), s;
  }
  var materials = /* @__PURE__ */ new Map(), cube = new BoxGeometry(), gemShape = new IcosahedronGeometry(1, 0);
  function materialOf(i) {
    return i.isMaterial ? i : (materials.has(i) || materials.set(i, new MeshStandardMaterial({ color: i, flatShading: true, roughness: 0.72, metalness: i === GOLD ? 0.43 : 0.04 })), materials.get(i));
  }
  var shine = (i) => new MeshBasicMaterial({ color: i });
  function mesh(i, e, t, n, s, r) {
    let a = new Mesh(e, materialOf(t));
    return i.add(a), a.position.set(n, s, r), a.castShadow = a.receiveShadow = !a.material.isMeshBasicMaterial, a;
  }
  function box(i, e, t, n, s, r, a, o) {
    let l = mesh(i, cube, e, t, n, s);
    return l.scale.set(r, a, o), l;
  }
  function gem(i, e, t, n, s, r, a = r, o = r) {
    let l = mesh(i, gemShape, e, t, n, s);
    return l.scale.set(r, a, o), l;
  }
  function cylinder(i, e, t, n, s, r, a, o = r, l = 12) {
    return mesh(i, new CylinderGeometry(r, o, a, l), e, t, n, s);
  }
  function ring(i, e, t, n, s, r, a = 0.034) {
    let o = mesh(i, new TorusGeometry(r, a, 6, 36), e, t, n, s);
    return o.rotation.x = PI / 2, o;
  }
  var vec = (...i) => new Vector3(...i);
  function rod(i, e, t, n, s = 0.04) {
    let r = vec(...t), a = vec(...n), o = cylinder(i, e, ...r.clone().lerp(a, 0.5).toArray(), s, r.distanceTo(a), s, 7);
    return o.quaternion.setFromUnitVectors(vec(0, 1, 0), a.sub(r).normalize()), o;
  }
  function canvasMap(i, e = 128) {
    let t = document.createElement("canvas");
    t.width = t.height = e, i(t.getContext("2d"), e);
    let n = new CanvasTexture(t);
    return n.colorSpace = SRGBColorSpace, n.anisotropy = 4, n;
  }
  var glowMap = canvasMap((i) => {
    let e = i.createRadialGradient(64, 64, 0, 64, 64, 64);
    e.addColorStop(0, "white"), e.addColorStop(0.24, "#ffffff55"), e.addColorStop(1, "#ffffff00"), i.fillStyle = e, i.fillRect(0, 0, 128, 128);
  });
  function glow(i, e, t, n, s, r) {
    let a = new Sprite(new SpriteMaterial({ map: glowMap, color: e, transparent: true, opacity: 0.66, blending: AdditiveBlending, depthWrite: false }));
    return a.scale.setScalar(r), a.position.set(t, n, s), i.add(a), a;
  }
  function bake(i) {
    let job = baking(i);
    while (!job.next().done);
  }
  /** merges what stands still into one shape, a piece at a time */
  function* baking(i) {
    i.updateWorldMatrix(true, true);
    let e = i.matrixWorld.clone().invert();
    for (let t of [false, true]) {
      let n = [], s = [];
      i.traverse((r) => { r.isMesh && !!r.material.isMeshBasicMaterial === t && !r.material.map && s.push(r); });
      for (let r of s) {
        let a = r.geometry.index ? r.geometry.toNonIndexed() : r.geometry.clone();
        a.applyMatrix4(e.clone().multiply(r.matrixWorld)), a.deleteAttribute("uv");
        let o = a.attributes.position.count, l = new Float32Array(o * 3);
        for (let c = 0; c < o; c++) r.material.color.toArray(l, 3 * c);
        a.setAttribute("color", new BufferAttribute(l, 3)), n.push(a);
        yield;
      }
      if (n.length) {
        let r = mergeGeometries(n);
        s.forEach((a) => a.removeFromParent()), mesh(i, r, t ? new MeshBasicMaterial({ vertexColors: true }) : new MeshStandardMaterial({ vertexColors: true, flatShading: true }), 0, 0, 0);
      }
    }
  }
  async function buildWorld() {
    seed = 322;
    let i = new Scene(), e = group(i), t = { scene: i, points: [], tick: [] }, n = Tr === 0, s = Tr === 1, r = Tr === 2, a = _h[Tr][13], o = shine(16764266), l = shine(a), c = _h[Tr][11], h = _h[Tr][12];
    i.add(new HemisphereLight(s ? 12303103 : 14275583, 10910598, s ? 1.04 : 1.41));
    let u = new DirectionalLight(s ? 16768684 : 16770500, 1.32);
    u.position.set(-7, 15, 9), i.add(u), u.castShadow = true, u.shadow.mapSize.set(1024, 1024), Object.assign(u.shadow.camera, { left: -12, right: 12, bottom: -11, top: 11, near: 1, far: 45 }), u.shadow.normalBias = 0.027, u.shadow.bias = -2e-4;
    let f = new DirectionalLight(n ? 10459647 : s ? 7646463 : 16730384, 2.31);
    f.position.set(6, 7, -10), i.add(f);
    function d(_, I, G, U, D = 8) {
      let B = new PointLight(U, D, 6);
      i.add(B), B.position.set(_, I, G);
    }
    function g(_, I, G, U) {
      cylinder(_, DARK, I, G + 0.31, U, 0.052, 0.62), cylinder(_, GOLD, I, G + 0.57, U, 0.16, 0.11, 0.08, 6), cylinder(_, o, I, G + 0.8, U, 0.135, 0.36, 0.125, 6), cylinder(_, DARK, I, G + 1.05, U, 0.032, 0.2, 0.234, 6), gem(_, GOLD, I, G + 1.17, U, 0.056), glow(_, 16756289, I, G + 0.8, U, 1.35);
    }
    function x(_, I, G, U, D, B) {
      box(_, DARK, I, G, U, D + 0.08, B + 0.1, 0.09), box(_, o, I, G, U + 0.055, D, B, 0.032), box(_, WOOD, I, G, U + 0.08, 0.042, B, 0.043), box(_, WOOD, I, G + 0.06, U + 0.075, D, 0.04, 0.05);
    }
    function m(_, I, G, U, D, B = false) {
      let V = group(_, I, G, U);
      cylinder(V, COPPER, 0, 0, 0, D, 0.12, D, 24), cylinder(V, DARK, 0, 0.063, 0, D * 0.76, 0.026, D * 0.76, 24), ring(V, GOLD, 0, 0.093, 0, D * 0.81, 0.032);
      for (let re = 0; re < 12; re++) {
        let Q = group(V);
        Q.rotation.y = re * PI / 6, box(Q, GOLD, 0, 0, D, 0.3 * D, 0.135, 0.32 * D), re % 2 === 0 && box(Q, COPPER, 0, 0.091, 0.41 * D, 0.14 * D, 0.069, 0.76 * D);
      }
      return cylinder(V, GOLD, 0, 0.13, 0, 0.21 * D, 0.13), bake(V), B && (V.rotation.x = PI / 2), t.tick.push((re) => V.rotation.y = re * 0.27), V;
    }
    function p(_, I, G, U, D) {
      let B = group(e, _, I, G);
      cylinder(B, n ? 5522276 : s ? 16375722 : 6111553, 0, D / 2, 0, U, D, U * 1.12, 8);
      for (let V of [0.06, 0.53, 0.98]) cylinder(B, V === 0.53 ? GOLD : DARK, 0, V * D, 0, U * 1.16, 0.116, U * 1.16, 8);
      for (let V = 0; V < 8; V++) {
        let re = group(B);
        re.rotation.y = (V + 0.5) * PI / 4, x(re, 0, D * 0.74, U * 0.928, U * 0.32, D * 0.245);
      }
      for (let V = 0; V < 3; V++) cylinder(B, s ? 2126731 : n ? 3285579 : 10042405, 0, D + (0.263 + V * 0.475) * U, 0, (0.81 - V * 0.32) * U, 0.63 * U, (1.33 - V * 0.355) * U, 8);
      cylinder(B, GOLD, 0, D + 1.68 * U, 0, 0.012, 0.76 * U, 0.11 * U), gem(B, o, 0, D + 2.06 * U, 0, 0.105), glow(B, 16760166, 0, D + 2.06 * U, 0, 0.78);
    }
    function w(_, I, G, U) {
      let D = group(e, _, I, G);
      D.rotation.x = PI / 2, cylinder(D, DARK, 0, 0, 0, U, 0.2, U, 32), ring(D, GOLD, 0, 0.128, 0, U, 0.063);
      for (let B = 0; B < 12; B++) {
        let V = group(D);
        V.rotation.y = B * PI / 6, box(V, o, 0, 0.112, U * 0.78, 0.05, 0.03, U * 0.17);
      }
      rod(D, GOLD, [0, 0.15, 0], [-0.44 * U, 0.15, -0.34 * U]), rod(D, GOLD, [0, 0.15, 0], [0.26 * U, 0.15, -0.67 * U]), gem(D, o, 0, 0.15, 0, 0.093);
    }
    async function b(_, I) {
      let G = new Float32Array(I * I), U = new Float32Array(65536), D = _.createImageData(I, I);
      for (let V = 0; V < U.length; V++) U[V] = rand() - 0.5;
      function B(V, re) {
        let Q = Math.floor(V), J = Math.floor(re), ne = Q + 256 * J & 65535;
        return V -= Q, re -= J, V *= V * (3 - 2 * V), re *= re * (3 - 2 * re), (U[ne] * (1 - V) + U[ne + 1 & 65535] * V) * (1 - re) + (U[ne + 256 & 65535] * (1 - V) + U[ne + 257 & 65535] * V) * re;
      }
      for (let V = 0; V < 64; V++) {
        let re = V * 2.4, Q = V ? 0.6 + rand() * 0.4 : 0, J = I * (0.5 + 0.328 * Q * cos(re)), ne = I * (0.5 + 0.24 * Q * sin(re)), Ye = V ? I * (0.047 + 0.105 * rand()) : I * 0.314;
        for (let tt = Math.max(0, Math.floor(ne - Ye)); tt < Math.min(I, ne + Ye); tt++) for (let ze = Math.max(0, Math.floor(J - Ye)); ze < Math.min(I, J + Ye); ze++) {
          let Re = Ye * Ye - (ze - J) ** 2 - (tt - ne) ** 2;
          if (Re <= 0) continue;
          let xe = tt * I + ze, Xe = Math.sqrt(Re) / I, M = Math.max(0.035 - Math.abs(Xe - G[xe]), 0);
          G[xe] = Math.max(G[xe], Xe) + M * M / 0.14;
        }
      }
      for (let V = 2; V < I - 2; V++) for (let re = 2; re < I - 2; re++) {
        if (re === 2 && V % 12 === 0) await breathe();
        let Q = V * I + re, J = 0, ne = 0;
        for (let Xe = 4; Xe <= 256; Xe *= 2) J += B(re * Xe / I, V * Xe / I) / Math.pow(Xe, 0.68), ne += B(V * Xe / I, 75 + re * Xe / I) / Math.pow(Xe, 0.68);
        let Ye = MathUtils.clamp(Math.round(V + ne * 24), 1, I - 2) * I + MathUtils.clamp(Math.round(re + J * 27), 1, I - 2), tt = G[Ye];
        if (!tt) continue;
        let ze = (G[Ye + I] - G[Ye - I] + 0.5 * (G[Ye + 1] - G[Ye - 1])) * I, Re = MathUtils.clamp(0.89 - V / I * 0.73 + 0.22 * Math.tanh(ze * 0.8) + J * 0.53 + ne * 0.38 + 0.14 * (1 - tt * 4), 0, 1), xe = Q * 4;
        D.data[xe] = 133 + Re * 143, D.data[xe + 1] = 163 + Re * 98, D.data[xe + 2] = 208 + Re * 38, D.data[xe + 3] = 255 * Math.min(1, tt * (9 + 8 * J)) * Math.min(1, Math.min(re, V, I - re, I - V) / 16);
      }
      _.putImageData(D, 0, 0);
    }
    let y = [], C = 0;
    while (y.length < 5) {
      let pen;
      const map = canvasMap((c) => (pen = c), 256);
      await b(pen, 256);
      y.push(new SpriteMaterial({ map, transparent: true, depthWrite: false }));
      await breathe();
    }
    t.cloudLayer = new Scene();
    function P(_, I, G, U) {
      let D = new Sprite(y[C % 5]);
      D.position.set(_, I, G), D.scale.set(2.85 * U, 2.38 * U, 1), D.renderOrder = ++C, t.cloudLayer.add(D);
    }
    for (let _ = 0; _ < 33; _++) {
      let I = _ * 2.4, G = Math.sqrt(_ / 33);
      P(9 * G * cos(I), -3.1 - rand(), 6 * G * sin(I), 3 + rand() * 1.5);
    } await breathe();
    for (let _ = 0; _ < 50; _++) {
      let I = _ * PI / 25, G = 9.35 * Math.sign(cos(I)) * Math.pow(Math.abs(cos(I)), 0.52), U = 6.7 * Math.sign(sin(I)) * Math.pow(Math.abs(sin(I)), 0.52), D = 1.2 + rand() * 1.18;
      P(G, -0.34 - D * 0.69 + Math.max(0, -U * 0.16), U, D);
    } await breathe();
    for (let _ = 0; _ < 28; _++) {
      let I = _ % 2 ? 1 : -1;
      P(I * (15 + rand() * 16), -6 - rand() * 9, rand() * 36 - 18, 3 + rand() * 4);
    } await breathe();
    let E = new MeshBasicMaterial({ map: glowMap, color: 2508148, transparent: true, opacity: 0.66, depthWrite: false, side: DoubleSide });
    for (let _ = 0; _ < 7; _++) {
      let I = mesh(t.cloudLayer, new PlaneGeometry(10, 12), E, (_ - 3) * 2.5, -0.83, 4.52);
      I.rotation.x = -PI / 2, I.renderOrder = 500;
    } await breathe();
    t.banks = y;
    let L = 1;
    function T(_, I, G, U, D) {
      let B = D ? 24 : 42, V = new Float32Array(3 * B), re = new BufferGeometry(), Q = new BufferAttribute(V, 3);
      re.setAttribute("position", Q);
      let J = new PointsMaterial({ map: glowMap, size: D ? 0.178 : 0.242, transparent: true, opacity: 0.91, blending: AdditiveBlending, depthWrite: false, color: D ? 16755525 : 16770723 }), ne = new Points(re, J);
      ne.frustumCulled = false, _.add(ne), t.tick.push((Ye) => {
        if (_.visible) {
          for (let tt = 0; tt < B; tt++) {
            let ze = (Ye * (D ? 0.51 : 0.44) + tt * 0.618) % 1, Re = tt * 4.77 + ze * 4, xe = 0.065 + ze * 0.326;
            Q.setXYZ(tt, I + (D ? cos(Re) * xe : -2.27 * ze), G + (D ? -ze * 0.935 : sin(Re) * xe), U + sin(Re * 1.35) * xe);
          }
          Q.needsUpdate = true;
        }
      });
    }
    function S(_) {
      let I = group(i);
      for (let U = 0; U < 12; U++) {
        let D = group(I);
        D.rotation.y = U * PI / 6, mesh(D, new SphereGeometry(1, 6, 16, -PI / 12, PI / 6, 0, PI - 0.36), U % 2 ? _ : CREAM, 0, 2.64, 0).scale.set(0.87, 1.08, 0.87);
        let V = [];
        for (let Q = 0; Q < 18; Q++) {
          let J = 0.076 + Q * 0.169;
          V.push(vec(-cos(PI / 12) * sin(J) * 0.883, 2.64 + cos(J) * 1.084, sin(PI / 12) * sin(J) * 0.883));
        }
        mesh(D, new TubeGeometry(new CatmullRomCurve3(V), 18, 0.012, 4, false), COPPER, 0, 0, 0);
        let re = box(D, GOLD, -0.875, 2.64, 0, 0.033, 0.157, 0.157);
        re.rotation.x = PI / 4, U % 2 === 0 && (rod(D, WOOD, [-0.3, 0.28, 0], [-0.623, 1.89, 0], 0.017), gem(D, o, -0.654, 1.92, 0, 0.047));
      }
      for (let U of [1.91, 2.49, 2.79, 3.54]) ring(I, GOLD, 0, U, 0, 0.878 * Math.sqrt(1 - ((U - 2.64) / 1.08) ** 2), 0.022);
      cylinder(I, COPPER, 0, 3.71, 0, 0.091, 0.111, 0.229), gem(I, o, 0, 3.809, 0, 0.065), cylinder(I, DARK, 0, 0.03, 0, 0.29, 0.03, 0.287);
      let hollow = (r, o, a, y, c, flip, seg = 12) => { let m = mesh(I, new CylinderGeometry(r, o, a, seg, 1, true), c, 0, y, 0); flip && (m.scale.x = -1); return m; };
      hollow(0.36, 0.287, 0.36, 0.16, WOOD), hollow(0.325, 0.255, 0.35, 0.165, 4860186, true), ring(I, GOLD, 0, 0.345, 0, 0.345, 0.035);
      cylinder(I, 12470323, -0.11, 0.2, 0.03, 0.075, 0.27), gem(I, GOLD, -0.11, 0.35, 0.03, 0.045), box(I, 9067562, 0.12, 0.13, -0.06, 0.2, 0.16, 0.17), gem(I, 14192980, 0.1, 0.12, 0.13, 0.085);
      for (let U = 0; U < 4; U++) { let q = U * PI / 2 + 0.78; gem(I, 13211214, 0.385 * sin(q), 0.17, 0.385 * cos(q), 0.075, 0.105, 0.075); }
      { let m = mesh(I, new SphereGeometry(0.97, 24, 16, 0, 2 * PI, 0, PI - 0.36), new MeshBasicMaterial({ color: 9449514 }), 0, 2.64, 0); m.scale.set(-0.87, 1.08, 0.87); }
      for (let U = 0; U < 4; U++) ring(I, U % 2 ? COPPER : GOLD, 0, 0.026 + U * 0.069, 0, 0.301 + U * 0.016, 0.021);
      hollow(0.33, 0.24, 0.2, 1.55, COPPER), hollow(0.32, 0.23, 0.2, 1.55, 9449514, true), ring(I, GOLD, 0, 1.45, 0, 0.24), bake(I);
      let G = ve(I, o, 0, 1.27, 0, 0.084, 0.162, 0.091);
      return glow(I, 16750130, 0, 1.26, 0, 0.98), t.tick.push((U) => G.scale.y = 0.146 + 0.035 * sin(11 * U)), T(I, 0, 1.28, 0, true), I;
    }
    let N = [], Y = [], Z = [], K = 12068377, se = 1065562, $ = 16770742, he = 6919745, H = 1385027;
    function de(_, I, G, U, D, B) {
      if (t.points[_] = vec(I, G, U), N[_] = 1.067, Y[_] = 1.067, Z[_] = 0, _ % 25 === 13) {
        let re = group(e, I, G, U);
        box(re, 2168875, 0, -0.139, 0, 7.14, 0.119, 5.69);
        for (let Q = 0; Q < 5; Q++) {
          box(re, Q % 2 ? 7684136 : 6697249, 0, -0.081, (Q - 2) * 1.14, 7.11, 0.059, 1.123);
          for (let J = 0; J < 11; J++) {
            let ne = J * 5.81 + Q * 0.36;
            box(re, J % 2 ? 8471850 : 5648415, sin(ne) * 1.2, -0.051, (Q - 2) * 1.14 + (J - 5) * 0.094, 1.2 + 2.9 * (1 + sin(ne + 0.8)) * 0.5, 4e-3, 9e-3);
          }
        }
      }
      let V = group(e, I, G, U);
      cylinder(V, DARK, 0, -0.058, 0, 0.546, 0.082, 0.566, 32), cylinder(V, COPPER, 0, -0.031, 0, 0.548, 0.045, 0.557, 32), ring(V, GOLD, 0, -0.019, 0, 0.529, 0.019);
    }
    function ve(_, I, G, U, D, B, V, re) {
      let Q = mesh(_, new SphereGeometry(1, 24, 14), I, G, U, D);
      return Q.scale.set(B, V, re), Q;
    }
    function Oe(_, I, G, U) {
      let D = group(i, _, I, G);
      D.scale.setScalar(U);
      for (let B = 0; B < 3; B++) {
        let V = group(D);
        V.rotation.z = B * 2 * PI / 3, ve(V, WOOD, 0, 0.52, 0, 0.11, 0.5, 0.055), box(V, GOLD, 0, 0.86, 0, 0.158, 0.066, 0.085);
      }
      ve(D, GOLD, 0, 0, 0.064, 0.186, 0.186, 0.21), bake(D), t.tick.push((B) => D.rotation.z = (B + boeZeit) * 2.85);
    }
    function lt(_, I, G, U) {
      cylinder(e, GOLD, _, I + 0.82, G, 0.026, 1.64), gem(e, o, _, I + 1.66, G, 0.078);
      for (let D = 0; D < 6; D++) box(e, U, _ + 0.07 + D * 0.136, I + 1.39 + 0.05 * sin(D), G + 0.04 * cos(D), 0.143, 0.45 - 0.068 * D, 0.046);
    }
    function ut(_, I, G, U, D) {
      let B = group(i);
      B.scale.setScalar(U);
      for (let J = 0; J < 12; J++) {
        let ne = mesh(B, new SphereGeometry(1, 4, 20, J * PI / 6, PI / 6), J % 2 ? D : $, 0, 0, 0);
        ne.rotation.z = PI / 2, ne.scale.set(0.8, 2.25, 0.8);
      }
      for (let J of [-1, 0, 1]) ring(B, COPPER, J * 1.35, 0, 0, J ? 0.65 : 0.804, 0.044).rotation.set(0, 0, PI / 2), rod(B, WOOD, [J * 0.93, -0.5, 0], [J * 0.61, -1, 0]);
      box(B, WOOD, 0, -1.06, 0, 1.5, 0.4, 0.52), box(B, GOLD, 0, -1.24, 0, 1.6, 0.07, 0.58);
      for (let J of [-1, 1]) for (let ne = -2; ne < 3; ne++) ve(B, o, ne * 0.28, -1.04, J * 0.282, 0.089, 0.089, 0.025);
      for (let J = 0; J < 4; J++) {
        let ne = group(B);
        ne.rotation.x = J * PI / 2, box(ne, D, -1.93, 0.48, 0, 0.55, 0.69, 0.067).rotation.z = 0.34;
      }
      for (let J of [-1, 1]) {
        for (let ne = 0; ne < 8; ne++) {
          let Ye = ne * PI / 4;
          rod(B, COPPER, [J * 1.35, 0.67 * cos(Ye), 0.67 * sin(Ye)], [J * 0.04, 0.826 * cos(Ye), 0.826 * sin(Ye)], 0.017);
        }
        for (let ne = -2; ne <= 2; ne++) {
          let Ye = ring(B, GOLD, ne * 0.28, -1.04, 0.318 * J, 0.103, 0.015);
          Ye.rotation.x = 0;
        }
        ve(B, se, -0.84, -0.81, J * 0.487, 0.52, 0.201, 0.198), ve(B, o, -1.24, -0.81, J * 0.487, 0.131, 0.119, 0.119);
        for (let ne = 0; ne < 3; ne++) ring(B, COPPER, -0.84 + ne * 0.085, -0.81, J * 0.487, 0.207, 0.019).rotation.set(0, 0, PI / 2);
        rod(B, GOLD, [-0.78, -0.788, J * 0.477], [-0.21, -0.612, J * 0.491], 0.04);
      }
      for (let J = -4; J <= 4; J++) {
        let ne = group(B, J * 0.166, -1.386, 0);
        box(ne, COPPER, 0, 0, 0, 0.079, 0.27 - 0.021 * Math.abs(J), 0.346);
      }
      ve(B, COPPER, 2.16, 0, 0, 0.21, 0.27, 0.27), ve(B, o, 2.32, 0, 0, 0.083, 0.141, 0.141), bake(B);
      for (let J of [-1, 1]) {
        let ne = group(B, -1.41, -0.81, J * 0.487);
        for (let Ye = 0; Ye < 3; Ye++) {
          let tt = group(ne);
          tt.rotation.x = Ye * 2 * PI / 3, ve(tt, GOLD, 0, 0.215, 0, 0.031, 0.218, 0.048);
        }
        t.tick.push((Ye) => ne.rotation.x = J * Ye * 10), T(B, -1.49, -0.81, J * 0.487, false);
      }
      let V = 8.24, re = 2.89, Q = 2 * PI / 49;
      B.rotation.order = "YZX", t.tick.push((J) => {
        let ne = Q * J + 0.075, Ye = ne + 0.21 * sin(2 * ne), tt = V * cos(Ye), ze = -re * sin(Ye);
        B.position.set(_ + V * sin(Ye), 1.92 + 0.13 * cos(2 * Ye), -13.68 + re * cos(Ye)), B.rotation.y = Math.atan2(-ze, tt), B.rotation.z = Math.atan2(-0.26 * sin(2 * Ye), Math.hypot(tt, ze)), B.rotation.x = 0.066 * re * re / (tt * tt + ze * ze);
      });
    }
    let ee = [], ge = [];
    function Ne(_, I, G, U, D) {
      let B = I.clone().sub(_), V = vec(cos(D), 0.21, sin(D)).cross(B).normalize().multiplyScalar(G), re = _.clone().lerp(I, 0.41), Q = re.clone().add(vec(0, G * 0.51, G * 0.19)), J = new Color(U);
      for (let ne of [-1, 1]) {
        let Ye = re.clone().addScaledVector(V, ne);
        for (let tt of [_, Ye, Q, Q, Ye, I]) ee.push(tt.x, tt.y, tt.z), ge.push(...J.clone().multiplyScalar((tt === _ ? 0.47 : tt === I ? 1.52 : 1) * (1 + ne * 0.14)).toArray());
      }
    }
    function be(_, I, G, U, D, B) {
      let V = vec(_, I - 9e-3, G), re = vec(U, 0, D).normalize(), Q = vec(-re.z, 0, re.x), J = [2652516, 5675860, 6793550, 2983010, 10336853], ne = Math.atan2(D, U);
      for (let xe = 0, Xe = 5 + Math.floor(rand() * 7); xe < Xe; xe++) {
        let M = 0.109 + 0.247 * rand(), O = xe * 2.39 + rand() * 0.71;
        Ne(V, V.clone().add(vec(cos(O) * M, M * (0.24 + rand() * 0.72), sin(O) * M)), M * (0.09 + 0.18 * rand()), J[xe % 5], O + 0.12);
      }
      if (rand() < 0.27) {
        let xe = V.clone().addScaledVector(Q, 0.13 * (rand() - 0.5));
        xe.y += 0.21 + rand() * 0.131, rod(e, 4551227, V.toArray(), xe.toArray(), 0.012);
        for (let Xe = 0; Xe < 5; Xe++) {
          let M = Xe * 1.257, O = gem(e, [16757679, 14929663, 16777199, 16693125][B], xe.x + 0.052 * cos(M), xe.y, xe.z + 0.052 * sin(M), 0.061, 0.026, 0.041);
          O.rotation.y = -M;
        }
        gem(e, o, xe.x, xe.y + 0.016, xe.z, 0.032);
      }
      if (rand() > 0.33) return;
      let Ye = 6 + Math.floor(rand() * 7), tt = 6 * rand(), ze = V;
      function Re(xe, Xe, M, O) {
        let W = Xe.normalize(), X = re.clone().addScaledVector(Q, (rand() - 0.5) * 0.7).normalize(), z = W.clone().cross(X).normalize(), oe = (Ae, Se, Be) => xe.clone().addScaledVector(W, M * Se).addScaledVector(z, M * Ae).addScaledVector(X, M * Be), ae = new Color(O);
        for (let Ae of [-1, 1]) {
          let Se = [[0, 0, 0], [0.32, -0.16, 0.045], [0.55, 0.14, 0], [0.389, 0.29, 0.035], [0.59, 0.48, 0], [0.284, 0.56, 0.05], [0, 1, 0.145]], Be = oe(0, 0.37, 0.185), et = Se.map(([$e, mt, Et]) => oe(Ae * $e, mt, Et));
          for (let $e = 1; $e < et.length; $e++) for (let mt of [Be, et[$e - 1], et[$e]]) ee.push(...mt.toArray()), ge.push(...ae.clone().multiplyScalar((mt === Be ? 1.57 : 0.84) * (1 + Ae * 0.136)).toArray());
        }
      }
      for (let xe = 0; xe < Ye; xe++) {
        let Xe = V.clone().addScaledVector(re, 0.159 + 0.057 * sin(xe * 0.65 + tt)).addScaledVector(Q, 0.121 * sin(tt + xe * 0.66));
        Xe.y -= xe * 0.123 + 0.027, rod(e, 4745017, ze.toArray(), Xe.toArray(), 0.015);
        let M = xe % 2 ? -1 : 1, O = Q.clone().multiplyScalar(M * (0.54 + 0.43 * rand())).addScaledVector(re, 0.17);
        O.y = -0.59 - 0.62 * rand();
        let W = Xe.clone().addScaledVector(O, 0.072);
        if (rod(e, 7903299, Xe.toArray(), W.toArray(), 9e-3), Re(W, O, (0.201 + rand() * 0.072) * (1 - 0.52 * xe / Ye), [2454356, 4428886, 6463048, 3767623][(xe + B) % 4]), xe === 3 && Ye > 8) {
          let X = Xe.clone().addScaledVector(Q, -M * 0.185);
          X.y -= 0.271, rod(e, 4096062, Xe.toArray(), X.toArray(), 0.011), Re(X, vec(-M * Q.x, -1, -M * Q.z), 0.178, 4752455);
        }
        ze = Xe;
      }
    }
    function Ve() {
      let _ = new BufferGeometry();
      _.setAttribute("position", new Float32BufferAttribute(ee, 3)), _.setAttribute("color", new Float32BufferAttribute(ge, 3)), _.computeVertexNormals(), mesh(i, _, new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, roughness: 0.88, emissive: 464648 }), 0, 0, 0);
    }
    function dt(_, I, G, U) {
      let D = Math.sign(_), B = U >= 2, V = group(i, _, I, G), re = [], Q = [], J = [], ne = [], Ye = 112;
      function tt(Re, xe, Xe, M, O) {
        re.push(...Re, ...xe, ...Xe);
        let W = new Color(M).multiplyScalar(O);
        for (let X = 0; X < 3; X++) Q.push(W.r, W.g, W.b);
      }
      for (let Re = 0; Re < Ye; Re++) {
        let xe = Math.floor(Re / 28), Xe = Re % 28 / 28, M = Re * 2 * PI / Ye, O = [1 - 2 * Xe, -1, 2 * Xe - 1, 1][xe], W = [1, 1 - 2 * Xe, -1, 2 * Xe - 1][xe], X = Math.max(0, Math.abs(O) + Math.abs(W) - 1.81), z = 0.08 * sin(M * 11) + 0.093 * sin(M * 6 + U) + rand() * 0.101, oe = (3.996 + z - X * 1.83) * O + D * Math.max(0, O * D) ** 5 * (0.56 + 0.86 * Math.exp(-W * W * 8)), ae = (3.34 + z - 1.42 * X) * W - (B ? 1.09 * Math.max(0, -W) ** 4 : 0), Ae = -0.154 - 0.041 * rand(), Se = 0.62 + rand() * 0.44 + 0.23 * sin(M * 6);
        J.push([oe, Ae, ae]);
        let Be = [oe, Ae, ae], et = [oe * 1.011, Ae - 0.105 - rand() * 0.076, ae * 1.012], $e = [oe * 1.007, -0.44 - rand() * 0.09, ae * 1.01], mt = [oe * (0.96 + 0.06 * rand()), -Se - 0.34, ae * (0.95 + 0.07 * rand())], Et = [oe * 0.85, -Se - 0.67 - rand() * 0.25, ae * 0.85], Ht = [oe * 0.55, -1.62 - Se, ae * 0.55], Nt = [oe * 0.23, -1.91 - Se, ae * 0.23];
        ne.push([Be, et, $e, mt, Et, Ht, Nt]);
      }
      for (let Re = 0; Re < Ye; Re++) {
        let xe = ne[Re], Xe = ne[(Re + 1) % Ye], M = 0.78 + 0.38 * rand(), O = [6443628, 6577521, 5392224, 4342620, 7627130][Math.floor(rand() * 5)];
        tt([0, -0.17, 0], xe[0], Xe[0], 2578009, 0.94);
        for (let Be = 0; Be < 6; Be++) {
          let et = [4682581, 2707018, O, 4470352, 3946063, 2631748][Be];
          tt(xe[Be], xe[Be + 1], Xe[Be], et, M), tt(xe[Be + 1], Xe[Be + 1], Xe[Be], et, M * (0.77 + 0.28 * rand()));
        }
        tt(xe[6], [0, -3.3, 0], Xe[6], 2104888, 0.81);
        let [W, X, z] = xe[0], oe = _ + W, ae = G + z;
        if (Math.abs(ae) > 6.65 && Math.abs(ae) < 7.54 && Math.abs(oe) < 3.7 || Math.abs(oe - 8.51) < 0.64 && Math.abs(ae) < 2.57 || B && z < -3.28 && Math.abs(W) < 3.41 || U === 0 && ae < 2 && oe < -6.99) continue;
        let Se = sin(Re * 0.331 + U * 3) + 0.57 * cos(Re * 0.713 - U) + 0.32 * sin(Re * 0.17);
        if ((Se > 0.29 && rand() < 0.63 || Se < -0.7 && rand() < 0.037) && be(oe - 0.04 * Math.sign(W), I + X, ae - 0.04 * Math.sign(z), W, z, U), Re % 8 === 1) {
          let Be = 0.48 + rand() * 0.74;
          cylinder(e, 3420236, _ + W * 0.88, I - 1.54, G + z * 0.88, 0.315, Be, 0.022, 5), Re % 3 === 0 && (cylinder(e, shine(7724777), _ + W * 0.906, I - 1.52, G + z * 0.906, 0.087, 0.57, 0.012, 5), glow(e, 4642303, _ + W * 0.938, I - 1.61, G + z * 0.938, 0.93));
        }
      }
      let ze = new BufferGeometry();
      ze.setAttribute("position", new Float32BufferAttribute(re, 3)), ze.setAttribute("color", new Float32BufferAttribute(Q, 3)), ze.computeVertexNormals(), mesh(V, ze, new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, flatShading: true }), 0, 0, 0);
      for (let Re of [-1, 1]) box(e, COPPER, _ + 3.592 * Re, I - 0.105, G, 0.067, 0.137, 5.81), box(e, GOLD, _, I - 0.097, G + 2.873 * Re, 7.144, 0.128, 0.057);
    }
    function je(_, I, G, U) {
      cylinder(e, WOOD, _, I + 0.2, G, 0.05, 0.57);
      for (let D = 0; D < 4; D++) {
        let B = U * (0.31 - 0.054 * D);
        cylinder(e, [1064775, 1267791, 2125913, 4951138][D], _, I + U * (0.37 + 0.166 * D), G, 0.018, U * 0.47, B, 8).rotation.y = D * 0.4;
      }
    }
    let yt = 4662070, gt = 14324033, pt = 15517078;
    function A(_, I, G, U, D, B, V = false) {
      if (box(_, yt, I, G, U, D + 0.077, B + 0.088, 0.062), box(_, o, I, G, U + 0.04, D, B, 0.027), box(_, yt, I, G, U + 0.061, 0.023, B, 0.018), box(_, yt, I, G + B * 0.109, U + 0.064, D, 0.025, 0.02), box(_, gt, I, G - B / 2 - 0.039, U + 0.036, D + 0.121, 0.042, 0.127), V) {
        box(_, WOOD, I, G - B / 2 - 0.02, U + 0.116, D + 0.173, 0.065, 0.244), box(_, GOLD, I, G - 0.02, U + 0.226, D + 0.149, 0.026, 0.026);
        for (let re = -2; re < 3; re++) box(_, DARK, I + re * (D + 0.109) / 4, G - 0.09, U + 0.226, 0.021, 0.153, 0.025);
      }
    }
    function Me(_, I, G, U) {
      let D = group(e, _, I, G), B = [1.19, 1.42, 1.26, 1.51][U % 4], V = [16766613, 13993045, 14148573, 9549497][U % 4], re = [11742759, 1136246, 7618642, 2704758][U % 4];
      D.scale.x = 0.864, box(D, 5720156, 0, 0.097, 0, 1.36, 0.196, 1.12), box(D, V, 0, B * 0.5 + 0.086, 0, 1.269, B - 0.103, 1.012);
      let Q = new Shape();
      Q.moveTo(-0.64, 0), Q.lineTo(0.64, 0), Q.lineTo(0, 0.655), Q.closePath(), mesh(D, new ExtrudeGeometry(Q, { depth: 1.021, bevelEnabled: false }), V, 0, B, -0.51);
      for (let J of [-1, 1]) {
        let ne = group(D);
        J < 0 && (ne.rotation.y = PI);
        for (let Re of [-0.6, -0.19, 0.19, 0.6]) box(ne, yt, Re, B * 0.5 + 0.06, 0.519, 0.052, B - 0.05, 0.06);
        for (let Re of [0.217, 0.64, B]) box(ne, yt, 0, Re, 0.533, 1.3, 0.064, 0.067);
        for (let Re of [-1, 1]) A(ne, Re * 0.39, 0.434, 0.529, 0.204, 0.234), A(ne, Re * 0.37, (B + 0.65) / 2, 0.53, 0.229, 0.264), rod(ne, yt, [Re * 0.52, B + 0.014, 0.548], [Re * 0.127, B + 0.43, 0.548], 0.032);
        box(ne, yt, 0, 0.392, 0.533, 0.32, 0.49, 0.07), box(ne, 8405285, 0, 0.388, 0.572, 0.251, 0.437, 0.035), gem(ne, GOLD, 0.075, 0.36, 0.606, 0.026), A(ne, 0, (B + 0.65) / 2, 0.539, 0.186, 0.266, J === 1);
        let Ye = ring(ne, gt, 0, B + 0.269, 0.567, 0.115, 0.033);
        Ye.rotation.x = 0, ve(ne, o, 0, B + 0.269, 0.557, 0.104, 0.104, 0.032);
        let tt = group(D);
        tt.rotation.y = J * PI / 2;
        for (let Re of [-1, 1]) A(tt, Re * 0.245, 0.72, 0.641, 0.22, 0.38);
        let ze = group(D, 0, B + 0.681, 0);
        ze.rotation.z = -J * PI / 4, box(ze, re, J * 0.539, 0, 0, 1.101, 0.078, 1.369);
        for (let Re = 0; Re < 6; Re++) {
          let xe = group(ze, J * (0.093 + Re * 0.18), 0.046, 0);
          xe.rotation.z = J * 0.106;
          for (let Xe = 0; Xe < 6; Xe++) box(xe, Re % 2 ? re : new Color(re).multiplyScalar(0.82).getHex(), 0, 0, (Xe - 2.5) * 0.226, 0.187, 0.041, 0.219);
        }
        for (let Re of [-1, 1]) box(ze, gt, J * 0.55, 0.034, Re * 0.698, 1.14, 0.11, 0.056);
        box(ze, yt, J * 1.088, 0, 0, 0.065, 0.123, 1.432);
      }
      if (rod(D, gt, [0, B + 0.774, -0.735], [0, B + 0.774, 0.735], 0.049), box(D, 7882815, -0.41, B + 0.418, -0.263, 0.179, 0.8, 0.205), box(D, 4599347, -0.41, B + 0.85, -0.263, 0.244, 0.09, 0.259), U % 2 === 0) for (let J = -4; J <= 4; J++) {
        let ne = J % 2 ? 10694690 : $;
        box(D, ne, J * 0.134, 0.632, 0.706, 0.134, 0.037, 0.348).rotation.x = 0.32, box(D, ne, J * 0.134, 0.541, 0.866, 0.132, 0.075, 0.033);
      }
      else for (let J of [-1, 1]) {
        box(D, WOOD, 0.396 * J, 0.283, 0.652, 0.31, 0.095, 0.134);
        for (let ne = 0; ne < 4; ne++) gem(D, 4289343, 0.395 * J + (ne - 1.5) * 0.069, 0.341, 0.652, 0.061), gem(D, ne % 2 ? 16749171 : $, 0.395 * J + (ne - 1.5) * 0.068, 0.388, 0.676, 0.038);
      }
      for (let J of [-1, 1]) {
        let ne = J * 0.203;
        box(D, yt, ne, 0.58, 0.616, 0.039, 0.043, 0.15), cylinder(D, COPPER, ne, 0.522, 0.677, 0.046, 0.054, 0.072, 6), cylinder(D, o, ne, 0.448, 0.677, 0.048, 0.095, 0.043, 6), cylinder(D, DARK, ne, 0.39, 0.677, 0.055, 0.022, 0.038, 6);
      }
      glow(D, 16751926, 0, B * 0.64, 0.793, 1.47);
      for (let J = 0; J < 3; J++) {
        let ne = new Sprite(new SpriteMaterial({ map: glowMap, color: 12305888, depthWrite: false, transparent: true }));
        i.add(ne), t.tick.push((Ye) => {
          let tt = (Ye * 0.28 + J / 3 + U * 0.179) % 1;
          ne.position.set(_ - 0.355 + tt * tt * 0.54 + 0.025 * sin(9 * tt + U), I + B + 0.934 + 1.04 * tt, G - 0.263), ne.material.opacity = 0.29 * sin(PI * tt), ne.scale.setScalar(0.29 + tt * 0.88);
        });
      }
    }
    function pe(_, I, G, U, D, B) {
      let V = group(e, _, I, G);
      cylinder(V, 13544833, 0, U * 0.48, 0, D * 0.89, U * 0.96, D, 12);
      for (let re of [0.07, 0.53, 0.94]) cylinder(V, yt, 0, U * re, 0, D * 1.039, 0.11, D * 1.039, 24), ring(V, GOLD, 0, U * re + 0.055, 0, D * 1.028, 0.018);
      for (let re = 0; re < 8; re++) {
        let Q = group(V);
        Q.rotation.y = re * PI / 4, A(Q, 0, U * 0.746, D * 0.918, D * 0.36, U * 0.239), box(Q, WOOD, 0, U * 0.29, D * 0.972, 0.072, U * 0.392, 0.055);
      }
      box(V, yt, 0, 0.323, D, 0.335, 0.566, 0.076), box(V, WOOD, 0, 0.332, D + 0.042, 0.26, 0.467, 0.039);
      for (let re of [-1, 1]) box(V, GOLD, 0, 0.323 + 0.133 * re, D + 0.067, 0.254, 0.027, 0.024);
      gem(V, GOLD, 0.077, 0.32, D + 0.103, 0.032);
      for (let re of [-1, 1]) {
        let Q = group(V);
        Q.rotation.y = re * 1.17, A(Q, 0, 0.42, D * 0.971, 0.164, 0.241);
      }
      if (B === 1) {
        ve(V, 1792889, 0, U, 0, D * 1.102, D, D * 1.102);
        for (let re = 0; re < 8; re++) {
          let Q = group(V);
          Q.rotation.y = re * PI / 4;
          let J = mesh(Q, new TorusGeometry(D * 1.11, 0.019, 5, 14, PI / 2), GOLD, 0, U, 0);
          J.scale.y = 0.916;
        }
        cylinder(V, COPPER, 0, U + D, 0, 0.061, 0.32, 0.147), gem(V, o, 0, U + D + 0.177, 0, 0.078);
      } else {
        for (let re = 0; re < 5; re++) {
          let Q = D * (1.281 - re * 0.231);
          cylinder(V, re % 2 ? 1594476 : 1459803, 0, U + D * (0.081 + re * 0.294), 0, Q - 0.292 * D, 0.361 * D, Q, 12), ring(V, gt, 0, U + D * (-0.094 + re * 0.294), 0, Q, 0.018);
        }
        cylinder(V, GOLD, 0, U + 1.67 * D, 0, 0.014, 0.61 * D, 0.071), gem(V, o, 0, U + 1.98 * D, 0, 0.08);
      }
    }
    function Te(_, I, G, U) {
      pe(_, I, G, 1.68, 0.67, 0);
      let D = group(i, _, I + 1.402, G + 0.862);
      rod(e, WOOD, [_, I + 1.402, G + 0.49], [_, I + 1.402, G + 0.89], 0.116);
      for (let B = 0; B < 4; B++) {
        let V = group(D);
        V.rotation.z = B * PI / 2, box(V, yt, 0, 0.619, 0, 0.064, 1.242, 0.077), box(V, 16767636, 0.137, 0.805, 0, 0.217, 0.829, 0.036);
        for (let re = 0; re <= 4; re++) box(V, COPPER, 0.135, 0.385 + 0.21 * re, 0.035, 0.28, 0.029, 0.03);
        box(V, WOOD, 0.253, 0.803, 0.024, 0.027, 0.88, 0.03);
      }
      ve(D, gt, 0, 0, 0.06, 0.179, 0.179, 0.13), bake(D), t.tick.push((B) => D.rotation.z = (B + 2 * boeZeit) * U + 0.77 * _);
    }
    for (let _ = 0; _ < 4; _++) {
      let I = [-5.65, 5.65, 5.65, -5.65][_], G = [4.84, 4.84, -4.84, -4.84][_], U = _ * 0.39, D = Math.sign(I);
      dt(I, U, G, _);
      for (let B = 0; B < 25; B++) {
        let V = Math.floor(B / 5), re = B % 5, Q = (V % 2 ? 4 - re : re) - 2;
        de(_ * 25 + B + 1, I + Q * (_ < 2 ? 1 : -1) * 1.43, U, G + (V - 2) * (_ === 1 || _ === 2 ? -1 : 1) * 1.14, 1.38, 1.09);
      }
      Te(I + D * 4.72, U - 0.17, G, 0.44 + _ * 0.053);
      for (let B of [-1, 1]) for (let V = 0; V < 3; V++) je(I + D * (4.03 + rand() * 0.29), U - 0.213, G + B * (1.38 + V * 0.57), 0.65 + rand() * 0.724);
      if (_ > 1) for (let B = -2; B <= 2; B++) {
        let V = I + B * 1.512, re = G - 3.723 + B % 2 * 0.034;
        B === 0 || B === D * 2 ? (pe(V, U - 0.17, re, B === 0 ? 1.97 : 1.39, 0.563, B === 0 ? _ % 2 : 0), B || w(V, U + 1.259, re + 0.547, 0.342)) : Me(V, U - 0.17, re, _ === 3 ? B + 2 : B + 5);
      }
    } await breathe();
    let ie = shine(16764263), De = shine(7733239), me = 1058122;
    function Fe(_, I, G, U, D, B, V) {
      let re = group(_, I, G, U);
      re.rotation.y = D;
      for (let Q of [-1, 1]) rod(re, V, [-B * 0.49, 0, Q * B * 0.68], [B * 0.4, 0, 0], B * 0.209);
    }
    for (let _ = 1; _ < 100; _++) {
      if (_ % 5 === 0) continue;
      let I = t.points[_], G = t.points[_ + 1], U = I.clone().lerp(G, 0.5);
      Fe(e, U.x, U.y - 0.016, U.z, Math.atan2(I.z - G.z, G.x - I.x), 0.137, o);
    } await breathe();
    for (let _ = 5; _ < 100; _ += 5) {
      let I = t.points[_], G = t.points[_ + 1], U = G.clone().sub(I), D = Math.atan2(-U.z, U.x);
      if (_ % 25 === 0) {
        let B = group(e, ...I.toArray());
        B.rotation.y = D;
        let V = U.length(), re = V - 1.28;
        for (let Q = 0; Q < 16; Q++) {
          let J = 0.64 + (Q + 0.5) * re / 16, ne = U.y * J / V;
          box(B, Q % 2 ? 6702125 : 9000502, J, ne - 0.12, 0, re / 16 - 8e-3, 0.16, 0.99);
        }
        for (let Q of [-1, 1]) {
          let J = Q * 0.514;
          for (let ne of [0, 1, 2, 3, 4]) {
            let Ye = 0.64 + re * ne / 4, tt = U.y * Ye / V;
            cylinder(B, GOLD, Ye, tt + 0.051, J, 0.055, 0.47), gem(B, o, Ye, tt + 0.32, J, 0.096), glow(B, 16750130, Ye, tt + 0.32, J, 0.75);
          }
          for (let ne of [0.19, -0.18]) rod(B, ne > 0 ? GOLD : me, [0.64, ne + U.y * 0.64 / V, J], [V - 0.64, ne + U.y * (1 - 0.64 / V), J], ne > 0 ? 0.033 : 0.096);
        }
      } else {
        let B = Math.sign(I.x - t.points[_ - 1].x), V = I.y + 0.078, re = [vec(I.x + 0.564 * B, V, I.z)];
        for (let J = 0; J <= 16; J++) {
          let ne = J * PI / 16;
          re.push(vec(I.x + B * (0.639 + 0.225 * sin(ne)), V, I.z + U.z * (1 - cos(ne)) * 0.5));
        }
        let Q = new CatmullRomCurve3(re);
        mesh(e, new TubeGeometry(Q, 27, 0.077, 8, false), DARK, 0, -0.045, 0), mesh(e, new TubeGeometry(Q, 27, 0.039, 8, false), ie, 0, 0.026, 0), Fe(e, I.x + 0.606 * B, V - 0.019, G.z, B === 1 ? PI : 0, 0.235, DARK), Fe(e, I.x + 0.606 * B, V + 0.036, G.z, B === 1 ? PI : 0, 0.19, ie);
      }
    } await breathe();
    let ct = group(e, 0, 0.43, 0);
    cylinder(ct, me, 0, -0.55, 0, 1.98, 0.96, 1.58, 64);
    for (let _ of [1.95, 1.68, 1.24, 0.75]) ring(ct, GOLD, 0, 0, 0, _, 0.051); await breathe();
    for (let _ = 0; _ < 48; _++) {
      let I = group(ct);
      I.rotation.y = _ * PI / 24, box(I, _ % 4 ? COPPER : ie, 0, 0.024, 1.48, _ % 4 ? 0.036 : 0.085, 0.05, _ % 4 ? 0.16 : 0.33), box(I, GOLD, 0, -0.23, 1.99, 0.148, 0.22, 0.28), _ % 4 === 0 && gem(I, De, 0, 0, 1.811, 0.069);
    } await breathe();
    for (let _ of [0, 1]) {
      let I = group(i, 0, 0.51 + _ * 0.072, 0);
      box(I, GOLD, 0, 0, _ ? 0.6 : 0.44, 0.086, 0.061, _ ? 1.38 : 1.04), bake(I), t.tick.push((G) => I.rotation.y = 2 + _ * 3 + G * (_ ? 0.24 : 0.036));
    } await breathe();
    cylinder(ct, COPPER, 0, 0.24, 0, 0.49, 0.39, 0.69, 32), ring(ct, ie, 0, 0.45, 0, 0.45);
    let R = group(i, 0, 1.67, 0);
    glow(i, 16748602, 0, 1.67, 0, 2.7).material.opacity = 0.42;
    for (let _ = 0; _ < 3; _++) {
      let I = group(R);
      I.rotation.set(_ * 0.94, _ * 1.35, 0.44);
      let G = 0.98 + 0.13 * _;
      ring(I, GOLD, 0, 0, 0, G, 0.019);
      for (let U = 0; U < 0; U++) {
        let D = group(I);
        D.rotation.y = U * PI / 16, box(D, U % 4 ? COPPER : ie, 0, 0, G, 0.02, 0.048, U % 4 ? 0.063 : 0.115);
      }
    } await breathe();
    for (let _ = 0; _ < 12; _++) {
      let I = group(ct);
      I.rotation.y = _ * PI / 6, cylinder(I, COPPER, 0, 0.11, 1.812, 0.049, 0.18, 0.087), gem(I, o, 0, 0.206, 1.812, 0.048);
    } await breathe();
    bake(R), t.tick.push((_) => R.rotation.y = _ * 0.193); await breathe();
    {
      let skin = canvasMap((c, S) => {
        let g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, "#fff0a0"), g.addColorStop(0.45, "#ffc23c"), g.addColorStop(1, "#f58a1f"), c.fillStyle = g, c.fillRect(0, 0, S, S);
        for (let k = 0; k < 26; k++) { let x = k * 97 % S, y = S * (0.12 + 0.76 * (k * 0.618 % 1)), w = 14 + k * 13 % 34; c.lineWidth = 9 + k % 4 * 4, c.lineCap = "round", c.strokeStyle = ["#fff3b055", "#ff9a2c4d", "#ffdd6a66"][k % 3]; for (let d of [-S, 0, S]) c.beginPath(), c.arc(x + d, y, w, k, k + 2.2), c.stroke(); }
      }, 512);
      let ball = mesh(i, new SphereGeometry(0.47, 40, 28), new MeshBasicMaterial({ map: skin }), 0, 1.67, 0), rim = mesh(i, new SphereGeometry(0.505, 40, 28), new MeshBasicMaterial({ color: 11884818, side: 1 }), 0, 1.67, 0);
      let crown = group(i, 0, 1.67, 0), layers = [];
      for (let layer of [0, 1]) {
        let pos = [], col = [], n = 12;
        for (let k = 0; k < n; k++) {
          let a = (k + layer * 0.5) * 2 * PI / n, long = layer ? 0.69 : 0.87, w = layer ? 0.1 : 0.125, p = (r, d) => [sin(a) * r + cos(a) * d, cos(a) * r - sin(a) * d, layer ? -0.02 : 0];
          for (let side of [-1, 1]) { pos.push(...p(0.4, 0), ...p(0.46, side * w), ...p(long, 0)); let c = new Color(layer ? side < 0 ? 16752177 : 14247961 : side < 0 ? 16769422 : 15903025); for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b); }
        }
        let geo = new BufferGeometry(); geo.setAttribute("position", new Float32BufferAttribute(pos, 3)), geo.setAttribute("color", new Float32BufferAttribute(col, 3));
        let g = group(crown); mesh(g, geo, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), 0, 0, 0), layers.push(g);
      }
      t.tick.push((_) => { crown.quaternion.copy(camera.quaternion), layers[0].rotation.z = _ * 0.09, layers[1].rotation.z = -_ * 0.13, layers[1].scale.setScalar(1 + 0.05 * sin(_ * 1.7)), ball.rotation.y = _ * 0.21, ball.rotation.x = 0.35; });
    }
    for (let _ = 0; _ < 3; _++) {
      let I = group(R);
      I.rotation.set(_ * 0.94, _ * 1.35, 0.44);
      let G = group(I), U = group(G, 0, 0, 0.98 + 0.13 * _);
      ve(U, [De, 14243380, 5742549][_], 0, 0, 0, 0.104, 0.104, 0.104), _ === 2 && (ring(U, GOLD, 0, 0, 0, 0.157, 0.018).rotation.z = 0.51), t.tick.push((D) => G.rotation.y = D * (0.96 - _ * 0.213) + _ * 2);
    } await breathe();
    for (let _ of [-1, 1]) {
      m(i, _ * 2.35, -0.32, 0, 0.58), m(i, 0, -0.48, _ * 2.45, 0.71);
      let I = S(_ === 1 ? K : se);
      I.scale.setScalar(0.78), t.tick.push((G) => I.position.set(_ * 10.68, 0.78 + 0.3 * sin(G + _), -0.15));
    } await breathe();
    ut(0.11, 2.62, -10.29, 0.89, H);
    for (let _ of y) _.color.set(5853831); await breathe();
    for (let _ = 0; _ < 4; _++) {
      let I = group(i);
      for (let G = 0; G < 31; G++) {
        let U = (rand() - 0.5) * 24, D = (rand() - 0.5) * 18;
        Math.abs(U) > 2 && Math.abs(D) > 1.65 && Math.abs(U) < 9.36 && Math.abs(D) < 8.05 || gem(I, _ % 2 ? De : ie, U, rand() * 1.48, D, 0.019 + rand() * 0.026);
      }
      bake(I), t.tick.push((G) => I.position.y = 0.17 * sin(G * 0.71 + _));
    } await breathe();
    let v = group(i);
    v.visible = false, t.guide = v;
    for (let _ = 1; _ < 100; _++) {
      let I = t.points[_], G = t.points[_ + 1], U = G.clone().sub(I);
      _ % 5 !== 0 && Fe(v, I.x + U.x * 0.5, I.y + 0.081, I.z, U.x > 0 ? 0 : PI, 0.22, De);
    } await breathe();
    bake(v), t.points[0] = t.points[1].clone().add(vec(0, 0, -1.37)); await breathe();
    let q = [t.points[0].clone()];
    for (let _ = 1; _ <= 100; _++) {
      let I = t.points[_], G = t.points[_ + 1];
      if (q.push(I.clone()), _ === 100) break;
      if (_ % 5 === 0 && _ % 25 !== 0) {
        let U = Math.sign(I.x - t.points[_ - 1].x);
        for (let D = 1; D <= 7; D++) {
          let B = I.clone().lerp(G, 0.5 - 0.5 * cos(D * PI / 8));
          B.x += 0.853 * U * sin(D * PI / 8), q.push(B);
        }
      } else _ % 25 === 0 && q.push(I.clone().lerp(G, 0.22), I.clone().lerp(G, 0.78));
    } await breathe();
    let j = new CatmullRomCurve3(q);
    j.arcLengthDivisions = 3500;
    let le = j.getLength(), te = group(v), Ke = new MeshBasicMaterial({ color: 12582908, transparent: true });
    ring(te, Ke, 0, 0, 0, 0.44, 0.038);
    let Ee = glow(te, 4587518, 0, 0.17, 0, 0.69), Je = Array.from({ length: 10 }, (_, I) => gem(v, De, 0, 0, 0, 0.062 - I * 4e-3));
    t.tick.push((_) => {
      if (!v.visible) return;
      let I = (_ - t.guideStart) * 3.58;
      I > le + 4 && (t.guideStart = _, I = 0);
      let G = Math.min(1, I * 1.8, Math.max(0, (le + 4 - I) * 0.71));
      Ke.opacity = G, Ee.material.opacity = G * 0.71, j.getPointAt(Math.min(1, I / le), te.position), te.position.y += 0.123, Je.forEach((U, D) => {
        let B = I - (D + 1) * 0.116;
        U.visible = B >= 0 && B <= le, U.visible && (j.getPointAt(B / le, U.position), U.position.y += 0.117);
      });
    });
    function Qe(_) {
      let I = group(_, 0, 0, 1.34);
      cylinder(I, 2106434, 0, -0.224, 0, 0.838, 0.346, 0.618, 32), ring(I, GOLD, 0, -0.086, 0, 0.828, 0.047), cylinder(I, 8989511, 0, -0.031, 0, 0.76, 0.048, 0.8, 40), ring(I, ie, 0, 6e-3, 0, 0.669, 0.024);
      for (let D = 0; D < 20; D++) {
        let B = group(I);
        B.rotation.y = PI * D / 10, box(B, GOLD, 0, -0.214, 0.734, 0.069, 0.17, 0.089);
      }
      for (let D of [-1, 1]) {
        rod(I, COPPER, [D * 0.39, -0.23, -0.24], [D * 0.52, -0.712, -0.918], 0.064);
        let B = group(I, D * 0.921, -0.05, -0.28);
        cylinder(B, COPPER, 0, 0.255, 0, 0.034, 1.034), cylinder(B, me, 0, -0.105, 0, 0.106, 0.34, 0.087), gem(B, o, 0, 0.81, 0, 0.083);
        for (let V = 0; V < 7; V++) box(B, V % 2 ? CREAM : 12134706, D * (0.052 + V * 0.092), 0.57 + 0.046 * sin(V), 0.049 * cos(V), 0.096, 0.338 - 0.044 * V, 0.051);
        glow(B, 16757301, 0, 0.806, 0, 0.8);
      }
      trophy(I, 0, 0.015, 0, 0.96), glow(I, 16759353, 0, 0.97, 0, 1.84);
      let G = canvasMap((D, B) => {
        D.fillStyle = "#153352", D.fillRect(0, 0, B, B), D.fillStyle = "#fff0b0", D.textAlign = "center", D.scale(1, 2.52), D.font = "bold 131px Georgia", D.fillText("ZIEL", 256, 149);
      }, 512), U = group(I, 0, 0.083, 0.792);
      U.rotation.x = -0.666, box(U, GOLD, 0, 0, 0, 1.226, 0.414, 0.075), mesh(U, new PlaneGeometry(1.158, 0.346), new MeshBasicMaterial({ map: G }), 0, 0, 0.041);
    }
    function ue(_) {
      let I = _ === 100, G = t.points[_], U = group(e, G.x, G.y, G.z), D = I ? ie : De, B = I ? 10694734 : 1145224;
      if (I) {
        Qe(U);
        return;
      }
      let V = group(U, 0, 0, I ? 1.86 : -0.824);
      if (!I) {
        let Q = group(e, G.x, G.y, G.z);
        box(Q, me, 0, -0.196, 0, 2.573, 0.336, 1.76), box(Q, COPPER, 0, -0.211, 0, 2.6, 0.062, 1.792);
        for (let J = 0; J < 12; J++) box(Q, J % 2 ? 7421744 : 9194033, (J - 5.5) * 0.208, -0.055, 0, 0.202, 0.085, 1.692);
        box(Q, 1205099, 0, -7e-3, 0.014, 2.29, 0.012, 1.45);
        for (let J of [-1, 1]) {
          box(Q, GOLD, J * 1.235, 0.015, 0, 0.058, 0.06, 1.744), box(Q, GOLD, 0, 0.014, J * 0.848, 2.51, 0.053, 0.059), rod(Q, COPPER, [J * 0.82, -0.26, -0.77], [J * 0.82, -0.96, 1.05], 0.076);
          for (let ne of [-1, 1]) cylinder(Q, COPPER, J * 1.198, 0.038, ne * 0.772, 0.093, 0.198), gem(Q, De, J * 1.198, 0.17, ne * 0.772, 0.073);
          for (let ne = 0; ne < 6; ne++) box(Q, ne % 2 ? CREAM : DARK, J * (0.411 + 0.132 * ne), 6e-3, 0.685, 0.129, 0.013, 0.105);
        }
        Fe(Q, 0, 0.042, 0.687, -PI / 2, 0.196, De), t.startPad = mesh(i, new PlaneGeometry(2.57, 1.76), new MeshBasicMaterial({ visible: false }), G.x, 0.01, G.z), t.startPad.rotation.x = -PI / 2;
      }
      for (let Q of [-1, 1]) {
        let J = Q * 0.717;
        cylinder(V, me, J, 0.034, 0, 0.134, 0.37, 0.171), cylinder(V, GOLD, J, 0.739, 0, 0.044, 1.24), cylinder(V, B, J, 0.647, 0, 0.083, 0.891);
        for (let ne of [0.23, 0.83, 1.07, 1.25]) ring(V, GOLD, J, ne, 0, 0.088, 0.021);
        ve(V, D, J, 1.321, 0, 0.085, 0.122, 0.085), glow(V, I ? 16760376 : 5832687, J, 1.32, 0, 0.81);
        for (let ne = 0; ne < 6; ne++) {
          let Ye = group(V, J + Q * (0.093 + ne * 0.086), 1.105 + 0.035 * sin(ne), 0.076 * cos(ne * 0.81));
          box(Ye, B, 0, 0, 0, 0.103, 0.341 - 0.037 * ne, 0.044), box(Ye, GOLD, 0, 0.15 - ne * 0.018, 6e-3, 0.104, 0.026, 0.057);
        }
      }
      box(V, me, 0, 1.115, 0, 1.4, 0.344, 0.157);
      for (let Q of [0.932, 1.299]) box(V, GOLD, 0, Q, 0, 1.474, 0.031, 0.189);
      let re = canvasMap((Q, J) => {
        Q.fillStyle = I ? "#7d2131" : "#074f61", Q.fillRect(0, 0, J, J), Q.fillStyle = I ? "#ffe39a" : "#d7fffe", Q.textAlign = "center", Q.font = "bold 220px Arial", Q.scale(1, 1.66), Q.fillText(I ? "ZIEL" : "START", 256, 228, 460);
      }, 512);
      mesh(V, new PlaneGeometry(1.28, 0.374), new MeshBasicMaterial({ map: re, side: DoubleSide }), 0, 1.116, 0.174).rotation.x = -0.48;
      for (let Q = 0; Q < 12; Q++) for (let J = 0; J < 2; J++) box(V, (Q + J) % 2 ? DARK : CREAM, (Q - 5.5) * 0.117, 1.34 + 0.111 * J, 0, 0.116, 0.11, 0.075);
    }
    ue(0), ue(100), Ve();
    let He = canvasMap((_, I) => {
      _.scale(I / 1600, I / 1600);
      function G(ze, Re, xe, Xe, M, O = 2) {
        _.beginPath(), _.moveTo(ze, Re), _.lineTo(xe, Xe), _.strokeStyle = M, _.lineWidth = O, _.stroke();
      }
      function U(ze, Re, xe, Xe) {
        _.fillStyle = Xe, _.beginPath(), _.arc(ze, Re, xe, 0, 2 * PI), _.fill();
      }
      function D(ze, Re, xe) {
        _.beginPath(), _.arc(80, 80, 80 - ze, 0, 2 * PI), _.fillStyle = xe, _.fill();
      }
      function B(...ze) {
        let Re = _.createLinearGradient(25, 0, 135, 160);
        return ze.forEach((xe, Xe) => Re.addColorStop(Xe / (ze.length - 1), xe)), Re;
      }
      let V = [["#91f7ff", "#20abff", "#1162ef", "#153b95"], ["#cbff84", "#25dd80", "#00a977", "#076045"], ["#ffb25b", "#ff4538", "#e81645", "#932039"], ["#ecaeff", "#c057ff", "#7532ee", "#492091"], ["#fff8a4", "#ffcb22", "#ff8212", "#b24406"], ["#fff7bc", "#ffc13a", "#ff6f14", "#962e14"], ["#b2fffb", "#1ee6e4", "#0381c8", "#123688"], ["#ffac80", "#ff6060", "#c7185e", "#86133f"], ["#ffb7d0", "#fa4381", "#bd1258", "#771240"]];
      function re(ze, Re, xe, Xe, M = 1, O = "#fff", W = "#132659", X = 6) {
        _.save(), _.translate(Re, xe), _.scale(M, 1), _.font = "1000 " + Xe + 'px "Arial Black","Segoe UI",sans-serif', _.textBaseline = "alphabetic", _.textAlign = "left", _.lineJoin = "round";
        let z = _.measureText(ze), oe = (z.actualBoundingBoxLeft - z.actualBoundingBoxRight) * 0.5, ae = (z.actualBoundingBoxAscent - z.actualBoundingBoxDescent) * 0.5;
        _.lineWidth = X, _.strokeStyle = W, _.strokeText(ze, oe, ae + 3), _.strokeText(ze, oe, ae), _.fillStyle = O, _.fillText(ze, oe, ae), _.restore();
      }
      function Q(ze, Re, xe, Xe, M = 4) {
        _.fillStyle = Xe, _.beginPath();
        for (let O = 0; O < 2 * M; O++) {
          let W = O * PI / M, X = O % 2 ? xe * 0.41 : xe;
          _.lineTo(ze + sin(W) * X, Re - cos(W) * X);
        }
        _.closePath(), _.fill();
      }
      function J(ze, Re, xe, Xe, M, O) {
        _.fillStyle = O, _.beginPath(), _.roundRect(ze, Re, xe, Xe, M), _.fill();
      }
      function ne(ze, Re, xe, Xe, M = false) {
        _.save(), _.translate(ze, Re), _.rotate(xe), J(-26, -34, 52, 71, 8, "#251346"), J(-23, -31, 46, 63, 6, M ? "#ffeb69" : "#fffde6"), J(-18, -26, 36, 53, 4, Xe), Q(0, 2, 18, "#381e63", 5), Q(0, 0, 17, "#ffec5a", 5), U(-12, -19, 2, "white"), U(12, 20, 2, "white"), _.restore();
      }
      function Ye(ze, Re = 0) {
        let xe = kindOf(ze), [Xe, M, O, W] = V[Re === 2 ? 1 : xe];
        _.save(), _.translate((ze - 1) % 10 * 160, Math.floor((ze - 1) / 10) * 160), _.clearRect(0, 0, 160, 160), D(1, 0, "#1b183c"), D(4, 0, B("#fffde5", "#fff", "#ffcd70", "#fff5a4")), U(80, 81, 71, W), U(80, 77, 69, B(Xe, M, O));
        let X = _.createLinearGradient(0, 8, 0, 141);
        if (X.addColorStop(0, Xe), X.addColorStop(0.42, M), X.addColorStop(1, O), U(80, 76, 65, X), _.save(), _.beginPath(), _.arc(80, 76, 64, 0, 7), _.clip(), _.fillStyle = "#ffffff2e", _.beginPath(), _.ellipse(70, 24, 76, 35, -0.18, 0, 7), _.fill(), _.restore(), _.lineCap = "round", _.beginPath(), _.arc(80, 77, 59, 3.8, 4.52), _.lineWidth = 5, _.strokeStyle = "#ffffffad", _.stroke(), U(29, 51, 3, "#ffffffda"), xe) {
          Q(126, 44, 9, "#ffffffeb");
          let z = "", oe = 39;
          if (xe === 1) {
            for (let ae of [-1, 1]) G(80 + ae * 20, 64, 80 + ae * 9, 85, "#693629", 4);
            U(80, 52, 33, "#423036"), U(80, 51, 30, "#ff5135");
            for (let ae of [21, 10]) _.beginPath(), _.ellipse(80, 51, ae, 30, 0, 0, 7), _.fillStyle = ae === 21 ? "#fff5b5" : "#ff6637", _.fill();
            if (J(67, 80, 26, 14, 4, "#653221"), J(70, 81, 20, 9, 2, "#ffc450"), z = "+" + (rides[ze] - ze), Re === 1) {
              U(80, 56, 35, "#542442be");
              for (let ae of [-1, 1]) G(63, 56 + ae * 17, 97, 56 - ae * 17, "white", 9);
              z = "STOP", oe = 31;
            }
          } else if (xe === 2) {
            _.save(), _.translate(80, 55), Re === 2 && _.scale(1, -1);
            for (let ae = 0; ae < 5; ae++) {
              let Ae = sin(ae * 1.7) * 7, Se = -24 + ae * 13, Be = 36 - ae * 7;
              for (let et of [3, 0]) _.beginPath(), _.ellipse(Ae, Se + et, Be, 5 - ae * 0.6, -0.13, 0, 7), _.lineWidth = 6, _.strokeStyle = et ? W : "#fffce0", _.stroke();
            }
            _.restore(), z = Re === 2 ? "+" + (liftFrom(ze) - ze) : "−" + (ze - rides[ze]);
          } else if (xe === 3 || xe === 4) xe === 4 && (Q(80, 54, 49, "#fff7b2", 8), Q(80, 54, 41, "#ffe54e", 8)), ne(80, 56, 0.19, xe === 4 ? "#ad4819" : "#7931d7", xe === 4), z = xe === 4 ? "GOLD" : "+1", oe = xe === 4 ? 30 : 41;
          else if (xe === 6) ne(62, 59, -0.3, "#087fc9"), ne(98, 59, 0.26, "#087fc9"), z = "WAHL", oe = 29;
          else if (xe === 7) {
            for (let ae = 0; ae < 3; ae++) {
              let Ae = [93, 110, 85][ae], Se = 38 + ae * 22, Be = ae === 2 ? 1 : -1;
              _.beginPath(), _.moveTo(43 + 7 * ae, Se), _.lineTo(Ae, Se), _.bezierCurveTo(Ae + 21, Se, Ae + 13, Se + 22 * Be, Ae, Se + 14 * Be), _.lineWidth = 8, _.strokeStyle = "#fff9ed", _.stroke();
            }
            z = "−2";
          } else if (xe === 8) ne(80, 56, 0.19, "#b20e49"), z = "−1";
          else {
            for (let ae of [-1, 1]) _.beginPath(), _.arc(80 + ae * 25, 48, 17, 0, 7), _.lineWidth = 7, _.strokeStyle = "#fff7bd", _.stroke();
            J(75, 62, 10, 26, 2, "#fff9ce"), J(57, 82, 46, 9, 3, "#75340c"), _.fillStyle = "#fff9b4", _.beginPath(), _.moveTo(49, 26), _.lineTo(111, 26), _.bezierCurveTo(111, 89, 49, 89, 49, 26), _.fill(), Q(80, 46, 18, "#ff9516", 5), z = "ZIEL", oe = 35;
          }
          J(29, 94, 102, 43, 21, W), re(z, 80, 114, oe, 0.91, "#fffcea", W, 2);
        }
        _.restore();
      }
      for (let ze = 1; ze <= 100; ze++) Ye(ze);
      let tt = {};
      t.updateTiles = () => {
        let ze = false;
        for (let Re of Object.keys(rides)) {
          let xe = +Re, Xe = locked(xe) ? kindOf(xe) === 2 ? 2 : active === 3 ? 0 : 1 : 0;
          Xe !== (tt[xe] || 0) && (tt[xe] = Xe, Ye(xe, Xe), ze = true);
        }
        ze && (He.needsUpdate = true);
      };
    }, 3072), at = [];
    for (let _ = 1; _ <= 100; _++) {
      let I = new PlaneGeometry(N[_], Y[_]), G = I.attributes.uv;
      for (let U = 0; U < 4; U++) G.setXY(U, (G.getX(U) + (_ - 1) % 10) / 10, (G.getY(U) + 9 - Math.floor((_ - 1) / 10)) / 10);
      I.rotateX(-PI / 2), I.translate(...t.points[_].toArray()), at.push(I);
    } await breathe();
    t.board = mesh(i, mergeGeometries(at), new MeshBasicMaterial({ map: He, alphaTest: 0.5 }), 0, 0, 0);
    let nt = 16770731, Ce = 1325131;
    function ft(_, I) {
      let G = group(desk, _, 0, 0);
      box(G, WOOD, 0, -0.165, 0, I, 0.27, 2.38), box(G, COPPER, 0, -0.095, 0, I + 0.047, 0.058, 2.44), box(G, Ce, 0, -0.013, 0, I - 0.149, 0.051, 2.19);
      for (let U of [-1, 1]) {
        box(G, GOLD, 0, 0.032, U * 1.103, I - 0.105, 0.049, 0.043), box(G, GOLD, U * (I / 2 - 0.063), 0.032, 0, 0.039, 0.049, 2.2);
        for (let D of [-1, 1]) cylinder(G, GOLD, U * (I / 2 - 0.09), 0.059, D * 1.084, 0.076, 0.056, 0.084, 8);
        for (let D of [-1, 1]) rod(G, COPPER, [D * (I * 0.32), -0.246, U * 1.09], [D * (I * 0.32), -0.58, U * 1.89], 0.067);
      }
    }
    // up to here it was the islands; the two trays stay for every map
    let isles = group(i), desk = group(i);
    i.children.filter((o) => !o.isLight && o !== isles && o !== desk).forEach((o) => isles.add(o));
    const home = { focus: vec(), points: t.points, board: t.board, startPad: t.startPad, clouds: t.cloudLayer, tick: t.tick, group: isles, desk, tray: { x: 5.36, wx: 1.9, wz: 1.03 }, piles: -5.03, pitch: 0.964, yaw: 0, back: 1, k: 1, turn: 0, far: -11 };
    t.tick = [];
    ft(-5.029, 3.54), ft(5.36, 4.52);
    function k(_, I, G, U) {
      _.scale(I / 256, I / 384);
      let D = U ? ["#c68b38", "#632645"] : G ? ["#445587", "#121b45"] : ["#255976", "#0e1936"], B = _.createRadialGradient(122, 150, 12, 120, 176, 218);
      B.addColorStop(0, D[0]), B.addColorStop(1, D[1]), _.fillStyle = B, _.fillRect(0, 0, 256, 384);
      for (let V of [5, 14]) _.lineWidth = V === 5 ? 5 : 2, _.strokeStyle = "#ffdc90", _.beginPath(), _.roundRect(V, V, 256 - V * 2, 384 - V * 2, V === 5 ? 10 : 29), _.stroke();
      _.textAlign = "center", _.fillStyle = "#ffdc91", _.font = "28px Georgia";
      for (let V of [36, 220]) for (let re of [52, 353]) _.fillText("✦", V, re);
      _.save(), _.translate(128, 162), _.lineWidth = 2, _.strokeStyle = "#ffdd93";
      for (let V of [78, 88]) _.beginPath(), _.arc(0, 0, V, 0, 2 * PI), _.stroke();
      for (let V = 0; V < 32; V++) _.rotate(PI / 16), _.fillRect(0, 78, 2, V % 4 ? 5 : 10);
      _.restore(), _.font = G ? '96px "Segoe UI Emoji",sans-serif' : "129px Georgia", _.fillText(G ? G[0] : "✦", 128, G ? 196 : 208), _.font = "bold 31px Georgia", _.fillStyle = "#fff4d8", _.fillText(G ? G[1] : "AKTION", 128, 302, 215), _.fillStyle = "#ffdb90", _.font = "24px Georgia", _.fillText("☾", 128, 355);
    }
    function Ie(_, I, G, U, D) {
      let B = mesh(_, new PlaneGeometry(I, G), new MeshBasicMaterial({ map: U, transparent: true, alphaTest: 0.4 }), 0, D, 0);
      return B.rotation.x = -PI / 2, B;
    }
    let sheet = (w, h, d) => { let S = new Shape(), x = w / 2, y = h / 2, r = 0.1; S.moveTo(-x + r, -y), S.lineTo(x - r, -y), S.quadraticCurveTo(x, -y, x, -y + r), S.lineTo(x, y - r), S.quadraticCurveTo(x, y, x - r, y), S.lineTo(-x + r, y), S.quadraticCurveTo(-x, y, -x, y - r), S.lineTo(-x, -y + r), S.quadraticCurveTo(-x, -y, -x + r, -y); return new ExtrudeGeometry(S, { depth: d, bevelEnabled: false, curveSegments: 4 }).rotateX(-PI / 2); };
    let white = sheet(1.26, 1.798, 0.026), blue = sheet(1.24, 1.778, 6e-3);
    function paper(parent, y, k) { let g = group(parent, 0.014 * sin(k * 2.3), y, 0.012 * sin(k * 4.1)); g.rotation.y = 0.02 * sin(k * 7.1); mesh(g, white, k % 2 ? 16775154 : 15656914, 0, 0, 0), mesh(g, blue, 1450072, 0, 0.026, 0); return g; }
    let fe = group(i, -5.84, 0, 0);
    fe.rotation.y = 0.071;
    for (let _ = 0; _ < 13; _++) paper(fe, 0.016 + 0.0335 * _, _); await breathe();
    bake(fe); await breathe();
    let rearUrl, rear = document.createElement("canvas"); rear.width = 512, rear.height = 768;
    let rearMap = new CanvasTexture(rear); rearMap.colorSpace = SRGBColorSpace, rearMap.anisotropy = 8;
    t.top = Ie(fe, 1.26, 1.798, rearMap, 0.467);
    // the top card lights up at its edge while a card is waiting to be drawn
    let edgeMap = canvasMap((c, s) => {
      c.scale(s / 2.5, s / 3.04), c.translate(1.25, 1.52), c.lineJoin = "round", c.shadowColor = "#ffc94f";
      for (let [blur, width, color] of [[s * 0.17, 0.16, "#ffc23d"], [s * 0.14, 0.16, "#ffc23d"], [s * 0.09, 0.14, "#ffcf5c"], [s * 0.05, 0.09, "#ffd76a"], [0, 0.075, "#fff2bd"]]) c.shadowBlur = blur, c.lineWidth = width, c.strokeStyle = color, c.beginPath(), c.roundRect(-0.65, -0.919, 1.3, 1.838, 0.09), c.stroke();
    }, 512);
    let edge = mesh(t.top, new PlaneGeometry(2.5, 3.04), new MeshBasicMaterial({ map: edgeMap, transparent: true, depthWrite: false, opacity: 0 }), 0, 0, 0.012), lit = 0, litAt = 0;
    edge.renderOrder = 5, t.wait = false;
    t.setBack = (n) => { window.wkCards.back(rear.getContext("2d", { willReadFrequently: true }), n), rearMap.needsUpdate = true, rear.toBlob((file) => { let old = rearUrl; rearUrl = URL.createObjectURL(file), document.documentElement.style.setProperty("--rueck", "url(" + rearUrl + ")"), old && URL.revokeObjectURL(old); }); };
    t.setBack(1);
    let We = group(i, -4.22, 0, 0);
    We.rotation.y = -0.065;
    let _e = [];
    for (let _ = 0; _ < 12; _++) {
      let I = paper(We, 0.02 + 0.033 * _, _ + 3);
      I.visible = false, _e.push(I);
    } await breathe();
    let ce = canvasMap((_, I) => {
      _.scale(I / 256, I / 384), _.fillStyle = "#192342", _.fillRect(0, 0, 256, 384), _.strokeStyle = "#c39857", _.setLineDash([12, 8]), _.lineWidth = 5, _.strokeRect(7, 7, 242, 370), _.textAlign = "center", _.fillStyle = "#ffd98d", _.textBaseline = "middle", _.font = "bold 46px Georgia", _.fillText("Ablage", 128, 194);
    }, 256), qe = /* @__PURE__ */ new Map();
    t.face = (_) => {
      if (!qe.has(_)) {
        let U = canvasMap(() => {
        }, 768);
        U.anisotropy = 8, U.done = new Promise((ok) => window.wkCards.face(U.image.getContext("2d"), _, () => { U.needsUpdate = true, ok(); })), qe.set(_, U);
      }
      return qe.get(_).done;
    }, t.waste = Ie(We, 1.26, 1.798, ce, 0.04), t.pile = (_, I) => {
      let G = Math.min(I, 12);
      _e.forEach((U, D) => U.visible = D < G), I && t.face(_);
      t.waste.position.y = 0.04 + G * 0.033, t.waste.material.map = I ? qe.get(_) : ce;
    };
    let st = group(i, 5.36, 0.63, 0), own = group(st), Ut = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]], Ct = new RoundedBox(1.13, 1.13, 1.13, 4, 0.145);
    mesh(own, Ct, 16770734, 0, 0, 0);
    let wn = [vec(0, 1, 0), vec(1, 0, 0), vec(0, 0, 1), vec(0, 0, -1), vec(-1, 0, 0), vec(0, -1, 0)];
    wn.forEach((_, I) => {
      let G = group(own);
      G.quaternion.setFromUnitVectors(vec(0, 0, 1), _);
      let U = canvasMap((D, B) => {
        D.fillStyle = "#ffefbe", D.fillRect(0, 0, B, B), D.strokeStyle = "#c08340", D.lineWidth = 7, D.beginPath(), D.roundRect(5, 5, B - 10, B - 10, 32), D.stroke();
        for (let V of Ut[I]) {
          let re = 128 + (V % 3 - 1) * 77, Q = 128 + (Math.floor(V / 3) - 1) * 77;
          D.fillStyle = I ? "#16234c" : "#bd2846", D.beginPath(), D.arc(re, Q, I ? 28 : 51, 0, 2 * PI), D.fill(), I || (D.fillStyle = "#ffdc7f", D.font = "bold 73px Georgia", D.textAlign = "center", D.fillText("✦", 128, 151));
        }
      }, 256);
      mesh(G, new PlaneGeometry(0.84, 0.84), new MeshBasicMaterial({ map: U }), 0, 0, 0.567);
    });
    // the skin of whoever is up; the island's own die shows when there is none
    let skin = Coat && new Coat(renderer, 1.13, 0.145, { scene: i, camera }, false, 1.3); // thrown softly here, so more comes off per blow
    skin && (st.add(skin.group), t.tick.push(() => { let now = performance.now(); skin.set(room.dice?.[players[current]?.id] ?? 0), skin.held = !!grab?.held, skin.tick((now - (skin.at ?? now)) / 1e3), skin.at = now, own.visible = skin.cover < 1, own.scale.setScalar(skin.under); }));
    let Dn = (_) => new Quaternion().setFromUnitVectors(wn[_ - 1], vec(0, 1, 0)).premultiply(new Quaternion().setFromAxisAngle(vec(0, 1, 0), 0.14));
    st.quaternion.copy(Dn(3)), t.die = own.children[0], t.resetDie = () => { st.quaternion.copy(Dn(3)), st.position.set(W0.at.x, 0.634, 0), st.scale.setScalar(1); };
    let free = 0, W0 = window.wkWurf;
    // in the hand: follows the mouse a little late and tumbles with the pull
    t.lift = (g) => {
      let my = ++free, last = performance.now(), old = vec(), axis = vec();
      function hold(now) {
        if (my !== free) return;
        let dt = Math.min(0.05, Math.max(1e-3, (now - last) / 1e3)); last = now;
        if (!g.held) {
          // thrown: it flies on until the result is there
          g.v.multiplyScalar(Math.exp(-dt * 5)), st.position.addScaledVector(g.v, dt), st.position.x = MathUtils.clamp(st.position.x, -15, 15), st.position.z = MathUtils.clamp(st.position.z, t.map.far, 11);
          g.v.lengthSq() > 0.1 && st.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis.set(g.v.z, 0, -g.v.x).normalize(), g.v.length() * dt * 0.42));
          return requestAnimationFrame(hold);
        }
        old.copy(st.position), st.position.lerp(g.goal, 1 - Math.exp(-dt * 17));
        g.v.lerp(old.subVectors(st.position, old).divideScalar(dt), 1 - Math.exp(-dt * 22));
        let sp = Math.hypot(g.v.x, g.v.z);
        sp > 0.3 && st.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis.set(g.v.z, 0, -g.v.x).normalize(), Math.min(sp, 40) * dt * 0.42));
        st.scale.setScalar(st.scale.x + (1.12 - st.scale.x) * (1 - Math.exp(-dt * 12)));
        requestAnimationFrame(hold);
      }
      requestAnimationFrame(hold);
    };
    t.putBack = () => {
      let my = ++free, a = st.position.clone(), q = st.quaternion.clone(), z = st.scale.x, U = performance.now(), B = Dn(3);
      (function back(now) {
        if (my !== free) return;
        let J = 1 - (1 - Math.min(1, Math.max(0, now - U) / 420)) ** 3;
        st.position.set(a.x + (W0.at.x - a.x) * J, a.y + (0.634 - a.y) * J, a.z * (1 - J)), st.quaternion.slerpQuaternions(q, B, J), st.scale.setScalar(z + (1 - z) * J), J < 1 && requestAnimationFrame(back);
      })(U);
    };
    t.toss = async (_) => {
      let fling = t.fling, my = ++free; t.fling = null;
      if (calm) return st.quaternion.copy(Dn(_)), st.position.set(W0.at.x, 0.634, 0), st.scale.setScalar(1), undefined;
      let W = window.wkWurf, a = st.position.clone(), q = st.quaternion.toArray(), z = st.scale.x, start = W.lying([a.x, a.y, a.z], q);
      if (fling) {
        // out of the hand: flies on in the direction of the throw and always comes down in the tray
        let sp = Math.min(34, Math.hypot(fling.x, fling.z)), to = vec(W0.at.x - a.x, 0, -a.z), dir = sp > 1 ? vec(fling.x, 0, fling.z).normalize() : to.lengthSq() > 0.01 ? to.normalize() : vec(1, 0, 0), far = Math.hypot(W0.at.x - a.x, a.z), y = Math.max(0.634, a.y);
        start = () => {
          let r = (n) => (Math.random() * 2 - 1) * n, vy = Math.max(3.2 + far * 0.4 + sp * 0.06, 8.6 - 2.6 * (y - 0.634)) + r(0.5), T = (vy + Math.sqrt(vy * vy + 84 * Math.max(0, y - 0.8))) / 42, s = 8 + sp * 0.28;
          return { p: [a.x, y, a.z], q, v: [(W0.at.x - dir.x * 0.7 + r(0.4) - a.x) / T, vy, (r(0.25) - dir.z * 0.2 - a.z) / T], w: [dir.z * s + r(4), r(3), -dir.x * s + r(4)] };
        };
      }
      let up = wn[_ - 1].toArray(), f = W.throwTo(up, start) ?? W.throwTo(up, W.lying([a.x, a.y, a.z], q));
      if (!f) return st.quaternion.copy(Dn(_)), st.position.set(W0.at.x, 0.634, 0), st.scale.setScalar(1), undefined;
      // the last bit of tilt goes while it settles
      let end = f.way[f.way.length - 1], Q1 = new Quaternion(end[3], end[4], end[5], end[6]), flat = new Quaternion().setFromUnitVectors(wn[_ - 1].clone().applyQuaternion(Q1).normalize(), vec(0, 1, 0)), none = new Quaternion(), qa = new Quaternion(), qb = new Quaternion(), U = performance.now();
      window.wkFall?.(f.hits);
      await new Promise((done) => {
        requestAnimationFrame(function run(now) {
          if (my !== free) return done();
          let s = Math.max(0, now - U) / 1e3, i = Math.min(f.way.length - 1.001, s / W.STEP), n = Math.floor(i), m = i - n, A = f.way[n], B = f.way[n + 1], k = Math.max(0, 1 - (f.time - s) / 0.12), g = Math.min(1, s / 0.3);
          st.position.set(A[0] + (B[0] - A[0]) * m, A[1] + (B[1] - A[1]) * m, A[2] + (B[2] - A[2]) * m), st.quaternion.slerpQuaternions(qa.set(A[3], A[4], A[5], A[6]), qb.set(B[3], B[4], B[5], B[6]), m).premultiply(new Quaternion().slerpQuaternions(none, flat, Math.min(1, k))), st.scale.setScalar(z + (1 - z) * g);
          s < f.time ? requestAnimationFrame(run) : done();
        });
      });
    }, t.tick.push((_) => {
      lit += ((t.wait ? 1 : 0) - lit) * (1 - Math.exp(-Math.min(0.1, _ - litAt) * 9)), litAt = _;
      let beat = calm ? 1 : 0.5 + 0.5 * sin(_ * 4.2);
      edge.visible = lit > 0.01, edge.material.opacity = lit * (0.6 + 0.4 * beat);
      t.top.position.y = 0.467 + Math.max(0, 1 - (_ - (t.bump ?? -20)) * 2) * 0.24 + lit * (0.14 + 0.12 * beat);
    }), t.air = S(13846311), t.air.visible = false, t.air.scale.setScalar(0.66);
    for (let _ of baking(e)) await breathe();
    for (let _ of baking(desk)) await breathe();
    renderer.shadowMap.enabled = false;
    // ---- the maps: same fields, same rules, another scenery. The trays keep their place, so the ship hangs behind them
    /** parts that come and go softly: their own materials, with one opacity. Seen from below `pitch`; `thin`: as weak as this while you play */
    function veiled(parts, pitch, thin = 1) {
      let mats = [], copy = (m) => (mats.push(m = Object.assign(m.clone(), { transparent: true })), m), own = (o) => { o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material); };
      parts.forEach((p) => p.traverse((o) => o.isMesh && own(o)));
      return { parts, mats, pitch, thin, now: 0 };
    }
    async function airship() {
      let hull = group(i), own = { points: [], tick: [], banks: y, cloudLayer: new Scene() }, tiles = [];
      hull.visible = false;
      await window.wkShip({ T: three, K: rules, COLORS, lantern: g, Loader, breathe, baking, bake, group, mesh, box, gem, cylinder, ring, rod, glow, shine, canvasMap, vec, rand, WOOD, COPPER, CREAM, at: tiles, t: own, root: hull });
      let boat = group(i, 2.6, 0, 0);
      boat.visible = false;
      await window.wkTender({ T: three, breathe, baking, bake, group, mesh, box, gem, cylinder, ring, rod, glow, shine, canvasMap, WOOD, COPPER, t: own, root: boat });
      let board = mesh(hull, mergeGeometries(tiles), t.board.material, 0, 0, 0), pad = mesh(hull, new PlaneGeometry(2.8, 3.5), new MeshBasicMaterial({ visible: false }), -21.22, 0.47, -1.21), k = 0.735, turn = 0.34;
      pad.rotation.x = -PI / 2;
      hull.scale.setScalar(k), hull.rotation.y = turn, hull.position.set(-2.3, -1.9, -9.5), hull.updateWorldMatrix(true, true);
      let out = (p) => hull.localToWorld(p.clone());
      return { focus: vec(-4.3, 0, -5.7), points: [out(own.berths[0]), ...own.points.map(out)], berths: own.berths.map(out), board, startPad: pad, clouds: own.cloudLayer, tick: own.tick, group: hull, k, turn, far: -24, desk: boat, tray: { x: 2.6, wx: 3.1, wz: 1.72 }, piles: -3.55, pitch: 0.71, yaw: 0, back: 1.03, high: [veiled([own.rig], 0.84), veiled([own.cables], 0.84, 0.42), veiled([own.patrol], 0.56)], ship: true };
    }
    let ready = { isles: Promise.resolve(home) }, made = [home];
    t.show = (m) => {
      t.map = m, made.forEach((x) => { x.group.visible = x.desk.visible = x === m; });
      Object.assign(window.wkWurf.at, m.tray), fe.position.x = m.piles - 0.81, We.position.x = m.piles + 0.81, t.resetDie();
      Object.assign(t, { points: m.points, board: m.board, startPad: m.startPad, cloudLayer: m.clouds });
      t.air.scale.setScalar(0.66 * m.k);
    };
    // without the ship the game goes on over the islands
    t.load = (ship) => (ship ? (ready.ship ??= airship().then((m) => (made.push(m), m), (e) => (console.error(e), (ready.ship = undefined), home))) : ready.isles);
    t.show(home);
    return t;
  }
  var { rides, CARD, liftFrom } = K;
  // the numbers the board painter knows the fields by
  var KINDS = { free: 0, balloon: 1, storm: 2, card: 3, gold: 4, goal: 5, post: 6, wind: 7, toll: 8 };
  var kindOf = (n) => KINDS[K.fieldAt(n)];
  var esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  var post = (wk, data) => parent.postMessage({ wk, data }, location.origin);

  // ---- the table as it is being shown right now; it runs behind the host while something moves
  var players = [], hand = [], me = -1, current = 0, turnNo = 0, active = null, used = false, locks = {}, over = false;
  var room = {}, shownView = null, match = null, queue = [], busy = false, ask = null, sentTimer = 0, sentCard = -1, says = [], pips = 3;
  var covered = true, boe = 0, boeZeit = 0;
  var locked = (n) => (locks[n] ?? 0) > turnNo;
  var mine = () => current === me;
  var canAct = () => !!shownView && !busy && !sentTimer && !over && !ask && mine();
  var pause = (ms) => new Promise((done) => setTimeout(done, ms));
  world = await buildWorld();
  await breathe();
  function resize() {
    let i = skyPen, e = sky.width = innerWidth, t = sky.height = innerHeight, n = i.createLinearGradient(0, 0, 0, t);
    ["#050d28", "#142356", "#493771", "#583e73", "#101c42"].forEach((s, r) => n.addColorStop(r / 4, s)), i.fillStyle = n, i.fillRect(0, 0, e, t), seed = 391;
    for (let s = 0; s < 62; s++) {
      let r = rand() * e, a = (0.18 + rand() * 0.92) * t, o = (0.09 + rand() * 0.3) * t;
      i.globalAlpha = 0.08 + rand() * 0.1, i.drawImage(world.banks[s % 5].map.image, r - o * 1.1, a - o * 0.46, o * 2.2, o * 0.92);
    }
    i.globalAlpha = 1;
    for (let s = 0; s < 800; s++) {
      let r = rand() * e, a = rand() * t, o = rand();
      i.fillStyle = "rgba(255,244,195," + o * 0.87 + ")", i.beginPath(), i.arc(r, a, o * 1.12, 0, 7), i.fill(), s % 21 === 0 && (i.fillRect(r - 3, a, 6, 0.83), i.fillRect(r, a - 3, 0.83, 6));
    }
    renderer.setPixelRatio(Math.min(2, tabletopScreen.get().quality < 2 ? devicePixelRatio : Math.max(1.25, devicePixelRatio))), renderer.setSize(e, t), camera.aspect = e / t, camera.updateProjectionMatrix();
  }
  onresize = resize;
  /** the other map: the picture fades away, and comes back once the map stands */
  let wanted = false;
  async function useMap(ship) {
    if (ship === wanted) return;
    wanted = ship, canvas.classList.add("weg");
    let [m] = await Promise.all([world.load(ship), pause(covered ? 0 : 260)]);
    if (ship !== wanted) return;
    world.show(m), resize(), cameraHome(), cameraSnap(), placeAll();
    // behind the lobby its shaders and pictures get ready as well
    warm = 0, drawn = false, requestAnimationFrame(() => requestAnimationFrame(() => canvas.classList.remove("weg")));
  }
  resize();
  var focusNow = vec(), focus = vec(), press;
  function cameraHome() {
    zoom = 1, yaw = world.map.yaw, pitch = world.map.pitch, focus.copy(world.map.focus), byHand = false, shot = null;
  }
  // what the player or the game wants is a goal; the picture follows it on a spring, so nothing ever jumps
  var byHand = false, shot = null, sight = { yaw: 0, pitch: 0, zoom: 1, v: [0, 0, 0], f: vec() }, aimed = vec();
  function cameraSnap() {
    sight.yaw = yaw, sight.pitch = pitch, sight.zoom = 0, sight.v = [0, 0, 0], sight.f.set(0, 0, 0), focusNow.copy(focus), zoomNow = zoom, sight.zoom = Math.log(zoom);
  }
  /** critically damped: reaches the goal in about twice `time` seconds without swinging past it. Gives back place and speed */
  function spring(now, goal, v, time, dt) {
    let o = 2 / time, x = o * dt, k = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = now - goal, t = (v + o * d) * dt;
    return [goal + (d + t) * k, (v - o * t) * k];
  }
  /** on the airship the camera leans in to what happens, unless the player looks around */
  function watch(at, close, share) { !calm && !byHand && world.map.high && (shot = { at, close, share, until: Infinity }); }
  function unwatch(s) { shot && (shot.until = clock + s); }
  function cameraRun(dt) {
    if (shot && (byHand || clock > shot.until)) shot = null;
    let time = press && !still ? 0.07 : shot ? 0.5 : byHand ? 0.16 : 0.24, z = zoom;
    aimed.copy(focus), shot && (z = shot.close, aimed.lerp(shot.at(), shot.share));
    [sight.yaw, sight.v[0]] = spring(sight.yaw, yaw, sight.v[0], time, dt), [sight.pitch, sight.v[1]] = spring(sight.pitch, pitch, sight.v[1], time, dt), [sight.zoom, sight.v[2]] = spring(sight.zoom, Math.log(z), sight.v[2], time, dt);
    for (let a of ["x", "y", "z"]) [focusNow[a], sight.f[a]] = spring(focusNow[a], aimed[a], sight.f[a], time, dt);
    zoomNow = Math.exp(sight.zoom);
  }
  /** back to the whole board, and wait until the picture rests: the fields to click are measured on it */
  async function cameraRest() {
    cameraHome();
    for (let t = performance.now(); performance.now() - t < 1100 && (Math.abs(sight.yaw - yaw) + Math.abs(sight.pitch - pitch) + Math.abs(sight.zoom) > 0.004 || focusNow.distanceTo(focus) > 0.03);) await new Promise(requestAnimationFrame);
  }
  var strayed = () => zoom > 1.08 || zoomNow > 1.04 || Math.abs(yaw - world.map.yaw) > 0.25 || pitch < world.map.pitch - 0.28 || focusNow.distanceTo(world.map.focus) > 0.6;
  cameraHome(), cameraSnap();
  function zoomBy(k) {
    byHand = true, zoom = MathUtils.clamp(zoom * k, world.map.high ? 0.9 : 0.78, 3), zoom <= 1 ? focus.copy(world.map.focus) : players[current] && focus.copy(world.points[players[current].pos]);
  }
  canvas.onwheel = (e) => zoomBy(Math.exp(-e.deltaY * 1e-3));
  canvas.ondblclick = () => cameraHome();
  var still = false;
  canvas.onpointerdown = (e) => {
    if (!e.button && mayThrow() && pointed(e)?.object === world.die) return press = [e.clientX, e.clientY, yaw, pitch], still = true, pullDie(e);
    still = false, press = [e.clientX, e.clientY, yaw, pitch], canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!press || still) return;
    Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5 && (byHand = true);
    // the islands turn all the way round; the long ship only so far that its decks stay readable, softer towards the end
    let ship = !!world.map.high, x = press[2] - (e.clientX - press[0]) * (ship ? 3e-3 : 5e-3), home = world.map.yaw;
    yaw = ship ? home + 0.75 * Math.tanh((x - home) / 0.75) : x, pitch = MathUtils.clamp(press[3] + (e.clientY - press[1]) * (ship ? 3e-3 : 5e-3), ship ? 0.5 : 0.42, ship ? 1.25 : 1.54);
  };
  function screenBox(i) {
    i.updateWorldMatrix(true, false), camera.updateMatrixWorld();
    let e = [-1, 1].flatMap((s) => [-1, 1].map((r) => vec(s * i.geometry.parameters.width * 0.5, r * i.geometry.parameters.height * 0.5, 0).applyMatrix4(i.matrixWorld).project(camera))), t = e.map((s) => innerWidth * (1 + s.x) * 0.5), n = e.map((s) => innerHeight * (1 - s.y) * 0.5);
    return { left: Math.min(...t), top: Math.min(...n), width: Math.max(...t) - Math.min(...t), height: Math.max(...n) - Math.min(...n) };
  }
  function fieldName(n) {
    switch (kindOf(n)) {
      case 1: return locked(n) && active !== CARD.tools ? "Ballon gesperrt" : "Ballon +" + (rides[n] - n);
      case 2: return locked(n) ? "Aufwind +" + (liftFrom(n) - n) : "Sturm −" + (n - rides[n]);
      default: return ["Freies Feld", "", "", "Karte ziehen", "Goldkarte", "Ziel", "Karte wählen", "Gegenwind −2", "Karte verlieren"][kindOf(n)];
    }
  }
  function fieldInfo(n) {
    let kind = kindOf(n), to = kind === 1 ? (locked(n) && active !== CARD.tools ? null : rides[n]) : kind === 2 ? (locked(n) ? liftFrom(n) : rides[n]) : null;
    let title = ["Flugfeld", "Heißluftballon", "Wirbelsturm", "Karte ziehen", "Goldkarte", "Zielhafen", "Karte wählen", "Gegenwind", "Luftzoll"][kind];
    let text = ["Hier endet dein Zug ohne weiteren Effekt.", to ? "Der Ballon bringt dich " + (to - n) + " Felder weiter." : "Der Ballon ist gerade gesperrt.", locked(n) ? "Der Wind trägt dich aufwärts." : "Hier stürzt du " + (n - to) + " Felder ab. Ein Fallschirm schützt dich.", "Du ziehst eine Karte.", "Du ziehst eine seltene Goldkarte.", "Wer hier zuerst ankommt, gewinnt.", "Schau dir zwei Karten an und behalte eine davon.", "Dein nächster Wurf bringt zwei Schritte weniger. Mindestens ein Schritt bleibt.", "Gib eine zufällige Handkarte ab. Mit Landekufen passiert dir nichts."][kind];
    let there = players.filter((p) => p.pos === n).map((p) => esc(p.name)), ways = [];
    n > 1 && ways.push(["‹ " + (n - 1), () => fieldInfo(n - 1)]), to && ways.push(["Zum Feld " + to, () => fieldInfo(to)]), n < 100 && ways.push([n + 1 + " ›", () => fieldInfo(n + 1)]);
    openDialog(title, '<div class="detail"><canvas width="256" height="256"></canvas><div><small>' + (world.map.ship ? ["Frachtdeck", "Maschinendeck", "Sternwarte", "Brücke"][Math.ceil(n / 25) - 1] : "Insel " + Math.ceil(n / 25)) + " · Feld " + n + "</small><p>" + text + "</p><em>" + (there.join(" · ") || "Unbesetzt") + "</em></div></div>", ways);
    let map = world.board.material.map.image, s = map.width / 10;
    dialog.querySelector("canvas").getContext("2d").drawImage(map, (n - 1) % 10 * s, Math.floor((n - 1) / 10) * s, s, s, 0, 0, 256, 256);
  }
  // ---- the die can be picked up and thrown: from its tray or out of the balloon
  let grab = null;
  let mayThrow = () => canAct() && !aim && !dialog.open && active !== CARD.sun && active !== CARD.exact;
  function roll() {
    canAct() && !aim && !dialog.open && send({ type: "roll" });
  }
  function overBoard(x, y, out) {
    let e = new Raycaster();
    e.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, camera);
    let o = e.ray.origin, d = e.ray.direction, k = d.y < -0.02 ? (2.3 - o.y) / d.y : 60;
    return out.set(MathUtils.clamp(o.x + d.x * k, -15, 15), 2.3, MathUtils.clamp(o.z + d.z * k, world.map.far, 11));
  }
  function pickUp(i) {
    let g = grab = { id: i.pointerId, goal: overBoard(i.clientX, i.clientY, vec()), v: vec(), held: true };
    world.lift(g), document.documentElement.classList.add("wirft");
    let move = (e) => { e.pointerId === g.id && overBoard(e.clientX, e.clientY, g.goal); };
    let end = (e) => {
      if (e.pointerId !== undefined && e.pointerId !== g.id) return;
      removeEventListener("pointermove", move, true), removeEventListener("pointerup", end, true), removeEventListener("pointercancel", end, true), removeEventListener("blur", end), document.documentElement.classList.remove("wirft");
      g.held = false, grab = null;
      if (e.type !== "pointerup" || !mayThrow()) return world.putBack();
      world.fling = g.v.clone(), roll();
    };
    addEventListener("pointermove", move, true), addEventListener("pointerup", end, true), addEventListener("pointercancel", end, true), addEventListener("blur", end);
  }
  // Space throws it too, and takes a card that waits on the pile
  addEventListener("keydown", (e) => {
    if (e.key !== " " || e.repeat || e.ctrlKey || e.metaKey || e.altKey || dialog.open || document.activeElement?.matches("button:focus-visible, input")) return;
    let act = takeNow ?? (mayThrow() && roll);
    act && !grab && (e.preventDefault(), act());
  });
  // pressing alone is still a click, only a pull takes the die along
  let pullDie = (i, el) => {
    if (i.button || !mayThrow()) return;
    let x = i.clientX, y = i.clientY, stop = () => { removeEventListener("pointermove", go, true), removeEventListener("pointerup", stop, true), removeEventListener("pointercancel", stop, true); };
    let go = (e) => {
      if (e.pointerId !== i.pointerId || Math.hypot(e.clientX - x, e.clientY - y) < 7) return;
      stop(), press = null;
      if (!mayThrow()) return;
      if (el) {
        // letting go above the button is not a second click
        let eat = (c) => { c.stopPropagation(), c.preventDefault(); };
        el.addEventListener("click", eat, true), addEventListener("pointerup", () => setTimeout(() => el.removeEventListener("click", eat, true), 0), { once: true });
      }
      pickUp(e);
    };
    addEventListener("pointermove", go, true), addEventListener("pointerup", stop, true), addEventListener("pointercancel", stop, true);
  };
  function pointed(i) {
    let e = new Raycaster();
    return e.setFromCamera({ x: i.clientX / innerWidth * 2 - 1, y: 1 - i.clientY / innerHeight * 2 }, camera), e.intersectObjects([world.board, world.top, world.waste, world.startPad, world.die], false)[0];
  }
  canvas.addEventListener("pointermove", (e) => {
    if (press || e.pointerType === "touch") return;
    let hit = pointed(e);
    canvas.style.cursor = hit?.object === world.die && mayThrow() ? "grab" : hit ? "pointer" : "";
  });
  canvas.onpointerup = (e) => {
    if (!press) return;
    let click = Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 6;
    press = null;
    if (!click || dialog.open) return;
    let hit = pointed(e), o = hit?.object;
    if (!o) return;
    if (o === world.top) return takeNow ? takeNow() : openDialog("Kartenstapel", "Auf einem Kartenfeld ziehst du von selbst eine Karte. Außerdem bekommst du eine nach je drei eigenen Zügen, auf jeder neuen Höhe und nach einem Sturz über mehr als 15 Felder.<p>Höchstens sechs Karten passen auf die Hand.</p>", [["Verstanden"]]);
    if (ask) return;
    if (o === world.waste) return showWaste();
    if (o === world.die) return roll();
    if (o === world.startPad) return openDialog("Startsteg", "Hier warten alle vor ihrem ersten Wurf. Feld 1 zählt als erster Schritt.<p>Am Start: " + (players.filter((p) => !p.pos).map((p) => esc(p.name)).join(", ") || "niemand") + "</p>", [["Zu Feld 1", () => fieldInfo(1)], ["Zurück"]]);
    if (o === world.board) fieldInfo(1 + Math.floor(hit.faceIndex / 2));
  };
  // the airship's balloon would hide the decks from above: it is there when you look from the side
  function airborne(dt) {
    for (let h of world.map.high ?? []) {
      let to = sight.pitch >= h.pitch || zoomNow >= 1.3 ? 0 : sight.pitch < 0.56 ? 1 : h.thin;
      h.now += MathUtils.clamp(to - h.now, -dt * 4, dt * 4);
      h.parts.forEach((o) => { o.visible = h.now > 0; }), h.mats.forEach((m) => { m.opacity = h.now; });
    }
  }
  var drawn = false, shown = false, warm = 0;
  // the first picture takes longest. In the lobby it is made behind the page, its shaders compiled on the side
  function warming() {
    if (warm > 1 || !covered) return false;
    if (!warm && !parent.document.querySelector("[data-passage]")) warm = 1, Promise.all([renderer.compileAsync(world.cloudLayer, camera), renderer.compileAsync(world.scene, camera)]).catch(() => {}).then(() => {
      // then its shapes and pictures go to the graphics card a few at a time
      let rest = [];
      world.scene.traverseVisible((o) => o.isMesh && !o.children.length && rest.push(o));
      rest.forEach((o) => (o.visible = false));
      requestAnimationFrame(function some() {
        rest.splice(-6).forEach((o) => (o.visible = true));
        if (!covered) rest.splice(0).forEach((o) => (o.visible = true));
        if (!rest.length) return (warm = 2);
        renderer.render(world.scene, camera), requestAnimationFrame(some);
      });
    });
    return true;
  }
  function frame(i) {
    requestAnimationFrame(frame);
    let e = Math.min(0.1, (i - lastFrame) / 1e3);
    lastFrame = i;
    // nothing of the board shows behind the lobby and the winners
    if (covered && drawn) return;
    if (covered && !shown) shown = true, post("ready");
    if (warming()) return;
    clock += e, boeZeit += e * boe * 2.6, gustRun(e);
    cameraRun(e);
    let yaw = sight.yaw, pitch = sight.pitch, n = camera.aspect, s = world.map.back * Math.max(37.2, 61 / n) * (1 + 0.12 * Math.abs(sin(yaw * 2))) / zoomNow;
    camera.position.set(sin(yaw) * cos(pitch) * s, sin(pitch) * s, cos(yaw) * cos(pitch) * s).add(focusNow), camera.lookAt(focusNow), camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (world.map.high ? 0.05 : 0.026), innerWidth, innerHeight);
    for (let r of players) {
      let a = r.mesh.position.x - world.points[r.pos].x, o = r.mesh.userData.rig;
      !o.moving && clock > o.rest && (r.mesh.rotation.y += turnBy(r.mesh, 0, 1) * (1 - Math.exp(-e * 5))), o.pose(clock, e, Math.abs(a) > 0.05 ? Math.sign(a) : 0);
    }
    world.tick.forEach((r) => r(clock)), world.map.tick.forEach((r) => r(clock, e)), airborne(e), renderer.autoClear = false, renderer.clear(), renderer.render(world.cloudLayer, camera), renderer.render(world.scene, camera);
    if (!drawn) drawn = true, shown || post("ready"), post("built");
  }
  var COLORS = K.colors;
  var CARDS = [["🪂", "Fallschirm", "Reaktion auf einen Sturm. Du bleibst auf dem Feld."], ["💨", "Turbinen", "Ziehe nach dem Wurf 4 Felder zusätzlich."], ["🧲", "Magnetkran", "Ziehe einen Gegner 3 Felder zurück. Er löst kein Feld aus."], ["🔧", "Werkzeug", "Für diesen Zug funktionieren alle gesperrten Ballons wieder."], ["⚡", "Gewitter", "Sperre einen Ballon für die nächsten zwei Runden."], ["↶", "Rückwärtsgang", "Ziehe 1 bis 3 Felder zurück, statt zu würfeln. Das Landefeld wirkt sofort."], ["⚙", "Feinregler", "Wähle nach dem Wurf zwischen −1, 0 und +1 Schritt."], ["☠", "Luftpiraten", "Stiehl eine zufällige Karte."], ["🛡", "Dampfschild", "Bis zu deinem nächsten Zug treffen dich keine Karten der Gegner."], ["🌀", "Windwechsel", "Für zwei Runden trägt ein Sturm alle Reisenden um die Fallhöhe nach oben."], ["★", "Sonnenwind", "Wähle deine Schrittzahl von 1 bis 9 statt zu würfeln. Klick einfach auf das Feld."], ["⚓", "Goldanker", "Fliege zum nächsten Feld „Karte ziehen“ und nimm dir eine Karte. Danach würfelst du."], ["🎲", "Doppelwurf", "Würfle zweimal und wähle eines der beiden Ergebnisse."], ["🎯", "Punktlandung", "Wähle statt des Wurfs 1, 2 oder 3 Schritte."], ["🌬️", "Windbremse", "Ein Gegner zieht beim nächsten Wurf zwei Felder weniger. Mindestens ein Schritt bleibt."], ["🪶", "Windschatten", "Wenn jemand vor dir liegt, erhältst du zwei zusätzliche Schritte."], ["✉️", "Posttausch", "Tausche diese Karte gegen eine von zwei zufälligen Aktionskarten."], ["🛠️", "Landekufen", "Schützen in diesem Zug vor Gegenwindfeldern und Kartenverlust. Stürme bleiben gefährlich."], ["🧲", "Goldmagnet", "Ziehe einen Gegner 3 Felder zurück. Das Feld dort wirkt sofort auf ihn."], ["🔁", "Goldtausch", "Tausche den Platz mit einem Gegner, der höchstens 10 Felder entfernt ist."], ["🌪", "Goldwirbel", "Alle Gegner werden 2 Felder zurückgeweht. Kein Feld löst dabei aus."], ["🎲", "Goldpropeller", "Würfle zweimal und ziehe beide Zahlen zusammen."], ["🎈", "Goldballon", "Fliege zum nächsten Ballonfeld vor dir und steig sofort ein, auch wenn der Ballon gesperrt ist. Du würfelst dann nicht mehr."]];
  var dialog = $("#modal");
  var held = null;
  function openDialog(i, e, t, n = false) {
    dialog.open && (dialog.onclose?.(), dialog.onclose = null, dialog.close()), delete dialog.dataset.own, n ? dialog.dataset.must = "1" : delete dialog.dataset.must;
    dialog.className = /^<div class="tarot/.test(e) ? "karte" : "", dialog.back = null, dialog.innerHTML = '<header class="dialogtitle"><small></small><h2>' + i + "</h2></header><section>" + e + '</section><div class="actions"></div>';
    let away = () => dialog.back ? dialog.back() : dialog.close();
    dialog.oncancel = (s) => { (n || dialog.back) && s.preventDefault(), n || away(); };
    // a click next to it closes it
    dialog.onclick = (s) => {
      if (n || s.target.closest("button, .tarot")) return;
      let r = (dialog.classList.contains("karte") ? dialog.querySelector(".actions") : dialog).getBoundingClientRect();
      (s.clientX < r.left || s.clientX > r.right || s.clientY < r.top || s.clientY > r.bottom) && away();
    };
    for (let [s, r] of t) {
      let a = document.createElement("button");
      a.textContent = s, s === "Abwerfen" ? (a.classList.add("drop"), a.insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>')) : s === "Zurück" && (a.classList.add("zurueck"), a.insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 24 24"><path d="M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 11h-3"/></svg>')), a.onclick = () => {
        if (!r) return away();
        let c = dialog.classList.contains("karte") && dialog.querySelector("section > .tarot");
        c && (held = c.getBoundingClientRect(), c.style.visibility = "hidden"), dialog.back = null, dialog.close(), r();
      }, dialog.lastChild.append(a);
    }
    dialog.showModal();
  }
  function cardView(w, hint) {
    dialog.classList.add("karte");
    let c = dialog.querySelector("section > .tarot"), box = dialog.querySelector(".actions"), rest = [...dialog.querySelectorAll("section > p")].slice(0, 1), a = w.firstChild.getBoundingClientRect(), b = c.getBoundingClientRect(), h = document.createElement("h3");
    h.textContent = hint, box.prepend(...hint ? [h] : [], ...rest), dialog.querySelectorAll("section > p").forEach((p) => p.remove()), b = c.getBoundingClientRect();
    let pose = (r) => "translate(" + (r.left + r.width / 2 - b.left - b.width / 2) + "px," + (r.top + r.height / 2 - b.top - b.height / 2) + "px) scale(" + r.width / b.width + ")", ease = "cubic-bezier(.3,.75,.2,1)";
    // a card that cannot be played wins its colours on the way up and loses them on the way back
    let tone = () => ({ filter: w.classList.contains("aus") ? "grayscale(.85) brightness(.56)" : "grayscale(0) brightness(1)" }), full = { filter: "grayscale(0) brightness(1)" };
    c.style.willChange = "transform,filter", w.style.visibility = "hidden", calm || c.animate([{ transform: pose(a), ...tone() }, { transform: "none", ...full }], { duration: 420, easing: ease });
    dialog.onclose = () => { w.style.visibility = ""; };
    dialog.back = () => {
      dialog.back = () => {}, dialog.classList.add("weg"); b = c.getBoundingClientRect();
      if (calm || !w.isConnected) return dialog.close();
      let to = w.firstChild.getBoundingClientRect(), wide = w.firstChild.offsetWidth, tilt = w.style.getPropertyValue("--tilt") || "0deg";
      c.animate([{ transform: "none", ...full }, { transform: pose({ left: to.left + (to.width - wide) / 2, top: to.top, width: wide, height: to.height }) + " rotate(" + tilt + ")", ...tone() }], { duration: 380, easing: "cubic-bezier(.45,0,.2,1)", fill: "forwards" }).finished.then(() => {
        // the hand card takes over in the same place and tone; only then does it react to the mouse again
        handBox.classList.add("ruhe"), w.style.visibility = "", dialog.close(), w.blur();
        requestAnimationFrame(() => requestAnimationFrame(() => handBox.classList.remove("ruhe")));
      });
    };
  }
  function askFor(title, html, options) {
    return new Promise((done) => openDialog(title, html, options.map(([s, r]) => [s, () => done(r)]), true));
  }
  function makePilot(i) {
    let e = group(world.scene), t = COLORS[i], n = 6698024, s = 3153962, r = [16759682, 14850913, 12151362, 16763537, 9982002, 15903611][i], a = e;
    function o(E, L, T, S, N, Y = N, Z = N) {
      let K = mesh(a, new SphereGeometry(1, 16, 10), E, L, T, S);
      return K.scale.set(N, Y, Z), K;
    }
    function l(E, L, T, S, N) {
      let Y = group(E, L, T, S), Z = group(Y, -L, -T, -S);
      return a = Z, N(), bake(Z), Y;
    }
    let c = l(e, 0, 0, 0, () => {
      cylinder(a, DARK, 0, 0.037, 0, 0.368, 0.074, 0.38, 36), cylinder(a, GOLD, 0, 0.086, 0, 0.358, 0.035, 0.374, 36), cylinder(a, t, 0, 0.128, 0, 0.33, 0.06, 0.36, 36), ring(a, GOLD, 0, 0.159, 0, 0.293, 0.012);
      for (let E of [-1, 1]) o(s, E * 0.119, 0.214, 0.049, 0.097, 0.083, 0.15), cylinder(a, n, E * 0.119, 0.299, 0, 0.075, 0.132);
    }), h = group(e, 0, 0.333, 0), u = group(h, 0, -0.333, 0);
    l(u, 0, 0, 0, () => {
      cylinder(a, t, 0, 0.468, 0, 0.166, 0.294, 0.212, 20), cylinder(a, n, 0, 0.388, 0, 0.21, 0.062, 0.214, 20), box(a, GOLD, 0, 0.389, 0.211, 0.086, 0.055, 0.019);
      for (let E = 0; E < 3; E++) o(GOLD, 0, 0.451 + E * 0.057, 0.192 - E * 9e-3, 0.019);
      o(CREAM, 0, 0.62, 0, 0.222, 0.064, 0.209);
    });
    let f = group(u, 0, 0.663, 0), d = group(f, 0, -0.663, 0);
    l(d, 0, 0, 0, () => {
      o(n, 0, 0.862, -0.035, 0.304, 0.286, 0.28), o(r, 0, 0.817, 0.078, 0.246, 0.214, 0.214), o(t, 0, 1.008, -0.019, 0.3, 0.189, 0.282);
      for (let E of [-1, 1]) o(s, E * 0.279, 0.837, 0, 0.062, 0.129, 0.117), o(GOLD, E * 0.31, 0.837, 0, 0.044, 0.086, 0.083);
      for (let E of [-1, 1]) o(DARK, E * 0.092, 0.852, 0.266, 0.021, 0.036, 0.012);
      o(6828840, 0, 0.726, 0.27, 0.046, 0.017, 0.01), i % 3 === 1 && (cylinder(a, DARK, 0, 1.172, 0, 0.208, 0.17, 0.176, 24), cylinder(a, GOLD, 0, 1.145, 0, 0.205, 0.037), cylinder(a, t, 0, 1.255, 0, 0.208, 0.024));
    });
    let g = l(d, 0, 0.86, 0, () => {
      box(a, COPPER, 0, 0.91, 0.269, 0.133, 0.035, 0.037);
      for (let E of [-1, 1]) o(s, E * 0.123, 0.9, 0.242, 0.139, 0.136, 0.075), o(GOLD, E * 0.123, 0.902, 0.273, 0.126, 0.123, 0.064), o(471112, E * 0.123, 0.903, 0.297, 0.102, 0.101, 0.059), o(4703190, E * 0.123, 0.921, 0.318, 0.081, 0.072, 0.036), o(16776166, E * 0.123 - 0.026, 0.955, 0.353, 0.023);
    }), x = [], m = i % 3 === 1 ? 1.352 : 1.277, p;
    if (i % 3 === 2) for (let E of [-1, 1]) x.push(l(d, E * 0.113, 1.069, 0, () => {
      for (let L = 0; L < 3; L++) o(L === 0 ? CREAM : 16774105, E * (0.15 + 0.035 * L), 1.18 - 0.047 * L, 0, 0.053, 0.172 - 0.024 * L, 0.067).rotation.z = -E * (0.43 + 0.32 * L);
      o(GOLD, E * 0.127, 1.086, 0.034, 0.054);
    }));
    else p = l(d, 0, m, 0, () => {
      cylinder(a, COPPER, 0, m - 0.043, 0, 0.021, 0.115);
      let E = i % 3 === 1 ? 0.193 : 0.257;
      for (let L of [-1, 1]) o(t, L * E * 0.54, m, 0, E * 0.54, 0.023, 0.058).rotation.x = 0.25 * L, o(CREAM, L * 0.95 * E, m + 2e-3, 0, E * 0.113, 0.024, 0.035);
      o(GOLD, 0, m + 0.017, 0, 0.051, 0.041, 0.051);
    });
    let w = vec(0, 1, 0), b = [];
    for (let E of [-1, 1]) {
      let se = function(he, H, de) {
        he.position.lerpVectors(H, de, 0.5), he.scale.y = H.distanceTo(de) * 0.5 + 0.039, he.quaternion.setFromUnitVectors(w, $.subVectors(de, H).normalize());
      }, L = vec(0.178 * E, 0.547, 0), T = vec(), S = vec();
      a = u;
      let N = o(t, 0, 0, 0, 0.084, 0.12, 0.085), Y = o(t, 0, 0, 0, 0.073, 0.12, 0.074), Z = l(u, 0, 0, 0, () => {
        o(s, 0, 0, 0, 0.079, 0.086, 0.083), o(n, 0, 7e-3, 0.031, 0.072, 0.076, 0.064), o(s, -0.062 * E, 8e-3, 0.036, 0.039, 0.061, 0.041);
      }), K = cylinder(u, GOLD, 0, 0, 0, 0.077, 0.037, 0.078, 16), $ = vec();
      b.push((he, H, de, ve, Oe) => {
        let lt = Oe ? 0.76 : 1, ut = 0.264, ee = 0.357, ge = 0.058 + ve, Ne = 0.244, be = 0.453, Ve = 7e-3 + ve * 0.5;
        if (he === 0 ? (ut += H * ((0.435 + 0.111 * de) * lt - ut), ee += H * (0.47 + 0.041 * de), ge += H * 0.18, Ne += H * (0.365 * lt - Ne), be += 0.138 * H, Ve += 0.132 * H) : he === 1 ? (ut -= H * 0.073, ee += H * (0.508 + 0.044 * de), ge += H * 0.286 + 0.111 * sin(H * PI), Ne += H * (0.32 * lt - Ne), be += H * 0.207, Ve += H * 0.186) : he === 2 ? (ut += H * (0.097 + 0.012 * de) + 0.052 * sin(H * PI), ee += H * (0.594 + 0.047 * de), ge -= H * 0.127, Ne += H * (0.419 * lt - Ne), be += H * 0.233, Ve -= H * 0.114) : he === 3 ? (ut += H * 0.014, ee += H * 0.638, ge += H * 0.286 + 0.105 * sin(PI * H), Ne += H * 0.121, be += H * 0.151, Ve += H * 0.185) : he === 4 ? (ut += H * (0.175 + 0.032 * de), ee += H * (0.589 + 0.048 * de), ge += H * 0.087, Ne += H * 0.126, be += H * 0.188, Ve += H * 0.066) : he === 5 && (ut += H * (0.33 * lt), ee += H * 0.199, ge += H * 0.07, Ne += H * 0.149 * lt, be += H * 0.07, Ve += H * 0.036), C.dance != null) {
          let dt = C.dance + (E === 1 ? 2 : 0), je = Math.floor(dt) % 8, yt = dt % 1, gt = P((yt - 0.07) / 0.31), pt = (Me) => Me[je] + (Me[(je + 1) % 8] - Me[je]) * gt;
          Ne = 0.438, be = 0.553 + pt([0, 0, 0.07, 0.07, 0, 0, -0.08, -0.08]), Ve = 0.012;
          let A = pt([1, 1, 0, -1, -1, 0, 1, 0]) * PI / 2;
          ut = Ne + 0.193 * cos(A), ee = be + 0.193 * sin(A), ge = 0.066;
        }
        S.set(E * ut, ee, ge), T.set(E * Ne, be, Ve), se(N, L, T), se(Y, T, S), K.quaternion.copy(Y.quaternion), K.position.lerpVectors(T, S, 0.674), Z.position.copy(S), Z.rotation.z = -E * H * (0.26 + 0.37 * de);
      });
    }
    let y = i * 2.399, C = { moving: false, dir: 0, speed: 0, turn: 0, act: i % 3, next: clock + 3.5 + i * 4.1 + Math.random() * 1.25, start: -10, duration: 1.92, side: i % 2 ? 1 : -1 };
    e.userData.rig = C;
    let P = (E) => (E = Math.min(1, Math.max(0, E)), E * E * (3 - 2 * E));
    return C.pose = (E, L, T) => {
      let S = C.moving && !calm;
      S && (C.next = Math.max(C.next, E + 3.1), C.interrupted = true), !S && !calm && !over && E >= C.next && E >= nextGesture && players.every((H) => H.mesh.userData.rig.moving || H.mesh.userData.rig.next >= C.next) && !dialog.open && choice.hidden && (nextGesture = E + 5 + Math.random() * 2.75, C.act = C.start === -10 ? (i + 3) % 6 : (C.act + 1 + Math.floor(Math.random() * 5)) % 6, C.interrupted = false, C.start = E, C.duration = C.act === 5 ? 2.54 : 2.24, C.next = E + C.duration + 10 + Math.random() * 7, C.side = T || (Math.random() < 0.5 ? -1 : 1));
      let N = (E - C.start) / C.duration, Y = calm ? 0 : P(N / 0.29) * P((1 - N) / 0.28), Z = sin((N - 0.29) * PI * (C.act === 2 ? 13 : 9));
      C.speed += ((S ? 1 : 0) - C.speed) * (1 - Math.exp(-L * (S ? 16 : 6.4))), C.turn += ((S ? C.dir : 0) - C.turn) * (1 - Math.exp(-L * 9));
      let K = C.speed, se = calm ? 0 : 1 - K, $ = sin(E * 1.55 + y) * se;
      C.blend = (C.blend ?? 1) + ((C.interrupted ? 0 : 1) - (C.blend ?? 1)) * (1 - Math.exp(-L * 13)), Y *= C.blend, h.position.y = 0.333 + 5e-3 * $, h.rotation.x = 0.14 * K + 0.017 * $, h.rotation.y = 0.56 * C.turn + 0.014 * sin(E * 0.8 + y) * se, h.rotation.z = -0.109 * C.turn - 0.036 * Y * C.side, f.rotation.y = 0.04 * sin(E * 0.64 + y) * se * Y + 0.257 * C.turn + 0.086 * Y * C.side, f.rotation.x = -0.088 - 9e-3 * $ - 0.12 * K + (C.act === 1 ? 0.09 * Y : 0), f.rotation.z = C.side * Y * (C.act === 2 ? 0.162 : C.act === 0 ? 0.12 : 0.025);
      let he = C.act === 1 ? Y * (0.105 + 0.052 * Z) : 0;
      if (g.rotation.x = -he, g.position.z = he * 0.094, p && (p.rotation.y += L * (K < 8e-3 ? 0 : K * 19.7)), x.forEach((H, de) => H.rotation.z = (de ? 1 : -1) * (0.33 * K * sin(E * 17) + $ * 0.039)), C.act === 5 && (h.rotation.z += 0.195 * Y * sin(PI * N * 2), f.rotation.y += 0.23 * Y * sin(PI * N * 2)), C.act === 3 && (f.rotation.y += 0.22 * Y * C.side, f.rotation.x -= 0.113 * Y), C.act === 4 && (h.position.y += Y * 0.034 * (1 + Z)), C.dance != null) {
        let H = C.dance, de = Math.floor(H), ve = P((H - de) * 3.7), Oe = (de % 2 ? 1 : -1) * (1 - 2 * ve);
        h.rotation.y = 0.28 * Oe, f.rotation.y = -0.44 * Oe, f.rotation.z = 0.115 * Oe, h.position.y = 0.333 + 0.042 * sin(PI * ve), h.rotation.z = 0.088 * Oe;
      }
      b.forEach((H, de) => H(C.act, C.act >= 4 || C.side === (de ? 1 : -1) ? Y : 0, Z, (de ? 1 : -1) * K * 0.13 * sin(E * 13), T));
    }, C.pose(clock, 0, 0), e.traverse((E) => E.castShadow = false), e;
  }
  // ---- the winner dances in the basket: a small stage of its own, built once and used again after every match
  var stage = null;
  function dancer(figure) {
    if (!stage) {
      let c = document.createElement("canvas"), r = new WebGLRenderer({ canvas: c, alpha: true, antialias: true }), scene = new Scene(), lens = new OrthographicCamera(-0.92, 0.92, 0.69, -0.69, 0.01, 40);
      lens.position.set(0, 0.84, 4), lens.lookAt(0, 0.72, 0), scene.add(new HemisphereLight(16775935, 9599939, 2.1));
      let sun = new DirectionalLight(16770748, 2.6), back = new DirectionalLight(10087679, 4.2);
      sun.position.set(-4, 7, 5), back.position.set(3, 5, -4), scene.add(sun, back), stage = { c, r, scene, lens, pilots: [] };
    }
    let { c, r, scene, lens, pilots } = stage, p = pilots[figure];
    p || scene.add(p = pilots[figure] = makePilot(figure)), pilots.forEach((x) => { x.visible = x === p; });
    let rig = p.userData.rig, soft = (v) => (v = Math.max(0, Math.min(1, v)), v * v * (3 - 2 * v)), before = 0;
    rig.blend = 1, rig.interrupted = false;
    /** `sec` counts from the first note; after the dance the pilot keeps cheering now and then */
    return { canvas: c, draw(sec) {
      let w = Math.min(1400, Math.round(c.parentNode.clientWidth * 2.32 * Math.min(devicePixelRatio, 2))), h = Math.round(w * 0.75), beat = (sec - 1.14) / 0.4545, on = sec >= 1.14 && sec < 8.38, end = soft((sec - 8.12) / 0.28), n = Math.floor((sec - 14.5) / 5.5);
      (c.width !== w || c.height !== h) && r.setSize(w, h, false);
      rig.dance = on ? beat % 16 : null, rig.next = Infinity, rig.act = 4, rig.side = 1, rig.duration = 5, rig.start = sec < 1.14 ? -0.5 : 8.05;
      n >= 0 && (rig.start = 14.5 + n * 5.5, rig.duration = 3.2, rig.act = [0, 4, 3][n % 3], rig.side = n % 2 ? 1 : -1);
      rig.pose(sec, Math.max(0, Math.min(0.05, sec - before)), 0), before = sec;
      p.rotation.y = sec < 1.14 ? 0 : (1 - end) * 0.37 * sin(beat * PI / 2) + 2 * PI * soft((sec - 6.57) / 0.94);
      p.position.y = on ? 0.045 * Math.abs(sin(PI * beat)) * (1 - end) + 0.13 * sin(PI * soft((sec - 8.16) / 0.47)) : 0.13 * sin(PI * soft((sec - 8.16) / 0.47));
      r.render(scene, lens);
    } };
  }
  function spot(i, e, t, n) {
    let map = world.map, off = (x, y, z) => vec(x, y, z).multiplyScalar(map.k).applyAxisAngle(vec(0, 1, 0), map.turn);
    if (e === 0 && map.berths) return { at: map.berths[players.indexOf(i)].clone(), size: 0.98 * map.k };
    if (e === 0) {
      let h = players.length, u = players.indexOf(i), f = h === 4 ? 2 : Math.min(3, h), d = Math.floor(u / f), g = Math.min(h - f * d, f), x = (u % f - (g - 1) * 0.5) * 0.727, m = h > 3 ? 0.335 - d * 0.663 : 0.037;
      return { at: world.points[0].clone().add(vec(x, 7e-3, m)), size: h > 3 ? 0.73 : 0.83 };
    }
    let s = players.filter((h) => h === i || (h === t ? n : h.pos) === e), r = s.length, a = s.indexOf(i), o = r === 4 ? 2 : Math.min(3, r), l = Math.floor(a / o), c = Math.min(o, r - l * o);
    return { at: world.points[e].clone().add(off((a % o - (c - 1) / 2) * (o === 2 ? 0.69 : 0.48), 2e-3, r > 3 ? (l - 0.5) * 0.51 : 0)), size: map.k * (map.ship ? 1.25 : 1) * (r === 1 ? 0.836 : r === 2 ? 0.758 : r === 3 ? 0.566 : 0.527) };
  }
  function placeAll() {
    players.forEach((p) => {
      let s = spot(p, p.pos);
      p.mesh.position.copy(s.at), p.mesh.scale.setScalar(s.size);
    }), zoom > 1 && players[current] && focus.copy(world.points[players[current].pos]);
  }
  var deck = "deck", choice = $("#reveal"), handBox = $("#hand"), ART = ['<path d="M17 49a33 33 0 0 1 66 0Q72 40 62 49Q50 40 38 49Q28 40 17 49" fill="#fc5952"/><path d="M38 49Q37 27 50 16Q63 27 62 49Q50 40 38 49" fill="#ffefac"/><path d="M17 49L45 80M38 49L48 80M62 49L52 80M83 49L55 80" fill="none"/><rect x="40" y="71" width="20" height="14" rx="4"/>', [0, 120, 240].map((i) => '<path transform="rotate(' + i + ' 50 50)" d="M45 51Q16 14 56 10Q75 8 54 51" fill="#caf7fe"/>').join("") + '<circle cx="50" cy="50" r="13"/>', '<path d="M15 22H37V55A13 13 0 0 0 63 55V22H85V55A35 35 0 0 1 15 55Z" fill="#f3514b"/><path d="M15 22H37V38H15ZM63 22H85V38H63Z" fill="#edf9ff"/>', '<path d="M71 12Q44 8 44 39L14 69Q6 84 26 86L59 54Q89 56 87 27L70 40L58 29Z" fill="#cfe9ff"/><circle cx="23" cy="75" r="4"/>', '<path d="M14 48Q3 32 25 29Q33 5 56 21Q73 13 76 31Q102 39 82 54H20Z" fill="#b3d2ff"/><path d="M48 38H71L53 58H64L32 92L42 64H30Z"/>', '<path d="M8 41L44 10V29Q102 22 83 77Q76 92 44 87V68Q80 66 62 51L44 50V69Z"/>', '<circle cx="50" cy="50" r="35" fill="#f6ad4d"/><circle cx="50" cy="50" r="26" fill="#234260"/><path d="M27 50H73M50 27V73" stroke="#90dced"/><path d="M30 70L42 42L70 30L58 58Z"/><circle cx="50" cy="50" r="5" fill="#e93b50"/>', '<path d="M20 78L79 25M21 25L79 78" stroke="#fff4dd" stroke-width="10"/><path d="M35 69Q2 36 42 21Q85 12 78 55L65 67V81H35Z" fill="#fff5c9"/><circle cx="38" cy="51" r="7" fill="#282644"/><path d="M53 45L70 51L63 61L54 57ZM44 73V81M56 73V81" fill="#282644"/><path d="M20 40Q41 -3 77 30L88 20L83 43L68 36Z" fill="#eb4d58"/>', '<path d="M50 10Q70 24 85 22Q91 74 50 90Q9 74 15 22Q30 24 50 10"/><path d="M50 20L75 30Q75 63 50 79Q25 63 25 30Z" fill="#268bcc"/><path d="M50 30L56 45L69 49L56 54L50 68L44 54L31 49L44 45Z"/>', '<path d="M15 40Q16 13 57 16L55 6L84 26L56 45V35Q36 30 15 40M85 60Q84 87 43 84L45 94L16 74L44 55V65Q64 70 85 60" fill="#8affe9"/>', '<path d="M50 5L61 25L83 17L76 40L96 50L76 60L83 83L60 76L50 96L40 76L17 83L24 60L4 50L24 40L17 17L39 25Z"/><circle cx="50" cy="50" r="21" fill="#ff9944"/><path d="M50 31L55 45L69 50L55 55L50 69L45 55L31 50L45 45Z" fill="white"/>', '<path d="M44 30H56V42H72V52H56V74Q67 70 72 63L64 58L87 52L84 77L78 72Q69 85 50 91Q31 85 22 72L16 77L13 52L36 58L28 63Q33 70 44 74V52H28V42H44Z"/><circle cx="50" cy="22" r="13"/><circle cx="50" cy="22" r="5" fill="#4a3459"/>', [0, 1].map((i) => '<g transform="translate(' + (i ? 40 : 10) + " " + (i ? 40 : 12) + ") rotate(" + (i ? 18 : -12) + ' 25 25)"><rect width="50" height="50" rx="10" fill="#fff4d8"/>' + [[13, 13], [37, 13], [37, 37], [13, 37], [25, 25]].slice(0, i ? 5 : 3).map(([e, t]) => '<circle cx="' + e + '" cy="' + t + '" r="3" fill="#214491"/>').join("") + "</g>").join(""), '<circle cx="45" cy="54" r="35" fill="#f34d57"/><circle cx="45" cy="54" r="24" fill="#ffefbd"/><circle cx="45" cy="54" r="12" fill="#fc5450"/><path d="M45 54L81 18M66 33L66 18L81 5V18H94L81 33Z"/>', '<path d="M9 35H48C70 36 63 5 46 20M13 54H74C99 53 89 21 75 36M22 71H56Q75 72 61 85" fill="none" stroke="#cbf6ff" stroke-width="9"/><circle cx="76" cy="70" r="18" fill="#ff4646"/><path d="M67 70H85" stroke="white" stroke-width="6"/>', '<path d="M24 76Q17 17 85 11L77 39L60 49L72 48Q65 74 24 76" fill="#a2ffe4"/><path d="M12 89L70 27" stroke="#ffe8a6" stroke-width="6"/>', '<rect x="12" y="24" width="76" height="54" rx="6" fill="#fff4c9"/><path d="M14 28L50 58L86 28Z"/><circle cx="50" cy="56" r="11" fill="#e64b51"/>', '<path d="M23 27L43 66M52 27L72 66" stroke="#dbfaff" stroke-width="9"/><path d="M9 48H70Q82 48 88 38Q96 58 76 60H16ZM14 69H75Q87 69 91 61Q97 80 78 81H20Z"/>', '<path d="M50 3V11M28 8L32 15M72 8L68 15" stroke="#fff1a7" stroke-width="5"/><path d="M15 22H37V55A13 13 0 0 0 63 55V22H85V55A35 35 0 0 1 15 55Z" fill="#ffc53d"/><path d="M15 22H37V38H15ZM63 22H85V38H63Z" fill="#fffbe6"/><path d="M50 68L54 76L62 79L54 82L50 90L46 82L38 79L46 76Z" fill="#fff"/>', '<g transform="translate(23 58) scale(1)"><path d="M-13 24Q-14 4 0 4T13 24Z" fill="#e8483c"/><circle cy="-6" r="11" fill="#ffe0b8"/><path d="M-12-7Q-11-20 0-20T12-7Q0-12-12-7Z" fill="#e8483c"/><path d="M-9-6H9" stroke-width="5"/><path d="M-7-6H-3M3-6H7" stroke="#aef1ff" stroke-width="3"/></g><g transform="translate(77 58) scale(1)"><path d="M-13 24Q-14 4 0 4T13 24Z" fill="#3f7fe0"/><circle cy="-6" r="11" fill="#ffe0b8"/><path d="M-12-7Q-11-20 0-20T12-7Q0-12-12-7Z" fill="#3f7fe0"/><path d="M-9-6H9" stroke-width="5"/><path d="M-7-6H-3M3-6H7" stroke="#aef1ff" stroke-width="3"/></g><path d="M22 27Q50 2 74 22L80 13L85 36L62 33L69 27Q50 14 30 33Z"/><path d="M78 91Q50 110 27 95L21 103L16 82L39 85L32 90Q50 98 70 86Z" transform="translate(0 -4)"/>', '<path d="M12 22Q50 4 88 22Q90 33 70 36Q84 39 78 49Q72 55 62 56Q72 60 66 69Q60 75 54 76Q58 84 46 95Q50 82 42 77Q30 74 34 65Q38 59 48 58Q26 57 25 46Q26 38 42 37Q10 34 12 22Z"/><path d="M26 24Q50 33 75 24M35 45Q50 52 68 45M42 67Q50 70 58 66" fill="none" stroke="#fff6d2" stroke-width="4"/><g transform="translate(16 72) scale(0.62)"><path d="M-13 24Q-14 4 0 4T13 24Z" fill="#3f7fe0"/><circle cy="-6" r="11" fill="#ffe0b8"/><path d="M-12-7Q-11-20 0-20T12-7Q0-12-12-7Z" fill="#3f7fe0"/><path d="M-9-6H9" stroke-width="5"/><path d="M-7-6H-3M3-6H7" stroke="#aef1ff" stroke-width="3"/></g><g transform="translate(86 74) scale(0.62)"><path d="M-13 24Q-14 4 0 4T13 24Z" fill="#3fae62"/><circle cy="-6" r="11" fill="#ffe0b8"/><path d="M-12-7Q-11-20 0-20T12-7Q0-12-12-7Z" fill="#3fae62"/><path d="M-9-6H9" stroke-width="5"/><path d="M-7-6H-3M3-6H7" stroke="#aef1ff" stroke-width="3"/></g>', '<path d="M50 50Q20 40 10 14Q34 6 50 50ZM50 50Q80 40 90 14Q66 6 50 50Z" fill="#fff0b0"/><path d="M50 50Q36 78 50 96Q64 78 50 50Z" fill="#fff0b0"/><circle cx="50" cy="48" r="10"/><g transform="rotate(-12 22 72)"><rect x="6" y="56" width="32" height="32" rx="8" fill="#fff8e4"/><g fill="#231d42" stroke="none"><circle cx="15" cy="65" r="3.5"/><circle cx="29" cy="65" r="3.5"/><circle cx="22" cy="72" r="3.5"/><circle cx="15" cy="79" r="3.5"/><circle cx="29" cy="79" r="3.5"/></g></g><g transform="rotate(12 78 72)"><rect x="62" y="56" width="32" height="32" rx="8" fill="#fff8e4"/><g fill="#231d42" stroke="none"><circle cx="71" cy="65" r="3.5"/><circle cx="85" cy="65" r="3.5"/><circle cx="71" cy="79" r="3.5"/><circle cx="85" cy="79" r="3.5"/></g></g>', '<path d="M50 4C24 4 12 22 14 40C16 56 34 62 41 73H59C66 62 84 56 86 40C88 22 76 4 50 4Z"/><path d="M50 4C36 12 33 28 35 42C37 56 44 64 46 73H54C56 64 63 56 65 42C67 28 64 12 50 4Z" fill="#fff0b0"/><path d="M42 74L44 82M58 74L56 82" fill="none"/><rect x="38" y="81" width="24" height="16" rx="4" fill="#c67a35"/><path d="M50.0 25.0L52.9 32.0L60.5 32.6L54.7 37.5L56.5 44.9L50.0 41.0L43.5 44.9L45.3 37.5L39.5 32.6L47.1 32.0Z" fill="#ee5344"/><path d="M88 92V68L80 76M88 68L96 76" fill="none" stroke="#231d42" stroke-width="9"/><path d="M88 92V68L80 76M88 68L96 76" fill="none" stroke="#fff0b0" stroke-width="4"/>'];
  function cardHtml(i) {
    return '<div class="tarot" style="--h:' + [170, 198, 350, 194, 263, 18, 202, 344, 188, 153, 36, 36, 222, 347, 270, 156, 194, 176, 36, 36, 36, 36, 36][i] + '"><svg viewBox="0 0 120 102" aria-hidden="true"><g fill="#fff1a7"><path d="M14 34l2 5 5 2-5 2-2 5-2-5-5-2 5-2zm86-14 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><circle cx="25" cy="17" r="1.6"/><circle cx="109" cy="55" r="2"/></g><g stroke="#ffdb8d" fill="none"><circle cx="60" cy="50" r="43" stroke-dasharray="1 3" stroke-width="3"/><circle cx="60" cy="50" r="40"/></g><path fill="#fef4d4" d="M0 67Q10 55 18 73Q33 66 41 84L68 91Q80 69 95 78Q100 57 120 65V102H0Z"/><path fill="#a3d8fa" d="M0 78Q10 69 20 82T46 88L72 96Q83 81 99 86Q111 71 120 76V102H0Z"/><g transform="translate(21 10) scale(.78)" fill="#ffce55" stroke="#231d42" stroke-width="3.7" stroke-linejoin="round" stroke-linecap="round">' + ART[i] + "</g></svg><b>" + CARDS[i][1] + "</b><span>" + CARDS[i][2] + "</span></div>";
  }
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var soft = (x) => (x = Math.min(1, Math.max(0, x)), x * x * x * (x * (6 * x - 15) + 10));
  function flight(el, from, to, { ms = 900, delay = 0, flip = false, lift = 90, tilt = 0, drop = 0, spin = -6, mid = false } = {}) {
    let w = to.width, h = to.height, dx = from.left + from.width / 2 - to.left - w / 2, dy = from.top + from.height / 2 - to.top - h / 2, sx = from.width / w, sy = from.height / h, frames = [];
    for (let k = 0; k <= 40; k++) {
      let t = k / 40, p = soft(t), arc = sin(PI * p), q = 1 - p, x = sx * q + p + 0.16 * arc * (sx < 1 ? 1 : 0), y = sy * q + p + 0.16 * arc * (sx < 1 ? 1 : 0), ty = dy * q + drop * p - lift * arc - h / 2 * (1 - y);
      frames.push({ transform: "perspective(1400px) translate(" + (dx * q - (mid ? h / 2 * sin(tilt * PI / 180) * p : 0)) + "px," + ty + "px) rotateZ(" + (spin * q * (1 - 0.5 * arc) + tilt * p) + "deg) rotateY(" + (flip ? 180 * (1 - soft((p - 0.12) / 0.62)) : 0) + "deg) scale(" + x + "," + y + ")" });
    }
    el.style.transformOrigin = "50% 100%";
    return el.animate(frames, { duration: calm ? 30 : ms, delay: calm ? 0 : delay, easing: "linear", fill: "both" }).finished;
  }
  // where a card lies and how it is turned; the box around a turned card would be too big
  var lean = (e) => parseFloat(getComputedStyle(e).rotate) || 0;
  function boxOf(e) {
    let r = e.getBoundingClientRect(), w = e.offsetWidth ?? r.width, h = e.offsetHeight ?? r.height;
    return lean(e) ? { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h } : r;
  }
  /** the top card of the pile is really picked up: it lies there face down, comes off towards me, turns over in the room and
      ends in the hand. Every frame is a card in space seen by the camera, so it fits the pile at the start and the hand at the end.
      It is worked out frame by frame: between two matrices of a browser animation the card is torn sideways while it stands on edge. */
  function drawFrom(box, tilt, html, { delay = 0, small = false } = {}) {
    world.top.updateWorldMatrix(true, false), camera.updateMatrixWorld();
    let g = document.createElement("div"), a = world.top.getWorldPosition(vec()), lying = world.top.getWorldQuaternion(new Quaternion()), half = innerHeight * camera.projectionMatrix.elements[5] / 2;
    let far = 1.26 * half / box.width, b = vec(), facing = new Quaternion(), lean = new Quaternion().setFromAxisAngle(vec(0, 0, 1), -tilt * PI / 180), over = new Quaternion(), q = new Quaternion(), tall = 1.26 * box.height / box.width / 2;
    // off the pile first, a hand's breadth towards me, then up to the hand
    let near = vec().setFromMatrixColumn(camera.matrixWorld, 2).setY(0).normalize(), c1 = a.clone().addScaledVector(near, 1.5).add(vec(0, 0.35, 0)), c2 = vec();
    g.className = "aircard heim zug", g.innerHTML = '<div class="back"></div>' + html, Object.assign(g.style, { left: 0, top: 0, width: box.width + "px", height: box.height + "px", transformOrigin: "0 0" }), document.body.append(g);
    let p = vec(), part = (t, from, to) => { let x = Math.min(1, Math.max(0, (t - from) / (to - from))); return x * x * (3 - 2 * x); };
    let show = (t) => {
      // the camera may move meanwhile: the end stays in the hand
      b.set(box.x / innerWidth * 2 - 1, 1 - box.y / innerHeight * 2, 0.5).applyMatrix4(camera.projectionMatrixInverse), b.multiplyScalar(-far / b.z).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(facing).multiply(lean), c2.copy(b).lerp(a, 0.42).y += small ? 3 : 1.6;
      let u = t < 0.5 ? 2 ** 1.4 * t ** 2.4 : 1 - 2 ** 1.4 * (1 - t) ** 2.4, v = 1 - u, h = 0.899 + (tall - 0.899) * u;
      p.set(0, 0, 0).addScaledVector(a, v * v * v).addScaledVector(c1, 3 * v * v * u).addScaledVector(c2, 3 * v * u * u).addScaledVector(b, u * u * u);
      q.slerpQuaternions(lying, facing, part(t, 0.12, 0.95)).multiply(over.setFromAxisAngle(vec(0, 1, 0), small ? PI : PI * (1 - part(t, 0.24, 0.82))));
      let seen = (x, y) => { let s = vec(x * 0.63, y * h, 0).applyQuaternion(q).add(p).project(camera); return [innerWidth * (1 + s.x) / 2, innerHeight * (1 - s.y) / 2]; };
      let four = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => seen(x, y)), ax = four[1][0] - four[0][0], ay = four[1][1] - four[0][1], bx = four[3][0] - four[0][0], by = four[3][1] - four[0][1], up = ax * by - ay * bx > 0;
      // edge-on for a moment it has no area
      if (Math.abs(ax * by - ay * bx) < 60) four = four.map(([x, y], i) => [x + (i === 1 || i === 2 ? 0.8 : -0.8), y]);
      g.style.transform = quadMatrix(box.width, box.height, up ? four : [four[1], four[0], four[3], four[2]]), g.firstChild.style.opacity = up ? 0 : 1;
      if (g.children[1]) g.children[1].style.opacity = up ? 1 : 0;
    };
    setTimeout(() => window.wkSound?.("zieh", small ? 0.6 : undefined), calm ? 0 : delay);
    let wait = calm ? 0 : delay, ms = calm ? 30 : small ? 900 : 1080;
    show(0);
    return new Promise((done) => {
      let from = performance.now() + wait, end = () => { cancelAnimationFrame(id), clearTimeout(late), show(1), done(g); }, late = setTimeout(end, wait + ms + 400), id;
      let step = () => { let t = (performance.now() - from) / ms; if (t >= 1) return end(); t > 0 && show(t), id = requestAnimationFrame(step); };
      id = requestAnimationFrame(step);
    });
  }
  /** somebody else draws: the card goes to their airship at the side */
  function drawAway(k) {
    let to = document.querySelectorAll("#ui .fleet .fly")[k]?.getBoundingClientRect();
    if (!to?.width || calm) return world.bump = clock, window.wkSound?.("zieh", 0.6), pause(550);
    return drawFrom({ x: to.left + to.width / 2, y: to.top + to.height / 2, width: 30, height: 45 }, 0, "", { small: true }).then((g) => { g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).finished.then(() => g.remove()); });
  }
  function dealTo(i, e, t, n = 0) {
    if (i === deck) {
      let r = boxOf(e), pick = e.classList.contains("choice"), tilt = pick ? lean(e) : parseFloat(e.style.getPropertyValue("--tilt")) || 0, drop = pick ? 0 : parseFloat(e.style.getPropertyValue("--drop")) || 0, turn = pick ? 0 : tilt * PI / 180;
      e.style.visibility = "hidden";
      // a card of the hand is fanned around its lower edge
      return drawFrom({ x: r.left + r.width / 2 + r.height / 2 * sin(turn), y: r.top + r.height / 2 + drop + r.height / 2 * (1 - cos(turn)), width: r.width, height: r.height }, tilt, e.querySelector(".tarot").outerHTML, { delay: n }).then((g) => { e.style.visibility = "", g.remove(), window.wkSound?.("hand"); });
    }
    let s = boxOf(i), r = boxOf(e), l = document.createElement("div"), pick = e.classList.contains("choice");
    l.className = pick ? "aircard wahl" : "aircard", l.innerHTML = '<div class="back"></div>' + e.querySelector(".tarot").outerHTML, Object.assign(l.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" }), document.body.append(l), e.style.visibility = "hidden";
    return flight(l, s, r, { ms: 780, delay: n, spin: lean(i), mid: pick, tilt: pick ? lean(e) : parseFloat(e.style.getPropertyValue("--tilt")) || 0, drop: parseFloat(e.style.getPropertyValue("--drop")) || 0 }).then(() => {
      e.style.visibility = "", l.remove(), window.wkSound?.("hand");
    });
  }
  var left = null;
  function drawHand() {
    let key = over ? "" : hand.join("-");
    if (handBox.dataset.key === key) return;
    let was = [...handBox.children].map((w) => ({ card: +w.dataset.card, box: w.getBoundingClientRect(), tilt: w.style.getPropertyValue("--tilt"), drop: w.style.getPropertyValue("--drop") }));
    handBox.dataset.key = key, handBox.replaceChildren(), over || hand.forEach((card, n) => {
      let w = document.createElement("button"), r = n - (hand.length - 1) / 2;
      w.className = "wing", w.dataset.card = card, w.innerHTML = cardHtml(card), w.style.setProperty("--tilt", r * 5 + "deg"), w.style.setProperty("--drop", Math.abs(r) * 5 + "px");
      let look = () => ask || dialog.open || (openDialog(CARDS[card][1], cardHtml(card), [["Zurück"]]), cardView(w, "Du bist gerade nicht dran"));
      w.onclick = () => canAct() ? ownCard(n) : mine() || look(), w.oncontextmenu = (e) => { e.preventDefault(), mine() || look(); }, handBox.append(w);
    });
    // the cards that stay slide to their new place
    let before = was.slice();
    [...handBox.children].forEach((w) => {
      let k = before.findIndex((o) => o.card === +w.dataset.card);
      if (k < 0) return;
      let o = before.splice(k, 1)[0], dx = o.box.left - w.getBoundingClientRect().left;
      if (calm || Math.abs(dx) < 1) return;
      let opt = { duration: 460, easing: "cubic-bezier(.3,.7,.2,1)" };
      w.animate([{ transform: "translateX(" + dx + "px)" }, { transform: "none" }], opt), w.firstChild.animate([{ transform: "translateY(" + o.drop + ") rotate(" + o.tilt + ")" }, { transform: "translateY(" + w.style.getPropertyValue("--drop") + ") rotate(" + w.style.getPropertyValue("--tilt") + ")" }], opt);
    });
    if (before.length === 1) left = before[0];
  }
  var takeNow = null, takeButton = $("#take");
  takeButton.onclick = () => takeNow?.();
  world.tick.push(() => {
    if (!takeNow) return;
    let i = screenBox(world.top);
    for (let k of ["left", "top", "width", "height"]) takeButton.style[k] = i[k] + "px";
  });
  // ---- the played cards: only the newest one can be looked at, it lifts off the pile and goes back onto it
  var waste = [], notice = $("#notice");
  var airship = (color) => '<svg viewBox="0 0 60 84"><path d="M30 2C12 2 3 15 3 28C3 42 17 51 22 60H38C43 51 57 42 57 28C57 15 48 2 30 2Z" fill="' + color + '" stroke="#1b0c04" stroke-width="4"/><path d="M20 68L23 81H37L40 68Z" fill="#e0a258" stroke="#1b0c04" stroke-width="4"/></svg>';
  function showWaste() {
    if (!waste.length) return openDialog("Ablage", "Hier siehst du die zuletzt gespielte Karte.", [["Zurück"]]);
    let i = waste.at(-1), hit = i.target === undefined ? "" : "gegen " + (i.target === me ? "dich" : esc(players[i.target].name));
    openDialog("Ablage", cardHtml(i.card), [["Zurück"]]);
    let c = dialog.querySelector("section > .tarot"), text = [hit, i.what].filter(Boolean).map((x) => "<span>" + x + "</span>").join("");
    dialog.querySelector(".actions").insertAdjacentHTML("afterbegin", "<h3>Zuletzt " + (i.as === "play" ? "gespielt" : i.as === "chute" ? "geöffnet" : i.as === "toll" ? "verloren" : "abgeworfen") + '</h3><div class="von">' + airship(players[i.p].color) + "<div><b>" + esc(nameOf(i.p)) + "</b>" + text + "</div></div>");
    window.wkSound?.("zieh");
    if (calm) return;
    let lie = () => { let h = c.getBoundingClientRect(); return { h, there: [[0, 0], [h.width, 0], [h.width, h.height], [0, h.height]], pile: wasteQuad(waste.length).map(([x, y]) => [x - h.left, y - h.top]) }; };
    let { h, there, pile } = lie();
    c.style.transformOrigin = "0 0", world.waste.visible = false, dialog.onclose = () => { world.waste.visible = true; };
    c.animate(quadFrames(h, pile, there, 30), { duration: 560, easing: "linear" });
    dialog.back = () => {
      dialog.back = () => {}, dialog.classList.add("weg");
      let { h, there, pile } = lie();
      c.animate(quadFrames(h, there, pile, 30), { duration: 420, easing: "linear", fill: "forwards" }).finished.then(() => { window.wkSound?.("leg"), world.waste.visible = true, c.style.visibility = "hidden", dialog.close(); });
    };
  }
  var nameOf = (p) => p === me ? "Du" : players[p].name;
  function toWaste(e, what) {
    waste.push({ card: e.card, p: e.p, as: e.as, target: e.target, what }), world.pile(e.card, waste.length);
  }
  /** what a played card did, in a few words */
  function doing(e) {
    if (e.as !== "play") return { discard: "Abgeworfen", chute: "Sturm abgewehrt", toll: "Durch Luftzoll verloren" }[e.as];
    switch (e.card) {
      case CARD.crane: case CARD.magnet: return "3 Felder zurück";
      case CARD.trade: return "Plätze getauscht";
      case CARD.whirl: return "Alle Gegner 2 Felder zurück";
      case CARD.pirates: return "Eine Karte gestohlen";
      case CARD.brake: return "Nächster Wurf −2";
      case CARD.reverse: return e.steps + (e.steps === 1 ? " Feld zurück" : " Felder zurück");
      default: return e.field ? "Feld " + e.field : "";
    }
  }
  async function showCard(e) {
    let own = e.p === me, target = e.target, hit = target === me, what = doing(e), title = esc(nameOf(e.p)) + (target === undefined ? "" : " → " + (hit ? "dich" : esc(players[target].name)));
    let toll = e.as === "toll";
    world.face(e.card);
    if (toll) title = own ? "Du verlierst eine Karte" : esc(players[e.p].name) + " verliert eine Karte";
    notice.className = toll ? "attack zoll" : hit ? "attack" : "", notice.innerHTML = "<small>" + (toll ? "Luftzoll" : hit ? "Gegen dich gespielt" : target !== undefined ? "Angriff" : e.as !== "play" ? "Ablage" : own ? "Deine Karte" : "Spielt eine Karte") + "</small><b>" + title + "</b>" + cardHtml(e.card) + (toll ? '<em class="stempel">Verloren</em>' : what ? "<strong>" + what + "</strong>" : ""), notice.hidden = false;
    let c = notice.querySelector(".tarot"), h = c.getBoundingClientRect(), from = own && held ? held : own && left?.card === e.card ? left.box : document.querySelectorAll(".fly")[e.p]?.querySelector("svg").getBoundingClientRect();
    held = left = null, window.wkSound?.("spiel");
    if (!calm) {
      notice.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: from ? 720 : 260, easing: "ease-out" });
      if (from) {
        let g = document.createElement("div");
        c.style.visibility = "hidden", g.className = "aircard", g.innerHTML = cardHtml(e.card), Object.assign(g.style, { left: h.left + "px", top: h.top + "px", width: h.width + "px", height: h.height + "px" }), document.body.append(g), await flight(g, from, h, { ms: 720, lift: 30, spin: own ? 0 : -10 }), c.style.visibility = "", g.remove();
      }
    }
    if (toll) {
      // the stamp comes down and the sign shakes
      let em = notice.querySelector("em");
      window.wkSound?.("plumps"), em.style.opacity = 1;
      calm || (em.animate([{ opacity: 0, scale: 2.2 }, { opacity: 1, scale: 1 }], { duration: 190, easing: "cubic-bezier(.5,0,.9,.6)" }), notice.animate([0, -9, 8, -5, 3, 0].map((x) => ({ translate: x + "px 0" })), { duration: 380, delay: 170 }));
      await pause(1700), calm || await em.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).finished;
    } else await pause(hit ? 2000 : target !== undefined ? 1700 : e.as !== "play" ? 1200 : 1500);
    if (calm) return notice.hidden = true, toWaste(e, what);
    // it lies down exactly where and how the top card of the pile will lie, seen from the camera
    let g = document.createElement("div"), start = [[h.left, h.top], [h.right, h.top], [h.right, h.bottom], [h.left, h.bottom]], end = wasteQuad(waste.length + 1);
    g.className = "aircard", g.innerHTML = c.outerHTML, Object.assign(g.style, { left: 0, top: 0, width: h.width + "px", height: h.height + "px", transformOrigin: "0 0" });
    document.body.append(g), c.style.visibility = "hidden", notice.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: "ease-out", fill: "forwards" }).finished.then((v) => { notice.hidden = true, v.cancel(); });
    await Promise.all([g.animate(quadFrames(h, start, end, 50), { duration: 820, easing: "linear", fill: "forwards" }).finished, world.face(e.card)]), toWaste(e, what), window.wkSound?.("leg"), await pause(60), await g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: "ease-in-out", fill: "forwards" }).finished, g.remove();
  }
  /** a card on its way from four corners to four others, in a small arc */
  function quadFrames(h, from, to, lift) {
    return Array.from({ length: 61 }, (_, k) => {
      let p = soft(k / 60), arc = sin(PI * p), at = from.map(([x, y], i) => [x + (to[i][0] - x) * p, y + (to[i][1] - y) * p]), x = at.reduce((n, q) => n + q[0], 0) / 4, y = at.reduce((n, q) => n + q[1], 0) / 4, co = cos(arc * 0.09), si = sin(arc * 0.09);
      return { transform: quadMatrix(h.width, h.height, at.map(([u, v]) => [x + (u - x) * co - (v - y) * si, y + (u - x) * si + (v - y) * co - lift * arc])) };
    });
  }
  /** the corners on the screen of the top card when `n` cards lie on the pile */
  function wasteQuad(n) {
    return quadOf(world.waste, 0.04 + Math.min(n, 12) * 0.033);
  }
  /** the corners on the screen of a card of the table, lying at this height */
  function quadOf(m, high) {
    let y = m.position.y;
    m.position.y = high, m.updateWorldMatrix(true, false), camera.updateMatrixWorld();
    let q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => { let v = vec(a * 0.63, b * 0.899, 0).applyMatrix4(m.matrixWorld).project(camera); return [innerWidth * (1 + v.x) / 2, innerHeight * (1 - v.y) / 2]; });
    return m.position.y = y, m.updateWorldMatrix(true, false), q;
  }
  /** the transform that lays a w × h box onto four corners */
  function quadMatrix(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
    let sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, ax = x1 - x2, bx = x3 - x2, ay = y1 - y2, by = y3 - y2, d = ax * by - bx * ay, g = (sx * by - bx * sy) / d, k = (ax * sy - sx * ay) / d;
    return "matrix3d(" + [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map((n) => n.toFixed(9)).join() + ")";
  }
  function turnBy(i, e, t) {
    let n = i.rotation.y, s = Math.atan2(e, t);
    return Math.atan2(sin(s - n), cos(s - n));
  }
  var nextGesture = 0;
  function refresh() {
    world.updateTiles(), drawHand(), dimHand(), window.wkUi?.();
  }

  var usable = (card) => !used && K.choices({ current, locks, turn: turnNo, players }, card).length > 0;
  /** while it is my turn, the cards I cannot play now are grey */
  function dimHand() {
    [...handBox.children].forEach((w) => w.classList.toggle("aus", mine() && !over && !usable(+w.dataset.card)));
  }

  // ---- what I do goes to the host; its answer is what the table then shows
  function send(a) {
    if (sentTimer || !shownView) return;
    clearTimeout(sentTimer);
    // no answer: the move did not count, so everything goes back to where it was
    sentTimer = setTimeout(() => { sentTimer = 0, sentCard = -1, world.fling = null, world.putBack(), hand = [...shownView.hand], closeAsk(), refresh(), askNow(); }, 5000);
    post("action", { seq: shownView.seq, ...a }), refresh();
  }
  function useCard(n, a) {
    if (!canAct()) return;
    sentCard = hand[n], send({ ...a, card: n }), hand.splice(n, 1), drawHand();
  }
  function ownCard(n) {
    let card = hand[n], html = cardHtml(card), ways = used ? [] : K.choices({ current, locks, turn: turnNo, players }, card), buttons = [];
    let kind = ways[0] && Object.keys(ways[0])[0], onBoard = ways.length > 0 && [CARD.crane, CARD.magnet, CARD.trade, CARD.reverse, CARD.thunder, CARD.shift].includes(card);
    dropAim();
    if (onBoard) buttons.push(["Spielen", () => takeAim(n, ways)]);
    else for (let w of ways) buttons.push([w === null ? "Spielen" : "p" + w.target, () => useCard(n, { type: "play", ...w })]);
    if (used) html += "<p>Du hast schon eine Karte gespielt.</p>";
    else if (!ways.length && card !== CARD.chute) html += card === CARD.slipstream ? "<p>Du liegst schon vorn.</p>" : "<p>Gerade gibt es dafür kein Ziel.</p>";
    if (!used && card !== CARD.chute) buttons.push(["Abwerfen", () => useCard(n, { type: "discard" })]);
    openDialog(CARDS[card][1], html, [...buttons, ["Zurück"]]);
    cardView(handBox.children[n], used ? "Schon gespielt" : card === CARD.chute ? "Öffnet sich im Sturm" : !ways.length ? "Gerade nicht spielbar" : onBoard ? kind === "field" ? card === CARD.thunder ? "Danach wählst du den Ballon" : "Danach wählst du den Sturm" : kind === "steps" ? "Danach wählst du das Feld" : "Danach wählst du den Gegner" : kind === "target" ? "Wen willst du treffen?" : "");
    dialog.dataset.own = "1";
    for (let b of dialog.querySelectorAll(".actions button")) {
      let t = b.textContent;
      if (t === "Zurück" || t === "Abwerfen") b.classList.add("minor");
      else if (t === "Spielen") b.className = "los", b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>Karte spielen';
      else if (kind === "target") { let p = players[+t.slice(1)]; b.className = "target", b.innerHTML = airship(p.color) + "<b>" + esc(p.name) + "</b><i>" + (p.pos ? "Feld " + p.pos : "Start") + "</i>"; }
    }
  }
  // ---- a decision that is open: draw, pick one of two, choose the steps, open the parachute
  var picked = null;
  async function askNow() {
    let a = shownView?.ask;
    if (!a || ask || busy || over) return;
    ask = a, refresh();
    if (a.kind === "draw") {
      if (strayed() && (await cameraRest(), ask !== a)) return;
      if (a.why !== "post") {
        // a single card comes by itself; the pile only lights up when it waits for a click
        says = [a.why === "gold" ? "Du ziehst eine Goldkarte." : "Du ziehst eine Karte."], window.wkUi?.(), await pause(350);
        if (ask === a) closeAsk(), send({ type: "take" });
        return;
      }
      world.wait = true, takeButton.textContent = "Zwei Karten ziehen", takeButton.hidden = false;
      says = ["Klick auf den Stapel: Du bekommst zwei Karten und behältst eine."], takeNow = () => { closeAsk(), send({ type: "take" }); }, window.wkUi?.();
    } else if (a.kind === "pick") {
      choice.classList.remove("weg"), choice.innerHTML = '<div class="schild"><i></i><i></i><h2>Wähle eine Karte</h2></div><div class="options"></div>';
      let two = a.cards.map((c) => { let b = document.createElement("button"); return b.className = "choice", b.disabled = true, b.innerHTML = cardHtml(c), choice.lastChild.append(b), b; });
      choice.hidden = false, $("#table").inert = true, await Promise.all(two.map((b, k) => dealTo(deck, b, 590, 160 + k * 190)));
      if (ask !== a) return;
      two.forEach((b, i) => { b.disabled = false, b.onclick = () => {
        two.forEach((o) => o.disabled = true), window.wkSound?.("spiel"), ask = null, picked = { el: b, away: two.filter((o) => o !== b).map(putAway) }, send({ type: "pick", i });
      }; });
    } else if (a.kind === "steps") {
      if (strayed() && (await cameraRest(), ask !== a)) return;
      says = [a.dice.length > 1 ? "Gewürfelt: " + a.dice.join(" und ") + ". Klick auf dein Feld." : "Klick auf das Feld, auf das du willst."], window.wkUi?.();
      markFields(a);
    } else {
      let open = await askFor("Wirbelsturm", "Du stürzt von " + a.from + " auf " + a.to + ".", [["Fallschirm öffnen", true], ["Stürzen", false]]);
      if (ask !== a) return;
      ask = null, send({ type: "chute", open }), open && (sentCard = CARD.chute, hand.splice(hand.indexOf(CARD.chute), 1), drawHand());
    }
  }
  // the fields I can go to light up on the board, a click on one of them goes there
  var goals = document.createElement("div");
  goals.id = "ziele", $("#table").append(goals), goals.onwheel = (e) => zoomBy(Math.exp(-e.deltaY * 1e-3));
  function markFields(a) {
    let pos = players[me].pos, ways = new Map();
    for (let r of a.options) { let f = Math.min(100, pos + K.stepsFor(active, players[me].wind, r)); ways.has(f) || ways.set(f, r); }
    lightUp([...ways].map(([f, r]) => ({ f, tag: f - pos, go: (b) => { if (ask !== a) return; ask = null, pips = Math.min(6, Math.max(1, r)), clearFields(b), send({ type: "steps", n: r }); } })));
  }
  /** how a field treats whoever lands on it: 1 well, -1 badly */
  function mood(f) {
    let kind = f ? kindOf(f) : 0;
    return kind === 1 && !(locked(f) && active !== CARD.tools) || kind === 2 && locked(f) || kind === 5 ? 1 : kind === 2 || kind === 7 || kind === 8 ? -1 : 0;
  }
  /** rings on the board: `f` the field, `tag` on its bubble, `end` where a ride goes on to, `foe` whom it is about */
  function lightUp(list) {
    goals.replaceChildren(...list.map(({ f, tag, go, foe, quiet, note, glad }, i) => {
      let b = document.createElement("button"), good = note ? +!!glad : quiet ? 0 : mood(f) * (foe ? -1 : 1), same = list.filter((o) => o.f === f), text = note ? "Feld " + f + " · " + note : quiet ? "Feld " + f + " · ohne Wirkung" : f ? "Feld " + f + " · " + fieldName(f) : "Stehen bleiben";
      b.className = (good < 0 ? "schlecht" : good > 0 ? "gut" : "") + (foe ? " foe" : ""), b.style.setProperty("--i", i), b.field = f, b.style.setProperty("--up", foe ? same.findIndex((o) => o.foe === foe) : 0);
      b.innerHTML = "<b>" + (foe ? '<i style="background:' + foe.color + '"></i>' : "") + tag + "</b><span>" + text + "</span>", foe && b.setAttribute("aria-label", foe.name + ": " + text);
      b.onclick = () => go(b);
      return b;
    })), goals.className = "";
    placeFields();
  }
  // ---- a card from my hand that wants a field on the board; until one is clicked it is not played yet
  var aim = null, giveUp = document.createElement("button");
  giveUp.id = "doch", giveUp.hidden = true, giveUp.textContent = "Doch nicht", giveUp.onclick = () => dropAim(), $("#table").append(giveUp);
  addEventListener("keydown", (e) => { aim && e.key === "Escape" && (e.preventDefault(), e.stopImmediatePropagation(), dropAim()); }, true);
  async function takeAim(n, ways) {
    if (!canAct()) return;
    let card = hand[n], pos = players[me].pos, mine = aim = {};
    held = null, says = [card === CARD.thunder ? "Klick auf den Ballon, den du sperren willst." : card === CARD.shift ? "Klick auf den Sturm, der nach oben tragen soll." : card === CARD.reverse ? "Klick auf das Feld, auf das du zurück willst." : card === CARD.trade ? "Klick auf den Gegner, mit dem du tauschst." : "Klick auf den Gegner, den du zurückziehst."], refresh();
    if (strayed() && (await cameraRest(), aim !== mine)) return;
    giveUp.hidden = false;
    let play = (w) => (b) => { if (aim !== mine || !canAct()) return; aim = null, giveUp.hidden = true, clearFields(b), useCard(n, { type: "play", ...w }); };
    lightUp(ways.map((w) => {
      if ("field" in w) return { f: w.field, tag: "+" + (card === CARD.shift ? liftFrom(w.field) - w.field : rides[w.field] - w.field), note: card === CARD.shift ? "Sturm nach oben" : "Ballon sperren", glad: card === CARD.shift, go: play(w) };
      if ("steps" in w) return { f: pos - w.steps, tag: "−" + w.steps, go: play(w) };
      let foe = players[w.target], f = card === CARD.trade ? foe.pos : K.pulledTo(foe.pos), end = card === CARD.magnet ? K.restFrom({ locks, turn: turnNo }, f) : f;
      return { f, foe, quiet: card !== CARD.magnet, tag: esc(foe.name.replace(/^Bot /, "")) + (end === f ? "" : " → " + end), go: play(w) };
    }));
  }
  function dropAim() {
    if (!aim) return;
    aim = null, giveUp.hidden = true, clearFields(), says = [], refresh();
  }
  function clearFields(b) {
    if (!goals.children.length || goals.className) return;
    b?.classList.add("gewaehlt"), goals.className = "weg", setTimeout(() => { goals.className && goals.replaceChildren(); }, 320);
  }
  function placeFields() {
    for (let b of goals.children) {
      let c = world.points[b.field], q = [-1, 1].flatMap((x) => [-1, 1].map((z) => vec(c.x + x * 0.5 * world.map.k, c.y, c.z + z * 0.5 * world.map.k).project(camera))), x = q.map((v) => innerWidth * (1 + v.x) / 2), y = q.map((v) => innerHeight * (1 - v.y) / 2), t = Math.min(...y), l = Math.min(...x);
      Object.assign(b.style, { left: l + "px", top: t + "px", width: Math.max(...x) - l + "px", height: Math.max(...y) - t + "px" });
    }
  }
  world.tick.push(placeFields);
  /** takes an open question off the table: it is answered, or somebody else went on for me */
  function closeAsk() {
    ask = null, aim = null, giveUp.hidden = true, takeNow = null, takeButton.hidden = true, clearFields(), world && (world.wait = false);
    if (dialog.open && (dialog.dataset.own || dialog.dataset.must)) dialog.close();
    if (!picked) closeChoice();
  }
  function closeChoice() {
    picked = null, $("#table").inert = false;
    choice.hidden || (choice.classList.add("weg"), setTimeout(() => { choice.classList.contains("weg") && (choice.hidden = true); }, 320));
  }
  // the other card turns over and lies down on the pile, exactly where its top card is; then the pile stays still
  function putAway(h) {
    let b = boxOf(h), a = lean(h) * PI / 180, end = quadOf(world.top, 0.467), g = document.createElement("div"), cx = b.left + b.width / 2, cy = b.top + b.height / 2, frames = [], front = [], back = [];
    let from = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * b.width / 2, y * b.height / 2]).map(([x, y]) => [cx + x * cos(a) - y * sin(a), cy + x * sin(a) + y * cos(a)]);
    g.className = "aircard wahl heim", g.innerHTML = '<div class="back"></div>' + h.innerHTML, Object.assign(g.style, { left: 0, top: 0, width: b.width + "px", height: b.height + "px", transformOrigin: "0 0" }), document.body.append(g), h.style.visibility = "hidden";
    for (let k = 0; k <= 60; k++) {
      let p = soft(k / 60), turn = PI * soft(Math.min(1, p / 0.75)), wide = Math.max(0.02, Math.abs(cos(turn))), near = 0.12 * sin(turn) * (turn < PI / 2 ? 1 : -1), at = from.map(([x, y], i) => [x + (end[i][0] - x) * p, y + (end[i][1] - y) * p]), mx = at.reduce((n, q) => n + q[0], 0) / 4, my = at.reduce((n, q) => n + q[1], 0) / 4;
      let side = (i, o, s) => { let hx = (at[i][0] + at[o][0]) / 2, hy = (at[i][1] + at[o][1]) / 2, z = 1 + near * s; return [mx + (hx + (at[i][0] - hx) * wide - mx) * z, my + (hy + (at[i][1] - hy) * wide - my) * z - 40 * sin(PI * p)]; };
      frames.push({ transform: quadMatrix(b.width, b.height, [side(0, 1, 1), side(1, 0, -1), side(2, 3, -1), side(3, 2, 1)]) }), front.push({ opacity: turn < PI / 2 ? 1 : 0 }), back.push({ opacity: turn < PI / 2 ? 0 : 1 });
    }
    let o = { duration: calm ? 30 : 820, fill: "both" };
    g.children[1].animate(front, o), g.firstChild.animate(back, o);
    return g.animate(frames, o).finished.then(() => (window.wkSound?.("rein"), g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 1 : 200, fill: "forwards" }).finished)).then(() => g.remove());
  }

  // ---- playing what happened
  /** Doppelwurf and Goldpropeller: the first die lies there, the second waits to be thrown */
  var firstThrow = (n) => ["Erster Wurf: " + n + (mine() ? ". Würfle noch einmal." : "")];
  /** puts the table where the view says it is, without any movement */
  function setUp(v) {
    players.forEach((p) => world.scene.remove(p.mesh));
    players = v.players.map((p) => { let figure = Math.max(0, COLORS.indexOf(p.color)); return { ...p, figure, mesh: makePilot(figure) }; });
    waste = [], world.pile(null, 0), v.waste.forEach((e) => toWaste(e, doing(e)));
    me = v.me, current = v.current, turnNo = v.turn, locks = v.locks, active = v.active, used = v.used, over = v.phase === "gameOver", hand = [...v.hand], says = v.first ? firstThrow(v.first) : [];
    delete handBox.dataset.key, notice.hidden = true, pips = 3, world.fling = null, world.resetDie(), nextGesture = clock + 3.5, cameraHome(), placeAll(), refresh();
  }
  function settle(v) {
    shownView = v, current = v.current, turnNo = v.turn, locks = v.locks, active = v.active, used = v.used, hand = [...v.hand], sentCard = -1;
    v.players.forEach((p, i) => Object.assign(players[i], { pos: p.pos, cards: p.cards, wind: p.wind, shield: p.shield })), placeAll(), refresh();
  }
  var say = (...t) => { says = [...says, ...t].slice(-3), window.wkUi?.(); };
  async function gain(e, from) {
    players[e.p].cards++;
    if (e.p !== me || e.card === undefined) return await drawAway(e.p), refresh();
    if (!picked && strayed()) await cameraRest();
    hand.push(e.card), drawHand();
    let w = handBox.lastElementChild, src = picked?.el ?? from, away = picked?.away ?? [], fly = dealTo(src, w, 700);
    choice.hidden || closeChoice();
    await Promise.all([fly, ...away]);
  }
  var GAIN = { round: "Rundenbonus", level: "Neue Höhe", fall: "Trostkarte" };
  async function show(e, v) {
    // somebody the magnet has caught is not the one whose turn it is
    let p = players[e.p], tell = (t) => say((e.p === current ? "" : nameOf(e.p) + ": ") + t);
    switch (e.type) {
      case "turn":
        await pause(v.seq ? 650 : 0);
        current = e.p, v.seq && turnNo++, used = false, active = null, p.shield = false, says = [], placeAll(), refresh();
        return;
      case "card": {
        if (e.p !== me) p.cards--;
        else { p.cards--; if (sentCard === e.card) sentCard = -1; else { let k = hand.indexOf(e.card); k >= 0 && hand.splice(k, 1), drawHand(); } }
        if (e.as === "play" || e.as === "discard") used = true;
        if (e.as === "play") active = e.card;
        strayed() && e.p === me && cameraHome();
        says = [CARDS[e.card][1]], refresh(), await showCard(e);
        if (e.as !== "play") return refresh();
        if (e.card === CARD.brake) players[e.target].wind = true;
        if (e.card === CARD.shield) p.shield = true;
        if (e.field) locks = v.locks;
        return refresh();
      }
      case "steal": {
        players[e.from].cards--;
        let boat = document.querySelectorAll(".fly")[e.p === me ? e.from : e.p]?.querySelector("svg") ?? deck;
        if (e.p === me) return say(CARDS[e.card][1] + " gestohlen"), gain(e, boat);
        if (e.from === me) {
          let k = hand.indexOf(e.card), w = handBox.children[k], box = w?.firstChild.getBoundingClientRect(), to = boat.getBoundingClientRect?.();
          k >= 0 && hand.splice(k, 1), drawHand(), left = null, say(p.name + " hat dir " + CARDS[e.card][1] + " gestohlen");
          if (box && to && !calm) {
            let g = document.createElement("div");
            g.className = "aircard", g.innerHTML = cardHtml(e.card), Object.assign(g.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" }), document.body.append(g), window.wkSound?.("spiel");
            await g.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.8 }, { transform: "translate(" + (to.left + to.width / 2 - box.left - box.width / 2) + "px," + (to.top + to.height / 2 - box.top - box.height / 2) + "px) scale(.2)", opacity: 0 }], { duration: 900, easing: "cubic-bezier(.45,.05,.2,1)", fill: "forwards" }).finished, g.remove();
          }
        }
        return players[e.p].cards++, refresh();
      }
      case "draw":
        return GAIN[e.why] && tell(GAIN[e.why]), tell(e.card === undefined ? "zieht eine Karte" : "+ " + CARDS[e.card][1]), gain(e, deck);
      case "full":
        return tell("Hand voll: 6 von 6 Karten"), pause(500);
      case "roll":
        watch(() => world.die.position, 1.24, 0.62);
        for (let n of e.dice) await world.toss(n), unwatch(0.35), pips = n, v.first && (says = firstThrow(n)), window.wkUi?.(), await pause(220);
        return;
      case "steps":
        return p.wind = false, says = [...e.braked ? ["Gegenwind"] : [], e.n + (e.n === 1 ? " Schritt" : " Schritte")], refresh();
      case "move":
        if (e.by === "step") { for (let f = e.from; f < e.to; f++) await glide(p, f + 1, 230, 0.36); return refresh(); }
        if (e.by === "trade" || e.by === "whirl") {
          let all = v.events.filter((x) => x.type === "move" && x.by === e.by);
          return e === all[0] ? together(all, e.by === "trade") : undefined;
        }
        if (e.by === "crane") return glide(p, e.to, 360, 0.8);
        if (e.by === "reverse" || e.by === "anchor") return glide(p, e.to, 500, 1);
        await pause(250), tell({ balloon: "Ballon ", storm: "Sturm ", lift: "Aufwind " }[e.by] + e.from + " → " + e.to), refresh();
        return glide(p, e.to, 1250, e.by === "storm" ? 0.66 : 2.45, e.by !== "storm");
      case "stay":
        return tell({ locked: "Ballon gesperrt", skids: "Die Landekufen schützen", loop: "Jedes Feld wirkt nur einmal", noCards: "Luftzoll, aber keine Karten" }[e.why]), pause(500);
      case "wind":
        return p.wind = true, tell("Gegenwind: nächster Wurf −2"), refresh(), pause(400);
      case "win":
        over = true, refresh(), await pause(1100);
    }
  }
  async function run() {
    if (busy) return;
    busy = true;
    while (queue.length) {
      let v = queue.shift(), next = shownView && v.match === match && v.seq === shownView.seq + 1;
      clearTimeout(sentTimer), sentTimer = 0, closeAsk();
      if (next && queue.length < 5) {
        refresh();
        try {
          for (let e of v.events) await show(e, v);
          picked && closeChoice(), settle(v);
        } catch (error) {
          // never stay behind: the table jumps to where the match is
          console.error(error), document.querySelectorAll(".aircard").forEach((a) => a.remove()), closeChoice(), setUp(v), shownView = v;
        }
      } else {
        let fresh = v.match !== match && !v.seq;
        match = v.match, picked = null, choice.hidden = true, $("#table").inert = false, setUp(v), shownView = v, refresh();
        // the first cards come from the pile
        let lots = fresh && !queue.length && v.events.find((e) => e.type === "lots");
        if (lots) {
          handBox.style.visibility = "hidden";
          try { await pause(500), await window.wkPages.lots(lots.rounds, players, me); } catch (error) { console.error(error), document.querySelector("#lots")?.remove(), document.body.classList.remove("losen"); }
          handBox.style.visibility = "";
        }
        if (fresh) await pause(lots ? 60 : 650), await Promise.all([...handBox.children].map((w, k) => dealTo(deck, w, 568, k * 171)));
      }
    }
    busy = false, refresh();
    over ? window.wkPages.finale({ view: shownView, room }) : askNow();
  }
  // ---- a gust: carries the balloon up, or whirls somebody down
  var streakMap = canvasMap((c, s) => { let g = c.createRadialGradient(0, 0, 0, 0, 0, s / 2); g.addColorStop(0, "rgba(255,255,255,.95)"), g.addColorStop(0.35, "rgba(232,244,255,.8)"), g.addColorStop(1, "rgba(200,222,255,0)"), c.translate(s / 2, s / 2), c.scale(1, 0.13), c.fillStyle = g, c.beginPath(), c.arc(0, 0, s / 2, 0, 7), c.fill(); }, 128);
  var puffMap = canvasMap((c, s) => { let g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, "rgba(255,255,255,.8)"), g.addColorStop(0.5, "rgba(222,234,255,.38)"), g.addColorStop(1, "rgba(200,222,255,0)"), c.fillStyle = g, c.fillRect(0, 0, s, s); }, 128);
  var gusts = [];
  function gustBit(map, life, size, move, alpha) {
    let m = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
    m.renderOrder = 40, world.scene.add(m), gusts.push({ m, life, size, move, alpha, t: 0 });
  }
  function gustPuffs(at, n, wide, big) {
    for (let k = 0; k < n; k++) {
      let a = (k + Math.random() * 0.6) * 2 * PI / n, far = wide * (0.7 + Math.random() * 0.5), y = at.y + 0.12;
      gustBit(puffMap, 0.55 + Math.random() * 0.3, (u) => big * (0.45 + 0.9 * u), (u, p) => { let e = 1 - (1 - u) ** 3; p.set(at.x + cos(a) * far * e, y + 0.3 * e, at.z + sin(a) * far * e); }, 0.95);
    }
  }
  function gustRun(e) {
    boe = Math.max(0, boe - e * 0.55);
    let a = vec(), b = vec();
    for (let g of [...gusts]) {
      g.t += e;
      let u = g.t / g.life;
      if (u >= 1) { world.scene.remove(g.m), g.m.material.dispose(), gusts.splice(gusts.indexOf(g), 1); continue; }
      g.move(u, g.m.position), g.m.material.opacity = g.alpha * Math.min(1, u * 5) * (1 - u) ** 0.8;
      let s = g.size(u);
      if (g.m.material.map === streakMap) { g.move(Math.min(1, u + 0.04), b), a.copy(g.m.position).project(camera), b.project(camera), g.m.material.rotation = Math.atan2((b.y - a.y) * innerHeight, (b.x - a.x) * innerWidth), g.m.scale.set(s, s, 1); } else g.m.scale.set(s, s, 1);
    }
  }
  function gustAround(mesh, up, w, dt) {
    if (calm) return;
    boe = 1, mesh.userData.gust = (mesh.userData.gust ?? 0) + dt * (up ? 46 : 74);
    for (; mesh.userData.gust >= 1; mesh.userData.gust--) {
      let a = Math.random() * 2 * PI, h = Math.random(), r = up ? 0.55 + Math.random() * 0.85 : 0.42 + h * 1.15, p = mesh.position.clone(), turn = up ? 0.9 : 3.4;
      gustBit(streakMap, up ? 0.62 : 0.46, () => up ? 1.7 : 1.35 + h * 0.8, (u, q) => { let c = a + turn * u, m = up ? p : mesh.position; q.set(m.x + cos(c) * r, m.y + (up ? -0.5 + h * 0.7 + 2.9 * u : 0.1 + h * 2 - 0.25 * u), m.z + sin(c) * r); }, 1);
    }
  }
  /** several figures fly at once: two that swap pass one above the other, blown ones whirl back low */
  async function together(moves, swap) {
    let ms = calm ? 1 : swap ? 1150 : 900, start = performance.now(), before = start, movers = moves.map((m) => players[m.p]);
    window.wkSound?.(swap ? "hoch" : "sturz"), calm || movers.forEach((p) => gustPuffs(p.mesh.position, 8, 1.1, 1.4));
    moves.forEach((m) => { players[m.p].pos = m.to; });
    let ways = players.map((p) => ({ p, k: movers.indexOf(p), a: p.mesh.position.clone(), size: p.mesh.scale.x, turn: p.mesh.rotation.y, to: spot(p, p.pos) }));
    movers.forEach((p) => { p.mesh.userData.rig.moving = true, p.mesh.userData.rig.dir = 0; });
    await new Promise((done) => {
      function step(now) {
        let w = Math.min(1, Math.max(0, (now - start) / ms)), b = w * w * (3 - 2 * w), dt = Math.min(0.05, Math.max(0, (now - before) / 1e3));
        before = now;
        for (let { p, k, a, size, turn, to } of ways) {
          p.mesh.position.lerpVectors(a, to.at, b), p.mesh.scale.setScalar(size + (to.size - size) * b);
          if (k < 0) continue;
          p.mesh.position.y += (swap ? [2.1, 0.75][k] : 0.6) * sin(PI * w), p.mesh.rotation.y = turn + (swap ? 2 : 4) * PI * b, w < 0.93 && gustAround(p.mesh, swap, w, dt);
        }
        zoom > 1 && players[current] && focus.lerpVectors(ways[current].a, ways[current].to.at, b);
        w < 1 ? requestAnimationFrame(step) : done();
      }
      requestAnimationFrame(step);
    });
    for (let p of movers) p.mesh.userData.rig.moving = false, p.mesh.userData.rig.rest = clock + 0.28, calm || gustPuffs(p.mesh.position, 8, 1.1, 1.2);
    window.wkSound?.("plumps", 0.5), placeAll(), refresh();
  }
  async function glide(i, e, t, n, s = false) {
    let lang = t >= 1250, vorher = performance.now(), da = false;
    lang && (window.wkSound?.(s ? "hoch" : "sturz"), calm || gustPuffs(i.mesh.position, s ? 11 : 8, s ? 1.6 : 1.1, s ? 1.9 : 1.4));
    i.pos === 0 && e === 1 ? (t = 470, n = 0.51) : Math.abs(e - i.pos) === 1 && Math.min(e, i.pos) % 25 === 0 && (t = 850, n = 0.12), e === i.pos + 1 && i.pos % 5 === 0 && i.pos % 25 !== 0 && (t = 355, n = 0.43);
    let a = i.mesh.position.clone(), o = spot(i, e), l = i.mesh.scale.x, c = o.at, h = performance.now();
    world.air.visible = s;
    let u = players.filter((x) => x !== i && (x.pos === i.pos || x.pos === e)).map((x) => [x.mesh, x.mesh.position.clone(), x.mesh.scale.x, spot(x, x.pos, i, e)]), f = i.mesh.userData.rig;
    f.moving = true, f.dir = 0, watch(() => i.mesh.position, 1.27, 0.5);
    let d = i.mesh.rotation.y, g = turnBy(i.mesh, c.x - a.x, c.z - a.z);
    await new Promise((x) => {
      function m(p) {
        let w = Math.min(1, Math.max(0, (p - h) / t)), b = w * w * (3 - 2 * w);
        for (let [y, C, P, E] of u) y.position.lerpVectors(C, E.at, b), y.scale.setScalar(P + (E.size - P) * b);
        i.mesh.scale.setScalar(l + (o.size - l) * b), i.mesh.position.lerpVectors(a, c, b), i.mesh.rotation.y = d + g * (1 - (1 - Math.min(1, w * 2.8)) ** 3), i.mesh.position.y += n * sin(PI * w), lang && (gustAround(i.mesh, s, w, w < 0.93 ? Math.min(0.05, Math.max(0, (p - vorher) / 1e3)) : 0), vorher = p, s ? i.mesh.rotation.z = 0.13 * sin(w * 11) * sin(PI * w) : i.mesh.rotation.y += 6 * PI * b), s && world.air.position.copy(i.mesh.position), zoom > 1 && players[current] === i && focus.lerpVectors(world.points[i.pos], world.points[e], w), w < 1 ? requestAnimationFrame(m) : x();
      }
      requestAnimationFrame(m);
    }), lang ? (i.mesh.rotation.z = 0, window.wkSound?.("plumps", s ? 0.5 : 1), calm || gustPuffs(c, s ? 8 : 13, s ? 1.1 : 1.8, s ? 1.2 : 1.7)) : window.wkStep?.(), f.moving = false, f.rest = clock + 0.28, world.air.visible = false, i.pos = e, unwatch(0.45), placeAll();
  }

  addEventListener("message", (e) => {
    if (e.source !== parent || e.origin !== location.origin || e.data?.wk !== "sync") return;
    let d = e.data, v = d.game;
    room = d, window.wkLevel?.(d), useMap(!!d.ship);
    if (v && (d.match ?? "") !== match) window.wkPages.board();
    covered = window.wkPages.sync(d), $("#ui").hidden = !v;
    if (!v) return shownView = match = null, queue = [], over = false;
    v = { ...v, match: d.match ?? "" };
    let last = queue.at(-1) ?? (busy ? running : shownView);
    if (last && last.match === v.match && last.seq === v.seq) return;
    running = v, queue.push(v), run();
  });
  var running = null;
  window.wk = {
    card: cardHtml, post, esc, roll,
    get players() { return players; }, get me() { return me; }, get turn() { return current; }, get over() { return over; }, get ready() { return canAct() && !aim; }, get second() { return !!shownView?.first; }, get pips() { return pips; }, get text() { return says.join(" · "); },
    cover(on) { covered = on; },
    dancer,
  };
  window.wkPull = pullDie;
  window.wkStartBook(), window.wkStartPages(), window.wkStartUi();
  requestAnimationFrame(frame);
  post("drawn");
};
