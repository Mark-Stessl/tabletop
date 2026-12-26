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
  // the same, and every corner knows the middle of its facet
  const shards = (part) => {
    const geo = geometry(part),
      p = part.points,
      heart = [];
    for (let i = 0; i < p.length; i += 9) for (let c = 0; c < 9; c++) heart.push((p[i + (c % 3)] + p[i + 3 + (c % 3)] + p[i + 6 + (c % 3)]) / 3);
    geo.setAttribute('heart', new T.Float32BufferAttribute(heart, 3));
    return geo;
  };
  // One material for everything: 0 is cloth and skin, 0.5 glows by itself, from 0.7 on it is metal.
  // end: for a duellist who may fall. gone runs from 0 to 1 while he comes apart, charred blackens him first; mode as in realmEnd.
  const paint = (end) => {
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
      if (!end) return;
      Object.assign(shader.uniforms, end);
      // every facet of the figure is a splinter of its own: it breaks off, drifts away with the wind and shrinks to nothing
      shader.vertexShader =
        `uniform float gone, mode, side, size, foot;
attribute vec3 heart;
varying float vAway, vOwn;
varying vec3 vSpot;
` +
        shader.vertexShader
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
float own = fract(sin(dot(floor(heart * 90.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
float away = clamp((gone - 0.62 * mix(own, 0.5 + 0.5 * sin(dot(heart, vec3(5.0, 3.7, 6.1))), 0.6)) / 0.38, 0.0, 1.0);
// an elf's victim goes from the feet to the head, just after the leaves have covered him
if (mode > 2.5) away = clamp((gone - 0.12 * own - 0.6 * clamp(side * ((modelMatrix * vec4(heart, 1.0)).x - foot) / (1.12 * size), 0.0, 1.0)) / 0.28, 0.0, 1.0);
vAway = away;
vOwn = own;
vSpot = position;
transformed = mix(heart, transformed, pow(1.0 - away, 1.3) * (1.0 - 0.45 * smoothstep(0.0, 0.12, away)));`,
          )
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
vec3 drift = vec3(side * (0.12 + 0.4 * own) * away + 0.05 * sin(own * 40.0 + away * 5.0), (0.12 + 0.62 * own) * away, 0.1 * cos(own * 70.0 + away * 4.0)) * away;
mvPosition.xyz += (viewMatrix * vec4(drift * size * (mode < 1.5 ? 1.0 : mode < 2.5 ? 0.35 : 0.0), 0.0)).xyz;
gl_Position = projectionMatrix * mvPosition;`,
          );
      shader.fragmentShader =
        `uniform float gone, mode, charred;
varying float vAway, vOwn;
varying vec3 vSpot;
` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
float patches = 0.5 + 0.25 * sin(dot(vSpot, vec3(11.0, 7.0, 5.0))) + 0.25 * sin(dot(vSpot.zxy, vec3(9.0, 13.0, 6.0)) + 2.0 * sin(vSpot.y * 8.0));
float burnt = smoothstep(patches - 0.18, patches + 0.18, charred * 1.36 - 0.18);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.024, 0.022), 0.94 * burnt);
if (mode > 2.5) diffuseColor.rgb = mix(diffuseColor.rgb, vOwn < 0.3 ? vec3(0.078, 0.323, 0.042) : vOwn < 0.6 ? vec3(0.159, 0.445, 0.05) : vOwn < 0.85 ? vec3(0.292, 0.565, 0.069) : vec3(0.485, 0.686, 0.102), smoothstep(0.0, 0.12, vAway));
else if (mode > 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.1, 0.4), 0.75 * smoothstep(0.0, 0.5, gone));`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
// the rim of the fire as it eats on, and embers in the cracks
float ember = burnt * (1.0 - burnt) * 3.0 + burnt * 0.8 * smoothstep(0.8, 1.0, patches) * (1.0 - gone);
totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.0, 0.27, 0.03) * ember * 1.3, step(0.001, charred));
float edge = smoothstep(0.0, 0.25, vAway);
totalEmissiveRadiance += edge * (mode < 0.5 ? 0.5 * diffuseColor.rgb + vec3(0.26, 0.17, 0.06) * vAway : mode < 1.5 ? vec3(1.0, 0.3, 0.04) * (1.0 - vAway) : mode < 2.5 ? vec3(0.34, 0.14, 0.7) : vec3(0.05, 0.09, 0.01));`,
          );
    };
    material.customProgramCacheKey = () => (end ? 'krone-folk-end' : 'krone-folk');
    return material;
  };
  const material = paint();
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
      { lean: [0.05, -0.02] }, // the bow has a movement of its own, see draw()
      { arm: [2.5, 1.72], point: [142, 6], lean: [0.24, -0.36] }, // hammer: a long way round, into the chest
      { arm: [2.6, 1.3], point: [148, -4], lean: [0.22, -0.4] }, // axe: head first into the enemy
      { arm: [1.9, 1.2], point: [138, 18], lean: [0.14, -0.3] }, // scythe: reaps down and towards itself
      {},
      { arm: [2.75, 1.38], point: [128, -6], lean: [0.16, -0.3] },
      { arm: [-0.55, 1.28], point: [8, -3], lean: [0.12, -0.34] }, // spear: held level, thrust
      { arm: [2.35, 1.12], point: [125, -8], lean: [0.16, -0.3] }, // the burning two-hander
    ];
  const mix = (a, b, u) => a + (b - a) * u,
    soft = (v) => ((v = Math.min(1, Math.max(0, v))), v * v * (3 - 2 * v));
  const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
    quat = () => new T.Quaternion(),
    qBody = quat(),
    qUpper = quat(),
    qLower = quat(),
    way = vec(),
    bend = vec();
  /* Bends shoulder and elbow so that the fist reaches goal, both seen from the ground the figure stands on, x towards the
     enemy. pole: where the elbow points. w: how much of it counts. held: how the thing in the fist then stands. */
  function grab(who, limb, goal, pole, w, held) {
    if (!limb || w <= 0) return;
    const { upper, lower, thing, u, l } = limb,
      a = u.length(),
      b = l.length();
    qBody.copy(who.torso.quaternion).invert();
    way.copy(goal).sub(who.torso.position).applyQuaternion(qBody).sub(upper.position);
    const far = Math.min(way.length(), (a + b) * 0.995);
    way.normalize();
    bend.copy(pole).applyQuaternion(qBody).addScaledVector(way, -bend.dot(way)).normalize();
    const along = Math.min(1, Math.max(-1, (a * a + far * far - b * b) / (2 * a * far))),
      elbow = way.clone().multiplyScalar(a * along).addScaledVector(bend, a * Math.sqrt(1 - along * along));
    qUpper.setFromUnitVectors(u.clone().normalize(), elbow.clone().normalize());
    qLower.setFromUnitVectors(l.clone().normalize(), way.multiplyScalar(far).sub(elbow).normalize());
    upper.quaternion.slerp(qUpper, w);
    if (held && thing) thing.quaternion.slerp(qLower.clone().invert().multiply(qBody).multiply(held), w);
    lower.quaternion.slerp(qUpper.invert().multiply(qLower), w);
  }
  // The archer turns his shoulder to the enemy, lays the arrow on the string, draws it to his cheek and lets go.
  const UP = vec(0, 1, 0),
    level = quat(),
    aside = quat();
  function draw(who, up, hit, k) {
    const w = soft(up / 0.5) * k,
      snap = 1 - Math.min(1, hit * 60),
      pull = soft((up - 0.45) / 0.5) * snap,
      turnBy = -0.95 * w;
    who.torso.rotation.y = turnBy;
    who.head.rotation.set(0, -turnBy * 0.96, 0);
    const y = who.torso.position.y + who.limbs.arm.upper.position.y,
      grip = vec(0.81 - 0.03 * snap * pull, y + 0.05, -0.03),
      cheek = vec(0.1, y + 0.125, 0.12),
      line = grip.clone().sub(cheek).normalize();
    level.setFromUnitVectors(vec(1, 0, 0), line);
    const nock = grip.clone().addScaledVector(line, -0.12).lerp(cheek, pull),
      // after the shot the hand flies back a little, past the ear
      hand = hit > 0 ? cheek.clone().lerp(vec(-0.12, y + 0.1, 0.24), soft(hit * 1.6)) : nock;
    grab(who, who.limbs.arm, grip, vec(0, -1, -0.3), w, level);
    aside.setFromUnitVectors(who.shaft.axis, line);
    grab(who, who.limbs.off, hand, vec(-1, -0.3, 0.75), w, aside);
    who.shaft.position.copy(who.shaft.home).addScaledVector(who.shaft.axis.clone().applyQuaternion(who.shaft.quaternion), 0.22 * w);
    who.shaft.visible = hit <= 0 || !k;
    // limbs and string give way as far as the hand has drawn them, and tremble when it lets go
    const drawn = pull * w,
      ring = hit > 0 ? 0.03 * Math.sin(hit * 60) * (1 - hit) * k : 0,
      n = vec(-0.119, 0, 0).lerp(nock.sub(grip).applyQuaternion(level.invert()), drawn);
    n.x += ring;
    who.bow.forEach(({ limb, cord, tip }, i) => {
      const side = i ? 1 : -1;
      limb.rotation.z = side * 0.17 * drawn;
      cord.position.copy(tip).sub(limb.position).applyAxisAngle(vec(0, 0, 1), limb.rotation.z).add(limb.position);
      const to = n.clone().sub(cord.position);
      cord.scale.set(1, to.length() / Math.abs(tip.y), 1);
      cord.quaternion.setFromUnitVectors(vec(0, -side, 0), to.normalize());
    });
  }
  // the archer has won: the bow goes up over his head
  function hail(who, w, sway) {
    swing(who, 0, 0);
    who.torso.rotation.set(0, 0, 0.06 * w);
    who.head.rotation.set(0, 0, 0.12 * w);
    const y = who.torso.position.y + who.limbs.arm.upper.position.y;
    grab(who, who.limbs.arm, vec(0.2, y + 0.5 + sway, -0.42), vec(0, -1, -0.6), w, level.setFromEuler(new T.Euler(-0.35, 0, 0.1)));
  }
  /* Stops a blow with whatever the hands hold. w: 0 to 1. busy: the weapon is striking at the same time, so the other arm
     has to do it alone. Goals are measured from the shoulder. */
  const across = quat(),
    out = vec(0.1, -1, -0.6);
  function guard(who, w, busy) {
    if (w <= 0 || !who.arm) return;
    const { arm, off } = who.limbs,
      y = who.torso.position.y + (arm?.upper || who.arm).position.y,
      from = (x, dy, z) => vec(x, y + dy, z);
    if (!busy) {
      // brace: lean into it and turn the covered side forward
      who.torso.rotation.z -= 0.1 * w;
      who.torso.rotation.y += (off?.thing && !who.bow ? -0.3 : 0.12) * w;
    }
    if (who.bow) {
      if (!busy) grab(who, arm, from(0.6, -0.1, 0), out, w, across.setFromEuler(new T.Euler(1.0, 0, 0.12)));
    } else if (off?.thing) {
      // a shield, held square into the way
      grab(who, off, from(0.44, -0.2, 0), out, w, across.setFromEuler(new T.Euler(0, -0.62, 0.1)));
    } else if (!off) {
      // both hands on one hilt: the blade comes up in front of the chest
      if (busy) return;
      who.arm.rotation.z += 0.3 * w;
      across.setFromUnitVectors(vec(0, -1, 0), vec(0.1, 0.85, 0.5).normalize());
      who.weapon.quaternion.slerp(across, w);
    } else if (busy) grab(who, off, from(0.34, 0.02, 0.02), vec(0.4, -1, -0.5), w);
    else {
      // the shaft across the body, a hand at either end of the stretch that takes the blow
      const shaft = vec(0.16, 0.8, -0.58).normalize(),
        low = who.f === 2 ? from(0.36, -0.3, 0.17) : who.f === 3 ? from(0.5, -0.34, 0.2) : from(0.42, -0.36, 0.16);
      grab(who, arm, low, vec(0, -1, 0.8), w, across.setFromUnitVectors(who.shaftUp, shaft));
      grab(who, off, low.clone().addScaledVector(shaft, who.f === 3 ? 0.46 : 0.38), vec(0, -1, -0.8), w);
    }
  }
  // up: raised (0 to 1), hit: landed (0 to 1), k: how much of it all counts
  function swing(who, up, hit, k = 1) {
    const { arm, point, lean = [0, 0] } = BLOWS[who.f];
    who.torso.rotation.z = (lean[0] * up * (1 - hit) + lean[1] * hit) * k;
    who.torso.rotation.y = (0.26 * up - 0.46 * hit) * k;
    for (const joint of who.loose) joint.quaternion.identity();
    if (who.bow) return draw(who, up, hit, k);
    if (!who.arm) return;
    const shoulder = mix(arm[0] * up, arm[1], hit) * k;
    who.arm.rotation.z = shoulder;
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
  /* The dragon alive. fly: in the air (0 to 1), beat: where the wings are in their stroke, flare: braking before it lands,
     up: drawing breath, out: spitting fire. Body, neck, wings, legs and tail all answer, each a little later than the last. */
  // the wing it blocks with: where the upper arm points (forward, up, inward), how far the rest swings round, leans, and folds in
  const BLOCK = [0.85, -0.18, -0.45, -2.65, 0, 0.3],
    turned = new T.Quaternion(),
    aim = new T.Vector3(),
    from = new T.Vector3(),
    spin = new T.Euler(0, 0, 0, 'YXZ');
  function drake(who, t, { fly = 0, beat = 0, flare = 0, up = 0, out = 0, bank = 0, block = 0 } = {}) {
    const calm = 1 - fly,
      pitch = 1.05 * fly - 0.8 * flare,
      wave = (late) => Math.sin(beat - late) * fly;
    who.p.rotation.z -= pitch + 0.05 * wave(0.4);
    who.p.rotation.x = bank;
    who.p.position.x = -0.5 * Math.sin(Math.max(0, pitch));
    who.p.position.y += 0.16 * fly;
    who.torso.rotation.z = 0.02 * Math.sin(t * 1.7) * calm + 0.13 * up - 0.16 * out;
    who.neck.rotation.set(0.09 * Math.sin(t * 0.7) * calm, 0.12 * Math.sin(t * 0.9) * calm, 0.03 * Math.sin(t * 1.7 - 0.5) + 0.7 * pitch + 0.42 * up - 0.5 * out - 0.09 * wave(1));
    who.head.rotation.set(0, 0.16 * Math.sin(t * 0.63) * calm * (1 - out), 0.3 * pitch - 0.4 * up + 0.42 * out + 0.07 * wave(1.4) + 0.025 * Math.sin(t * 31) * out);
    who.jaw.rotation.z = -0.05 - 0.04 * Math.sin(t * 1.7) - 0.1 * up - 0.62 * out;
    who.wings.forEach((w, i) => {
      const side = i ? -1 : 1;
      w.rotation.set(side * (0.1 + 0.07 * Math.sin(t * 1.7) * calm + 0.2 * fly + 0.42 * up - 0.3 * out), side * (0.62 * wave(0) - 0.1 * fly + 0.3 * flare + 0.1 * up - 0.25 * out), 0);
      who.folds[i].rotation.set(0, 0, 0);
      who.tips[i].joint.quaternion.setFromAxisAngle(who.tips[i].axis, side * (0.42 * wave(1.1) + 0.06 * Math.sin(t * 1.7 - 0.8) * calm + 0.22 * up - 0.2 * out));
    });
    who.tail.forEach(({ joint, turn }, i) => {
      joint.rotation.y = turn * fly + (0.05 + 0.05 * i) * Math.sin(t * 1.25 - i * 0.7) * calm + (i ? 0.16 : 0.05) * Math.sin(t * 7 - i) * out;
      joint.rotation.z = (i ? 0.17 * wave(0.8 + i * 0.75) : 0.75 * pitch) + (i === 3 ? 0.05 * Math.sin(t * 1.9) * calm : 0);
    });
    // One wing sweeps round to the front like a shield: the upper arm swings forward in the shoulder, at its side, and from
    // the elbow on the wing closes before the chest. The whole body turns in behind it and the head ducks.
    if (block) {
      const w = who.wings[1],
        fold = who.folds[1];
      turned.setFromUnitVectors(from.copy(fold.position).normalize(), aim.set(BLOCK[0], BLOCK[1], BLOCK[2]).normalize());
      w.quaternion.slerp(turned, block);
      spin.set(0, BLOCK[3], BLOCK[4]);
      fold.quaternion.slerp(turned.invert().multiply(new T.Quaternion().setFromEuler(spin)), block);
      who.tips[1].joint.quaternion.setFromAxisAngle(who.tips[1].axis, -BLOCK[5] * block);
      who.torso.rotation.y = -0.14 * block;
      who.torso.rotation.z += 0.1 * block;
      who.neck.rotation.z += 0.3 * block;
      who.head.rotation.z -= 0.45 * block;
    }
    // In the air the hind legs stretch back along the body with the claws trailing. The forelegs are folded under the
    // chest like a bird of prey's: elbow back, forearm forward, claws curled. To land it rears up and the hind legs reach for
    // the ground; the forelegs stay bent before the chest with hanging claws and only come down with the body.
    // Each joint swings a little later than the one above, and no two legs hang alike.
    const away = fly * (1 - flare),
      pose = (legs, folded, reach, sway, late) =>
        legs.forEach((leg, i) =>
          leg.forEach((joint, j) => (joint.rotation.z = folded[j] * away * (i ? 1 : 0.9) + reach[j] * flare + sway[j] * wave(late + j * 0.7 + i * 0.5))),
        );
    pose(who.hind, [-1.02, 1.45, -1.75], [0.3, 0.45, -0.5], [0.05, 0.09, 0.12], 1.3);
    pose(who.fore, [-0.55, 2.7, -1.15], [-0.95, 1.55, -1], [0.04, 0.06, 0.1], 1.6);
  }
  return {
    swing,
    guard,
    hail,
    drake,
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
      const doom = { gone: { value: 0 }, mode: { value: 0 }, side: { value: 1 }, size: { value: 1 }, charred: { value: 0 }, foot: { value: 0 } },
        own = paint(doom);
      const root = new T.Group(),
        p = node(root, [0, 0, 0]),
        torso = node(p, [0, waist, 0]),
        joints = {};
      for (const [name, part] of Object.entries(parts)) {
        if (name === 'base') continue;
        part.shape ??= shards(part);
        const [x, y, z] = part.pivot,
          leg = /^(leg|hind|fore|tail0)/.test(name),
          held = { armlow: 'arm', offlow: 'off', weapon: parts.armlow ? 'armlow' : 'arm', guard: 'offlow', shaft: 'offlow', limb0: 'weapon', limb1: 'weapon', cord0: 'weapon', cord1: 'weapon', head: 'neck', jaw: 'head', tail1: 'tail0', tail2: 'tail1', tail3: 'tail2', fold0: 'wing0', fold1: 'wing1', tip0: 'fold0', tip1: 'fold1', shin0: 'hind0', shin1: 'hind1', foot0: 'shin0', foot1: 'shin1', elbow0: 'fore0', elbow1: 'fore1', hand0: 'elbow0', hand1: 'elbow1' }[name],
          hand = parts[held]?.pivot,
          joint = (joints[name] = hand
            ? node(joints[held], [x - hand[0], y - hand[1], z - hand[2]])
            : node(leg ? p : torso, leg ? [x, y, z] : [x, y - waist, z]));
        joint.add(new T.Mesh(part.shape, own));
      }
      const furthest = (q) => {
        const best = vec();
        for (let i = 0; i < q.length; i += 3) if (Math.hypot(q[i], q[i + 1], q[i + 2]) > best.length()) best.set(q[i], q[i + 1], q[i + 2]);
        return best;
      };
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
        joints.shaft.axis = furthest(parts.shaft.points).normalize();
        joints.shaft.home = joints.shaft.position.clone();
      }
      const limb = (name, thing) =>
        joints[name + 'low'] && {
          upper: joints[name],
          lower: joints[name + 'low'],
          thing,
          u: joints[name + 'low'].position.clone(),
          // an empty hand ends where its fingers do
          l: thing ? thing.position.clone() : furthest(parts[name + 'low'].points).multiplyScalar(0.8),
        };
      // the corner that stands out furthest from the shaft is the edge; it has to face the enemy
      let edge = 0;
      // which way a long shaft points, from its lower end to the fist
      const shaftUp = furthest(p_.filter((_, i) => p_[i - (i % 3) + 1] < 0)).negate().normalize();
      if (f === 2 || f === 3 || f === 4)
        for (let i = 0, best = 0; i < p_.length; i += 3) {
          const d = Math.hypot(p_[i], p_[i + 2]);
          if (p_[i + 1] > 0.3 && d > best) (best = d), (edge = Math.atan2(p_[i + 2], p_[i])), tip.set(p_[i], p_[i + 1], p_[i + 2]);
        }
      // the dragon's tail lies curled round its feet; these turns lay each link straight out behind it
      const links = [0, 1, 2, 3].map((i) => joints['tail' + i]).filter(Boolean),
        turns = links.map((_, i) => {
          const [x, , z] = parts['tail' + i].pivot;
          let [dx, , dz] = (parts['tail' + (i + 1)]?.pivot || [0, 0, 0]).map((v, a) => v - [x, 0, z][a]);
          if (i === 3) {
            const q = parts.tail3.points;
            for (let j = 0, best = 0; j < q.length; j += 3) if (Math.hypot(q[j], q[j + 2]) > best) (best = Math.hypot(q[j], q[j + 2])), (dx = q[j]), (dz = q[j + 2]);
          }
          return Math.PI - Math.atan2(-dz, dx);
        });
      if (links[0]) links[0].rotation.order = 'ZYX';
      return {
        f,
        doom,
        tail: links.map((joint, i) => {
          const turn = turns[i] - (turns[i - 1] || 0);
          return { joint, turn: Math.atan2(Math.sin(turn), Math.cos(turn)) };
        }),
        // three joints each, from the body to the claws
        hind: joints.hind0 ? [0, 1].map((i) => ['hind', 'shin', 'foot'].map((n) => joints[n + i])) : [],
        fore: joints.fore0 ? [0, 1].map((i) => ['fore', 'elbow', 'hand'].map((n) => joints[n + i])) : [],
        // the outer wing folds along the finger that runs from the wrist to its lower corner
        tips: joints.tip0 ? [-1, 1].map((k, i) => ({ joint: joints['tip' + i], axis: new T.Vector3(-0.2, -1.16, -0.22 * k).normalize() })) : [],
        tip,
        edge,
        rest: Math.atan2(end.y, end.x),
        shaftUp,
        weapon: joints.weapon,
        shaft: joints.shaft,
        limbs: { arm: limb('arm', joints.weapon), off: limb('off', joints.guard || joints.shaft) },
        // joints that go back to rest before every pose
        loose: ['armlow', 'off', 'offlow', 'guard'].map((n) => joints[n]).filter(Boolean),
        bow: joints.cord0 && [0, 1].map((i) => ({ limb: joints['limb' + i], cord: joints['cord' + i], tip: joints['cord' + i].position.clone() })),
        root,
        p,
        torso,
        arm: joints.arm,
        neck: joints.neck,
        head: joints.head,
        jaw: joints.jaw,
        legs: joints.leg0 ? [joints.leg0, joints.leg1] : [],
        wings: joints.wing0 ? [joints.wing0, joints.wing1] : [],
        folds: joints.fold0 ? [joints.fold0, joints.fold1] : [],
      };
    },
  };
};
