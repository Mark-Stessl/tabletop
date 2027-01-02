import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Goldkämmchen's avatar and podium crown, in the chick model's local units. */
export function makeCrown() {
  const crown = new T.Group();
  crown.name = 'Goldkämmchen';
  const metal = (color: string) => new T.MeshStandardMaterial({ color, metalness: 0.52, roughness: 0.28 });
  const gold = metal('#ffb324'), edge = metal('#ffe289'), inner = metal('#dc7414');
  function add(geometry: T.BufferGeometry, material: T.Material, y: number, angle = 0, radius = 0) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
    mesh.rotation.y = angle;
    crown.add(mesh);
    return mesh;
  }

  // Sweep a closed, bevelled section around the head. The pointed lip flares
  // outwards while the lower band stays circular and flush with the shell.
  const sides = 200, pitch = 2 * Math.PI / 5;
  const rings: number[][] = [];
  for (let i = 0; i < sides; i++) {
    const a = i * 2 * Math.PI / sides;
    const t = Math.abs(i % 40 - 20) / 20;
    const h = 0.245 + 0.315 * Math.max(0, (Math.hypot(t, 0.1) - 0.1) / 0.905);
    const r = 0.51 + h * 0.21;
    const profile = [
      [0.51, 0], [0.525, 0.075], [r, h - 0.014], [r - 0.01, h],
      [r - 0.045, h], [r - 0.056, h - 0.012], [0.452, 0],
    ] as const;
    profile.forEach(([radius, y], j) => {
      (rings[j] ??= []).push(radius * Math.sin(a), y, radius * Math.cos(a));
    });
  }
  rings.forEach((ring, j) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([...ring, ...rings[(j + 1) % rings.length]!], 3));
    const indices = [];
    for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides;
      indices.push(i, n, sides + i, n, sides + n, sides + i);
    }
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g, j === 5 ? inner : j === 1 ? gold : edge, 0);
  });
  for (const y of [0, 0.075]) {
    add(new T.TorusGeometry(0.512 + 0.2 * y, 0.019, 12, 96), edge, y).rotation.x = Math.PI / 2;
  }
  const emerald = new T.MeshStandardMaterial({ color: '#00988b', roughness: 0.16 });
  const ruby = new T.MeshStandardMaterial({ color: '#c00936', roughness: 0.17 });
  for (let i = 0; i < 5; i++) {
    const angle = pitch * i;
    add(new T.SphereGeometry(0.064, 24, 16), edge, 0.56, angle, 0.603);
    for (const offset of [-0.5, 0, 0.5]) {
      const a = angle + offset * 0.81;
      const size = offset ? 0.044 : 0.091;
      const y = offset ? 0.165 : 0.217;
      const socket = add(new T.TorusGeometry(size, 0.014, 12, 40), edge, y, a, 0.518 + y * 0.21);
      socket.rotateX(-0.2);
      // Only the outward hemisphere sits in the bezel. No gem geometry inside the band.
      const stone = add(new T.SphereGeometry(size, 16, 16, 0, Math.PI), offset ? ruby : emerald, y, a, 0.518 + y * 0.21);
      stone.rotateX(-0.2);
      stone.scale.z = 0.51;
    }
  }
  // Batch the rigid ornaments into one draw per finish for the live podium.
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  for (const piece of crown.children) {
    if (!(piece instanceof T.Mesh)) continue;
    piece.updateMatrix();
    piece.geometry.applyMatrix4(piece.matrix).deleteAttribute('uv');
    const batch = batches.get(piece.material) ?? [];
    batch.push(piece.geometry);
    batches.set(piece.material, batch);
  }
  crown.clear();
  for (const [material, geometries] of batches) {
    add(mergeGeometries(geometries), material, 0);
    geometries.forEach((g) => g.dispose());
  }
  crown.scale.setScalar(0.65);
  crown.position.set(-0.025, 2.071, 0);
  crown.rotation.set(0.025, 0.12, -0.115);
  return crown;
}
