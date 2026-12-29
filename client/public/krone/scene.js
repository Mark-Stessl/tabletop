// Building the map takes about a second. `breathe` hands the time back in between, so whatever moves meanwhile goes on.
window.realmScene = async function (THREE, K, pick, inspect, folk, breathe) {
  const T = THREE,
    S = new T.Scene(),
    C = new T.PerspectiveCamera(34, 1, 0.1, 300),
    R = new T.WebGLRenderer({ antialias: true }),
    $ = (s) => document.getElementById(s);
  document.body.prepend(R.domElement);
  // asking after every shader makes the page wait for the graphics card
  R.debug.checkShaderErrors = false;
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
    geos = {};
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
            { freq: 1.3, bump: 0.003, rough: 0.1, tone: 0.09 },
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
    ball = (p, c, ...v) => shape(p, ballG, c, ...v),
    box = (p, c, ...v) => shape(p, boxG, c, ...v);
  function cy(p, c, x, y, z, r, h, b = r, n = 16) {
    let k = [r, h, b, n];
    return mesh(p, (geos[k] ??= new T.CylinderGeometry(r, b, h, n)), c, x, y, z);
  }
  function rod(p, c, a, b, r, t = r, n = 8) {
    let u = new T.Vector3(...a),
      v = new T.Vector3(...b),
      m = cy(p, c, ...u.clone().lerp(v, 0.5).toArray(), t, u.distanceTo(v), r, n);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(u).normalize());
    return m;
  }
  function plate(p, c, points, z, d) {
    let s = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return mesh(
      p,
      new T.ExtrudeGeometry(s, {
        depth: d,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 1,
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
    return m;
  }
  const palette = K.colors.map((v) => parseInt(v.slice(1), 16)).concat(0x8996a3, 0xe9e1cd, 0xffc24a);
  // who stands in a land: a house, or 6 the free guard, 7 the Tempelritter of a shrine, 8 the Himmelsgarde of the throne
  const kin = (owner, i) => state.players[owner]?.f ?? K.wardens(i);
  // Bake static painted details into a single draw per assembly.
  const paint = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72 });
  // a hint of grain for masonry and timber
  relief.lamps(relief.solid(paint, { freq: 1.1, bump: 0.0045, rough: 0.12, tone: 0.11 }));
  // the colours of fire and lit windows: the houses' own (MASONRY), and those of towns and mines
  const LIT = new Set([0xffcb58, 0x7affda, 0xff9f11, 0xff8a1b, 0xd874ff, 0xff6611, 0xffbc41, 0xff6812, 0xffd76a]);
  // The flat sides of a simple shape: which way each looks and its corners. Kept on the shape, many parts share one.
  function facets(geo) {
    if (geo.userData.facets) return geo.userData.facets;
    const pos = geo.attributes.position,
      idx = geo.index,
      count = idx ? idx.count : pos.count,
      list = [];
    if (count <= 240)
      for (let at = 0; at < count; at += 3) {
        const p = [0, 1, 2].map((k) => new T.Vector3().fromBufferAttribute(pos, idx ? idx.getX(at + k) : at + k)),
          n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
        if (n.lengthSq() < 1e-14) continue;
        n.normalize();
        const same = list.find((s) => s.n.dot(n) > 0.9999 && Math.abs(s.n.dot(p[0]) - s.d) < 1e-5);
        if (same) same.p.push(...p);
        else list.push({ n, d: n.dot(p[0]), p });
      }
    geo.computeBoundingBox();
    return (geo.userData.facets = list);
  }
  // Two parts whose sides lie in one plane twitch when the camera moves: nothing says which is in front. The later
  // part grows or shrinks by less than a hair until each of its sides has a plane of its own.
  function separate(o, m, taken) {
    const flat = facets(o.geometry);
    if (!flat.length) return m;
    const box_ = o.geometry.boundingBox,
      centre = box_.getCenter(new T.Vector3()),
      half = box_.getSize(new T.Vector3()).multiplyScalar(0.5),
      size = new T.Vector3().setFromMatrixScale(m),
      tint = o.material.color.getHex(),
      normal = new T.Matrix3(),
      n = new T.Vector3(),
      q = new T.Vector3();
    let best = null;
    for (const grow of [0, 0.0009, -0.0009, 0.0018, -0.0018, 0.0027, 0.0036]) {
      const f = ['x', 'y', 'z'].map((k) => 1 + grow / Math.max(0.004, half[k] * size[k])),
        fit = m
          .clone()
          .multiply(new T.Matrix4().makeTranslation(centre.x, centre.y, centre.z))
          .multiply(new T.Matrix4().makeScale(...f))
          .multiply(new T.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z));
      normal.getNormalMatrix(fit);
      let clash = 0;
      const own = flat.map((s) => {
        n.copy(s.n).applyMatrix3(normal).normalize();
        const low = [9e9, 9e9, 9e9],
          high = [-9e9, -9e9, -9e9];
        let d = 0;
        for (const p of s.p) {
          q.copy(p).applyMatrix4(fit);
          d = n.dot(q);
          [q.x, q.y, q.z].forEach((v, k) => ((low[k] = Math.min(low[k], v)), (high[k] = Math.max(high[k], v))));
        }
        return { x: n.x, y: n.y, z: n.z, d, low, high, tint };
      });
      for (const s of own)
        for (let k = -1; k <= 1; k++)
          for (const u of taken.get(Math.round(s.d * 200) + k) || []) {
            if (u.tint === tint || Math.abs(u.d - s.d) > 0.0005 || u.x * s.x + u.y * s.y + u.z * s.z < 0.9995) continue;
            let wide = 0;
            for (let j = 0; j < 3; j++) wide += Math.min(u.high[j], s.high[j]) - Math.max(u.low[j], s.low[j]) > 0.001;
            if (wide > 1) clash++;
          }
      if (!best || clash < best.clash) best = { clash, fit, own };
      if (!clash) break;
    }
    for (const s of best.own) {
      const key = Math.round(s.d * 200);
      (taken.get(key) || taken.set(key, []).get(key)).push(s);
    }
    return best.fit;
  }
  function bake(group) {
    group.updateWorldMatrix(true, true);
    const taken = new Map();
    const inverse = group.matrixWorld.clone().invert(),
      xyz = [],
      rgb = [],
      lamp = [],
      distant = [],
      remove = [],
      v = new T.Vector3();
    group.traverse((o) => {
      if (!o.isMesh || o.material.map || o.material.transparent || o.material.isMeshBasicMaterial) return;
      const m = separate(o, inverse.clone().multiply(o.matrixWorld), taken),
        pos = o.geometry.attributes.position,
        idx = o.geometry.index,
        c = o.material.color;
      const lit = LIT.has(c.getHex()) ? 1 : 0;
      const start = xyz.length / 3,
        mirrored = m.determinant() < 0;
      for (let at = 0; at < (idx ? idx.count : pos.count); at++) {
        const i = mirrored && at % 3 ? at + (at % 3 === 1 ? 1 : -1) : at;
        v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m);
        xyz.push(v.x, v.y, v.z);
        lamp.push(lit);
        const tint =
          group.userData.site === undefined
            ? 1
            : (0.54 + 0.46 * Math.min(1, Math.max(0, v.y * 3.2))) * (1 + 0.075 * sin(v.x * 56 + v.y * 88 + v.z * 63));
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
    if (lamp.includes(1)) geom.setAttribute('lamp', new T.Float32BufferAttribute(lamp, 1));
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
    if (group.userData.site !== undefined) prune(group);
    return mesh(group, geom, paint);
  }
  // which shrine or village of the island this is: the lands lie elsewhere in every shuffled match
  const nth = (i) => K.map.filter((m) => m.terrain === K.map[i].terrain).findIndex((m) => m.i === i);
  const EYRIE = K.map.filter((m) => m.terrain === 'Schrein')[3].i;
  // The seven islands reach much further out than the one: the painted ground spans more, and the table is seen from further away.
  const wide = K.bridges.length > 0,
    SPAN = wide ? 40 : 24,
    AFAR = wide ? 1.76 : 1;
  // which house a castle belongs to
  const realmOf = (i) => K.homes.indexOf(i);
  const world = g(S),
    units = [],
    hits = [],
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
  const side = wide ? (lightDevice ? 1536 : 2688) : lightDevice ? 1024 : 1792;
  // Bake terrain colour, grain and banks once. Only ownership changes repaint the top layer.
  const base = document.createElement('canvas');
  base.width = base.height = side;
  const land = base.getContext('2d');
  function coords(c) {
    c.setTransform(side / SPAN, 0, 0, side / SPAN, side / 2, side / 2);
    c.lineJoin = c.lineCap = 'round';
  }
  coords(land);
  land.fillStyle = '#637332';
  land.fillRect(-SPAN / 2, -SPAN / 2, SPAN, SPAN);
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
        Mine: '#7d6349',
        Hafen: '#c9b07a',
        Ruine: '#8f9a5c',
      }[a.terrain],
    );
  }
  const regions = ['#94a25c', '#388239', '#b37935', '#aa4822', '#644468', '#882116'];
  regions.forEach((v, j) => wash(...xz[K.homes[j]], 6.47, v));
  for (let i = 0; i < (wide ? 4600 : 2000); i++)
    wash((rand() - 0.5) * SPAN, (rand() - 0.5) * SPAN, 0.12 + rand() ** 3 * 0.96, i % 2 ? '#f7cf6345' : '#130f203b');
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
      realm = realmOf(i);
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
  // the long bridges between two islands, seen from the one in the middle
  const spans = K.bridges.map(([a, b]) => {
    const [x, z] = xz[a],
      [u, v] = xz[b];
    return { a, b, x: (x + u) / 2, z: (z + v) / 2, angle: Math.atan2(u - x, v - z), sea: true };
  });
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
  // the map as it was before the last conquest, and how far the new colour has spread (x, z, radius, on)
  const chartBefore = tex(side, (c) => c.drawImage(base, 0, 0)),
    flood = { value: new T.Vector4(0, 0, 0, 0) };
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
  // choosing where to send men within the own realm: everything else steps back
  const ownMove = (s, from, legal) => from >= 0 && legal.length > 0 && s.tiles[legal[0]].owner === s.tiles[from].owner;
  function paintMap(s, from, legal, to, conquered) {
    const key = [mine, ...s.tiles.map((t) => t.owner), from, to, ...legal].join('/');
    if (painted === key) return;
    painted = key;
    if (conquered) {
      chartBefore.image.getContext('2d').drawImage(chart.image, 0, 0);
      chartBefore.needsUpdate = true;
    }
    const c = chart.image.getContext('2d');
    c.resetTransform();
    c.drawImage(base, 0, 0);
    coords(c);
    const claimed = s.tiles.filter((t) => t.owner >= 0).length,
      // the shade deepens as the island fills, so the first turns stay bright
      shade = mine === null ? 0 : 0.2 + 0.3 * Math.min(1, claimed / 24),
      color = (owner) => K.colors[s.players[owner].f];
    // the white knights hold their land like a house of its own
    const order = (i) => s.tiles[i].owner < 0 && s.tiles[i].n > 0 && K.garrison(i) + Number(wide && !i) > 0;
    s.tiles.forEach(({ owner }, i) => {
      c.fillStyle = order(i) ? '#efe8d45c' : owner < 0 ? 'rgba(11, 16, 32, ' + shade + ')' : color(owner) + 'a8';
      c.fill(paths[i]);
    });
    const shifting = ownMove(s, from, legal);
    // only the outer edge of a realm is drawn, so neighbouring provinces merge into one land
    s.tiles.forEach(({ owner }, i) => {
      const knights = order(i);
      if (owner < 0 && !knights) return;
      const edge = new Path2D();
      for (const { pts, other } of sides[i]) {
        if (other >= 0 && (knights ? order(other) : s.tiles[other].owner === owner)) continue;
        edge.moveTo(...pts[0]);
        for (const [x, z] of pts) edge.lineTo(x, z);
      }
      c.save();
      c.clip(paths[i]);
      stroke(c, edge, 0.54, '#120c1899');
      stroke(c, edge, 0.5, owner === mine ? '#fff0ad' : '#ffffff80');
      stroke(c, edge, 0.36, knights ? '#e6dcc2' : color(owner));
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
      c.fillStyle = shifting ? '#ffe27a70' : '#ffdb6540';
      c.fill(p);
      c.translate(x, z);
      c.scale(inset, inset);
      c.translate(-x, -z);
      stroke(c, p, 0.13, '#493318');
      stroke(c, p, 0.09, i === to ? '#ff6027' : active ? '#fffccd' : '#ffe94f');
      c.restore();
    });
    chart.needsUpdate = true;
    meadow?.claim((i) => (s.tiles[i].owner >= 0 ? color(s.tiles[i].owner) : order(i) ? '#e9e2c8' : null), shade);
  }
  // One textured surface for all land. Retain the individual polygons for picking.
  const top = [],
    uv = [],
    rim = [];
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
      uv.push(0.5 + u / SPAN, 0.5 - v / SPAN);
    }
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k],
        b = ring[(k + 1) % ring.length];
      if (counts.get(keyOf(a)) > 1 && counts.get(keyOf(b)) > 1) continue;
      rim.push([a, b]);
    }
  }
  // One coast round every island: a grassy lip, broken rock below it and a strip of sand running out into the
  // sea. It follows the outline smoothly, so no corner between two lands sticks out.
  function coastline() {
    const next = new Map(rim.map(([a, b]) => [keyOf(a), [a, b]])),
      xyz = [],
      rgb = [];
    while (next.size) {
      const loop = [];
      for (let step = next.values().next().value; step; step = next.get(keyOf(step[1]))) {
        next.delete(keyOf(step[0]));
        loop.push(step[0]);
      }
      shoreline(loop, xyz, rgb);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    geo.computeVertexNormals();
    mesh(world, geo, paint);
  }
  function shoreline(loop, xyz, rgb) {
    const N = loop.length,
      at = (k) => loop[(k + N) % N],
      noise = (k, n) => {
        const v = sin(k * 127.1 + n * 311.7) * 43758.54;
        return v - Math.floor(v);
      };
    // pointing out to sea, averaged over a few steps so corners turn gently
    const outward = (k) => {
      const a = at(k - 5),
        b = at(k + 5),
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    };
    // [height, how far out, unevenness of both, colours]
    const rows = [
      [0.004, -0.01, 0, 0, [0x7d8c3f, 0x8d9a4a]],
      [-0.045, 0.05, 0.012, 0.03, [0x6d6a3a, 0x7b7442]],
      [-0.13, 0.055, 0.02, 0.045, [0x8a7a66, 0x9c8b74, 0x786a59]],
      [-0.235, 0.13, 0.025, 0.07, [0x74675a, 0x887a6a, 0x665b50]],
      [-0.305, 0.27, 0.01, 0.07, [0xdcc692, 0xe6d3a3]],
      [-0.37, 0.56, 0, 0.1, [0xc9b98a, 0xb9b38c]],
    ];
    const STEP = 3,
      count = Math.floor(N / STEP),
      grid = Array.from({ length: count }, (_, c) => {
        const k = c * STEP,
          [x, z] = at(k),
          [nx, nz] = outward(k);
        return rows.map(([y, d, ry, rd], n) => {
          const out = d + (noise(k, n) - 0.5) * 2 * rd;
          return [x + nx * out, y + (noise(k, n + 9) - 0.5) * 2 * ry, z + nz * out];
        });
      });
    const tone = new T.Color();
    const face = (a, b, c, n, k) => {
      // every face looks out and up
      const [u, v] = [b.map((q, j) => q - a[j]), c.map((q, j) => q - a[j])],
        ny = u[2] * v[0] - u[0] * v[2],
        nx = u[1] * v[2] - u[2] * v[1],
        nz = u[0] * v[1] - u[1] * v[0];
      const [ox, oz] = outward(Math.floor(k / (n > 1 ? 2 : 1)) * STEP);
      const turned = ny + (nx * ox + nz * oz) * 2 < 0;
      for (const q of turned ? [a, c, b] : [a, b, c]) xyz.push(...q);
      const list = rows[n][4];
      tone.setHex(list[Math.floor(noise(k, n + 20) * list.length)]).multiplyScalar(0.9 + 0.2 * noise(k, n + 30));
      for (let j = 0; j < 3; j++) rgb.push(tone.r, tone.g, tone.b);
    };
    for (let c = 0; c < count; c++) {
      const p = grid[c],
        q = grid[(c + 1) % count];
      // the lip follows every point of the land's edge, so no gap opens above it
      const edge = Array.from({ length: (c === count - 1 ? N - c * STEP : STEP) + 1 }, (_, j) => at(c * STEP + j)).map(([x, z]) => [x, 0.002, z]);
      for (let j = 0; j + 1 < edge.length; j++) face(edge[j], edge[j + 1], j * 2 < edge.length - 1 ? p[1] : q[1], 1, c);
      face(p[1], q[1], edge[Math.floor(edge.length / 2)], 1, c);
      for (let n = 1; n < rows.length - 1; n++) {
        face(p[n], q[n], p[n + 1], n + 1, c * 2);
        face(q[n], q[n + 1], p[n + 1], n + 1, c * 2 + 1);
      }
      // boulders at the foot of the rock and tufts on the lip
      const roll = noise(c, 50);
      if (roll < 0.34) {
        const r = 0.055 + 0.085 * noise(c, 51),
          f = 0.2 + 0.7 * noise(c, 52),
          b = ball(rock, [0x74695e, 0x8b7f71, 0x5f564e][c % 3], p[3][0] * (1 - f) + p[4][0] * f, -0.29, p[3][2] * (1 - f) + p[4][2] * f, r * 1.15, r * 0.85, r);
        b.rotation.set(roll * 9, c, roll * 5);
        if (roll < 0.14) ball(rock, 0x9c8f80, p[4][0], -0.315, p[4][2], r * 0.6, r * 0.45, r * 0.55).rotation.y = c;
      } else if (roll > 0.72) ball(rock, c % 2 ? 0x7f9440 : 0x6b8236, p[1][0], -0.012, p[1][2], 0.05, 0.03, 0.045).rotation.y = c;
    }
  }
  function finishMap() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(top, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    mesh(world, geo, relief.ground(new T.MeshBasicMaterial({ map: chart }), chartBefore, flood));
    coastline();
    bake(rock);
  }
  // Six strongholds. The apron, entry arch and steps share a footprint, while
  // the skyline, roof profile and masonry depend on the founding faction.
  const MASONRY = [
    [0xf3dcab, 0xe6a348, 0x195298, 0xffcb58, 0xb4926d],
    [0xffedbe, 0xd7b652, 0x1b8c76, 0x7affda, 0xb0a379],
    [0x625451, 0xd98735, 0x343543, 0xff9f11, 0x382f32],
    [0x873f25, 0xe6ae5b, 0xb4311a, 0xff8a1b, 0x4d3021],
    [0x493b60, 0xa08cbd, 0x262039, 0xd874ff, 0x302b42],
    [0x412b38, 0xc35329, 0x741629, 0xff6611, 0x231e2b],
  ];
  function fortress(p, f) {
    const [stone, rim, roof, fire, shade] = MASONRY[f];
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
      ancientTree(p, stone, shade, fire);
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
  // A clump of leaves: a rough boulder of flat planes, flat below, pale where the light falls and dark underneath.
  function clump(p, x, y, z, r, type, turn) {
    const geo = new T.IcosahedronGeometry(1, 1),
      pos = geo.attributes.position,
      rgb = [],
      c = new T.Color(),
      [a, b, d] = [0, 1, 2].map(() => new T.Vector3()),
      wild = (q, k) => {
        const v = sin(q.x * 12.9 + q.y * 78.2 + q.z * 37.7 + turn * 5.1 + k) * 43758.5;
        return v - Math.floor(v) - 0.5;
      };
    for (let i = 0; i < pos.count; i++) {
      a.fromBufferAttribute(pos, i);
      a.set(Math.round(a.x * 1e4) / 1e4, Math.round(a.y * 1e4) / 1e4, Math.round(a.z * 1e4) / 1e4);
      const k = 1 + 0.34 * wild(a, 0);
      pos.setXYZ(i, a.x * k, (a.y < 0 ? a.y * 0.42 : a.y * 0.74) * (1 + 0.2 * wild(a, 3)), a.z * k);
    }
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, i + 1);
      d.fromBufferAttribute(pos, i + 2);
      const mid = (a.y + b.y + d.y) / 3,
        face = b.clone().sub(a).cross(d.clone().sub(a)).normalize(),
        light = face.y * 0.6 + mid * 0.5 + face.x * 0.22 + 0.24 * wild(a, 9);
      c.setHex(pineColors[type][light > 0.92 ? 4 : light > 0.55 ? 3 : light > 0.12 ? 2 : light > -0.3 ? 1 : 0]).multiplyScalar(1 + 0.16 * wild(b, 5));
      for (let k = 0; k < 3; k++) rgb.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    const m = mesh(p, geo, paint, x, y, z);
    m.scale.setScalar(r);
    m.rotation.y = turn;
    return m;
  }
  // The palace of the elves is one ancient tree: a thick twisted trunk on a mossy crag, roots that grip the rock,
  // and boughs that carry a wide roof of leaves with lanterns below it.
  function ancientTree(p, stone, shade, fire) {
    const wood = [0x5a3a22, 0x6d4729, 0x7d5431],
      limb = (points, r0, r1, sides = 7) =>
        points.slice(1).forEach((to, k) => {
          const from = points[k],
            r = (u) => r0 + (r1 - r0) * u;
          rod(p, wood[k % 3], from, to, r(k / (points.length - 1)), r((k + 1) / (points.length - 1)), sides);
          ball(p, wood[(k + 1) % 3], ...to, ...[0, 0, 0].map(() => r((k + 1) / (points.length - 1)) * 1.02));
        });
    // the crag, higher at the back, with moss on its ledges
    for (const [x, y, z, w, h, d, c] of [
      [0, 0.2, -0.5, 0.6, 0.2, 0.4, 0], [-0.42, 0.2, -0.36, 0.3, 0.19, 0.27, 1], [0.44, 0.17, -0.4, 0.31, 0.16, 0.26, 0],
      [0.27, 0.27, -0.66, 0.3, 0.19, 0.2, 1], [-0.24, 0.28, -0.7, 0.31, 0.18, 0.2, 0], [-0.66, 0.13, -0.2, 0.17, 0.11, 0.15, 0], [0.68, 0.12, -0.18, 0.16, 0.1, 0.16, 1],
    ]) {
      ball(p, c ? 0x7d7a6c : 0x928d7b, x, y, z, w, h, d).rotation.y = x * 7;
      ball(p, c ? 0x4f7829 : 0x5f8d30, x, y + h * 0.66, z - 0.01, w * 0.74, h * 0.42, d * 0.74).rotation.y = x * 5;
    }
    // the trunk leans and turns; three strands wind round it
    const heart = [[0.02, 0.2, -0.42], [-0.07, 0.48, -0.4], [-0.02, 0.74, -0.43], [0.09, 0.98, -0.42]];
    limb(heart, 0.27, 0.15, 8);
    for (let k = 0; k < 3; k++)
      limb(
        Array.from({ length: 6 }, (_, j) => {
          const u = j / 5,
            a = k * 2.09 + u * 2.7,
            at = Math.min(2.999, u * 3),
            q = heart[Math.floor(at)],
            w = heart[Math.floor(at) + 1],
            r = 0.25 - 0.13 * u;
          return [0, 1, 2].map((n) => q[n] + (w[n] - q[n]) * (at % 1) + (n === 0 ? r * sin(a) : n === 2 ? r * cos(a) : 0));
        }),
        0.085,
        0.055,
        5,
      );
    // roots run out over the rock and down to the ground
    for (const [a, far] of [[-2.5, 0.62], [-1.75, 0.82], [-1.05, 0.72], [-0.62, 0.62], [0.62, 0.62], [1.05, 0.74], [1.7, 0.8], [2.4, 0.62]]) {
      const at = (r, y, turn = 0) => [r * sin(a + turn), y, -0.42 + r * 0.78 * cos(a + turn)];
      limb([at(0.13, 0.46), at(0.3, 0.37, 0.12), at(far * 0.7, 0.27, -0.1), at(far, 0.09, 0.06)], 0.085, 0.024, 5);
    }
    // boughs, each with its clumps: [way out, clumps x y z r type]
    const boughs = [
      [[[0.09, 0.98, -0.42], [-0.26, 1.2, -0.34], [-0.72, 1.3, -0.26]], [[-0.86, 1.35, -0.26, 0.25, 0], [-0.62, 1.47, -0.4, 0.27, 2], [-0.68, 1.4, -0.06, 0.18, 0], [-0.98, 1.24, -0.14, 0.13, 2]]],
      [[[0.09, 0.98, -0.42], [0.38, 1.14, -0.36], [0.72, 1.16, -0.28]], [[0.8, 1.2, -0.28, 0.24, 2], [0.56, 1.36, -0.4, 0.28, 0], [0.7, 1.24, -0.06, 0.16, 0], [0.98, 1.1, -0.2, 0.12, 0]]],
      [[[0.09, 0.98, -0.42], [0.04, 1.26, -0.24], [-0.14, 1.4, 0]], [[-0.24, 1.46, 0, 0.25, 0], [0.16, 1.42, -0.06, 0.24, 2], [-0.44, 1.4, 0.06, 0.15, 2], [0.4, 1.36, 0.02, 0.15, 0]]],
      [[[0.09, 0.98, -0.42], [0.14, 1.26, -0.56], [0.06, 1.44, -0.78]], [[-0.22, 1.46, -0.78, 0.28, 1], [0.26, 1.42, -0.76, 0.29, 1], [-0.56, 1.42, -0.7, 0.2, 1], [0.58, 1.34, -0.66, 0.19, 1]]],
      [[[0.09, 0.98, -0.42], [0, 1.36, -0.42], [-0.06, 1.64, -0.42]], [[-0.06, 1.74, -0.42, 0.34, 0], [-0.32, 1.64, -0.3, 0.25, 2], [0.26, 1.62, -0.44, 0.27, 2], [-0.12, 1.66, -0.14, 0.2, 0], [0.14, 1.84, -0.52, 0.18, 2]]],
    ];
    boughs.forEach(([way, leaves], k) => {
      limb(way, 0.11, 0.045, 6);
      leaves.forEach(([x, y, z, r, type], j) => clump(p, x, y, z, r, type, k * 1.7 + j * 2.3));
    });
    // lanterns on thin cords under the leaves, and lit windows in the trunk
    for (const [x, y, z, drop] of [[-0.92, 1.24, -0.18, 0.2], [-0.72, 1.3, -0.08, 0.36], [-0.5, 1.34, 0.04, 0.24], [0.86, 1.1, -0.18, 0.2], [0.66, 1.2, -0.06, 0.34], [0.4, 1.3, 0.04, 0.22], [-0.26, 1.36, 0.1, 0.32]]) {
      cy(p, gold, x, y - drop / 2, z, 0.005, drop, 0.005, 4);
      cy(p, gold, x, y - drop, z, 0.01, 0.02, 0.026, 6);
      shard(p, x, y - drop - 0.055, z, 0.05, fire);
    }
    for (const [x, y, z, turn, s] of [[-0.05, 0.62, -0.19, -0.1, 1], [0.21, 0.84, -0.33, 0.8, 0.62], [-0.29, 0.44, -0.24, -0.6, 0.62]]) {
      const w = g(p, x, y, z);
      w.rotation.y = turn;
      w.scale.setScalar(s);
      // a pointed arch
      for (const [c, k, q] of [[0x3c2614, 1, 0], [0xffd76a, 0.68, 0.02]]) {
        box(w, c, 0, -0.03, q, 0.11 * k, 0.13 * k, 0.05);
        box(w, c, 0, -0.03 + 0.065 * k, q, 0.0778 * k, 0.0778 * k, 0.05).rotation.z = pi / 4;
      }
    }
    // two worn pillars mark the way in
    for (const j of [-1, 1]) {
      cy(p, shade, 0.4 * j, 0.19, 0.06, 0.05, 0.24, 0.062, 6);
      cy(p, stone, 0.4 * j, 0.33, 0.06, 0.064, 0.05, 0.05, 6);
      shard(p, 0.4 * j, 0.43, 0.06, 0.066, fire);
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
    // Five skirts of nine boughs. Each bough is one plane that folds down at its tip, a little lighter on the sunny side.
    const N = 9;
    for (let j = 0; j < 5; j++) {
      const radius = 0.3 - j * 0.049,
        base = 0.12 + j * 0.155,
        top = Math.min(1, base + 0.36 - j * 0.02),
        phase = 0.61 * j + type;
      const ring = (r, y, off = 0, wild = 0) =>
        Array.from({ length: N }, (_, k) => {
          const a = phase + ((k + off) * 2 * pi) / N,
            s = r * (1 + wild * (rand() - 0.5));
          return [s * cos(a), y + wild * 0.1 * (rand() - 0.5), s * sin(a)];
        });
      const neck = ring(radius * 0.3, base + (top - base) * 0.62),
        hem = ring(radius * 0.9, base + 0.055),
        tip = ring(radius, base, 0.5, 0.16);
      for (let k = 0; k < N; k++) {
        const q = (k + 1) % N,
          a = phase + ((k + 0.5) * 2 * pi) / N,
          light = 0.93 + 0.13 * cos(a - 0.9) + 0.07 * (rand() - 0.5);
        tri(neck[q], neck[k], [0, top, 0], colors[j], light * 1.05);
        tri(hem[q], hem[k], neck[k], colors[j], light);
        tri(hem[q], neck[k], neck[q], colors[j], light * 1.02);
        tri(tip[k], hem[k], hem[q], colors[j], light * 1.12);
        tri(hem[k], tip[k], [0, base + 0.09, 0], colors[j], 0.42);
        tri(tip[k], hem[q], [0, base + 0.09, 0], colors[j], 0.42);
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
    const district = nth(i),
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
  /* What the stages of a castle, a mine and a harbour add to the picture, one after the other. */
  const built = (v) => v.fort || v.level > 0;
  function turret(p, f, x, z, r, h, cap, top) {
    const [stone, rim, roof, fire, shade] = MASONRY[f],
      q = g(p, x, 0, z),
      sides = f === 2 ? 4 : f === 3 ? 6 : 8;
    cy(q, stone, 0, h / 2, 0, r * 0.86, h, r, sides);
    for (const u of [0.1, 0.55]) cy(q, u < 0.5 ? shade : rim, 0, h * u, 0, r * (1.05 - 0.12 * u), 0.03, r * (1.07 - 0.12 * u), sides);
    for (let k = 0; k < 4; k++) {
      const w = g(q);
      w.rotation.y = (k * pi) / 2 + (f === 2 ? pi / 4 : 0);
      box(w, dark, 0, h * 0.74, r * 0.8, r * 0.36, h * 0.2, 0.03);
      box(w, fire, 0, h * 0.74, r * 0.82, r * 0.18, h * 0.14, 0.03);
    }
    cy(q, shade, 0, h, 0, r * 1.2, 0.05, r * 0.95, sides);
    for (let k = 0; k < 8; k++) {
      const a = (k * pi) / 4;
      if (f === 3) cy(q, ivory, r * 1.05 * sin(a), h + 0.07, r * 1.05 * cos(a), 0.002, 0.12, 0.022, 5);
      else box(q, stone, r * 1.03 * sin(a), h + 0.052, r * 1.03 * cos(a), r * 0.42, 0.06, r * 0.34).rotation.y = a;
    }
    if (!cap) return q;
    cy(q, top || roof, 0, h + 0.05 + cap / 2, 0, 0.006, cap, r * 1.02, sides);
    cy(q, gold, 0, h + cap + 0.08, 0, 0.003, 0.1, 0.014, 6);
    shard(q, 0, h + cap + 0.13, 0, 0.045, fire);
    return q;
  }
  // six sides of a castle ward: middle of the side, along it, and which way it looks
  const ward = (n) => {
    const a = (n * pi) / 3 + pi / 6;
    return { x: 1.02 * cos(a), z: 1.02 * sin(a), u: -sin(a), v: cos(a), turn: pi / 2 - a };
  };
  const STAGES = {
    Burg: [
      // an outer wall with a gate
      (p, i) => {
        const f = realmOf(i),
          [stone, rim, , fire, shade] = MASONRY[f];
        for (let n = 0; n < 6; n++) {
          const { x, z, u, v, turn } = ward(n);
          for (let j = -3; j <= 3; j++) {
            if (n === 1 && Math.abs(j) < 2) continue;
            const q = g(p, x + u * j * 0.145, 0, z + v * j * 0.145);
            q.rotation.y = turn;
            if (f === 3) {
              for (const k of [-1, 0, 1]) {
                const h = 0.25 + 0.04 * ((j + k + 9) % 3);
                cy(q, (j + k) % 2 ? stone : shade, k * 0.048, h / 2, 0, 0.022, h, 0.027, 6);
                cy(q, ivory, k * 0.048, h + 0.035, 0, 0.001, 0.075, 0.022, 5);
              }
              box(q, iron, 0, 0.17, 0.028, 0.146, 0.026, 0.012);
              continue;
            }
            box(q, stone, 0, 0.11, 0, 0.146, 0.22, 0.075);
            box(q, shade, 0, 0.028, 0.004, 0.147, 0.056, 0.086);
            box(q, rim, 0, 0.228, 0, 0.148, 0.022, 0.092);
            box(q, stone, 0, 0.268, 0, 0.075, 0.06, 0.08);
            box(q, dark, 0, 0.135, 0.036, 0.02, 0.07, 0.012);
            if (f === 1) ball(q, j % 2 ? 0x6da332 : 0x97be35, 0.04, 0.06, 0.055, 0.055, 0.045, 0.035);
            if (f === 5 || f === 2) cy(q, f === 5 ? 0xce3815 : rim, 0.073, 0.29, 0, 0.002, 0.11, 0.022, 5);
          }
        }
        for (const j of [-1, 1]) {
          const q = turret(p, f, j * 0.3, 1.0, 0.075, 0.36, 0);
          shard(q, 0, 0.45, 0, 0.07, fire);
          shard(q, 0.02, 0.43, 0.015, 0.045, rim);
        }
      },
      // a barracks with a drill yard
      (p, i) => {
        const f = realmOf(i),
          [stone, rim, roof, fire, shade] = MASONRY[f],
          q = g(p, 0.9, 0, 0.12);
        q.rotation.y = pi / 2 - 0.12;
        q.scale.setScalar(1.1);
        box(q, shade, 0, 0.03, 0, 0.42, 0.06, 0.25);
        box(q, stone, 0, 0.17, 0, 0.39, 0.26, 0.22);
        pitched(q, 0.29, 0.42, 0.15, 0.26, roof, rim);
        for (const x of [-0.13, 0.13]) {
          box(q, dark, x, 0.19, 0.112, 0.062, 0.1, 0.012);
          box(q, fire, x, 0.19, 0.117, 0.036, 0.074, 0.012);
        }
        box(q, bark, 0, 0.11, 0.113, 0.085, 0.16, 0.016);
        cy(q, shade, 0.15, 0.42, -0.04, 0.025, 0.2, 0.03, 6);
        // crossed blades over the door, a rack of spears beside it
        for (const j of [-1, 1]) {
          const s = g(q, 0, 0.25, 0.125);
          s.rotation.z = j * 0.8;
          box(s, steel, 0, 0.012, 0, 0.014, 0.12, 0.008);
          box(s, gold, 0, -0.045, 0, 0.044, 0.01, 0.012);
        }
        for (let k = 0; k < 4; k++) rod(p, k % 2 ? 0x8a5a2b : bark, [0.6 + k * 0.035, 0, 0.78], [0.6 + k * 0.035, 0.3, 0.74], 0.007);
        for (let k = 0; k < 4; k++) cy(p, steel, 0.6 + k * 0.035, 0.32, 0.737, 0.001, 0.06, 0.012, 4);
        box(p, bark, 0.652, 0.2, 0.735, 0.17, 0.016, 0.016);
        for (const [x, z] of [[-0.56, 0.8], [-0.68, 0.62]]) {
          cy(p, bark, x, 0.1, z, 0.012, 0.2, 0.016, 6);
          cy(p, 0xd8b465, x, 0.17, z, 0.034, 0.12, 0.04, 8);
          ball(p, 0xe8c87a, x, 0.26, z, 0.028, 0.03, 0.028);
          box(p, bark, x, 0.2, z, 0.14, 0.014, 0.014);
          cy(p, palette[f], x, 0.17, z + 0.042, 0.03, 0.006, 0.03, 10).rotation.x = pi / 2;
        }
      },
      // towers on the corners of the wall
      (p, i) => {
        for (let k = 0; k < 6; k++) turret(p, realmOf(i), 1.09 * cos((k * pi) / 3), 1.09 * sin((k * pi) / 3), 0.135, k > 3 ? 0.62 : 0.5, 0.26);
      },
      // ballistas behind the wall and banners on it
      (p, i) => {
        const f = realmOf(i),
          [, rim, , , shade] = MASONRY[f];
        for (const [x, z, a] of [[-0.42, 0.93, -0.3], [0.45, 0.93, 0.3], [-0.92, 0.28, -1.15], [0.8, 0.52, 0.9]]) {
          const q = g(p, x, 0, z);
          q.rotation.y = a;
          cy(q, shade, 0, 0.16, 0, 0.075, 0.32, 0.095, 6);
          cy(q, rim, 0, 0.325, 0, 0.09, 0.022, 0.09, 6);
          const b = g(q, 0, 0.385, 0);
          b.rotation.x = -0.2;
          box(b, bark, 0, 0, 0.01, 0.036, 0.034, 0.24);
          for (const j of [-1, 1]) {
            rod(b, 0x9a6230, [0, 0.012, 0.1], [j * 0.125, 0.018, 0.045], 0.014, 0.008);
            rod(b, 0xe8dcc0, [j * 0.125, 0.018, 0.045], [0, 0.018, -0.07], 0.0035);
          }
          rod(b, 0xcaa56a, [0, 0.026, -0.08], [0, 0.026, 0.17], 0.006);
          cy(b, steel, 0, 0.026, 0.19, 0.001, 0.05, 0.015, 4).rotation.x = pi / 2;
        }
        for (const n of [0, 2, 3, 5]) {
          const { x, z } = ward(n);
          cy(p, gold, x, 0.42, z, 0.009, 0.84, 0.014, 6);
          ball(p, gold, x, 0.85, z, 0.024, 0.03, 0.024);
          plate(g(p, x, 0.78, z), palette[f], [[0, 0.04], [0.25, 0.03], [0.19, -0.06], [0.25, -0.15], [0, -0.14]], 0, 0.012);
        }
      },
      // two towers with golden roofs behind the keep, joined by a bridge under a crown
      (p, i) => {
        const f = realmOf(i),
          [stone, , , fire, shade] = MASONRY[f];
        for (const j of [-1, 1]) {
          turret(p, f, j * 0.5, -0.86, 0.165, 1.62, 0.46, gold);
          const q = g(p, j * 0.5, 1.98, -0.86);
          plate(q, palette[f], [[0, 0.32], [j * 0.36, 0.29], [j * 0.27, 0.21], [j * 0.36, 0.12], [0, 0.14]], 0, 0.012);
          cy(q, gold, 0, 0.16, 0, 0.008, 0.36, 0.012, 6);
        }
        box(p, stone, 0, 1.3, -0.86, 0.74, 0.075, 0.13);
        box(p, shade, 0, 1.25, -0.86, 0.74, 0.03, 0.09);
        for (let k = -3; k <= 3; k++) box(p, stone, k * 0.1, 1.365, -0.81, 0.055, 0.06, 0.03);
        const crown = g(p, 0, 1.92, -0.86);
        cy(crown, 0xc98a1d, 0, 0, 0, 0.2, 0.075, 0.185, 16);
        for (const y of [-0.04, 0.04]) cy(crown, gold, 0, y, 0, 0.212, 0.018, 0.208, 16);
        for (let k = 0; k < 8; k++) {
          const a = (k * pi) / 4,
            h = k % 2 ? 0.1 : 0.17;
          cy(crown, gold, 0.19 * sin(a), 0.045 + h / 2, 0.19 * cos(a), 0.004, h, 0.042, 4);
          shard(crown, 0.19 * sin(a), 0.06 + h, 0.19 * cos(a), 0.03, k % 2 ? ivory : fire);
          ball(crown, k % 2 ? fire : 0xb01828, 0.203 * sin(a), 0, 0.203 * cos(a), 0.02, 0.022, 0.02);
        }
        cy(p, gold, 0, 1.6, -0.86, 0.02, 0.56, 0.03, 8);
      },
    ],
    Mine: [
      // a winding tower on the hill
      (p) => {
        const q = g(p, 0.02, 0.66, -0.6);
        for (const x of [-1, 1]) {
          for (const z of [-1, 1]) rod(q, 0x8a5a2b, [x * 0.23, -0.2, z * 0.18], [x * 0.09, 0.56, z * 0.07], 0.024, 0.018);
          for (const [a, b] of [[0, 0.24], [0.24, 0.48]]) {
            const w = (y) => 0.2 - 0.19 * y;
            rod(q, bark, [-w(a), a, x * w(a) * 0.78], [w(b), b, x * w(b) * 0.78], 0.011);
            rod(q, bark, [w(a), a, x * w(a) * 0.78], [-w(b), b, x * w(b) * 0.78], 0.011);
          }
        }
        for (const y of [0.24, 0.48]) for (const z of [-1, 1]) box(q, 0x7a4a22, 0, y, z * (0.155 - 0.14 * y), 0.42 - 0.36 * y, 0.028, 0.028);
        box(q, 0x7a4a22, 0, 0.575, 0, 0.27, 0.035, 0.22);
        // the wheel
        const w = g(q, 0, 0.73, 0.02);
        for (let k = 0; k < 12; k++) {
          const a = (k * pi) / 6,
            b = a + pi / 6;
          rod(w, iron, [0.15 * cos(a), 0.15 * sin(a), 0], [0.15 * cos(b), 0.15 * sin(b), 0], 0.017);
          if (k % 2) rod(w, 0xb98944, [0, 0, 0], [0.15 * cos(a), 0.15 * sin(a), 0], 0.009);
        }
        cy(w, gold, 0, 0, 0, 0.03, 0.08, 0.03, 10).rotation.x = pi / 2;
        for (const x of [-1, 1]) rod(q, 0x8a5a2b, [x * 0.12, 0.58, 0.02], [0, 0.75, 0.02], 0.016);
        rod(q, 0xd9c28c, [0.15, 0.73, 0.02], [0.17, -0.1, 0.06], 0.007);
        for (const x of [-1, 1]) box(q, 0xa03a2a, x * 0.09, 0.945, 0.02, 0.23, 0.02, 0.27).rotation.z = -x * 0.62;
        for (const x of [-1, 1]) for (const z of [-1, 1]) rod(q, bark, [x * 0.12, 0.58, z * 0.09], [x * 0.12, 0.9, z * 0.09], 0.01);
      },
      // a smelter: glowing mouth, chimney, ingots cooling in front
      (p) => {
        const q = g(p, -0.76, 0, -0.06);
        q.rotation.y = 0.5;
        for (let k = 0; k < 5; k++) cy(q, k % 2 ? 0x8d5a45 : 0x774637, 0, 0.05 + k * 0.09, 0, 0.17 - k * 0.018, 0.092, 0.186 - k * 0.018, 9);
        cy(q, 0x5b534f, 0, 0.475, 0, 0.115, 0.035, 0.11, 9);
        cy(q, 0x6b4335, 0, 0.68, 0, 0.06, 0.4, 0.085, 8);
        cy(q, 0x3a2f2c, 0, 0.885, 0, 0.078, 0.035, 0.07, 8);
        shard(q, 0, 0.93, 0, 0.055, 0xff8a1b);
        box(q, 0x2a1512, 0, 0.12, 0.165, 0.15, 0.17, 0.03);
        box(q, 0xff7a18, 0, 0.1, 0.176, 0.105, 0.12, 0.024);
        box(q, 0xffd36a, 0, 0.075, 0.186, 0.06, 0.06, 0.02);
        for (const j of [-1, 1]) box(q, 0x9b9183, j * 0.095, 0.12, 0.165, 0.04, 0.2, 0.06);
        box(q, 0x9b9183, 0, 0.225, 0.165, 0.23, 0.04, 0.065);
        for (let k = 0; k < 6; k++) box(q, k % 2 ? gold : 0xffe08a, -0.09 + (k % 3) * 0.075, 0.018 + (k > 2 ? 0.034 : 0), 0.33, 0.062, 0.032, 0.036);
        box(q, bark, -0.24, 0.03, 0.27, 0.12, 0.06, 0.1);
        for (let k = 0; k < 4; k++) ball(q, 0x2f2a2a, -0.27 + 0.024 * k, 0.07, 0.26 + 0.02 * (k % 2), 0.028, 0.022, 0.026);
      },
      // the great vein: crystals of gold break out of the rock, guarded chests in front
      (p) => {
        for (const [x, y, z, s, a, b] of [[0.5, 0.5, -0.5, 0.21, 0.3, -0.35], [0.68, 0.3, -0.4, 0.15, 0.2, -0.75], [0.34, 0.52, -0.42, 0.14, 0.5, -0.1], [-0.46, 0.46, -0.42, 0.17, 0.4, 0.4], [-0.3, 0.42, -0.3, 0.11, 0.6, 0.15]])
          shard(p, x, y, z, s, s > 0.16 ? gold : 0xffe08a).rotation.set(a, x * 5, b);
        const q = g(p, 0.42, 0, 0.5);
        for (let k = 0; k < 34; k++) {
          const r = 0.17 * Math.sqrt((k % 17) / 17),
            y = k < 17 ? 0.02 : 0.055 + 0.03 * (1 - r / 0.17);
          ball(q, k % 3 ? gold : 0xffe08a, r * (k < 17 ? 1 : 0.6) * sin(k * 2.4), y, r * (k < 17 ? 1 : 0.6) * cos(k * 2.4), 0.04, 0.026, 0.038);
        }
        for (const [x, z, a] of [[-0.24, 0.02, 0.4], [0.22, -0.1, -0.5]]) {
          const c = g(q, x, 0, z);
          c.rotation.y = a;
          box(c, 0x7a4a22, 0, 0.05, 0, 0.18, 0.1, 0.12);
          for (const j of [-1, 0, 1]) box(c, gold, j * 0.075, 0.052, 0, 0.018, 0.108, 0.126);
          for (let k = 0; k < 6; k++) ball(c, k % 2 ? gold : 0xffe08a, 0.06 * sin(k * 2.4), 0.105, 0.03 * cos(k * 2.4), 0.024, 0.018, 0.022);
          const lid = box(c, 0x8f5a2a, 0, 0.15, -0.07, 0.18, 0.035, 0.12);
          lid.rotation.x = -1;
        }
      },
    ],
    Hafen: [
      // a second berth with its own ship
      (p, i) => {
        const [ox, oz] = seaward(i),
          q = g(p);
        q.rotation.y = Math.atan2(ox, oz);
        const ship = vessel(g(q, -0.42, -0.31, 1.7), { sail: 0xc8402c });
        ship.rotation.y = pi / 2;
        ship.scale.setScalar(0.78);
        rod(q, 0xd9c28c, [-0.135, 0.08, 1.42], [-0.29, -0.07, 1.5], 0.007);
        for (const [x, z, s, c] of [[-0.07, 1.15, 0.09, 0], [0.04, 1.2, 0.07, 1], [-0.06, 2.05, 0.08, 1]]) box(q, c ? 0xb98944 : 0x9a6230, x, 0.05 + s / 2, z, s, s, s).rotation.y = z * 3;
      },
      // a crane at the end of a wide quay
      (p, i) => {
        const [ox, oz] = seaward(i),
          q = g(p);
        q.rotation.y = Math.atan2(ox, oz);
        for (let k = 0; k < 6; k++) box(q, k % 2 ? 0xa9763d : 0x8a5a2b, 0, 0.04, 2.4 + k * 0.085, 0.86, 0.032, 0.082);
        for (const x of [-0.38, 0, 0.38]) for (const z of [2.44, 2.8]) cy(q, 0x5a3a1c, x, -0.13, z, 0.028, 0.46, 0.032, 6);
        const c = g(q, -0.24, 0.05, 2.6);
        cy(c, 0x59636e, 0, 0.03, 0, 0.12, 0.06, 0.13, 10);
        rod(c, 0x7a4a22, [0, 0.05, 0], [0, 0.78, 0], 0.034, 0.024);
        rod(c, 0x8a5a2b, [0, 0.62, 0], [0.42, 0.93, 0.08], 0.024, 0.016);
        rod(c, bark, [0, 0.36, 0], [0.24, 0.8, 0.046], 0.014);
        rod(c, 0xd9c28c, [0, 0.79, 0], [0.42, 0.93, 0.08], 0.006);
        rod(c, 0xd9c28c, [0.42, 0.92, 0.08], [0.42, 0.46, 0.08], 0.006);
        box(c, 0xb98944, 0.42, 0.41, 0.08, 0.13, 0.11, 0.13);
        for (const j of [-1, 1]) box(c, iron, 0.42 + j * 0.045, 0.41, 0.08, 0.012, 0.115, 0.136);
        for (let k = 0; k < 8; k++) rod(c, 0xb98944, [0, 0.26, 0.05], [0.09 * cos((k * pi) / 4), 0.26 + 0.09 * sin((k * pi) / 4), 0.05], 0.007);
        for (const [x, z, s] of [[0.3, 2.52, 0.12], [0.33, 2.7, 0.1], [0.19, 2.68, 0.09]]) box(q, s > 0.1 ? 0x9a6230 : 0xb98944, x, 0.055 + s / 2, z, s, s, s).rotation.y = z * 4;
        for (const x of [0.02, 0.1]) {
          cy(q, 0x9a6230, x, 0.115, 2.5, 0.042, 0.12, 0.038, 8);
          cy(q, iron, x, 0.115, 2.5, 0.045, 0.012, 0.045, 8);
        }
      },
      // the flagship, moored across the head of the quay
      (p, i) => {
        const [ox, oz] = seaward(i),
          q = g(p);
        q.rotation.y = Math.atan2(ox, oz);
        const ship = vessel(g(q, 0.05, -0.32, 3.16), { sail: 0xd9a13b });
        ship.scale.setScalar(1.22);
        for (const x of [-0.3, 0.36]) {
          rod(q, 0xd9c28c, [x, 0.08, 2.84], [x * 0.8, 0, 2.99], 0.008);
          cy(q, 0xe8dcc0, x, 0.09, 2.84, 0.03, 0.07, 0.034, 6);
          cy(q, bark, x, 0.24, 2.46, 0.012, 0.4, 0.016, 6);
          box(q, 0xffc45a, x, 0.46, 2.46, 0.05, 0.065, 0.05);
          cy(q, iron, x, 0.51, 2.46, 0.004, 0.04, 0.045, 6);
        }
      },
    ],
  };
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
    if (spans.length) seaBridges();
  }
  // Stone arches from shore to shore, a gate tower at either end: white for the knights, in the colours of the house beyond.
  const LONG = 1.6;
  const vault = (z) => 0.05 + 0.2 * (1 - (z / LONG) ** 2);
  function seaBridges() {
    for (const [f, { x, z, angle }] of spans.entries()) {
      const q = g(world, x, 0, z);
      q.rotation.y = angle;
      const stones = [0xb9ab95, 0xa89a86, 0xcabb9f],
        N = 26;
      for (let n = 0; n < N; n++) {
        const a = -LONG + (2 * LONG * n) / N,
          b = a + (2 * LONG) / N,
          mid = (a + b) / 2,
          lean = -Math.atan2(vault(b) - vault(a), b - a);
        const slab = (c, u, y, w, h, l = 1.04) => (box(q, c, u, vault(mid) + y, mid, w, h, (b - a) * l).rotation.x = lean);
        slab(stones[n % 3], 0, -0.05, 0.54, 0.09);
        slab(n % 2 ? 0x8f8371 : 0x9d907d, 0, 0.002, 0.42, 0.024, 0.93);
        for (const j of [-1, 1]) {
          slab(stones[(n + 1) % 3], j * 0.25, 0.045, 0.06, 0.1);
          if (n % 2) box(q, stones[2], j * 0.25, vault(mid) + 0.115, mid, 0.075, 0.06, 0.07);
        }
        // the arch below: its crown hangs between two piers
        const u = ((mid + LONG) / (2 * LONG)) * 4,
          sag = 0.3 * (1 - Math.sqrt(Math.max(0, 1 - (2 * (u - Math.floor(u)) - 1) ** 2)));
        if (sag > 0.02) box(q, stones[(n + 2) % 3], 0, vault(mid) - 0.09 - sag / 2, mid, 0.44, sag, (b - a) * 1.02);
      }
      for (const v of [-0.5, 0, 0.5]) {
        const p = v * LONG,
          top = vault(p) - 0.08;
        box(q, stones[1], 0, (top - 0.62) / 2, p, 0.42, top + 0.62, 0.17);
        // cutwaters part the current on both sides
        for (const j of [-1, 1]) cy(q, stones[0], j * 0.24, -0.31, p, 0.1, 0.46, 0.13, 5);
        for (const j of [-1, 1]) {
          cy(q, iron, j * 0.25, vault(p) + 0.2, p, 0.011, 0.2, 0.014, 6);
          box(q, 0xffc45a, j * 0.25, vault(p) + 0.32, p, 0.045, 0.06, 0.045);
          cy(q, iron, j * 0.25, vault(p) + 0.37, p, 0.004, 0.04, 0.042, 5);
        }
      }
      for (const end of [-1, 1]) {
        const ours = end < 0,
          roof = ours ? 0xe9e1cd : palette[f],
          at = end * (LONG - 0.02);
        for (const j of [-1, 1]) {
          const t = g(q, j * 0.36, 0, at);
          cy(t, ours ? 0xe5dcc6 : stones[0], 0, 0.2, 0, 0.115, 0.78, 0.14, 8);
          cy(t, ours ? gold : stones[2], 0, 0.6, 0, 0.145, 0.05, 0.135, 8);
          cy(t, roof, 0, 0.75, 0, 0.008, 0.26, 0.15, 8);
          ball(t, gold, 0, 0.9, 0, 0.022, 0.032, 0.022);
          box(t, 0xffc45a, 0, 0.42, end * 0.118, 0.035, 0.075, 0.02);
        }
        box(q, ours ? 0xe5dcc6 : stones[0], 0, 0.52, at, 0.6, 0.075, 0.11);
        for (let k = -2; k <= 2; k++) box(q, ours ? 0xe5dcc6 : stones[2], k * 0.12, 0.585, at, 0.06, 0.06, 0.11);
        // the banner over the way in
        plate(g(q, 0, 0.5, at + end * 0.066), ours ? 0xf6f1e4 : palette[f], [[-0.09, 0], [0.09, 0], [0.09, -0.15], [0, -0.21], [-0.09, -0.15]], 0, 0.008);
        ball(q, gold, 0, 0.42, at + end * 0.075, 0.03, 0.04, 0.01);
      }
      bake(q);
    }
  }
  function district(p, i, castle) {
    const f = realmOf(i);
    const stone = castle ? [0xe5ca9b, 0xffe6ba, 0x645154, 0x72381e, 0x675779, 0x462938][f] : 0xb49270;
    const cap = castle
      ? [0x194485, 0x148976, 0xb86a29, 0x992d17, 0x281e41, 0x982811][f]
      : [0xad4c27, 0x285378, 0x447275][nth(i) % 3];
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
    const kind = nth(i);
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
  // A hill with a timbered gallery you can look into, rails and a cart full of ore.
  function pithead(p, i) {
    const stone = [0x6f665f, 0x8a8075, 0x5b534f, 0x9b9183],
      // the rocks leave room for the gallery in their middle
      rocks = [
        [0, 0.36, -0.74, 0.52, 0.5, 0.27, 0],
        [-0.56, 0.13, -0.47, 0.34, 0.44, 0.33, 1],
        [0.56, 0.14, -0.49, 0.33, 0.48, 0.32, 2],
        [-0.2, 0.68, -0.52, 0.32, 0.22, 0.28, 3],
        [0.2, 0.66, -0.5, 0.3, 0.2, 0.26, 1],
        [-0.8, 0.06, -0.26, 0.2, 0.19, 0.18, 2],
        [0.82, 0.06, -0.26, 0.17, 0.17, 0.18, 3],
        [0.02, 0.86, -0.7, 0.2, 0.2, 0.17, 1],
        [0.03, 0.6, -0.22, 0.31, 0.11, 0.17, 2],
        [-0.42, 0.42, -0.36, 0.17, 0.19, 0.25, 0],
        [0.42, 0.42, -0.36, 0.17, 0.2, 0.25, 3],
      ];
    for (const [x, y, z, w, h, d, c] of rocks)
      ball(p, stone[c], x, y, z, w, h, d).rotation.set(0.1 * sin(i + x * 9), 0.35 * sin(x * 5 + i), 0.1 * cos(i + z * 7));
    // veins that glint on the faces of the rock
    for (let k = 0; k < 12; k++) {
      const [x, y, z, w, h, d] = rocks[[1, 2, 3, 4][k % 4]],
        a = -0.9 + 0.55 * (k % 3) + (k % 4 === 0 || k % 4 === 2 ? -0.3 : 0.7),
        up = 0.25 + 0.22 * ((k * 5) % 4);
      shard(p, x + w * 0.86 * sin(a) * cos(up), y + h * 0.86 * sin(up), z + d * 0.86 * cos(a) * cos(up), 0.05 + 0.016 * (k % 3), k % 3 ? gold : 0xffdf7a).rotation.set(1.1, a, 0.4);
    }
    // The gallery is hollow: floor, walls and roof grow darker the deeper it goes, frame by frame.
    const H = 0.46,
      dark = [0x30271f, 0x181311, 0x0c0a0a];
    for (let k = 0; k < 3; k++) {
      const z = -0.08 - k * 0.16;
      box(p, dark[k], 0, 0.006, z, 0.4, 0.012, 0.16);
      for (const j of [-1, 1]) box(p, dark[k], j * 0.215, H / 2, z, 0.05, H, 0.16);
      box(p, dark[k], 0, H + 0.02, z, 0.48, 0.05, 0.16);
    }
    box(p, 0x080608, 0, H / 2, -0.5, 0.44, H, 0.05);
    for (const [z, wood] of [[-0.17, 0x5d3c1f], [-0.32, 0x3a2615]]) {
      for (const j of [-1, 1]) box(p, wood, j * 0.172, H / 2, z, 0.045, H, 0.05);
      box(p, wood, 0, H - 0.025, z, 0.4, 0.05, 0.055);
    }
    box(p, 0xffb648, 0.1, 0.33, -0.3, 0.04, 0.055, 0.04);
    // hewn stones hold the hill back on both sides of the portal
    for (const j of [-1, 1])
      for (let k = 0; k < 4; k++) box(p, stone[(k + (j > 0 ? 1 : 3)) % 4], j * (0.315 - 0.012 * (k % 2)), 0.062 + k * 0.122, -0.07, 0.15 - 0.02 * (k % 2), 0.118, 0.15);
    // the portal: heavy posts, braces, a lintel and on it a crossed hammer and pick
    const door = g(p, 0, 0, 0.01);
    for (const j of [-1, 1]) {
      box(door, 0x8a5a2b, j * 0.215, 0.24, 0, 0.075, 0.48, 0.09);
      box(door, iron, j * 0.215, 0.05, 0, 0.088, 0.03, 0.102);
      box(door, iron, j * 0.215, 0.4, 0, 0.088, 0.03, 0.102);
      rod(door, 0xa9713a, [j * 0.2, 0.32, 0.02], [j * 0.09, 0.465, 0.02], 0.02);
      rod(door, 0x4d3018, [j * -0.1, 0.52, 0.075], [j * 0.1, 0.71, 0.075], 0.014);
      box(door, steel, j * 0.1, 0.71, 0.075, 0.115, 0.04, 0.04).rotation.z = -j * 0.76;
    }
    box(door, 0x9a6632, 0, 0.51, 0, 0.62, 0.085, 0.115);
    for (const j of [-1, 1]) box(door, iron, j * 0.285, 0.51, 0, 0.025, 0.095, 0.127);
    // rails run out of the dark, round the corner and end at a buffer
    const way = [[0, -0.46], [0, -0.04], [-0.035, 0.05], [-0.11, 0.105], [-0.22, 0.12], [-0.62, 0.12]],
      normal = way.map((_, k) => {
        const [x0, z0] = way[Math.max(0, k - 1)],
          [x1, z1] = way[Math.min(way.length - 1, k + 1)],
          l = Math.hypot(x1 - x0, z1 - z0);
        return [(z1 - z0) / l, -(x1 - x0) / l];
      });
    for (let k = 0; k + 1 < way.length; k++) {
      const [ax, az] = way[k],
        [bx, bz] = way[k + 1];
      for (const j of [-0.062, 0.062]) rod(p, 0x7d8994, [ax + j * normal[k][0], 0.032, az + j * normal[k][1]], [bx + j * normal[k + 1][0], 0.032, bz + j * normal[k + 1][1]], 0.0095);
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.075));
      for (let l = 0; l < n; l++) box(p, 0x6b4526, ax + ((bx - ax) * (l + 0.5)) / n, 0.016, az + ((bz - az) * (l + 0.5)) / n, 0.19, 0.018, 0.032).rotation.y = Math.atan2(bx - ax, bz - az);
    }
    for (const j of [-1, 1]) box(p, 0x8a5a2b, -0.635, 0.05, 0.12 + j * 0.06, 0.03, 0.1, 0.03);
    box(p, 0xb5482f, -0.625, 0.085, 0.12, 0.03, 0.04, 0.17);
    // The cart: a tub of light planks in an iron frame on four spoked wheels, heaped with ore.
    const cart = g(p, -0.42, 0.04, 0.12);
    cart.rotation.y = pi / 2;
    for (const v of [-1, 1]) {
      rod(cart, iron, [-0.085, 0.036, v * 0.07], [0.085, 0.036, v * 0.07], 0.009);
      for (const u of [-1, 1]) {
        cy(cart, 0x3d4650, u * 0.07, 0.036, v * 0.07, 0.042, 0.018, 0.042, 10).rotation.z = pi / 2;
        cy(cart, 0xa9b4bd, u * 0.081, 0.036, v * 0.07, 0.016, 0.012, 0.016, 8).rotation.z = pi / 2;
      }
    }
    box(cart, 0x3d4650, 0, 0.064, 0, 0.12, 0.022, 0.25);
    for (let k = 0; k < 4; k++) box(cart, k % 2 ? 0xc08a4c : 0xa8733a, 0, 0.09 + k * 0.034, 0, 0.142 + k * 0.016, 0.033, 0.232 + k * 0.014);
    for (const u of [-1, 1]) for (const v of [-1, 0, 1]) rod(cart, 0x4d5862, [u * 0.074, 0.07, v * 0.1], [u * 0.101, 0.212, v * 0.122], 0.011);
    for (const u of [-1, 1]) box(cart, 0x5d6973, u * 0.1, 0.212, 0, 0.022, 0.022, 0.296);
    for (const v of [-1, 1]) box(cart, 0x5d6973, 0, 0.212, v * 0.138, 0.2, 0.022, 0.022);
    for (const v of [-1, 1]) box(cart, 0x3d4650, 0, 0.066, v * 0.145, 0.03, 0.022, 0.05);
    for (let k = 0; k < 16; k++) {
      const r = Math.sqrt((k + 0.5) / 16),
        q = ball(cart, [gold, stone[2], 0xffdf7a, stone[0], gold][k % 5], 0.075 * r * sin(k * 2.4), 0.262 - 0.05 * r * r, 0.11 * r * cos(k * 2.4), 0.036, 0.032, 0.036);
      q.rotation.set(k, k * 2, 0);
    }
    // hoist on the other side, with a rope and a bucket
    const hoist = g(p, 0.62, 0, -0.02);
    for (const j of [-1, 1]) {
      rod(hoist, 0x8a5a2b, [j * 0.15, 0, 0.11], [0, 0.52, 0], 0.02);
      rod(hoist, 0x8a5a2b, [j * 0.15, 0, -0.11], [0, 0.52, 0], 0.02);
    }
    cy(hoist, 0x5a3a1c, 0, 0.52, 0, 0.055, 0.1, 0.055, 10).rotation.x = pi / 2;
    rod(hoist, 0xd9c28c, [0, 0.5, 0], [0, 0.17, 0], 0.007);
    cy(hoist, bark, 0, 0.13, 0, 0.06, 0.09, 0.045, 8);
    cy(hoist, 0x15120f, 0, 0.012, 0, 0.13, 0.02, 0.14, 10);
    // heaps of ore
    for (const [x, z, n] of [[0.44, 0.24, 7], [-0.86, 0.1, 6]])
      for (let k = 0; k < n; k++) ball(p, k % 4 === 0 ? gold : stone[k % 4], x + 0.09 * sin(k * 2.4), 0.03 + 0.022 * (k % 3), z + 0.07 * cos(k * 2.4), 0.05, 0.042, 0.047);
    // two lanterns hang from the ends of the lintel
    for (const x of [-0.285, 0.285]) {
      rod(p, iron, [x, 0.47, 0.075], [x, 0.41, 0.075], 0.006);
      box(p, 0xffc45a, x, 0.36, 0.075, 0.045, 0.06, 0.045);
      cy(p, iron, x, 0.405, 0.075, 0.004, 0.035, 0.04, 6);
    }
    for (const [x, z, h] of [[-0.86, -0.32, 0.4], [0.87, -0.42, 0.46], [0.72, -0.66, 0.36]]) pine(p, x, z, h, 0);
  }
  // The side of a coastal land that looks out to sea, best one the players can see from the table.
  function seaward(i) {
    const open = sides[i].filter((v) => v.other < 0).map(({ pts }) => [pts[6][0] - xz[i][0], pts[6][1] - xz[i][1]]);
    return open.sort((a, b) => b[1] - a[1])[0];
  }
  // A cog under sail, bow along +x: a lapstrake hull, a castle at the stern, one square sail full of wind.
  function vessel(p, { sail, trim = gold }) {
    const q = g(p),
      // along the hull: position, half beam, height of the rail
      ribs = [[-0.43, 0.092, 0.262], [-0.34, 0.125, 0.232], [-0.2, 0.148, 0.196], [0, 0.156, 0.176], [0.18, 0.146, 0.182], [0.31, 0.106, 0.206], [0.4, 0.055, 0.236], [0.455, 0.008, 0.268]],
      // from the keel to the rail: how wide and how high
      turn = [[0.12, 0], [0.56, 0.12], [0.82, 0.34], [0.95, 0.6], [1, 0.84], [0.98, 1]],
      at = ([x, w, h], [u, v], side, out = 0) => [x + (x > 0.2 ? 0.075 * v * v : x < -0.4 ? -0.03 * v : 0), v * h, side * (w * u + out)],
      wood = [0x4a2a1c, 0x6d3f20, 0x8f5528, 0xa9682f, 0xc4853f];
    const sheet = (list, color) => {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(list.flat(), 3));
      return mesh(q, geo, color);
    };
    for (let n = 0; n < 5; n++) {
      const list = [];
      for (const side of [-1, 1])
        for (let k = 0; k + 1 < ribs.length; k++) {
          // every plank stands out a little over the one below it
          const [a, b, c, d] = [at(ribs[k], turn[n], side, 0.009), at(ribs[k + 1], turn[n], side, 0.009), at(ribs[k + 1], turn[n + 1], side), at(ribs[k], turn[n + 1], side)];
          list.push(...(side > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
        }
      const [a, b, c, d] = [at(ribs[0], turn[n], -1, 0.009), at(ribs[0], turn[n], 1, 0.009), at(ribs[0], turn[n + 1], 1, 0.002), at(ribs[0], turn[n + 1], -1, 0.002)];
      sheet([...list, a, b, c, a, c, d], wood[n]);
    }
    // deck, seen from above, with darker seams
    const deck = [];
    for (let k = 0; k + 1 < ribs.length; k++) {
      const [a, b, c, d] = [at(ribs[k], turn[3], -1), at(ribs[k], turn[3], 1), at(ribs[k + 1], turn[3], 1), at(ribs[k + 1], turn[3], -1)];
      deck.push(a, b, c, a, c, d);
    }
    sheet(deck, 0xd9a866);
    for (let k = -2; k <= 2; k++) box(q, 0x9a6a36, -0.02, 0.112, k * 0.045, 0.42, 0.005, 0.006);
    // rail, wale and stem in the trim colour
    for (const side of [-1, 1])
      for (let k = 0; k + 1 < ribs.length; k++) {
        rod(q, trim, at(ribs[k], turn[5], side, 0.004), at(ribs[k + 1], turn[5], side, 0.004), 0.0095);
        rod(q, 0x3a2417, at(ribs[k], turn[4], side, 0.008), at(ribs[k + 1], turn[4], side, 0.008), 0.007);
      }
    rod(q, 0x3a2417, [0.44, 0, 0], [0.545, 0.33, 0], 0.017, 0.012);
    ball(q, trim, 0.552, 0.348, 0, 0.028, 0.034, 0.02);
    rod(q, 0x3a2417, [-0.42, 0, 0], [0.45, 0, 0], 0.014);
    // stern castle with lit windows, a door, a balustrade and a lantern
    box(q, 0x8f5528, -0.325, 0.235, 0, 0.19, 0.13, 0.215);
    for (const j of [-1, 0, 1]) {
      box(q, 0xffc861, -0.423, 0.245, j * 0.066, 0.008, 0.048, 0.038);
      box(q, trim, -0.426, 0.245, j * 0.066 + 0.033, 0.01, 0.07, 0.008);
    }
    for (const j of [-1, 1]) for (const u of [-0.37, -0.28]) box(q, 0xffc861, u, 0.245, j * 0.109, 0.034, 0.042, 0.006);
    box(q, 0x3a2417, -0.228, 0.222, 0, 0.008, 0.085, 0.05);
    box(q, 0xc4853f, -0.33, 0.306, 0, 0.215, 0.016, 0.24);
    for (const j of [-1, 1]) {
      for (let k = 0; k < 5; k++) cy(q, 0x6d3f20, -0.425 + k * 0.047, 0.333, j * 0.11, 0.006, 0.044, 0.007, 5);
      rod(q, trim, [-0.43, 0.357, j * 0.11], [-0.232, 0.357, j * 0.11], 0.008);
    }
    for (let k = -2; k <= 2; k++) cy(q, 0x6d3f20, -0.43, 0.333, k * 0.05, 0.006, 0.044, 0.007, 5);
    rod(q, trim, [-0.43, 0.357, -0.11], [-0.43, 0.357, 0.11], 0.008);
    cy(q, iron, -0.445, 0.4, 0, 0.005, 0.09, 0.006, 5);
    box(q, 0xffd977, -0.445, 0.457, 0, 0.03, 0.038, 0.03);
    cy(q, trim, -0.445, 0.485, 0, 0.002, 0.024, 0.026, 6);
    // rudder, anchor, barrels, a coil of rope and a crate
    box(q, 0x4a2a1c, -0.462, 0.085, 0, 0.05, 0.17, 0.016);
    for (const j of [-1, 1]) {
      rod(q, iron, [0.36, 0.17, j * 0.088], [0.36, 0.085, j * 0.098], 0.006);
      rod(q, iron, [0.33, 0.1, j * 0.1], [0.39, 0.1, j * 0.1], 0.008);
      for (let k = 0; k < 3; k++) ball(q, k % 2 ? sail : ivory, -0.11 + k * 0.105, 0.162, j * 0.158, 0.034, 0.034, 0.008);
    }
    for (const [x, z] of [[0.2, 0.05], [0.24, -0.03], [-0.13, 0.075]]) {
      cy(q, 0x9a6230, x, 0.142, z, 0.024, 0.062, 0.022, 8);
      cy(q, iron, x, 0.142, z, 0.0255, 0.007, 0.0255, 8);
    }
    box(q, 0xb98944, -0.12, 0.137, -0.065, 0.062, 0.054, 0.06).rotation.y = 0.3;
    cy(q, 0xe8dcc0, 0.31, 0.124, 0.0, 0.026, 0.018, 0.03, 9);
    // mast with a crow's nest, yard, forestay and shrouds with ratlines
    rod(q, 0x5a3a1c, [0.02, 0.1, 0], [0.02, 1.03, 0], 0.021, 0.012);
    cy(q, 0x8f5528, 0.02, 0.88, 0, 0.056, 0.058, 0.04, 9);
    cy(q, trim, 0.02, 0.91, 0, 0.06, 0.011, 0.06, 9);
    rod(q, 0x5a3a1c, [0.045, 0.815, -0.29], [0.045, 0.815, 0.29], 0.013);
    rod(q, 0x5a3a1c, [0.45, 0.24, 0], [0.7, 0.36, 0], 0.016, 0.009);
    rod(q, 0xcbb488, [0.02, 0.97, 0], [0.69, 0.355, 0], 0.0045);
    rod(q, 0xcbb488, [0.02, 0.97, 0], [-0.43, 0.36, 0], 0.0045);
    for (const j of [-1, 1]) {
      const foot = [-0.1, -0.04, 0.02];
      for (const x of foot) rod(q, 0xcbb488, [x, 0.185, j * 0.152], [0.02, 0.85, j * 0.012], 0.0045);
      for (let k = 1; k < 7; k++) {
        const u = k / 8;
        rod(q, 0xcbb488, [-0.1 + 0.12 * u, 0.185 + 0.665 * u, j * (0.152 - 0.14 * u)], [0.02, 0.185 + 0.665 * u, j * (0.152 - 0.14 * u)], 0.003);
      }
    }
    // the sail: panels in two colours, bellied by the wind, with a golden sun; both faces
    const cloth = (u, v) => [0.055 + 0.15 * sin(pi * (0.12 + 0.88 * v)) * (1 - (2 * u - 1) ** 2 * 0.55), 0.805 - 0.475 * v, (u - 0.5) * (0.55 - 0.06 * v)],
      W = 10,
      H = 6;
    for (const tone of [0, 1]) {
      const list = [];
      for (let i = 0; i < W; i++) {
        if (((i >> 1) + 1) % 2 !== tone) continue;
        for (let j = 0; j < H; j++) {
          const [a, b, c, d] = [cloth(i / W, j / H), cloth((i + 1) / W, j / H), cloth((i + 1) / W, (j + 1) / H), cloth(i / W, (j + 1) / H)];
          list.push(a, b, c, a, c, d, a, c, b, a, d, c);
        }
      }
      sheet(list, tone ? sail : 0xf4ead0);
    }
    for (const v of [0.02, 1]) for (let i = 0; i < W; i += 2) rod(q, v < 1 ? 0xe8dcc0 : trim, cloth(i / W, v), cloth((i + 2) / W, v), 0.0065);
    const badge = g(q, 0.202, 0.56, 0);
    badge.rotation.y = pi / 2;
    plate(badge, gold, Array.from({ length: 16 }, (_, k) => [(k % 2 ? 0.034 : 0.066) * sin((k * pi) / 8), (k % 2 ? 0.034 : 0.066) * cos((k * pi) / 8)]), 0, 0.006);
    for (const j of [-1, 1]) rod(q, 0xcbb488, cloth(j < 0 ? 0 : 1, 1), [-0.2, 0.2, j * 0.145], 0.0045);
    // jib before the mast and a long pennant above it
    const jib = [[0.13, 0.83, 0], [0.66, 0.36, 0], [0.33, 0.31, 0.05]];
    sheet([...jib, jib[0], jib[2], jib[1]], 0xf4ead0);
    plate(q, sail, [[0.02, 1.03], [-0.13, 1.045], [-0.26, 1.0], [-0.17, 0.99], [-0.24, 0.95], [0.02, 0.965]], 0, 0.008);
    ball(q, gold, 0.02, 1.05, 0, 0.017, 0.022, 0.017);
    return q;
  }
  // Quay houses on land; the jetty reaches over the edge into the sea with a ship alongside.
  function harbour(p, i) {
    const [ox, oz] = seaward(i),
      out = Math.atan2(ox, oz);
    // houses stand on the landward side, whichever way the sea lies
    const back = oz > 0.3 ? 0 : ox > 0 ? 0.5 : -0.5;
    cottage(p, -0.36 - back * 0.3, -0.52, 0.25, 0.78, 1);
    const store = g(p, 0.32 - back * 0.3, 0, -0.55);
    store.rotation.y = -0.2;
    box(store, 0x8a5a2b, 0, 0.17, 0, 0.5, 0.34, 0.34);
    for (let k = -3; k <= 3; k++) box(store, bark, k * 0.078, 0.17, 0.174, 0.014, 0.34, 0.012);
    box(store, 0x3a2617, 0, 0.13, 0.178, 0.17, 0.25, 0.014);
    for (const j of [-1, 1]) box(store, 0x2f6d86, 0, 0.42, j * 0.1, 0.58, 0.04, 0.29).rotation.x = j * 0.72;
    box(store, gold, 0, 0.525, 0, 0.6, 0.03, 0.04);
    // lighthouse
    const x = ox > 0 ? -0.8 : 0.8,
      light = g(p, x, 0, -0.18);
    for (let k = 0; k < 5; k++) cy(light, k % 2 ? 0xc8402c : 0xf3ead6, 0, 0.08 + k * 0.145, 0, 0.115 - k * 0.012, 0.146, 0.127 - k * 0.012, 10);
    cy(light, 0x3a4456, 0, 0.745, 0, 0.115, 0.028, 0.105, 10);
    cy(light, 0xffdd7a, 0, 0.81, 0, 0.052, 0.1, 0.052, 8);
    cy(light, 0xc8402c, 0, 0.905, 0, 0.004, 0.1, 0.09, 10);
    for (const [u, v, c] of [[-0.62, 0.2, 0], [-0.7, 0.32, 1], [0.6, 0.18, 1]]) {
      cy(p, c ? 0x9a6230 : 0x7a4a22, u, 0.065, v, 0.048, 0.13, 0.044, 8);
      cy(p, iron, u, 0.09, v, 0.054, 0.012, 0.054, 8);
    }
    for (const [u, v, s] of [[0.68, 0.32, 0.1], [0.57, 0.33, 0.08], [0.64, 0.31, 0.07]]) box(p, 0xb98944, u, s === 0.07 ? 0.135 : s / 2, v, s, s, s).rotation.y = u * 4;
    // jetty and ship, free to reach past the edge of the land
    const pier = extra(i, null);
    const q = g(pier);
    q.rotation.y = out;
    const from = 0.78,
      to = 2.36;
    for (let k = 0; k < 18; k++) box(q, k % 3 ? 0xa9763d : 0x8a5a2b, 0, 0.035, from + (k * (to - from)) / 17, 0.27, 0.03, 0.082);
    for (const j of [-1, 1])
      for (const z of [1.42, 1.86, 2.32]) {
        cy(q, 0x5a3a1c, j * 0.135, -0.13, z, 0.026, 0.46, 0.03, 6);
        cy(q, 0xe8dcc0, j * 0.135, 0.105, z, 0.028, 0.022, 0.028, 6);
      }
    rod(q, 0xd9c28c, [0.135, 0.09, 1.42], [0.135, 0.06, 1.86], 0.008);
    const ship = vessel(g(q, 0.42, -0.31, 1.86), { sail: 0x2f86a8 });
    ship.rotation.y = -pi / 2;
    ship.scale.setScalar(0.82);
    for (const z of [1.42, 2.32]) rod(q, 0xd9c28c, [0.135, 0.08, z], [0.3, -0.07, z + (z < 2 ? 0.12 : -0.12)], 0.007);
    bake(q);
  }
  // Broken pillars and half an arch of an older realm; the chest is there until somebody finds it.
  function ruin(p, i) {
    // low enough that whatever lies behind stays in view
    p = g(p);
    p.scale.y = 0.72;
    p.userData.site = i;
    const old = [0xcfc6ae, 0xb3aa94, 0xe2dac4, 0x8d8676],
      moss = [0x6f8f3e, 0x88a848, 0x567a34];
    for (let k = 0; k < 3; k++) cy(p, old[(k + 1) % 4], 0, 0.02 + k * 0.034, -0.46, 0.78 - k * 0.07, 0.036, 0.8 - k * 0.07, 9).scale.z = 0.56;
    [[-0.56, -0.5, 0.74], [-0.3, -0.72, 0.98], [0.3, -0.72, 0.95], [0.56, -0.5, 0.42], [-0.62, -0.2, 0.26]].forEach(([x, z, h], k) => {
      const q = g(p, x, 0.09, z);
      box(q, old[3], 0, 0.03, 0, 0.2, 0.07, 0.2);
      for (let n = 0; n * 0.17 < h; n++) cy(q, old[(n + k) % 3], 0.008 * sin(n * 3 + k), 0.145 + n * 0.17, 0.008 * cos(n * 5), 0.069, 0.166, 0.075, 8).rotation.y = n;
      if (h > 0.9) box(q, old[2], 0, h + 0.13, 0, 0.21, 0.07, 0.21);
      else cy(q, old[1], 0.01, h + 0.09, 0, 0.03, 0.09, 0.07, 6).rotation.z = 0.3;
      ball(q, moss[k % 3], 0.05, h * 0.62, 0.055, 0.045, 0.075, 0.035);
      ball(q, moss[(k + 1) % 3], -0.06, 0.07, 0.07, 0.075, 0.035, 0.06);
    });
    // the arch still stands on one side and has fallen on the other
    const arch = g(p, 0, 1.27, -0.72);
    for (let n = 0; n < 9; n++) {
      if (n === 6 || n === 7) continue;
      const a = pi - (n * pi) / 8;
      const b = box(arch, old[n % 3], 0.3 * cos(a), 0.3 * sin(a) - 0.1, 0, 0.125, 0.12, 0.17);
      b.rotation.z = a - pi / 2;
    }
    for (const [x, z, s, t] of [[0.17, -0.3, 0.12, 0.5], [0.42, -0.14, 0.1, 1.2], [-0.38, -0.02, 0.11, 2.2], [0.76, 0.05, 0.09, 0.2], [-0.8, 0.1, 0.08, 1]]) {
      const b = box(p, old[Math.round(s * 100) % 3], x, s * 0.4, z, s * 1.5, s, s * 1.2);
      b.rotation.set(0.2, t, 0.25);
    }
    const drum = cy(p, old[0], 0.72, 0.075, -0.24, 0.075, 0.34, 0.075, 8);
    drum.rotation.set(pi / 2, 0, 0.7);
    // ivy and young trees between the stones
    for (let k = 0; k < 9; k++) ball(p, moss[k % 3], 0.86 * sin(k * 2.4 + i), 0.035, -0.34 + 0.4 * cos(k * 2.4), 0.09, 0.06, 0.08);
    oak(p, -0.82, -0.42, 0.42);
    pine(p, 0.86, -0.5, 0.46, 1);
    // a chest heaped with splinters, right in the middle of the old altar, open lid included
    cy(p, old[1], 0, 0.125, -0.46, 0.31, 0.05, 0.34, 8).rotation.y = pi / 8;
    cy(p, old[2], 0, 0.18, -0.46, 0.25, 0.07, 0.27, 8).rotation.y = pi / 8;
    const chest = extra(i, null);
    const c = g(chest, 0, 0.155, -0.425);
    box(c, 0x7a4a22, 0, 0.055, 0, 0.25, 0.11, 0.16);
    for (const j of [-1, 0, 1]) box(c, gold, j * 0.1, 0.057, 0, 0.022, 0.118, 0.168);
    const lid = g(c, 0, 0.11, -0.08);
    lid.rotation.x = -1;
    box(lid, 0x8f5a2a, 0, 0.022, 0.08, 0.25, 0.045, 0.16);
    box(lid, gold, 0, 0.03, 0.155, 0.255, 0.05, 0.02);
    for (let k = 0; k < 10; k++) ball(c, k % 2 ? gold : 0xffe08a, 0.085 * sin(k * 2.4), 0.115 + 0.01 * (k % 3), 0.045 * cos(k * 2.4), 0.026, 0.018, 0.026);
    for (let k = 0; k < 4; k++) shard(c, -0.07 + k * 0.047, 0.16, 0.01 * (k % 2), 0.07 + 0.025 * (k % 2), k % 2 ? 0x59deff : 0xa9f0ff);
    bake(c);
    hoards[i] = chest;
  }
  const hoards = {};
  function landscape(p, i, terrain) {
    p.userData.site = i;
    const style = nth(i) % 3;
    if (terrain === 'Burg') {
      const f = realmOf(i);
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
    else if (terrain === 'Mine') pithead(p, i);
    else if (terrain === 'Hafen') harbour(p, i);
    else if (terrain === 'Ruine') ruin(p, i);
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
        const color = K.colors[realmOf(i)];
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
      } else if (terrain === 'Ebene') {
        for (const [dx, dz, k] of [
          [-0.25, 0.52, 0],
          [0.24, 0.58, 2],
          [0.02, 0.74, 4],
          [-0.14, -0.14, 5],
        ])
          life.walker(i, 'sheep', '#ffffff', graze(x + dx, z + dz, 0.085, i + k));
        life.walker(i, 'folk', tunics[i % 7], march(x + 0.4, z - 0.3, x + 0.36, z + 0.45, 0.11, i % 2, 0.012));
      } else if (terrain === 'Mine') {
        // two walk in and out of the gallery, one goes round by the hoist
        for (let k = 0; k < 2; k++) life.walker(i, 'folk', ['#b5651d', '#7b5b3a'][k], march(x + 0.05, z - 0.4, x + 0.1, z + 0.16, 0.11, k * 0.9 + i, 0.012));
        life.walker(i, 'folk', '#8a7a5c', march(x + 0.2, z + 0.14, x + 0.62, z + 0.18, 0.13, i, 0.012));
        for (const dx of [-0.285, 0.285]) life.fire(i, x + dx, 0.36, z + 0.075, 0.026);
      } else if (terrain === 'Hafen') {
        const [ox, oz] = seaward(i),
          far = 1.8 / Math.hypot(ox, oz);
        for (let k = 0; k < 3; k++) life.walker(i, 'folk', tunics[(i + k * 2) % 7], march(x + ox * 0.52, z + oz * 0.52, x + ox * far, z + oz * far, 0.1, k * 0.67 + i, 0.055));
      } else if (terrain === 'Ruine') life.walker(i, 'folk', '#8a7f9c', loop(x, z + 0.3, 0.62, 0.34, 0.12, i, 0.012));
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
    const steps = STAGES[a.terrain];
    if (a.terrain === 'Dorf') cityRamparts(fort);
    else if (!steps) parapet(fort);
    const barriers = steps ? steps.map((make) => (make(g(fort), i), bake(fort.children.at(-1)))) : [bake(fort)];
    for (const m of barriers) m.matrixAutoUpdate = false;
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
        for (const m of [solid, ...barriers]) {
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
    const scaleXZ = urban ? 1 : Math.min(1, clearance / Math.max(maxRadius(solid), steps ? 0 : maxRadius(barriers[0])));
    solid.scale.set(scaleXZ, 1, scaleXZ);
    for (const m of barriers) m.scale.set(scaleXZ, 1, scaleXZ);
    if (a.terrain === 'Wald') barriers[0].rotation.y = -forestAngle(i);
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
    pins.push({ pin, cloth, fort, wide: cloth.scale.x, high: cloth.position.y });

    let b = document.createElement('button');
    b.className = 'badge';
    b.style.left = b.style.top = '0';
    b.onclick = () => pick(i);
    b.oncontextmenu = (e) => {
      e.preventDefault();
      if (!fight) inspect(i);
    };
    b.onpointerenter = () => marks.hover(i);
    b.onpointerleave = () => marks.hover(-1);
    $('labels').append(b);
    badges.push(b);
  }
  for (const a of K.map) {
    await breathe();
    token(a.i);
  }
  for (const part of [inhabit, bridges, plant, finishMap]) {
    await breathe();
    part();
  }
  await breathe();

  // the sea, the sky and what drifts about in them (world.js)
  const weather = window.realmSea(T, S, outlines.map((ring) => ring.map(([x, z]) => [x * scale, z * scale])), rand, wide, relief.dark);
  // At night warm light lies on the ground wherever somebody lives.
  const GLOW = { Burg: [0, 0.35, 2.5, 1], Dorf: [0, -0.1, 2.3, 1], Hafen: [0, 0, 1.7, 0.8], Thron: [0, 0.2, 2.9, 1], Schrein: [0, 0, 1.8, 0.75], Mine: [0, 0.1, 1.5, 0.75], Ebene: [0, -0.45, 1.2, 0.55] },
    lit = K.map.filter((m) => GLOW[m.terrain]),
    soft = tex(128, (c) => {
      const fade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      fade.addColorStop(0, '#ffffff');
      fade.addColorStop(0.35, '#8a8a8a');
      fade.addColorStop(0.7, '#262626');
      fade.addColorStop(1, '#000000');
      c.fillStyle = fade;
      c.fillRect(0, 0, 128, 128);
    }),
    glowing = { map: soft, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false },
    pools = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-pi / 2), new T.MeshBasicMaterial(glowing), lit.length),
    // the same light in the air, so that roofs and walls catch it too
    haze = g(world);
  lit.forEach(({ i, terrain }, k) => {
    const [x, z, size, power] = GLOW[terrain];
    pools.setMatrixAt(k, new T.Matrix4().makeScale(size, 1, size).setPosition(xz[i][0] + x, 0.09, xz[i][1] + z));
    const color = new T.Color(terrain === 'Schrein' ? 0x6fa8ff : 0xffa84a);
    if (terrain === 'Burg') color.lerp(new T.Color(MASONRY[realmOf(i)][3]), 0.55);
    pools.setColorAt(k, color.multiplyScalar(power));
    const halo = add(haze, new T.Sprite(new T.SpriteMaterial({ ...glowing, color, depthTest: false })), xz[i][0] + x, 0.4, xz[i][1] + z - 0.15);
    halo.scale.setScalar(size * 0.9);
    halo.userData = { i, beat: k * 1.7 };
    halo.renderOrder = 1;
  });
  pools.frustumCulled = false;
  world.add(pools);
  const DAY = [0xdcefff, 0x8a7a58, 0xffe4b0].map((v) => new T.Color(v)),
    NIGHT = [0x7f9ee0, 0x2c3558, 0xa9c2ff].map((v) => new T.Color(v));
  let dusk = 0, // on the way from day to night, 0 to 1
    wanted = 0;
  function nightfall(dt, end) {
    if (dusk !== wanted) {
      dusk = reduced ? wanted : Math.min(1, Math.max(0, dusk + Math.sign(wanted - dusk) * Math.min(Math.abs(wanted - dusk), dt / 1.6)));
      dirty = true;
    }
    // the coronation has a sky of its own
    const n = end ? 0 : smooth(dusk);
    if (relief.dark.value !== n) {
      relief.dark.value = n;
      water.color.setScalar(1).lerp(NIGHT[1], n * 0.7);
      life.night(n);
      birds.color.setScalar(1 - 0.6 * n);
    }
    pools.visible = n > 0 && !fight;
    pools.material.opacity = (closeSite < 0 ? 0.85 : 0.4) * n;
    haze.visible = n > 0 && !fight;
    if (haze.visible) for (const h of haze.children) h.material.opacity = (closeSite < 0 ? 0.62 : 0.2) * n * (0.92 + 0.08 * sin(motionTime * 2.3 + h.userData.beat));
    air.color.lerpColors(DAY[0], NIGHT[0], n);
    air.groundColor.lerpColors(DAY[1], NIGHT[1], n);
    air.intensity = end ? 1.05 : 1.55 - 0.45 * n;
    sunlight.color.lerpColors(DAY[2], NIGHT[2], n);
    if (end) sunlight.color.setHex(0xffb877);
    sunlight.intensity = 2.5 - (fight ? 0.7 : 1.45) * n;
    rimlight.intensity = 1.25 - 0.45 * n;
  }
  const trim = g(S);
  // Six tiny sailing ships guard the inlaid compass points.
  for (let i = 0; i < 6; i++) {
    const c = g(trim);
    c.rotation.y = ((i + 0.5) * pi) / 3;
    const v = g(c, 0, -0.264, wide ? -17 : -10.4);
    vessel(v, { sail: palette[i] }).scale.setScalar(1.1);
  }
  bake(trim);
  for (let i = 0; i < 6; i++) {
    const c = g(trim),
      foam = weather.wake();
    c.rotation.y = ((i + 0.5) * pi) / 3;
    foam.position.z = wide ? -17 : -10.4;
    foam.scale.setScalar(1.1);
    c.add(foam);
  }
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
  const air = new T.HemisphereLight(0xdcefff, 0x8a7a58, 1.55),
    sunlight = new T.DirectionalLight(0xffe4b0, 2.5);
  add(S, air);
  add(S, sunlight, 5.5, 6.2, 4.2);
  const rimlight = add(S, new T.DirectionalLight(0x9fd4ff, 1.25), -4, 5, -4);
  const flare = add(world, new T.PointLight(0xffad43, 0, 3));
  for (let i = 0; i < K.map.length; i++) {
    const [x, z] = xz[i],
      p = g(world, x, 0, z + 0.1);
    units.push(p);
  }
  // A turntable at the front of the council table shows the selected miniature.
  const stand = g(S, 3.54, wide ? -0.24 : 0.035, wide ? 15 : 6.52),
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
  const court = [-1, 1].map((k) => {
    const q = g(podium, k * 2.15, 0, 0.55);
    cy(q, iron, 0, k < 0 ? 0.2 : 0.12, 0, 0.72, k < 0 ? 0.4 : 0.24, 0.84, 6);
    cy(q, k < 0 ? 0xc9d2da : 0xc07a45, 0, k < 0 ? 0.42 : 0.26, 0, 0.76, 0.05, 0.78, 6);
    return g(q, 0, k < 0 ? 0.445 : 0.285, 0);
  });
  podium.visible = false;
  const party = window.realmParty(T, S);
  // one jointed duellist per side and house, built when a fight first needs it
  const duos = [[], []];
  const duo = (side, f) =>
    (duos[side][f] ??= (() => {
      const a = folk.rig(f);
      a.root.visible = false;
      a.shade = shadow(a.root, 0, 0, 2.1, 1.8).material;
      a.doom.size.value = scale;
      world.add(a.root);
      return a;
    })());
  let warm = false;
  // one burst of sparks for each side
  const impacts = [0, 1].map(() => window.realmImpact(T, world));
  const fire = window.realmFire(T, world);
  // and what becomes of the fallen on either side
  const ends = [0, 1].map(() => window.realmEnd(T, world));
  const sparkle = window.realmSparkle(T, world);
  const arrow = g(world);
  rod(arrow, leather, [-0.3, 0, 0], [0.12, 0, 0], 0.007);
  rod(arrow, steel, [0.11, 0, 0], [0.18, 0, 0], 0.022, 0.002);
  for (let j of [-1, 1]) rod(arrow, green, [-0.2, 0, 0], [-0.3, j * 0.026, 0], 0.01);
  arrow.visible = false;
  // The streak a weapon leaves: a ribbon through the places its tip has just been, whatever the frame rate.
  const STREAK = 18;
  const ribbon = () => {
    const trail = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true, fog: false }),
    );
    trail.geometry.setAttribute('position', new T.Float32BufferAttribute(STREAK * 6, 3).setUsage(T.DynamicDrawUsage));
    trail.geometry.setAttribute(
      'color',
      new T.Float32BufferAttribute(Array.from({ length: STREAK }, (_, i) => [...Array(3).fill((1 - i / (STREAK - 1)) ** 1.6), 0, 0, 0]).flat(), 3),
    );
    trail.geometry.setIndex(Array.from({ length: STREAK - 1 }, (_, i) => [0, 1, 2, 2, 1, 3].map((v) => v + i * 2)).flat());
    trail.frustumCulled = trail.visible = false;
    world.add(trail);
    return trail;
  };
  const trails = [ribbon(), ribbon()],
    spot = new T.Vector3();
  function streak(trail, who, k, hit, on = true) {
    const at = trail.geometry.attributes.position,
      fade = 1 - smooth((k - hit) / 0.035);
    trail.visible = on && !!who.weapon && who.f !== 1 && k > hit - 0.034 && fade > 0;
    if (!trail.visible) return;
    for (let i = 0; i < STREAK; i++) {
      strike(who, Math.max(hit - 0.036, k - i * 0.0011), hit);
      who.weapon.updateWorldMatrix(true, false);
      for (const [j, along] of [1, 0.72].entries()) {
        world.worldToLocal(spot.copy(who.tip).multiplyScalar(along).applyMatrix4(who.weapon.matrixWorld));
        at.setXYZ(i * 2 + j, spot.x, spot.y, spot.z);
      }
    }
    at.needsUpdate = true;
    trail.material.opacity = 0.5 * fade;
    trail.material.color.setHex([0xfff0c8, 0xffffff, 0xffd68a, 0xff9a52, 0xa9b6ff, 0xffffff, 0xfff0c8, 0xffffff, 0xffb347][who.f]);
  }
  const path = g(world),
    steps = [];
  for (let j = 0; j < 5; j++) {
    const p = g(path);
    for (const q of [-1, 1]) rod(p, plain, [-0.093, 0, 0.105 * q], [0.05, 0, 0], 0.032);
    steps.push(p);
  }
  // Animate reinforcements, friendly movement and fort construction on the actual tiles.
  // a small column that walks from land to land; the men are only added to the new garrison when it arrives
  const column = g(world);
  let journey = null;
  function setOut(i, from, n) {
    const way = K.route(state, from, i, n),
      f = state.players[state.tiles[i].owner].f;
    column.clear();
    for (let k = 0; k < 3; k++) {
      const m = folk.piece(f, true, true);
      m.scale.setScalar(f === 5 ? 0.33 : 0.4);
      column.add(m);
    }
    const legs = way.length - 1,
      sails = way.some((v, k) => k < legs && K.distance(v, way[k + 1]) > 1);
    journey = { way, start: performance.now(), ms: Math.min(2100, 480 + 330 * legs) + (sails ? 1000 : 0) };
  }
  // how high a bridge over the sea carries whoever is f of the way across
  const deck = (a, b, f) => {
    const along = (f - 0.5) * 5.04;
    return Math.abs(along) < LONG && spans.some((v) => (v.a === a && v.b === b) || (v.a === b && v.b === a)) ? vault(along) : 0;
  };
  // From harbour to harbour a ship leaves the coast, sails round outside all land the shorter way and puts in again.
  const OFFING = wide ? 20.6 : 12.9;
  function sail(a, b, f) {
    const from = Math.atan2(xz[a][0], xz[a][1]),
      turn = Math.atan2(xz[b][0], xz[b][1]) - from,
      way = Math.hypot(...xz[a]) * (1 - f) + Math.hypot(...xz[b]) * f,
      r = way + (OFFING - way) * smooth(Math.min(f, 1 - f) / 0.24),
      at = from + Math.atan2(sin(turn), cos(turn)) * smooth((f - 0.08) / 0.84);
    return [r * sin(at), r * cos(at)];
  }
  const fleet = [0, 1, 2].map(() => {
    const p = g(world);
    vessel(p, { sail: 0xd9a13b });
    bake(p);
    p.visible = false;
    p.foam = weather.wake();
    p.foam.visible = false;
    S.add(p.foam);
    return p;
  });
  function advance(now) {
    const u = fight ? 1 : clamp((now - journey.start) / journey.ms),
      { way } = journey;
    column.visible = u < 1;
    if (u === 1) {
      for (const v of fleet) v.visible = v.foam.visible = false;
      journey = null;
      return;
    }
    column.children.forEach((m, k) => {
      const d = Math.max(0, Math.min(way.length - 1, smooth(u) * (way.length - 1 + 0.36) - k * 0.18)),
        n = Math.min(way.length - 2, Math.floor(d)),
        f = d - n,
        a = way[n],
        b = way[n + 1],
        far = K.distance(a, b) > 1,
        ship = fleet[k];
      const spot = (v) => (far ? sail(a, b, clamp(v)) : [xz[a][0] + (xz[b][0] - xz[a][0]) * v, xz[a][1] + (xz[b][1] - xz[a][1]) * v]),
        [x, z] = spot(f),
        [x0, z0] = spot(f - 0.01),
        [x1, z1] = spot(f + 0.01),
        // the men board at the jetty
        afloat = far ? smooth((Math.min(f, 1 - f) - 0.06) / 0.05) : 0,
        heading = Math.atan2(x1 - x0, z1 - z0),
        rock = 0.03 * sin(now * 0.004 + k * 2);
      ship.visible = afloat > 0;
      ship.position.set(x, -0.33 + rock * 0.5, z);
      ship.rotation.set(rock * 2, heading - pi / 2, 0, 'YXZ');
      ship.scale.setScalar(0.01 + 1.7 * afloat);
      // its foam lies on the water and does not rock with it
      ship.foam.visible = afloat > 0;
      ship.foam.position.set(x * scale, ship.foam.position.y, z * scale);
      ship.foam.rotation.y = heading - pi / 2;
      ship.foam.scale.setScalar(ship.scale.x * scale);
      // on board they stand at the stern, behind the sail
      const aft = -0.42 * afloat;
      m.position.set(
        x + sin(heading) * aft,
        (far ? 0 : 0.05 * Math.abs(sin(d * 13 + k))) * (1 - afloat) + (rock * 0.5 + 0.02) * afloat + deck(a, b, f),
        z + cos(heading) * aft + 0.3 * (1 - afloat),
      );
      // they look along the way they are going
      m.rotation.y = heading - pi / 2;
    });
  }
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
  let labelsDirty = true,
    movedAt = 0;
  const marks = window.realmMarks(T, S);
  $('labels').classList.toggle('wide', wide);
  // How far buildings have sunk to clear the view of a fight, and how far the miniatures have stepped aside.
  const sunk = K.map.map(() => 0),
    aside = K.map.map(() => 0);
  let finale = null,
    winner = null;
  const GATHER = 5.2; // seconds over the island before the podium
  const towards = (v, goal, k) => (Math.abs(goal - v) < 0.004 ? goal : v + (goal - v) * k);
  function settle(dt) {
    const e = fight?.e,
      k = fight?.k ?? 0,
      ease = reduced ? 1 : 1 - Math.exp(-dt * 6.5);
    const on = !!fight && k > 0.03 && k < 0.9,
      slope = Math.tan((C.fov * pi) / 360) * C.aspect;
    let moved = false;
    for (let i = 0; i < sunk.length; i++) {
      let low = 0,
        away = 0;
      if (on) {
        const [x, z] = xz[i],
          [tx, tz] = xz[e.to];
        away = i === e.to || (Math.hypot(x - tx, z - tz) < 5 && k > 0.06) ? 1 : 0;
        if (i === e.to) low = 1;
        else {
          // anything between the camera and the duel that could reach into the picture
          const ex = eye.x / scale,
            ey = eye.y / scale,
            ez = eye.z / scale,
            dx = tx - ex,
            dz = tz - ez,
            far = Math.hypot(dx, dz) || 1,
            along = ((x - ex) * dx + (z - ez) * dz) / far,
            off = Math.abs((x - ex) * dz - (z - ez) * dx) / far,
            height = ey + (0.5 - ey) * Math.min(1, Math.max(0, (along + 1.3) / far));
          if (along > -1.6 && along < far - 0.4 && off < Math.max(0, along) * slope + 1.45 && height < 3) low = 1;
        }
      }
      const a = towards(sunk[i], low, ease),
        b = towards(aside[i], away, ease * 1.2 > 1 ? 1 : ease * 1.2);
      if (a !== sunk[i] || b !== aside[i]) moved = true;
      sunk[i] = a;
      aside[i] = b;
      if (!(arrival && !arrival.fort && arrival.i === i)) units[i].scale.setScalar(Math.max(0.001, 1 - b));
      if (!(arrival?.fort && arrival.i === i)) pins[i].fort.scale.y = Math.max(0.001, 1 - a);
      if (claim?.i !== i) pins[i].pin.scale.setScalar(Math.max(0.001, 1 - b));
    }
    if (moved) dirty = true;
    return moved;
  }
  /* The colours go up: first the pole stands, then the cloth is pulled up on it, hand over hand, and opens in the wind. */
  const HOIST = 1900;
  function hoist(i, u) {
    const { pin, cloth, wide, high } = pins[i],
      stand = smooth(u / 0.2),
      way = clamp((u - 0.16) / 0.64),
      // three pulls on the rope
      pull = way - 0.055 * sin(way * 6 * pi),
      open = smooth((u - 0.5) / 0.42);
    pin.scale.set(1, u >= 1 ? 1 : Math.max(0.001, stand), 1);
    cloth.visible = u >= 1 || way > 0;
    cloth.position.y = high - 0.53 * (1 - pull);
    cloth.scale.x = u >= 1 ? wide : wide * (0.2 + 0.8 * open + 0.13 * sin(u * 34) * way * (1 - u) * 1.6);
  }
  const grown = (v, old) => (v.fort && !old.fort) || (v.level || 0) > (old.level || 0);
  let steered = -9000;
  function update(s, from = -1, legal = [], to = -1, me) {
    labelsDirty = true;
    if (me !== undefined) mine = me;
    if (state && s.seq === state.seq + 1 && !s.battle && s.phase === 'play' && s.current === state.current) {
      const i = s.tiles.findIndex((v, i) => v.n > state.tiles[i].n || grown(v, state.tiles[i]));
      if (i >= 0) {
        if (arrival) {
          const { i: j, fort } = arrival,
            prev = fort || units[j];
          prev.scale.setScalar(1);
          prev.position.set(fort ? 0 : xz[j][0], 0, fort ? 0 : xz[j][1] + 0.1);
        }
        const from = s.tiles.findIndex((v, i) => v.n < state.tiles[i].n);
        const own = from >= 0 && from !== i && s.tiles[i].owner === state.tiles[i].owner && s.tiles[from].owner === s.tiles[i].owner;
        arrival = null;
        if (own && !reduced) setOut(i, from, s.tiles[i].n - state.tiles[i].n);
        else arrival = { i, from, fort: grown(s.tiles[i], state.tiles[i]) && (s.tiles[i].level ? pins[i].fort.children[s.tiles[i].level - 1] : pins[i].fort), start: performance.now() };
      }
    }
    let conquered = false;
    if (state && s.seq > state.seq) {
      const i = s.tiles.findIndex((v, j) => v.owner >= 0 && v.owner !== state.tiles[j].owner);
      if (i >= 0) {
        conquered = true;
        // during a duel the new colour waits until the camera leaves
        claim = { i, start: fight ? null : performance.now() };
        flood.value.set(xz[i][0], xz[i][1], 0, 1);
      }
    }
    const known = !!state;
    // the view follows the others' moves only while nobody steers it himself
    if (from >= 0 && from !== sel && (s.current === mine || performance.now() - steered > 9000)) look.set(xz[from][0], 0, xz[from][1]).multiplyScalar(scale);
    state = s;
    sel = from;
    if (s.phase !== 'gameOver') finale = null;
    else if (!finale && !fight) {
      finale = { start: performance.now(), skip: !known || reduced };
      const order = s.players.map((v, i) => ({ i, f: v.f, value: K.rank(s, i) })).sort((a, b) => b.value - a.value);
      hero.clear();
      winner = folk.rig(order[0].f);
      hero.add(winner.root);
      court.forEach((q, i) => {
        q.clear();
        q.parent.visible = !!order[i + 1];
        if (order[i + 1]) q.add(folk.piece(order[i + 1].f, false)).rotation.y = -pi / 2 + (i ? 0.3 : -0.3);
      });
      party.start(
        K.owned(s, order[0].i).map((i) => [xz[i][0] * scale, xz[i][1] * scale]),
        K.colors[order[0].f],
      );
    }
    target = to;
    goals = legal;
    dirty = true;
    paintMap(s, from, legal, to, conquered);
    s.tiles.forEach((v, i) => {
      const f = s.players[v.owner]?.f ?? 6,
        u = units[i],
        q = pins[i];
      q.pin.visible = f !== 6;
      if (claim?.i !== i) hoist(i, 1);
      q.fort.visible = built(v);
      if (STAGES[K.map[i].terrain]) q.fort.children.forEach((c, k) => (c.visible = k < (v.level || 0)));
      q.cloth.material = mats[palette[f]] ??= new T.MeshStandardMaterial({ color: palette[f] });

      const home = K.map[i].terrain === 'Burg',
        who = kin(v.owner, i),
        count = who === 6 ? 0 : Math.min(v.n, home || who === 7 ? 2 : 3);
      u.userData.f = f;
      const key = who + '-' + count + (i === closeSite ? '-near' : '');
      if (u.userData.key !== key) {
        u.clear();
        u.userData.key = key;
        for (let k = 0; k < count; k++) {
          const m = folk.piece(who, true, i !== closeSite);
          u.add(m);
          m.scale.setScalar((count === 1 ? 0.56 : count === 2 ? 0.47 : 0.39) * (f === 5 ? 0.85 : 1));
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
          if (who > 6) {
            // on watch: a pair beside the shrine's steps, or one at each side of the throne and one before it
            const [x, z, turn] = who === 7 ? [k ? 0.41 : -0.41, 0.43, k ? 0.24 : -0.24] : [[-0.45, 0.3, -0.4], [0.45, 0.3, 0.4], [0, 0.66, 0]][k];
            m.position.set(x, i ? 0 : 0.095, z);
            m.scale.setScalar(who === 7 ? 0.385 : 0.34);
            m.rotation.y = -pi / 2 + turn;
          }
        }
      }
      u.visible = v.n > 0;
      let b = badges[i],
        owner = K.factions[f];
      b.dataset.kind = owner ? 'realm' : v.n === 1 ? 'quiet' : 'guard';
      b.dataset.place = K.map[i].terrain;
      b.title = K.map[i].name + ' · ' + K.map[i].terrain + ' · ' + (owner?.[0] || 'Frei') + ' · ' + v.n;
      if (i === 0) {
        const ward = K.protectedThrone(s);
        if (ward) b.title += ' · Geschützt bis Ende Runde ' + s.throneUntil;
      }
      b.setAttribute('aria-label', b.title);
      b.style.setProperty('--ink', owner?.[1] || '#e4d7b6');
      // Whose land it is shows in the shield. A free one tells what is there: white for shrines and the throne,
      // midnight blue for the castles, lime for everything else.
      const terrain = K.map[i].terrain,
        holy = K.wardens(i) > 6,
        wild = terrain === 'Wald' || terrain === 'Berg' || terrain === 'Ebene';
      marks.set(i, xz[i][0] * scale, 0.26 * scale, (xz[i][1] + (v.owner === -1 ? 0.75 : 0.87)) * scale, {
        color: owner?.[1] || (holy ? '#f6f1e4' : terrain === 'Burg' ? '#2f3f78' : '#b9d432'),
        owned: !!owner,
        prize: !owner && holy,
        // a lone guard in the woods stays unmarked, a place worth taking never does
        quiet: b.dataset.kind === 'quiet' && wild,
        ward: i === 0 && !!K.protectedThrone(s),
        tone: i === from || i === to ? 'picked' : legal.includes(i) ? 'legal' : '',
        dim: ownMove(s, from, legal) && i !== from && i !== to && !legal.includes(i),
        n: v.n,
        fort: !!v.fort,
        level: v.level || 0,
      });
      b.className = 'badge ' + (i === from || i === to ? 'picked' : legal.includes(i) ? 'legal' : owner ? 'owned' : '');
    });
  }
  const look = new T.Vector3(),
    spotted = new T.Vector3(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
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
  const sights = [...crossings, ...spans];
  const connections = sights.map(({ x, z }) =>
    K.map
      .map((a) => a.i)
      .sort((a, b) => Math.hypot(xz[a][0] - x, xz[a][1] - z) - Math.hypot(xz[b][0] - x, xz[b][1] - z))
      .slice(0, 2),
  );
  spans.forEach(({ a, b }, k) => (connections[crossings.length + k] = Object.assign([a, b], { sea: true })));
  function setSite(id, preview = false, span = -1) {
    const changed = crossing !== span;
    crossing = span;
    if (closeSite >= 0) {
      pins[closeSite].fort.visible = built(state.tiles[closeSite]);
      if (id >= 0) {
        units[id].visible = state.tiles[id].n > 0;
        pins[id].fort.visible = built(state.tiles[id]);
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
      detailAngle = sights[span].angle + (sights[span].sea ? pi / 2 - 0.45 : 0.28);
      detailDistance = sights[span].sea ? 4.4 : 1.64;
    }
    desiredAngle = detailAngle;
    desiredDistance = detailDistance;
    const last = closeSite;
    closeSite = id;
    // the place in view gets the finely cut figures, the one just left goes back to thumbnails
    if (state && last !== id) {
      update(state, sel, goals, target);
      if (preview) pins[id].fort.visible = true;
    }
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
  const birds = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true });
  function wildlife() {
    const flock = K.map.filter((a) => ['Wald', 'Berg'].includes(a.terrain) || a.i === EYRIE);
    const geo = new T.BufferGeometry(),
      cap = flock.length * 3 * 27;
    // typed arrays made by three itself: one from this frame is foreign to the page that draws
    const xyz = new T.Float32BufferAttribute(cap * 3, 3).setUsage(T.DynamicDrawUsage);
    const rgb = new T.Float32BufferAttribute(cap * 3, 3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position', xyz);
    geo.setAttribute('color', rgb);
    const wing = mesh(world, geo, birds);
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
        if (hide(i) || (!detail && (closeSite >= 0 || (i !== EYRIE && (forest ? i % 3 : i % 4) !== 1)))) continue;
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
            (forest ? 0.538 + 0.096 * j : i === EYRIE ? 1.47 + j * 0.099 : 1.524 + j * 0.09) + 0.106 * sin(2 * u + j);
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
  const lowered = new T.Matrix4();
  function landscapeFrame(now, t, dt) {
    const { site: closeSite, span: crossing } = near;
    const foreground = (i) => {
      if (crossing >= 0) {
        const c = sights[crossing],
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
    const hide = (i) => foreground(i) || sunk[i] > 0.985,
      busy = (i) => foreground(i) || sunk[i] > 0.03,
      sinking = settle(dt);
    breeze.value = economy || reduced ? 0 : t;
    fly(t, busy);
    const key =
      crossing +
      '/' +
      sunk.reduce((n, v, i) => (v > 0.985 ? n + i * i + 1 : n), 0) +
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
    if (moved || sinking) {
      hiddenKey = key;
      places.forEach((v, i) => {
        v.visible = !hide(i);
        v.scale.y = Math.max(0.001, 1 - sunk[i]);
        const geo = v.children[v.children.length - 1].geometry;
        if (geo?.userData.low) geo.setIndex(economy && i !== closeSite ? geo.userData.low : null);
        if (closeSite >= 0 && (i !== closeSite || crossing >= 0)) {
          units[i].visible = !foreground(i) && state.tiles[i].n > 0;
          pins[i].pin.visible = !foreground(i) && state.tiles[i].owner >= 0;
          pins[i].fort.visible = !foreground(i) && built(state.tiles[i]);
        }
      });
      groves.forEach((v, k) => {
        v.geometry = economy && closeSite < 0 ? distantTrees[k] : conifers[k];
        let count = 0;
        for (const { i, matrix } of trunks[k]) {
          if (hide(i) || (closeSite >= 0 && Math.hypot(xz[i][0] - xz[closeSite][0], xz[i][1] - xz[closeSite][1]) > 5.3))
            continue;
          if (sunk[i]) {
            lowered.copy(matrix);
            for (const j of [4, 5, 6]) lowered.elements[j] *= 1 - sunk[i];
            v.setMatrixAt(count, lowered);
          } else v.setMatrixAt(count, matrix);
          v.userData.ids[count++] = i;
        }
        v.count = count;
        v.boundingSphere = null;
        v.instanceMatrix.needsUpdate = true;
      });
    }
    mills.forEach((mill) => {
      const { i, axle } = mill;
      axle.visible = !busy(i);
      const goal =
        (state.tiles[i].owner >= 0 ? 0.71 : 0.34) * (1 + 0.12 * sin(t * 0.68 + i) + 0.06 * sin(t * 1.27 - i));
      mill.speed += (goal - mill.speed) * (1 - Math.exp(-dt * 2));
      axle.rotation.z += mill.speed * dt;
    });
    life.update(t, busy, !economy);
    streaks.offset.y = (t * 0.75) % 1;
    extras.forEach(({ i, obj, move }) => {
      obj.visible = !busy(i) && (hoards[i] !== obj || !!state.tiles[i].loot);
      move?.(t);
    });
    beacons.forEach(({ i, q }) => {
      q.visible = !busy(i);
      q.rotation.y = t * 0.56 + i + 0.072 * sin(t * 0.93 + i);
      q.position.y = 0.824 + 0.039 * sin(t * 1.37 + i);
    });
    if (claim && claim.start === null && (!fight || fight.k > 0.862)) {
      claim.start = now;
      // it has been hoisted in front of everybody at the end of the duel
      claim.up = !!fight?.raised;
    }
    if (claim && claim.start !== null) {
      const { i, start } = claim,
        k = clamp((now - start) / HOIST),
        tile = state.tiles[i];
      flood.value.set(xz[i][0], xz[i][1], 0.05 + 1.95 * (1 - (1 - k) ** 2.2), k < 1 ? 1 : 0);
      if (!fight) {
        hoist(i, claim.up ? 1 : k);
        ripple.position.set(xz[i][0], 0.067, xz[i][1]);
        ripple.scale.setScalar(0.32 + 1.12 * smooth(k));
        dirty = true;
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
      steered = performance.now();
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
    } else {
      // the view closes in on whatever lies under the pointer
      steered = performance.now();
      if (factor < 1) {
        caster.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, C);
        if (caster.ray.intersectPlane(ground, spotted)) look.lerp(spotted, Math.min(1, (1 - factor) * (zoom > 0.97 ? 9 : 2.2))).clampLength(0, wide ? 15 : 8);
      }
      setZoom(zoom * factor);
    }
  }
  for (const node of [canvas, $('labels')]) node.addEventListener('wheel', wheel, { passive: false });
  function setZoom(v) {
    if (fight) return;
    zoom = Math.max(wide ? 0.3 : 0.45, Math.min(v, wide ? 1.2 : 1.4));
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
    trails[0].visible = trails[1].visible = false;
    fight.a.root.visible = fight.b.root.visible = arrow.visible = sparkle.mesh.visible = false;
    fire.hide();
    fight = null;
    flare.intensity = 0;
    [...impacts, ...ends].forEach((v) => v.hide());
    pins.forEach((p) => (p.pin.rotation.z = 0));
    update(state, sel, goals, target);
  }
  function duel(e) {
    finish();
    const a = duo(0, state.players[e.att].f),
      b = duo(1, kin(e.def, e.to));
    fight = { e, a, b, k: 0, after: -1, down: [null, null] };
    // while the dice roll the graphics card gets every effect of a fight ready, or the first blow would stutter
    if (!warm) R.compileAsync(S, C);
    warm = true;
    drag = null;
    dirty = true;
    $('labels').hidden = true;
  }
  // one blow: slow to raise, fast to fall, a short hold, then back on guard
  // the moment both blows land
  const HIT = 0.489;
  // How long after the blow a man begins to fall and how long he takes to the ground, by the people that struck him: the
  // hammer throws him, in the dragon's fire he stands for a moment, everybody else goes down at once.
  const toll = (killer) => (killer === 5 ? [0.65, 0.72] : [0, killer === 2 ? 0.66 : 0.6]);
  function strike(who, k, hit, reach = 1) {
    const up = smooth((k - hit + 0.13) / 0.085),
      down = clamp((k - hit + 0.034) / 0.034) ** 2,
      back = smooth((k - hit - 0.03) / 0.075);
    folk.swing(who, up, down, (1 - back) * reach);
    who.torso.rotation.z += 0.014 * sin(motionTime * 2.4 + who.f);
    // a step into the blow
    who.legs.forEach((leg, i) => (leg.rotation.z = (who.gait?.[i] || 0) + (i ? 0.34 : -0.28) * down * (1 - back) * reach));
    who.breath = [up * (1 - down) * (1 - back) * reach, down * (1 - back) * reach];
  }
  // The flames leave the mouth wherever the head is. s: seconds since they broke out.
  const mouth = new T.Vector3(),
    prey = new T.Vector3();
  function spit(who, s, x, y, z) {
    who.root.updateWorldMatrix(true, true);
    who.head.localToWorld(mouth.set(0.29, 0.0, 0));
    world.worldToLocal(mouth);
    fire.show(s, mouth, prey.set(x, y, z), scale);
  }
  function stride(who, distance, moving) {
    who.gait = [-1, 1].map((j) => j * 0.62 * sin(distance * 5.2) * moving);
    return Math.abs(sin(distance * 5.2)) * 0.045 * moving;
  }
  const clamp = (v) => Math.min(1, Math.max(0, v)),
    smooth = (v) => {
      v = clamp(v);
      return v * v * (3 - 2 * v);
    };
  const focus = new T.Vector3(),
    eye = new T.Vector3();
  // From one view to the next (table, map, sea, a place) the camera travels: round the point it looks at, and in an arc.
  const been = { eye: new T.Vector3(), focus: new T.Vector3(), lift: 0 };
  let shot = '',
    glide = null,
    // the place the scenery is arranged for; it changes on the way
    near = { site: -1, span: -1 };
  function travel(now, at) {
    if (at !== shot) {
      glide = shot && at && !reduced ? { start: now, ms: /Halle/.test(shot + at) ? 1700 : 1150, eye: been.eye.clone(), focus: been.focus.clone(), lift: been.lift } : null;
      shot = at;
    }
    const u = glide ? clamp((now - glide.start) / glide.ms) : 1,
      q = u * u * u * (u * (6 * u - 15) + 10);
    if (q > (closeSite < 0 ? 0.3 : 0.5)) near = { site: closeSite, span: crossing };
    if (u === 1) return (glide = null), 1;
    dirty = true;
    const from = glide.eye.clone().sub(glide.focus),
      to = eye.clone().sub(focus),
      flatA = Math.max(0.05, Math.hypot(from.x, from.z)),
      flatB = Math.max(0.05, Math.hypot(to.x, to.z)),
      a = Math.atan2(from.x, from.z),
      b = Math.atan2(to.x, to.z),
      turn = a + Math.atan2(sin(b - a), cos(b - a)) * q,
      level = flatA ** (1 - q) * flatB ** q,
      high = Math.max(0.05, from.y) ** (1 - q) * Math.max(0.05, to.y) ** q + sin(pi * q) * 0.3 * glide.focus.distanceTo(focus);
    focus.lerpVectors(glide.focus, focus, q);
    eye.set(focus.x + sin(turn) * level, focus.y + high, focus.z + cos(turn) * level);
    return q;
  }
  let motionTime = 0,
    deadline = 0,
    asleep = true;
  document.addEventListener('visibilitychange', () => {
    previous = deadline = 0;
    dirty = true;
  });
  function animate(now) {
    requestAnimationFrame(animate);
    if (!state || document.hidden || asleep) return;
    // Follow every display refresh during interaction and in normal quality.
    const ms = reduced ? 1000 / 15 : economy ? 1000 / 30 : 0;
    if (ms && !dirty && !fight && !claim && !arrival && !journey && now + 0.6 < deadline) return;
    deadline = dirty || now - deadline > ms ? now + ms : deadline + ms;
    const dt = previous ? Math.min(0.08, Math.max(0, now - previous) / 1000) : 1 / 60;
    previous = now;
    motionTime += dt;
    const easeCamera = reduced ? 1 : 1 - Math.exp(-dt * 21);
    if (closeSite >= 0) {
      detailAngle += (desiredAngle - detailAngle) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
      detailDistance += (desiredDistance - detailDistance) * easeCamera;
      if (Math.abs(desiredAngle - detailAngle) < 0.0005) detailAngle = desiredAngle;
      if (Math.abs(desiredDistance - detailDistance) < 0.00015) detailDistance = desiredDistance;
    }
    dirty = closeSite >= 0 && (detailAngle !== desiredAngle || detailDistance !== desiredDistance);
    if (arrival) {
      const { i, from, fort, start } = arrival,
        m = fort || units[i];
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
    if (journey) advance(now);
    let t = reduced ? 0 : motionTime;
    weather(t, state.phase === 'gameOver' && (!finale || finale.skip || now - finale.start >= GATHER * 1000));
    // the ships sail bow first, clockwise round the island
    trim.rotation.y = -t * 0.012;
    const last = finale ? (finale.skip ? GATHER + 9 : (now - finale.start) / 1000) : GATHER + 9,
      over = state.phase === 'gameOver',
      end = over && last >= GATHER,
      gather = over && !end ? last : 0,
      party_ = end ? last - GATHER : 0,
      lobby = mode === 'Halle',
      flat = mode === 'Karte';
    focus.set(0, 0, 0);
    effectiveZoom *= Math.pow(zoom / effectiveZoom, easeCamera);
    if (Math.abs(effectiveZoom - zoom) < 0.00006) effectiveZoom = zoom;
    else dirty = true;
    const fit = Math.max(1, (innerWidth < 760 ? 1.04 : 1.42) / C.aspect),
      dist = AFAR * effectiveZoom * fit * (flat ? 36.8 : innerWidth < 700 ? 33.1 : 32.6);
    let pitch = flat ? 1.561 : innerWidth < 700 ? 1.14 : 0.805;
    if (wide && zoom < 1) focus.copy(look).multiplyScalar(1 - zoom ** 2.6);
    else if (sel >= 0 && zoom < 1) focus.set(xz[sel][0], 0, xz[sel][1]).multiplyScalar(scale * (1 - zoom ** 2));
    focusBlend.lerp(focus, easeCamera);
    if (focusBlend.distanceToSquared(focus) > 0.0000001) dirty = true;
    else focusBlend.copy(focus);
    focus.copy(focusBlend);
    eye.set(sin(angle) * dist * cos(pitch), dist * sin(pitch), cos(angle) * dist * cos(pitch)).add(focus);
    stand.visible = lobby && displayed >= 0 && innerWidth > 850;
    if (stand.visible) exhibit.rotation.y = -2.17 + 0.235 * sin(t * 0.71);
    if (lobby) {
      // low over the water, so the horizon and the sky are in the picture
      const back = wide ? 8.5 : 0;
      eye.set(4.5 * sin(t * 0.06), 8.4 + back * 0.12, 25 + back);
      focus.set(state && innerWidth > 850 ? -0.96 : 0, 2.9, back - 3);
    }
    if (end) {
      // start on the winner's face, then draw back until the whole podium stands in the picture
      const out = smooth(party_ / 3.4),
        far = 4.4 + 5.3 * out;
      const a = 0.5 - 0.5 * out + 0.13 * sin(t * 0.3);
      eye.set(far * sin(a), 2.5 + 1.75 * out, far * cos(a));
      focus.set(innerWidth > 900 ? 1.75 * out : 0, 2.05 - 0.3 * out, 0);
      const cheer = smooth((party_ - 2.0) / 0.5);
      hero.rotation.y = -pi / 2 + 0.2 * sin(t * 0.5);
      if (winner) {
        if (winner.bow) folk.hail(winner, cheer, 0.03 * sin(t * 2.2));
        else folk.swing(winner, cheer * (0.94 + 0.02 * sin(t * 2.2)), 0);
        if (winner.neck) {
          // it rears up, spreads its wings and roars at the sky
          winner.p.rotation.z = winner.p.position.y = 0;
          folk.drake(winner, t, { up: cheer * (0.8 + 0.1 * sin(t * 2.4)) });
          winner.head.rotation.z += 0.75 * cheer;
          winner.jaw.rotation.z -= (0.5 + 0.06 * sin(t * 23)) * smooth((party_ - 2.2) / 0.3) * (1 - 0.6 * smooth((party_ - 5) / 0.8));
        } else winner.wings.forEach((w, i) => (w.rotation.x = (i ? -1 : 1) * (0.35 * cheer + 0.1 * sin(t * 2.4))));
        hero.position.y = 0.71 + 0.1 * sin(pi * clamp((party_ - 1.95) / 0.45));
      }
      court.forEach((q, i) => {
        const up = smooth((party_ - 1 - i * 0.25) / 0.7);
        q.parent.position.y = -1.1 * (1 - up);
      });
    }
    world.visible = !end;
    podium.visible = end;
    nightfall(dt, end);
    if (gather) {
      // up from wherever the table was seen, circling the throne while the splinters fly in
      const into = smooth(gather / 1.8),
        a = Math.atan2(eye.x, eye.z) + 0.5 * smooth(gather / GATHER),
        far = Math.hypot(eye.x, eye.z) * (1 - into) + (10.5 - 2.4 * smooth((gather - 2) / 3)) * into,
        high = eye.y * (1 - into) + 6.1 * into;
      eye.set(sin(a) * far, high, cos(a) * far);
      focus.set(0, 2.35 * into, 0);
      dirty = true;
    }
    party.update(now, over ? { gather, party: party_, end } : null);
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
      const { x, z } = sights[crossing],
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
      currentZoom = ease(0.02, 0.3) - ease(0.86, 0.14);
      const [x, z] = xz[e.to],
        [fx, fz] = xz[e.from];
      const drift = ease(0.34, 0.45);
      const cam = new T.Vector3(
        x - 0.42 + 0.85 * drift,
        2.02 + 0.18 * drift,
        z + (4.55 - 0.25 * drift) * Math.max(1, 1.09 / C.aspect),
      ).multiplyScalar(scale);
      // travel around the duel instead of straight through it, whatever side the table was seen from
      const aim = new T.Vector3(x, 0.62, z).multiplyScalar(scale),
        round = Math.atan2(eye.x - focus.x, eye.z - focus.z),
        level = Math.hypot(eye.x - focus.x, eye.z - focus.z),
        high = eye.y - focus.y,
        goalRound = Math.atan2(cam.x - aim.x, cam.z - aim.z);
      const turnBy = Math.atan2(sin(goalRound - round), cos(goalRound - round)),
        q = currentZoom,
        bearing = round + turnBy * q,
        span = Math.max(0.5, level) ** (1 - q) * Math.hypot(cam.x - aim.x, cam.z - aim.z) ** q,
        rise = high ** (1 - q) * (cam.y - aim.y) ** q;
      focus.lerp(aim, q);
      eye.set(focus.x + sin(bearing) * span, focus.y + rise, focus.z + cos(bearing) * span);
      const over = ease(0.86, 0.1);
      let close = ease(0.01, 0.27),
        win = e.taken ? ease(0.689, 0.147) : 0,
        // both sides strike at the same moment, HIT; but nobody strikes in vain at an attacker whose shields hold
        answers = !!e.detail && e.detail.retaliation > e.detail.cover,
        impact = pulse(HIT, 0.062);
      pins[e.to].fort.visible = built(state.tiles[e.to]);
      eye.y += 0.018 * impact;
      // a war hammer shakes the ground and throws whoever it hits; on: 1 while it is the dwarves' own blow
      const smashA = a.f === 2,
        smashB = b.f === 2 && answers,
        jolt = (at, on) => {
          const d = (k - at) / 0.05;
          return on && !reduced && d > 0 && d < 1 ? (1 - d) ** 2 * sin(d * 26) : 0;
        },
        smash = smashA || smashB,
        shake = jolt(HIT, smash);
      eye.y += 0.05 * shake;
      eye.x += 0.03 * shake;
      const hammer = e.attack === 2 || smash;
      units.forEach((v, i) => (v.visible = state.tiles[i].n > 0 && aside[i] < 0.99));
      pins.forEach(({ pin, fort }, i) => {
        if (i === e.to) return;
        pin.visible = K.map[i].terrain !== 'Burg' && state.tiles[i].owner >= 0 && aside[i] < 0.99;
        fort.visible = built(state.tiles[i]) && sunk[i] < 0.99;
      });
      const flag = pins[e.to].pin;
      flag.visible = (e.def >= 0 && (k < 0.125 || k > 0.9)) || (!!e.taken && k > 0.76);
      pins[e.to].cloth.material =
        mats[palette[state.players[k < 0.757 || !e.taken ? e.def : e.att]?.f ?? 6]] || mats[iron];
      if (e.taken && k > 0.76) {
        fight.raised ??= now;
        hoist(e.to, reduced ? 1 : clamp((now - fight.raised) / HOIST));
      } else flag.scale.setScalar(Math.max(0.001, k < 0.5 ? 1 - ease(0.03, 0.09) : ease(0.9, 0.09)));
      flag.rotation.z = 0;
      a.root.visible = b.root.visible = true;
      const back = !e.taken ? ease(0.87, 0.12) : 0,
        af = a.f;
      const reach = af === 5 || af === 1 ? 1.03 : af === 0 || af === 6 ? 0.78 : 0.7;
      // Bend the approach around the sentry when coming from camera right.
      const bend = fx > x + 0.4 ? (fz < z ? -0.96 : 1.04) : 0;
      const step = close - back,
        // a blow that is stopped ends at the guard, not in the man behind it
        lunge = af === 1 || af === 5 ? 0 : (af === 3 ? 0.255 : af === 2 ? 0.54 : smashB ? 0.08 : 0.2) - (e.kills ? 0 : af === 3 ? 0.3 : af === 2 ? 0.2 : 0.04),
        // a dwarf leaps into the blow, or the hammer would end in thin air
        leap = (who, at) => (who.f === 2 ? 0.13 * sin(pi * clamp((k - at + 0.05) / 0.05)) : 0);
      const wipedA = e.lost === e.left,
        wipedB = e.kills === e.right;
      // A deadly blow is one single movement, from the moment it lands until he lies on the ground. It runs in real seconds,
      // for the choreography stands still while a hammer lands.
      const down = (dies, killer) => {
          const [wait, length] = toll(killer);
          return dies ? clamp((fight.after - wait) / length) : 0;
        },
        fallenA = down(wipedA, b.f),
        fallenB = down(wipedB, af),
        // knocked off his feet at full speed, then he slows down
        slide = (p) => 1 - (1 - p) ** 2,
        // toppling gathers speed until the ground stops him, and he settles with the smallest rebound
        topple = (p, killer) => (p < 1 ? 0.3 * p + 0.7 * p * p : 1 - 0.035 * sin(pi * clamp((fight.after - toll(killer)[0] - toll(killer)[1]) / 0.2))),
        fold = (p) => sin(pi * p);
      const ax =
        fx +
        (x - reach - fx) * step +
        win * reach +
        lunge * (ease(0.445, 0.045) - (wipedA ? 0.9 * slide(fallenA) : ease(0.525, 0.07))) -
        0.07 * pulse(0.36, 0.1) -
        (e.lost && !wipedA ? (smashB ? 0.34 : 0.15) : 0) * (ease(HIT, 0.03) - ease(0.55, 0.07)) -
        (smashB ? 0.5 : 0.22) * slide(fallenA);
      const az = fz + (z + 0.19 - fz) * step + bend * sin(pi * step),
        flying = K.distance(e.from, e.to) > 1;
      const moving = Math.max(pulse(0.01, 0.27), pulse(0.689, 0.147) * (e.taken ? 1 : 0), back * (1 - back) * 4);
      const bob = stride(a, Math.hypot(ax - fx, az - fz), Math.min(1, moving * 1.6));
      // the dragon really flies: it leaps up, beats its wings, banks into the curve and brakes before it lands
      const air_ = (from, length, most) => {
          const u = clamp((k - from) / length);
          return u > 0 && u < 1 ? { u, fly: most * smooth(u / 0.2) * (1 - smooth((u - 0.8) / 0.2)), flare: most * smooth((u - 0.6) / 0.2) * (1 - smooth((u - 0.86) / 0.14)) } : null;
        },
        flight = af === 5 && (air_(0.01, 0.27, 1) || (e.taken && air_(0.689, 0.147, 0.55)) || (!e.taken && air_(0.87, 0.12, 0.8))),
        beat = flight ? -pi / 2 + 2 * pi * (k < 0.3 ? 3.25 : 2.25) * flight.u : 0;
      a.root.position.set(
        ax,
        flight
          ? (flying && k < 0.3 ? 1.7 : 0.95 * flight.fly) * sin(pi * flight.u) ** 0.8 + 0.07 * sin(beat - 0.7) * flight.fly
          : flying
            ? 1.6 * pulse(0.01, 0.27)
            : af === 5
              ? 0
              : bob + leap(a, HIT),
        az,
      );
      a.root.rotation.y =
        -Math.atan2(z - fz, x - reach - fx) * (1 - close) - (af === 3 ? 0.095 : 0.2) * close - 0.75 * win + 2.6 * back * (1 - back);
      // the winner of the field shrinks back into a miniature while the camera leaves
      const born = ease(0, 0.09);
      // how somebody dies: 0 falls and comes apart, 1 burns after a dragon's breath, 2 the mist of the undead takes him,
      // 3 falls by an elf's arrow and turns to leaves where he lies
      const deathOf = (killer) => ({ 5: 1, 4: 2, 1: 3 })[killer.f] || 0,
        tilt = (death) => (death === 2 ? 0.2 : 1.5);
      a.p.rotation.z = topple(fallenA, b.f) * tilt(deathOf(b));
      a.p.position.y = (smashB ? 1.3 : 0.12) * fallenA * (1 - fallenA);
      a.root.scale.setScalar(0.626 * (0.55 + 0.45 * born) * (1 - ease(0.93, 0.07)));
      streak(trails[0], a, k, HIT);
      strike(a, k, HIT);
      for (const who of [a, b])
        if (who.f !== 5) who.wings.forEach(
          (w, i) =>
            (w.rotation.x =
              (i ? -1 : 1) * (0.1 + (who === a && moving > 0.1 ? 0.55 * sin(t * 13) : 0.12 * sin(t * 2.6)) + 0.3 * impact)),
        );
      // an arrow leaves the string and points the way it flies, whichever side shoots
      const shoot = (u, x0, z0, x1, z1, stopped) => {
        // One that is stopped never arrives: it is made of magic and comes apart in the air, right in front of the guard.
        const last = stopped ? 0.88 : 1;
        if (u < last) fight.spent = null;
        else if (stopped) {
          fight.spent ??= motionTime - 0.016;
          sparkle.show(motionTime - fight.spent, x0 + (x1 - x0) * last, 0.99 - 0.1 * last + 0.03 * sin(last * pi), z0 + (z1 - z0) * last, Math.sign(x1 - x0));
        }
        if (u < 0 || u >= last) return;
        arrow.visible = true;
        arrow.position.set(x0 + (x1 - x0) * u, 0.99 - 0.1 * u + 0.03 * sin(u * pi), z0 + (z1 - z0) * u);
        arrow.rotation.set(0, Math.atan2(z0 - z1, x1 - x0), 0.1 * (0.5 - u));
      };
      arrow.visible = sparkle.mesh.visible = false;
      // whoever answers steps in, and has to run to reach an archer
      const charge = af === 1 && b.f !== 1 && b.f !== 5,
        dash = !answers || b.f === 1 || b.f === 5 ? 0 : charge ? (b.f === 2 ? 0.9 : 0.55) : b.f === 2 ? 0.46 : smashA ? 0.05 : 0.15;
      if (af === 1) shoot((k - 0.455) / 0.034, ax + 0.37, az + 0.02, x + (e.kills ? 0.5 : 0.18) - dash, z + 0.19, !e.kills);
      const burning = fight.fire ?? -9;
      fire.hide();
      if (e.lost) a.torso.rotation.z += (smashB ? 0.45 : 0.3) * (wipedA ? fold(fallenA) : pulse(0.487, 0.075));
      // the defence: a flinch or a parry, then the answer if there is one
      b.root.position.set(
        x + 0.59 + (wipedB ? 0 : e.kills ? 0.2 : 0.07) * (smashA ? 1.7 : 1) * (ease(0.489, 0.03) - ease(0.55, 0.07)) - dash * ((charge ? ease(0.4, 0.089) : ease(0.445, 0.044)) - (wipedB ? 0 : charge ? ease(0.525, 0.11) : ease(0.525, 0.07))) + (smashA ? 0.48 : 0.2) * slide(fallenB),
        answers ? leap(b, HIT) : 0,
        z + 0.19,
      );
      const cover = e.kills ? 0 : ease(HIT - 0.085, 0.05) - ease(HIT + 0.05, 0.05);
      // an archer with both hands on the bow can only give way
      if (b.f === 1 && answers && af !== 1) b.root.position.x += 0.26 * cover;
      b.root.rotation.y = pi + 0.24;
      streak(trails[1], b, k, HIT, answers);
      strike(b, k, HIT, answers ? 1 : 0);
      // Nothing got through: he meets the blow with his shield, the shaft of his weapon or his wings, and gives a little.
      // If only a part of them fell the guard comes too late and he flinches.
      folk.guard(b, cover, answers);
      b.torso.rotation.z += (e.kills ? 0.34 : 0.1) * (smashA ? 1.5 : 1) * (wipedB ? fold(fallenB) : pulse(0.487, 0.075));
      // the archer on the right holds his bow in the other hand, so both show their faces and the drawn string
      b.p.scale.z = b.f === 1 ? -1 : 1;
      b.p.rotation.z = topple(fallenB, af) * tilt(deathOf(a));
      b.p.position.y = (smashA ? 1.3 : 0.12) * fallenB * (1 - fallenB);
      b.root.scale.setScalar((b.f === 8 ? 0.67 : 0.61) * (0.4 + 0.6 * born) * (1 - ease(0.93, 0.07)));
      if (b.f === 1 && answers) shoot((k - 0.455) / 0.034, x + 0.24, z + 0.21, ax + 0.1, az, !e.lost);
      if (af === 5) folk.drake(a, t, { ...flight, beat, bank: flight ? 0.4 * sin(2 * pi * flight.u) * flight.fly * (bend < 0 ? 1 : -1) : 0, up: a.breath[0], out: a.breath[1] });
      if (b.f === 5) folk.drake(b, t + 2.3, { up: b.breath[0], out: b.breath[1], block: cover * (answers ? 0.55 : 1) });
      if (af === 5 && k < 0.6) spit(a, burning, x + (e.kills ? 0.55 : 0.34), 0.62, z + 0.19);
      else if (b.f === 5 && answers) spit(b, burning, ax + 0.05, 0.62, az);
      // the end runs in real seconds, whatever the choreography does: it goes on while the outcome is read
      [[a, b, fallenA, -1], [b, a, fallenB, 1]].forEach(([who, killer, fallen, side], i) => {
        const death = deathOf(killer);
        if (!fallen) fight.down[i] = null;
        else if (death === 2 || fallen === 1) fight.down[i] ??= motionTime;
        const t = fight.down[i] === null ? -1 : motionTime - fight.down[i],
          gone = t < 0 ? 0 : clamp([t / 1.35, (t - 0.3) / 1.3, (t - 0.6) / 1, (t - 0.14) / 0.8][death]),
          { doom } = who;
        doom.gone.value = gone;
        doom.mode.value = death;
        doom.side.value = side;
        doom.foot.value = who.root.position.x * scale;
        doom.charred.value = death === 1 && (fallen || (fight.down[i] === null && (side > 0 ? wipedB : wipedA))) ? Math.max(fallen, smooth((burning - 0.35) / 0.9)) : 0;
        // the mist draws him down into the ground
        if (death === 2 && t > 0) who.p.position.y -= 0.75 * smooth((t - 0.6) / 1.1);
        who.shade.opacity = 1 - gone;
        if (gone === 1) who.root.visible = false;
        const { x: px, z: pz } = who.root.position;
        ends[i].show(t, death, px, pz, side);
      });
      flare.position.set(x + 0.12, 0.93, z + 0.58);
      flare.color.setHex([0xffedb5, 0xa0ffce, 0xffbb39, 0xff6a28, 0xb183ff, 0xff5221][af]);
      flare.intensity = impact * (hammer ? 2.6 : 1.7);
      // fire lights up both of them for as long as it lasts
      const blaze = smooth((burning + 0.05) / 0.25) * (1 - smooth((burning - 1.25) / 0.6));
      if (blaze) {
        flare.color.setHex(0xff7a2a);
        flare.intensity = blaze * (2.5 + 0.5 * sin(t * 31) + 0.35 * sin(t * 47));
      }
      // each side's blow throws up its own stuff; flames throw none
      // in real seconds, for the choreography itself stands still when a hammer lands and creeps while fire burns
      if (k < HIT) fight.struck = null;
      else fight.struck ??= motionTime - 0.016;
      const h = fight.struck === null ? 0 : (motionTime - fight.struck) / 1.25,
        spark = (n, on, blow) => (on ? impacts[n].show(x + blow.at, blow.smash ? 0.74 : 0.86, z + 0.36, h, { ...blow, paired: a.f !== 5 && answers && b.f !== 5 }) : impacts[n].hide());
      // each blow lands on the chest of the other, wherever his own attack has carried him
      spark(0, a.f !== 5, { f: a.f, at: dash ? 0.42 - dash : smashA ? 0.4 : 0.27, blocked: !e.kills, heavy: e.attack === 2 || smashA, smash: smashA, side: 1 });
      spark(1, answers && b.f !== 5, { f: b.f, at: af === 5 ? -0.22 : lunge - reach + (af === 2 ? 0.2 : 0.36), blocked: !e.lost, heavy: smashB, smash: smashB, side: -1 });
    }
    const way = travel(now, fight || end || gather ? '' : mode + closeSite + '/' + crossing);
    S.fog.density = 0.011 * Math.min(1, 35 / Math.max(1, eye.length())) + 0.074 * currentZoom;
    C.position.copy(eye);
    C.lookAt(focus);
    // nothing stands right in front of the camera: starting to look further away tells close planes apart better
    const clip = lobby && !glide ? 2 : end ? 0.5 : Math.round(Math.max(0.2, Math.min(4, eye.distanceTo(focus) * 0.1)) * 20) / 20;
    if (C.near !== clip) {
      C.near = clip;
      C.updateProjectionMatrix();
    }
    let lift =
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
            : 0.14) *
        (1 - currentZoom) +
      currentZoom * 0.088;
    if (glide) lift = glide.lift + (lift - glide.lift) * way;
    been.eye.copy(eye);
    been.focus.copy(focus);
    been.lift = lift;
    const offset = lift * innerHeight;
    if (!C.view || C.view.offsetY !== offset || C.view.width !== innerWidth || C.view.height !== innerHeight)
      C.setViewOffset(innerWidth, innerHeight, 0, offset, innerWidth, innerHeight);
    C.updateMatrixWorld();
    landscapeFrame(now, t, reduced ? 0 : dt);
    crown.rotation.y = t * 0.365 + 0.054 * sin(t * 0.83);
    crown.position.z = end ? 0 : -0.62;
    crown.position.y = (end ? 3.47 : 1.31) + sin(t * 1.73) * 0.077;
    crown.scale.setScalar(end ? 1.28 : 1);
    let progress = state.conquest ? state.players.filter((p) => p.out).length / (state.players.length - 1) : Math.max(...state.players.map((p) => p.score)) / K.target;
    pieces.forEach((p, i) => {
      const goal = end || progress >= (i + 1) / 8 ? 0 : 1;
      const separation = p.userData.gap ?? goal;
      const gap = (p.userData.gap = separation + (goal - separation) * (reduced ? 1 : 1 - Math.exp(-4.3 * dt)));
      p.position.z = 0.43 + gap * (0.075 + 0.017 * sin(t * 1.13 + (i * pi) / 4));
      p.position.y = gap * 0.049 * sin(t * 1.39 + (i * pi) / 4);
    });
    crown.visible = end;
    if (end) {
      // it sinks out of the sky and settles above the winner's head
      const land = smooth((party_ - 0.35) / 1.5);
      crown.position.y = 3.62 + 3.4 * (1 - land) + sin(t * 1.73) * 0.05;
    }
    if (!end) {
      const near = clamp(currentZoom * 1.7);
      crown.visible = near < 1 && closeSite <= 0 && crossing < 0;
      crown.position.set(0, 1.519 + 0.039 * sin(t * 1.28), 0.03);
      crown.scale.setScalar(0.762 * (1 - near));
      if (gather) {
        const rise = smooth(gather / 2.2),
          join = smooth((gather - 2.9) / 0.8);
        crown.position.y += 2.1 * rise;
        crown.scale.setScalar(0.762 + 1.3 * rise + 0.35 * sin(pi * clamp((gather - 3.6) / 0.5)));
        crown.rotation.y += 5 * smooth(gather / 4) ** 2;
        pieces.forEach((p, i) => {
          p.position.z = 0.43 + 0.85 * rise * (1 - join);
          p.position.y = 0.16 * sin(t * 2 + i * 1.7) * rise * (1 - join);
        });
      }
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
    const shown = !(fight || lobby || over || closeSite >= 0);
    $('labels').hidden = !shown;
    // the numbers come back while the camera is still on its way out
    marks.show(shown || (!!fight && fight.k > 0.93 && !over), $('labels').classList.contains('all'), ((2 * Math.tan((C.fov * pi) / 360)) / innerHeight) * (wide ? Math.min(1, 0.62 / effectiveZoom ** 0.7) : 1));
    if (shown) {
      // While the camera travels the buttons wait out of sight; they are put back once it rests.
      const moving = C.matrixWorld.elements.some((v, k) => Math.abs(v - badgeCamera.elements[k]) > 0.0015);
      if (moving || !badgeProjection.equals(C.projectionMatrix)) {
        badgeCamera.copy(C.matrixWorld);
        badgeProjection.copy(C.projectionMatrix);
        movedAt = now;
        if (!labelsDirty) $('labels').style.visibility = 'hidden';
        labelsDirty = true;
      } else if (labelsDirty && now - movedAt > 160) {
        labelsDirty = false;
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
        $('labels').style.visibility = '';
      }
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
    toll,
    // s: seconds since a dragon began to spit fire, after: seconds since both blows landed
    pose(k, e, s, after = k > HIT ? 9 : -1) {
      if (fight) {
        fight.k = k;
        fight.fire = s;
        fight.after = after;
        fight.e = e;
        dirty = true;
      }
    },
    finish,
    // seconds until the podium stands, and the way straight to it
    gather: GATHER,
    crowned() {
      if (finale) finale.skip = true;
      dirty = true;
    },
    display(f) {
      displayed = f;
      exhibit.clear();
      exhibit.add(folk.piece(f));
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
    night(v) {
      wanted = v ? 1 : 0;
      dirty = true;
    },
    toggleQuality() {
      economy = !economy;
      resize();
    },
    camera: () => C,
    // shaders and shapes go to the graphics card bit by bit, before anybody looks
    async warm() {
      await R.compileAsync(S, C);
      const rest = [];
      S.traverse((o) => o.isMesh && o.visible && !o.children.length && rest.push(o));
      for (const o of rest) o.visible = false;
      while (rest.length) {
        for (let n = 0; rest.length && n < 60000; ) {
          const o = rest.pop();
          o.visible = true;
          n += o.geometry.attributes.position.count;
        }
        await breathe(true);
        R.render(S, C);
      }
    },
    // while another map lies on top this one stands still
    sleep(v) {
      if (asleep && !v) previous = deadline = 0;
      asleep = v;
      dirty = true;
    },
    get clock() {
      return motionTime;
    },
    set clock(v) {
      motionTime = v;
    },
    units,
  };
};
