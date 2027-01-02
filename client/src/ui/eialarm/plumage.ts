import * as T from 'three';
const V = T.Vector3;
const smooth = T.MathUtils.smoothstep;

// One continuous skin from the base of the breast through the throat to the crown.
// Radius, height and forward offset of each section in nest coordinates.
const contour = new T.CatmullRomCurve3(
  [
    [0, 0.105, 0],
    [0.82, 0.169, 0],
    [1.257, 0.456, -0.019],
    [1.412, 0.916, -0.03],
    [1.343, 1.301, 0.014],
    [1.124, 1.647, 0.182],
    [1.012, 1.924, 0.327],
    [0.963, 2.214, 0.38],
    [0.816, 2.565, 0.399],
    [0.59, 2.76, 0.398],
    [0.33, 2.865, 0.394],
    [0, 2.907, 0.385],
  ].map(([x, y, z]) => new V(x, y, z)),
);

export function plumage(hen: T.Group) {
  let seed = 812;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bones: T.Bone[] = [];
  function joint(parent: T.Object3D, name: string, x: number, y: number, z: number) {
    const bone = new T.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    parent.add(bone);
    bones.push(bone);
    return bone;
  }
  const seat = joint(hen, 'Seat', 0, 0.22, 0);
  const chest = joint(seat, 'Breast', 0, 0.53, 0);
  const neck = joint(chest, 'Neck', 0, 0.697, 0.168);
  const head = joint(neck, 'Skull', 0, 0.578, 0.257);
  const wings = [-1, 1].map((s) => joint(chest, 'Shoulder', s * 0.968, 0.822, 0.193));
  const tips = wings.map((w, i) => joint(w, 'Wing tip', (i ? 1 : -1) * 0.321, -0.386, 0));
  const tail = joint(chest, 'Tail', 0, 0.174, -0.891);
  hen.updateWorldMatrix(true, true);
  const skeleton = new T.Skeleton(bones);
  function batch() {
    return {
      position: [] as number[],
      normal: [] as number[],
      uv: [] as number[],
      index: [] as number[],
      skinIndex: [] as number[],
      skinWeight: [] as number[],
      tone: [] as number[],
    };
  }
  const skin = batch(),
    fluff = batch();
  function weights(y: number, part: number) {
    if (part === 3) return [1, 8, 0.95];
    if (part) return [3 + part, 5 + part, smooth(1.37 - y, 0, 0.54)];
    if (y < 0.94) return [0, 1, smooth(y, 0.26, 0.94)];
    if (y < 1.53) return [1, 2, smooth(y, 0.94, 1.53)];
    return [2, 3, smooth(y, 1.53, 2.051)];
  }
  function vertex(
    b: ReturnType<typeof batch>,
    p: T.Vector3,
    n: T.Vector3,
    u: number,
    v: number,
    tone: number,
    binding: number[],
  ) {
    b.position.push(p.x, p.y, p.z);
    b.normal.push(n.x, n.y, n.z);
    b.skinIndex.push(binding[0], binding[1], 0, 0);
    b.skinWeight.push(1 - binding[2], binding[2], 0, 0);
    b.uv.push(u, v);
    b.tone.push(tone);
  }
  function sample(a: number, v: number, part: number) {
    if (!part) {
      const { x: r, y, z } = contour.getPoint(v);
      return new V(Math.sin(a) * r, y, z + Math.cos(a) * r * 0.901);
    }
    const y = Math.sin((v - 0.5) * Math.PI),
      r = Math.sqrt(1 - y * y);
    if (part === 3)
      return new V(0.51 * r * Math.sin(a), 1.39 + 0.611 * y, -1.133 - 0.381 * y + 0.357 * r * Math.cos(a));
    const s = part === 1 ? -1 : 1;
    return new V(
      s * (1.141 - 0.124 * y) + 0.373 * r * Math.sin(a),
      1.148 + 0.672 * y,
      0.16 + 0.243 * y + 0.863 * r * Math.cos(a),
    );
  }
  const tau = Math.PI * 2;
  for (let part = 0; part < 4; part++) {
    const steps = part ? 24 : 56,
      strips = part ? 32 : 72;
    const base = skin.position.length / 3;
    const count = [10800, 1740, 1740, 540][part];
    for (let i = 0; i < (steps + 1) * (strips + 1) + count; i++) {
      const body = i < (steps + 1) * (strips + 1);
      const col = i % (strips + 1),
        row = Math.floor(i / (strips + 1));
      const v = body ? row / steps : 0.095 + 0.86 * rand(),
        a = body ? (col * tau) / strips : rand() * tau;
      const p = sample(a, v, part),
        y = p.y;
      const across = new V(
        Math.cos(a),
        0,
        -Math.sin(a) * (part === 0 ? 0.901 : part === 3 ? 0.7 : 2.31),
      ).normalize();
      const up = sample(a, Math.min(1, v + 0.001), part)
        .sub(sample(a, Math.max(0, v - 0.001), part))
        .normalize();
      const n = new V().crossVectors(across, up).normalize();
      const binding = weights(y, part);
      if (body) {
        vertex(skin, p, n, 0, 0, 0.833, binding);
        if (col && row) {
          const j = base + i,
            k = j - strips - 1;
          skin.index.push(k - 1, k, j, j, j - 1, k - 1);
        }
        continue;
      }
      // Groom short down away from the sockets, longer tufts below the cheek and on the wings.
      const front = part ? 0 : smooth(p.z, 0.704, 1.058) * smooth(y, 1.459, 1.92) * (1 - smooth(y, 2.42, 2.776));
      const crown = part ? 0 : smooth(y, 2.37, 2.72);
      const sweep = part ? (part === 3 ? 0.3 : -0.39 * Math.sin(a)) : 0.154 * Math.sin(a * 4 + v * 16);
      const shag = (0.6 + rand() * 0.65) * (1 - front * 0.815);
      const length = (part ? 0.357 : 0.322 - 0.126 * crown) * shag;
      const yaw = sweep + 0.41 * (rand() - 0.5);
      const lift = (0.069 + 0.079 * rand()) * shag;
      const width = (0.021 + 0.044 * rand()) * (1 - 0.59 * front);
      const axis = up
        .clone()
        .multiplyScalar(-1 + 1.56 * crown)
        .addScaledVector(across, yaw)
        .normalize();
      const dir = across
        .clone()
        .addScaledVector(n, rand() - 0.5)
        .normalize();
      const collar = 1 - 0.18 * Math.exp(-((y - 1.54) ** 2) / 0.036) * Math.max(0, n.z);
      const tint = (0.819 + 0.194 * rand()) * collar;
      const j = fluff.position.length / 3;
      for (let k = 0; k < 3; k++) {
        const f = k * 0.5;
        const center = p
          .clone()
          .addScaledVector(axis, length * f)
          .addScaledVector(n, lift * (1.48 * f - 0.48 * f * f) - 0.023);
        const normal = n
          .clone()
          .addScaledVector(axis, 0.23 * f)
          .addScaledVector(across, yaw * 0.238)
          .normalize();
        for (const s of [-1, 1]) {
          const q = center.clone().addScaledVector(dir, s * width * (1 - 0.71 * f * f));
          vertex(fluff, q, normal, (s + 1) / 2, f, tint * (0.81 + 0.25 * f), binding);
        }
      }
      fluff.index.push(j, j + 1, j + 2, j + 2, j + 1, j + 3, j + 2, j + 3, j + 4, j + 4, j + 3, j + 5);
    }
  }
  // An alpha comb gives each clump fine, individually tapered barbs in a single draw.
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const g = canvas.getContext('2d')!;
  for (let i = 0; i < 110; i++) {
    const x = rand() * 124 + 2;
    const end = rand() * 89 + Math.abs(x - 64) * 0.86;
    g.strokeStyle = 'white';
    g.lineWidth = 0.85 + rand() * 2.36;
    g.beginPath();
    g.moveTo(x, 256);
    g.quadraticCurveTo(x - 3, 131, x + rand() * 11 - 5, end);
    g.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  const time = { value: 0 },
    ruffle = { value: 0 };
  function bind(data: typeof skin, isDown: boolean) {
    const geo = new T.BufferGeometry();
    for (const key of ['position', 'normal', 'uv', 'skinWeight', 'tone'] as const)
      geo.setAttribute(
        key,
        new T.Float32BufferAttribute(data[key], { position: 3, normal: 3, uv: 2, skinWeight: 4, tone: 1 }[key]),
      );
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(data.skinIndex, 4));
    geo.setIndex(data.index);
    const material = new T.ShaderMaterial({
      uniforms: { barbs: { value: map }, time, ruffle },
      defines: isDown ? { DOWN: 1 } : {},
      side: T.DoubleSide,
      vertexShader: `
        #include <common>
        #include <skinning_pars_vertex>
        attribute float tone; uniform float time,ruffle;
        varying vec3 vN; varying vec2 vUV; varying float brightness; varying float h;
        void main(){
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #ifdef DOWN
          float phase=position.x*5.+position.z*4.+position.y*3.;
          transformed+=normal*uv.y*uv.y*(.005*sin(time*3.1+phase)+ruffle*(.043+.026*sin(time*17.+phase)));
          #endif
          #include <skinning_vertex>
          vN=normalize(normalMatrix*objectNormal);vUV=uv;brightness=tone;h=position.y;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
        }`,
      fragmentShader: `
        uniform sampler2D barbs;
        varying vec3 vN; varying vec2 vUV; varying float brightness; varying float h;
        void main(){

          #ifdef DOWN
            float alpha=texture2D(barbs,vUV).a;
            if(alpha<.335) discard;
          #endif
          vec3 n=normalize(vN);
          float key=clamp(dot(n,normalize(vec3(-.41,.63,.61)))*.57+.52,0.,1.);
          float rim=pow(1.-clamp(n.z,0.,1.),2.);
          vec3 light=mix(vec3(.238,.129,.094),vec3(.964,.808,.715),key);
          light+=vec3(.247,.097,.022)*max(0.,n.x);
          light+=rim*mix(vec3(.43,.201,.063),vec3(.375,.611,1.31),smoothstep(-.16,.5,n.y));
          light*=mix(.38,1.,smoothstep(.21,1.38,h));
          #ifdef DOWN
            light*=.82+.24*alpha;
          #endif
          gl_FragColor=vec4(light*brightness,1.);
          #include <colorspace_fragment>
        }`,
    });
    const surface = new T.SkinnedMesh(geo, material);
    surface.frustumCulled = false;
    surface.castShadow = !isDown;
    hen.add(surface);
    surface.bind(skeleton, hen.matrixWorld);
    return material;
  }
  const bodyMat = bind(skin, false),
    downMat = bind(fluff, true);
  return {
    map,
    chest,
    neck,
    head,
    wings,
    tips,
    tail,
    time,
    ruffle,
    dispose() {
      bodyMat.dispose();
      downMat.dispose();
      map.dispose();
      skeleton.dispose();
    },
  };
}
