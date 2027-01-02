import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small tilted felt hat. All measurements are relative to the chick, before podium scaling. */
export function makeHat(accent: string, rank: number) {
  const felt = new T.Color(accent);
  const ribbon = felt.clone().multiplyScalar(0.135);
  const gold = new T.Color('#ffcd6a');
  const ivory = new T.Color('#fff1cb');
  const parts: T.BufferGeometry[] = [];
  function part(g: T.BufferGeometry, color: T.Color) {
    const colors = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.deleteAttribute('uv');
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function lathe(profile: [number, number][], color: T.Color, curl = false) {
    const g = new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 40);
    if (curl) {
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        p.setXYZ(i, x, p.getY(i) + 0.31 * x * x - 0.12 * z * z, z * 0.91);
      }
      g.computeVertexNormals();
    }
    part(g, color);
  }
  lathe([[0, -0.035], [0.43, -0.035], [0.464, -0.018], [0.466, 0.005],
    [0.45, 0.024], [0.32, 0.036], [0, 0.036]], felt, true);
  lathe([[0.463, -0.018], [0.471, -0.012], [0.47, 0.002], [0.464, 0.009]], ribbon, true);
  lathe([[0.32, 0], [0.294, 0.13], [0.298, 0.24], [0.332, 0.397],
    [0.328, 0.426], [0.308, 0.442], [0.285, 0.442], [0.268, 0.428], [0, 0.424]], felt);
  lathe([[0.324, 0.043], [0.302, 0.168]], ribbon);
  for (const [r, y] of [[0.323, 0.05], [0.304, 0.164]]) {
    part(new T.TorusGeometry(r, 0.009, 6, 40).rotateX(Math.PI / 2).translate(0, y, 0), gold);
  }

  // A notched plume with a raised central shaft and a pin over its base.
  const side = rank % 2 ? 1 : -1;
  const plume = new T.Shape();
  plume.moveTo(0, 0);
  plume.bezierCurveTo(-0.02, 0.14, 0.04, 0.34, 0.147, 0.414);
  plume.lineTo(0.14, 0.342);
  plume.lineTo(0.18, 0.444);
  plume.quadraticCurveTo(0.22, 0.49, 0.319, 0.507);
  plume.quadraticCurveTo(0.3, 0.36, 0.244, 0.292);
  plume.lineTo(0.157, 0.248);
  plume.lineTo(0.222, 0.253);
  plume.quadraticCurveTo(0.18, 0.167, 0.111, 0.119);
  plume.lineTo(0, 0);
  const vane = new T.ShapeGeometry(plume, 8);
  const p = vane.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, -0.48 * p.getY(i) ** 2);
  vane.computeVertexNormals();
  const x = 0.226 * side;
  part(vane.scale(side, 1, 1).translate(x, 0.114, 0.228), ivory);
  const stem = new T.QuadraticBezierCurve3(
    new T.Vector3(x, 0.114, 0.238), new T.Vector3(0.305 * side, 0.39, 0.23),
    new T.Vector3(0.495 * side, 0.58, 0.132),
  );
  part(new T.TubeGeometry(stem, 12, 0.009, 5), gold);
  part(new T.SphereGeometry(0.073, 16, 10).translate(x, 0.116, 0.237), gold);
  part(new T.SphereGeometry(0.045, 16, 10).translate(x, 0.116, 0.288), ribbon);

  const hat = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.59, side: T.DoubleSide,
  }));
  parts.forEach((g) => g.dispose());
  hat.position.set(-0.027, 2.109, 0);
  hat.rotation.z = -0.13;
  hat.castShadow = true;
  return hat;
}
