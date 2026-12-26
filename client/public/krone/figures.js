// The heroes. client/art/krone/bake.mjs writes figures.bin; this file unpacks it and builds the jointed duellists.
window.realmFigures = async function (T) {
  const data = await (await fetch('figures.bin')).arrayBuffer(),
    size = new DataView(data).getUint32(0, true),
    { range, figures } = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
  // the models look along +z and stand 1.95 high; on the table they look along +x
  const S = 1.1,
    place = ([x, y, z]) => [z * S, y * S, -x * S];
  let at = 4 + size;
  const color = new T.Color();
  const read = (n) => {
    const xyz = new Int16Array(data.slice(at, at + n * 18)),
      look = new Uint8Array(data.slice(at + n * 18, at + n * 22));
    at += n * 22;
    const points = new Array(n * 9),
      tint = new Array(n * 9),
      shine = new Array(n * 3);
    for (let i = 0; i < n; i++) {
      color.setRGB(look[i * 4] / 255, look[i * 4 + 1] / 255, look[i * 4 + 2] / 255, T.SRGBColorSpace);
      for (let k = 0; k < 3; k++) {
        const j = i * 9 + k * 3,
          v = place([xyz[j], xyz[j + 1], xyz[j + 2]]);
        for (let a = 0; a < 3; a++) points[j + a] = (v[a] / 32767) * range;
        tint[j] = color.r;
        tint[j + 1] = color.g;
        tint[j + 2] = color.b;
        shine[i * 3 + k] = look[i * 4 + 3] / 255;
      }
    }
    return { points, tint, shine };
  };
  const folk = figures.map((f) => ({
    name: f.name,
    parts: Object.fromEntries(f.parts.map(([name, pivot, n]) => [name, { ...read(n), pivot: place(pivot) }])),
  }));
  const geometry = ({ points, tint, shine }) => {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
    geo.setAttribute('shine', new T.Float32BufferAttribute(shine, 1));
    geo.computeVertexNormals();
    return geo;
  };
  // One material for everything: 0 is cloth and skin, 0.5 glows by itself, from 0.7 on it is metal.
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float shine;\nvarying float vShine;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = shine;');
    shader.fragmentShader =
      'varying float vShine;\n' +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nfloat metal = step(0.7, vShine), glow = step(0.4, vShine) - metal;\nroughnessFactor = mix(0.86, 0.42, metal);',
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\nmetalnessFactor = metal * 0.24;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (glow + 0.4 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0));',
        );
  };
  material.customProgramCacheKey = () => 'krone-folk';
  // For the table, where a figure is a thumbnail high: corners closer than a cell melt together, slivers vanish.
  const melt = ({ points, tint, shine }, cell = 0.05) => {
    const out = { points: [], tint: [], shine: [] },
      corners = new Map(),
      seen = new Set();
    const id = (i) => {
      const key = [0, 1, 2].map((a) => Math.round(points[i * 3 + a] / cell)).join();
      if (!corners.has(key)) corners.set(key, i);
      return corners.get(key);
    };
    for (let i = 0; i < points.length / 3; i += 3) {
      const c = [id(i), id(i + 1), id(i + 2)];
      if (c[0] === c[1] || c[1] === c[2] || c[0] === c[2]) continue;
      const low = c.indexOf(Math.min(...c)),
        key = [c[low], c[(low + 1) % 3], c[(low + 2) % 3]].join();
      if (seen.has(key)) continue;
      seen.add(key);
      c.forEach((v, k) => {
        out.points.push(points[v * 3], points[v * 3 + 1], points[v * 3 + 2]);
        out.tint.push(tint[(i + k) * 3], tint[(i + k) * 3 + 1], tint[(i + k) * 3 + 2]);
        out.shine.push(shine[i + k]);
      });
    }
    return out;
  };
  const whole = new Map();
  /* How each house strikes. arm: shoulder angle at the top of the blow and where it lands. point: where the weapon
     points in the picture then (0 straight at the enemy, 90 degrees up). lean: how far the body goes back and forth. */
  const RAD = Math.PI / 180,
    BLOWS = [
      { arm: [2.75, 1.38], point: [128, -6], lean: [0.16, -0.3] }, // sword: from over the shoulder straight down
      { arm: [0.78, 0.84], point: [90, 90], lean: [0.05, -0.02], off: [0.15, -0.75] }, // bow: raise it, draw, let go
      { arm: [2.5, 1.32], point: [142, 2], lean: [0.2, -0.36] }, // hammer: a long way round
      { arm: [2.6, 1.3], point: [148, -4], lean: [0.22, -0.4] }, // axe: head first into the enemy
      { arm: [1.9, 1.2], point: [138, 18], lean: [0.14, -0.3] }, // scythe: reaps down and towards itself
      {},
      { arm: [2.75, 1.38], point: [128, -6], lean: [0.16, -0.3] },
      { arm: [-0.55, 1.28], point: [8, -3], lean: [0.12, -0.34] }, // spear: held level, thrust
      { arm: [2.35, 1.12], point: [125, -8], lean: [0.16, -0.3] }, // the burning two-hander
    ];
  const mix = (a, b, u) => a + (b - a) * u;
  // up: raised (0 to 1), hit: landed (0 to 1), k: how much of it all counts
  function swing(who, up, hit, k = 1) {
    const { arm, point, lean = [0, 0], off } = BLOWS[who.f];
    who.torso.rotation.z = (lean[0] * up * (1 - hit) + lean[1] * hit) * k;
    who.torso.rotation.y = (0.26 * up - 0.46 * hit) * k * (who.f === 1 ? 0.35 : 1);
    if (!who.arm) return;
    const shoulder = mix(arm[0] * up, arm[1], hit) * k;
    who.arm.rotation.z = shoulder;
    if (who.off) {
      const lift = 1.25 * up * k;
      who.off.rotation.set(0, mix(off[1] * up, off[0], hit) * k, lift);
      // the arrow lies level on the string until it flies
      who.shaft.rotation.z = -(who.shaft.rest + lift) * up * k;
      who.shaft.visible = hit <= 0 || !k;
    }
    if (!who.weapon) return;
    // the wrist turns so that the weapon points where it should, however the arm and the body stand
    const rest = who.rest,
      top = point[0] * RAD - arm[0] - rest,
      low = point[1] * RAD - arm[1] - lean[1] - rest,
      near = (v, to) => v - Math.round((v - to) / (2 * Math.PI)) * 2 * Math.PI,
      a = near(top, 0),
      b = near(low, a);
    who.weapon.rotation.set(0, who.edge * Math.max(up, hit) * k, mix(a * up, b, hit) * k, 'ZYX');
  }
  return {
    swing,
    material,
    // the finished piece in one draw, on its stand, or without it
    piece(f, stand = true, small = false) {
      const key = f + '/' + stand + '/' + small;
      if (!whole.has(key)) {
        const all = { points: [], tint: [], shine: [] };
        for (const [name, part] of Object.entries(folk[f].parts)) {
          if (name === 'base' && !stand) continue;
          part.points.forEach((v, i) => all.points.push(v + part.pivot[i % 3] + (i % 3 === 1 && stand ? 0.1 : 0)));
          for (const v of part.tint) all.tint.push(v);
          for (const v of part.shine) all.shine.push(v);
        }
        whole.set(key, geometry(small ? melt(all) : all));
      }
      return new T.Mesh(whole.get(key), material);
    },
    // root > p (falls over) > legs and torso (leans) > body, arm, neck > head > jaw, wings
    rig(f) {
      const { parts } = folk[f],
        node = (parent, [x, y, z]) => {
          const n = new T.Group();
          n.position.set(x, y, z);
          parent.add(n);
          return n;
        };
      const waist = f === 5 ? 0.5 : f === 2 ? 0.55 : 1;
      const root = new T.Group(),
        p = node(root, [0, 0, 0]),
        torso = node(p, [0, waist, 0]),
        joints = {};
      for (const [name, part] of Object.entries(parts)) {
        if (name === 'base') continue;
        part.shape ??= geometry(part);
        const [x, y, z] = part.pivot,
          leg = name.startsWith('leg'),
          held = { weapon: 'arm', shaft: 'off', head: 'neck', jaw: 'head' }[name],
          hand = held && parts[held].pivot,
          joint = (joints[name] = hand
            ? node(joints[held], [x - hand[0], y - hand[1], z - hand[2]])
            : node(leg ? p : torso, leg ? [x, y, z] : [x, y - waist, z]));
        joint.add(new T.Mesh(part.shape, material));
      }
      // the working end of what the weapon hand holds, for the streak it leaves in the air:
      // a blade ends at the far corner, a hammer, axe or scythe is carried head up
      const tip = new T.Vector3(),
        end = new T.Vector3(),
        p_ = parts.weapon?.points || [],
        blade = f === 0 || f === 6 || f === 8;
      for (let i = 0, best = -9; i < p_.length; i += 3) {
        const d = blade ? Math.hypot(p_[i], p_[i + 1], p_[i + 2]) : p_[i + 1];
        if (d > best) (best = d), end.set(p_[i], p_[i + 1], p_[i + 2]);
      }
      tip.copy(end);
      if (joints.shaft) {
        const q = parts.shaft.points;
        let far = 0;
        for (let i = 0; i < q.length; i += 3) {
          const d = Math.hypot(q[i], q[i + 1], q[i + 2]);
          if (d > far) (far = d), (joints.shaft.rest = Math.atan2(q[i + 1], q[i]));
        }
      }
      // the corner that stands out furthest from the shaft is the edge; it has to face the enemy
      let edge = 0;
      if (f === 2 || f === 3 || f === 4)
        for (let i = 0, best = 0; i < p_.length; i += 3) {
          const d = Math.hypot(p_[i], p_[i + 2]);
          if (p_[i + 1] > 0.3 && d > best) (best = d), (edge = Math.atan2(p_[i + 2], p_[i])), tip.set(p_[i], p_[i + 1], p_[i + 2]);
        }
      return {
        f,
        tip,
        edge,
        rest: Math.atan2(end.y, end.x),
        weapon: joints.weapon,
        off: joints.off,
        shaft: joints.shaft,
        root,
        p,
        torso,
        arm: joints.arm,
        neck: joints.neck,
        head: joints.head,
        jaw: joints.jaw,
        legs: joints.leg0 ? [joints.leg0, joints.leg1] : [],
        wings: joints.wing0 ? [joints.wing0, joints.wing1] : [],
      };
    },
  };
};
