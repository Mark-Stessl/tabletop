// The Taler coin: a reeded edge, a raised rim and struck faces (a wreath of dots round a big "T"
// over a little star), drawn on a canvas and used as colour and bump map. Shared by the banker's
// tray (SgTable) and the coins that fly between players (SgFx).

import * as THREE from 'three';

/** coin of radius r and thickness h, centred on the origin, faces up / down; groups: 0 edge, 1 top, 2 bottom */
export function coinGeometry(r: number, h: number): THREE.BufferGeometry {
  const seg = 72;
  const g = new THREE.CylinderGeometry(r, r, h, seg, 1, false);
  // reeding: every other column of the edge sits a little in
  const pos = g.attributes.position as THREE.BufferAttribute;
  const edgeVerts = (seg + 1) * 2;
  for (let i = 0; i < edgeVerts; i++) {
    const col = i % (seg + 1);
    if (col % 2) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setXYZ(i, x * 0.965, pos.getY(i), z * 0.965);
    }
  }
  g.computeVertexNormals();
  return g;
}

function faceCanvas(bump: boolean) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  const m = S / 2;
  // field: gold (colour map) or mid grey (bump: raised = lighter)
  if (bump) {
    x.fillStyle = '#707070';
    x.fillRect(0, 0, S, S);
  } else {
    const g = x.createRadialGradient(m - 40, m - 50, 10, m, m, m);
    g.addColorStop(0, '#fff1b0');
    g.addColorStop(0.5, '#e7b94a');
    g.addColorStop(1, '#a8781f');
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
  }
  const raised = bump ? '#f0f0f0' : '#f6d675';
  const sunk = bump ? '#3a3a3a' : '#9a6c18';
  // raised rim and a fine groove inside it
  x.strokeStyle = raised;
  x.lineWidth = 16;
  x.beginPath();
  x.arc(m, m, m - 9, 0, Math.PI * 2);
  x.stroke();
  x.strokeStyle = sunk;
  x.lineWidth = 3;
  x.beginPath();
  x.arc(m, m, m - 22, 0, Math.PI * 2);
  x.stroke();
  // wreath of dots
  x.fillStyle = raised;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    x.beginPath();
    x.arc(m + Math.cos(a) * (m - 36), m + Math.sin(a) * (m - 36), 5, 0, Math.PI * 2);
    x.fill();
  }
  // the T with a shadow line, and a star below it
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'bold 120px Georgia, serif';
  x.fillStyle = sunk;
  x.fillText('T', m + 3, m - 6);
  x.fillStyle = raised;
  x.fillText('T', m, m - 9);
  x.save();
  x.translate(m, m + 62);
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? 6 : 15;
    x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  x.closePath();
  x.fill();
  x.restore();
  const t = new THREE.CanvasTexture(c);
  if (!bump) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let mats: THREE.Material[] | null = null;
/** [edge, top, bottom] materials */
export function coinMaterials(): THREE.Material[] {
  if (!mats) {
    const map = faceCanvas(false);
    const bump = faceCanvas(true);
    const edge = new THREE.MeshStandardMaterial({ color: '#d7a63a', metalness: 0.95, roughness: 0.3 });
    const face = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, metalness: 0.9, roughness: 0.32 });
    mats = [edge, face, face];
  }
  return mats;
}
