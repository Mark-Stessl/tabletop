// The dice thrown for who begins are flat pages folded to a cube. Over a cube with a skin this draws the real 3D die, which
// has round edges: it takes turn, place and size from the cube every frame, the cube itself only keeps moving unseen.
// One renderer draws them all, one after the other.
import * as THREE from 'three';
import { lookOf, roomOf, type Body } from '../../scene/dice/kit';
import { faceNormal } from '../../scene/dice/steer';

/** how far away the eye is and how much of the picture the die leaves free, in edges of the die */
const FAR = 7.8, VIEW = 2;

interface Stage {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  turn: THREE.Group;
}
let stage: Stage | null = null;
function build(): Stage {
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera((2 * Math.atan(VIEW / 2 / FAR) * 180) / Math.PI, 1, 1, 20), turn = new THREE.Group();
  camera.position.z = FAR;
  scene.environment = roomOf(gl);
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight('#fff2dc', 2.4);
  key.position.set(-3, 5, 6);
  scene.add(key, turn);
  return { gl, scene, camera, turn };
}

const bodies = new Map<number, Promise<Body>>();
/** everything a skin needs, made ready before the first throw */
export function warmSolid(skin: number): Promise<Body> {
  let p = bodies.get(skin);
  if (!p) {
    bodies.set(
      skin,
      (p = (async () => {
        const s = (stage ??= build()), body = (await lookOf(s.gl, skin)).build(1, 0.15);
        for (const m of body.mats) m.opacity = 1;
        body.skin.emissiveIntensity = skin === 9 ? 0 : body.glow;
        body.object.visible = false;
        s.turn.add(body.object);
        // drawn once out of sight: the first throw must not wait for it
        body.object.visible = true;
        await s.gl.compileAsync(s.scene, s.camera);
        body.object.visible = false;
        return body;
      })()),
    );
    p.catch(() => bodies.delete(skin));
  }
  return p;
}

interface Die {
  cube: HTMLElement;
  /** its middle, wherever it flies */
  mark: HTMLElement;
  root: HTMLElement;
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  body: Body;
  base: THREE.Quaternion;
  seen: string;
}
const dice = new Set<Die>();
let frame = 0;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion();
/** the turn of a CSS matrix; there y points down */
function turnOf(css: string, out: THREE.Quaternion) {
  const m = new DOMMatrix(css === 'none' ? '' : css), k = Math.hypot(m.m11, m.m12, m.m13) || 1;
  M.set(m.m11 / k, -m.m21 / k, m.m31 / k, 0, -m.m12 / k, m.m22 / k, -m.m32 / k, 0, m.m13 / k, -m.m23 / k, m.m33 / k, 0, 0, 0, 0, 1);
  return out.setFromRotationMatrix(M);
}

function draw() {
  frame = dice.size ? requestAnimationFrame(draw) : 0;
  const { gl, scene, camera, turn } = stage!;
  for (const d of dice) {
    const win = d.cube.ownerDocument.defaultView;
    if (!d.cube.isConnected || !win) {
      d.canvas.remove();
      dice.delete(d);
      continue;
    }
    Q.identity();
    let size = 1, clear = 1, key = '';
    for (let el: HTMLElement = d.cube; ; el = el.parentElement!) {
      const s = win.getComputedStyle(el);
      Q.premultiply(turnOf(s.transform, T));
      size *= parseFloat(s.scale) || 1;
      clear *= +s.opacity;
      key += s.transform;
      if (el === d.root) break;
    }
    const at = d.mark.getBoundingClientRect(), box = d.host.getBoundingClientRect(), zoom = box.width / (d.host.offsetWidth || 1) || 1;
    d.canvas.style.transform = `translate(${(at.x - box.x - box.width / 2) / zoom}px,${(at.y - box.y - box.height / 2) / zoom}px) scale(${size})`;
    d.canvas.style.opacity = `${clear}`;
    const px = Math.round(d.cube.offsetWidth * VIEW * Math.min(2, win.devicePixelRatio) * Math.max(1, zoom));
    if (!px || (key === d.seen && px === d.canvas.width)) continue;
    d.seen = key;
    if (d.canvas.width !== px) d.canvas.width = d.canvas.height = px;
    if (gl.domElement.width !== px) gl.setSize(px, px, false);
    turn.quaternion.copy(Q).multiply(d.base);
    d.body.object.visible = true;
    gl.render(scene, camera);
    d.body.object.visible = false;
    const g = d.canvas.getContext('2d')!;
    g.clearRect(0, 0, px, px);
    g.drawImage(gl.domElement, 0, 0);
  }
}

/** `cube`: the element that turns, its resting place written into its own style; `value` faces the player there */
export function solidDie(cube: HTMLElement | null | undefined, skin: number | undefined, value: number) {
  if (!cube || !skin) return;
  void warmSolid(skin).then((body) => {
    const win = cube.ownerDocument.defaultView;
    if (!cube.isConnected || !win) return;
    for (const d of dice) if (d.cube === cube) (d.canvas.remove(), dice.delete(d));
    let root = cube;
    while (root.parentElement && win.getComputedStyle(root.parentElement).transformStyle === 'preserve-3d') root = root.parentElement;
    const host = root.parentElement!, doc = cube.ownerDocument, mark = doc.createElement('span'), canvas = doc.createElement('canvas'), side = cube.offsetWidth * VIEW;
    mark.style.cssText = 'position:absolute;left:50%;top:50%;width:0;height:0;padding:0;margin:0;border:0;background:none';
    cube.append(mark);
    canvas.className = 'solid';
    canvas.style.cssText = `position:absolute;left:50%;top:50%;width:${side}px;height:${side}px;margin:${-side / 2}px 0 0 ${-side / 2}px;max-width:none;pointer-events:none`;
    if (win.getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.append(canvas);
    cube.style.visibility = 'hidden';
    // at rest the number shows to the front
    const base = turnOf(new DOMMatrix(cube.style.transform).toString(), new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromUnitVectors(faceNormal(value), new THREE.Vector3(0, 0, 1)));
    dice.add({ cube, mark, root, host, canvas, body, base, seen: '' });
    if (!frame) draw();
  }, () => undefined);
}
