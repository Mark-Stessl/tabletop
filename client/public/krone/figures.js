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
  return {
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
    // root > p (falls over) > legs and torso (leans) > body, arm, head, wings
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
          joint = (joints[name] = node(leg ? p : torso, leg ? [x, y, z] : [x, y - waist, z]));
        joint.add(new T.Mesh(part.shape, material));
      }
      // the working end of what the weapon hand holds, for the streak it leaves in the air:
      // a blade ends at the far corner, a hammer, axe or scythe is carried head up
      const tip = new T.Vector3();
      if (parts.arm)
        for (let i = 0, best = -9, p = parts.arm.points; i < p.length; i += 3) {
          const d = f === 0 || f === 6 || f === 8 ? Math.hypot(p[i], p[i + 1], p[i + 2]) : p[i + 1];
          if (d > best) (best = d), tip.set(p[i], p[i + 1], p[i + 2]);
        }
      return {
        f,
        tip,
        root,
        p,
        torso,
        arm: joints.arm,
        head: joints.head,
        legs: joints.leg0 ? [joints.leg0, joints.leg1] : [],
        wings: joints.wing0 ? [joints.wing0, joints.wing1] : [],
      };
    },
  };
};
