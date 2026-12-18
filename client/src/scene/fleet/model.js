import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const mats=new Map()
function paint(color){
  if(color.isMaterial)return color
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.48,metalness:.16}))
  return mats.get(color)
}
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
export function add(g,geo,m,x=0,y=0,z=0){
  const o=new T.Mesh(geo,paint(m))
  g.add(o)
  o.position.set(x,y,z)
  o.castShadow=o.receiveShadow=true
  return o
}
export function slab(g,m,x,y,z,w,h,d,r=.05){
  r=Math.min(w/2,h/2,r)
  if(r<=.009)return add(g,new T.BoxGeometry(w,h,d),m,x,y,z)
  const s=new T.Shape(),a=w/2,b=h/2
  s.moveTo(-a+r,-b)
  s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r)
  s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b)
  s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r)
  s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
  return plate(g,m,s,x,y,z,d,Math.min(.045,r*.4,d*.28))
}
export function plate(g,m,shape,x,y,z,d,b=.02){
  const geo=new T.ExtrudeGeometry(shape,{depth:d-b*2,bevelSegments:2,bevelThickness:b,bevelSize:b,curveSegments:5})
  return add(g,geo,m,x,y,z-d/2+b)
}
export function disc(g,m,x,y,z,r,h,n=24){
  return add(g,new T.CylinderGeometry(r,r,h,n),m,x,y,z).rotateX(Math.PI/2)
}
export function sphere(g,m,x,y,z,r){
  return add(g,new T.SphereGeometry(r,16,10),m,x,y,z)
}
export function texture(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return new T.MeshBasicMaterial({map:t,transparent:true})
}
export function decal(g,m,x,y,z,w,h){
  const o=add(g,new T.PlaneGeometry(w,h),m,x,y,z)
  o.castShadow=false
  return o
}
// Batch static geometry in the local coordinates of each independently moving part.
export function batch(g){
  g.updateWorldMatrix(true,true)
  const inv=g.matrixWorld.clone().invert(),bins=new Map()
  g.traverse(o=>{
    if(!o.isMesh||o.material.map||o.userData.keep)return
    if(!bins.has(o.material))bins.set(o.material,[])
    bins.get(o.material).push(o)
  })
  for(const [m,objects] of bins){
    if(objects.length<2)continue
    const parts=objects.map(o=>(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)))
    add(g,mergeGeometries(parts),m)
    for(const o of objects){o.removeFromParent();o.geometry.dispose()}
    parts.forEach(p=>p.dispose())
  }
  return g
}
