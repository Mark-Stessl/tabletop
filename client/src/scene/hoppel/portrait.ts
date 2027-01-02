// Pictures of the six rabbits for the team choice: the same parts as on the table, drawn once per kind
// and colour and then kept.

import * as THREE from 'three';
import layout from './waldlicht.json';
import { BUILD, EARS, gearOf } from './gear';

type Nodes = Record<string, THREE.Mesh>;
const SIZE = 600;
/** what the picture shows, in millimetres: how high, and the middle of it */
const HIGH = 92;
const MID = 40;
const kept = new Map<string, string>();

/** all six kinds in this fur and scarf */
export function portraits(nodes: Nodes, fur: string, scarf: string): string[] {
  const keys = BUILD.map((_, k) => `${k}:${fur}:${scarf}`);
  if (keys.some((k) => !kept.has(k))) {
    const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    gl.setSize(SIZE, SIZE, false);
    const mats = new Map<string, THREE.MeshBasicMaterial>();
    keys.forEach((key, kind) => kept.set(key, draw(gl, mats, nodes, kind, fur, scarf)));
    mats.forEach((m) => m.dispose());
    gl.dispose();
    gl.forceContextLoss();
  }
  return keys.map((k) => kept.get(k)!);
}

function draw(gl: THREE.WebGLRenderer, mats: Map<string, THREE.MeshBasicMaterial>, nodes: Nodes, kind: number, fur: string, scarf: string): string {
  const build = BUILD[kind]!;
  const joints = layout.rabbitRig;
  const group = (to: THREE.Object3D) => {
    const o = new THREE.Group();
    to.add(o);
    return o;
  };
  const part = (to: THREE.Object3D, name: string, color = '#ffffff') => {
    if (!mats.has(color)) mats.set(color, new THREE.MeshBasicMaterial({ color, vertexColors: true, side: THREE.DoubleSide }));
    const o = new THREE.Mesh(nodes[`hp_rb_${name}`]!.geometry, mats.get(color)!);
    to.add(o);
    return o;
  };
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff6df', '#e8a669', 1.6));
  const sun = new THREE.DirectionalLight('#ffefcf', 2.2);
  sun.position.set(-80, 145, 82);
  scene.add(sun);
  const rig = group(scene);
  rig.scale.setScalar(1000 * build.all);
  rig.rotation.y = 0.15;
  part(rig, 'body', fur).scale.set(...build.body);
  part(rig, 'bib').scale.set(...build.bib);
  part(rig, 'scarf', scarf).scale.set(...build.scarf);
  const head = group(rig);
  head.position.fromArray(joints.head);
  head.position.y += build.lift;
  head.scale.setScalar(build.head);
  const gear = gearOf(kind, joints.eyes as [number, number, number], fur);
  head.add(gear.head);
  rig.add(gear.body);
  part(head, 'head', fur);
  part(head, 'face');
  const eyes = group(head);
  eyes.position.fromArray(joints.eyes);
  part(eyes, 'eyes');
  ['l', 'r'].forEach((side, i) => {
    const ear = group(head);
    ear.position.fromArray(i ? joints.earR : joints.earL);
    const [up, back, out] = EARS[kind]![i]!;
    ear.position.y += up;
    ear.rotation.set(back, 0, out);
    part(ear, `ear_${side}`, fur);
    part(ear, `pink_${side}`);
  });
  const cam = new THREE.PerspectiveCamera(15, 1, 1, 2000);
  const far = HIGH / 2 / Math.tan((7.5 * Math.PI) / 180);
  cam.position.set(0, MID + far * 0.22, far);
  cam.lookAt(0, MID, 0);
  gl.render(scene, cam);
  return gl.domElement.toDataURL();
}
