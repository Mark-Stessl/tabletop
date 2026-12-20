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
  // Route the fracture between the identifying features of each vessel.
  const seam=[.32,-.085,-.105,-.32,.21][index]
  const cut=p=>p.y-.12*p.x+.045*p.z-seam
  const deckParts=[[],[]],materials=[]
  const sideParts=[[],[]]
  ship.traverse(o=>{
    if(!o.isMesh)return
    const geo=o.geometry,pos=geo.attributes.position
    const matrix=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)
    const painted=!!o.material.map
    const point=i=>{
      const k=geo.index?geo.index.getX(i):i
      const p=new T.Vector3().fromBufferAttribute(pos,k).applyMatrix4(matrix)
      if(painted)p.uv=new T.Vector2().fromBufferAttribute(geo.attributes.uv,k)
      return p
    }
    const deck=painted?halves.map(()=>({xyz:[],uv:[],material:o.material})):null
    if(deck)deck.forEach((d,h)=>deckParts[h].push(d))
    const base=o.material.color.clone().lerp(new T.Color(0x28272a),.23)
    for(let i=0;i<(geo.index?.count??pos.count);i+=3){
      const tri=[point(i),point(i+1),point(i+2)]
      for(let h=0;h<2;h++){
        const sign=h?1:-1,poly=[]
        for(let j=0;j<3;j++){
          const a=tri[j],b=tri[(j+1)%3],da=cut(a)*sign,db=cut(b)*sign
          if(da>=0)poly.push(a)
          if((da<0)!==(db<0)){
            const t=da/(da-db),p=a.clone().lerp(b,t)
            if(painted)p.uv=a.uv.clone().lerp(b.uv,t)
            poly.push(p)
          }
        }
        for(let j=2;j<poly.length;j++)for(const p of [poly[0],poly[j-1],poly[j]]){
          const bend=Math.max(0,p.z-.58)
          const edge=Math.exp(-Math.abs(cut(p))*7)
          const dent=Math.sin(38*p.x+15*p.z+index)
          const c=base.clone().multiplyScalar(.78+.12*Math.sin(6*p.y+9*p.x))
          c.lerp(new T.Color(0x361c14),edge)
          const x=p.x+sign*bend*.25,y=p.y+edge*dent*.034
          const z=p.z*.91-bend*.22-edge*.035
          if(painted){
            deck[h].xyz.push(x,y,z+.004)
            deck[h].uv.push(p.uv.x,p.uv.y)
          }else sideParts[h].push(x,y,z,c.r,c.g,c.b)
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
    for(const {xyz,uv,material} of deckParts[h]){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      const paint=material.clone()
      paint.opacity=.68
      paint.depthWrite=false
      materials.push(paint)
      part.add(new T.Mesh(geo,paint))
    }
    // Torn deck plating and exposed ribs at the break.
    for(let j=-2;j<=2;j++){
      const rib=slab(part,j%2?0x613524:0x292527,j*.093,seam-.01+j*.012,.20+.03*Math.sin(j),.081,.16,.135,0)
      rib.rotation.set(.27*j,.41*j,.14*j)
    }
  }
  return {
    root,
    settle(t){
      halves.forEach((g,h)=>{
        const s=h?1:-1
        g.position.set(s*.041*t,s*.09*t,-.03*t)
        g.rotation.set(s*.035*t,s*.116*t,s*.041*t)
      })
    },
    dispose(){
      root.removeFromParent()
      root.traverse(o=>o.geometry?.dispose())
      materials.forEach(m=>m.dispose())
      steel.dispose()
    }
  }
}
