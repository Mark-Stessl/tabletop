import * as T from 'three'
import {group,slab} from './model.js'

// Cut the actual ship meshes into two sections in hull coordinates.
// Keep the original fleet untouched so restarting restores every detail.
export function wreck(sea,ship,index){
  const root=group(sea)
  root.position.copy(ship.position)
  root.quaternion.copy(ship.quaternion)
  ship.updateWorldMatrix(true,true)
  const inv=ship.matrixWorld.clone().invert()
  const halves=[group(root),group(root)]
  const cut=p=>p.y-.17*p.x+.13*p.z-.09
  const sideParts=[[],[]]
  ship.traverse(o=>{
    if(!o.isMesh||o.material.map)return
    const geo=o.geometry,pos=geo.attributes.position
    const matrix=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)
    const point=i=>new T.Vector3().fromBufferAttribute(pos,geo.index?geo.index.getX(i):i).applyMatrix4(matrix)
    const base=o.material.color.clone().lerp(new T.Color(0x28272a),.56)
    for(let i=0;i<(geo.index?.count??pos.count);i+=3){
      const tri=[point(i),point(i+1),point(i+2)]
      for(let h=0;h<2;h++){
        const sign=h?1:-1,poly=[]
        for(let j=0;j<3;j++){
          const a=tri[j],b=tri[(j+1)%3],da=cut(a)*sign,db=cut(b)*sign
          if(da>=0)poly.push(a)
          if((da<0)!==(db<0))poly.push(a.clone().lerp(b,da/(da-db)))
        }
        for(let j=2;j<poly.length;j++)for(const p of [poly[0],poly[j-1],poly[j]]){
          const bend=Math.max(0,p.z-.41)
          const edge=Math.exp(-Math.abs(cut(p))*7)
          const dent=Math.sin(38*p.x+15*p.z+index)
          const c=base.clone().multiplyScalar(.56+.19*Math.sin(6*p.y+9*p.x))
          c.lerp(new T.Color(0x361c14),edge)
          sideParts[h].push(p.x+sign*bend*.52,p.y+edge*dent*.055,
            p.z*.79-bend*.41-edge*.065,c.r,c.g,c.b)
        }
      }
    }
  })
  const steel=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.88})
  for(const [h,part] of halves.entries()){
    const data=sideParts[h],xyz=[],rgb=[]
    for(let i=0;i<data.length;i+=6){
      xyz.push(data[i],data[i+1],data[i+2])
      rgb.push(data[i+3],data[i+4],data[i+5])
    }
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    mesh.computeVertexNormals()
    const shell=new T.Mesh(mesh,steel)
    shell.castShadow=shell.receiveShadow=true
    part.add(shell)
    // Torn deck plating and exposed ribs at the break.
    for(let j=-2;j<=2;j++){
      const rib=slab(part,j%2?0x613524:0x292527,j*.093,.06+j*.014,.17+.03*Math.sin(j),.081,.16,.135,0)
      rib.rotation.set(.27*j,.41*j,.14*j)
    }
  }
  return {
    root,
    settle(t){
      halves.forEach((g,h)=>{
        const s=h?1:-1
        g.position.set(s*.077*t,s*.119*t,-.04*t)
        g.rotation.set(s*.049*t,s*.22*t,s*.068*t)
      })
    },
    dispose(){
      root.removeFromParent()
      root.traverse(o=>o.geometry?.dispose())
      steel.dispose()
    }
  }
}
