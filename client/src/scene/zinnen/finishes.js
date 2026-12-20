import * as T from 'three'

// Tileable material study for the chamber. Broad colour changes survive zooming out.
export function finishMaterials(){
  let seed=865
  function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  function texture(paint){
    const c=document.createElement('canvas');c.width=c.height=512
    const ctx=c.getContext('2d')
    paint(ctx)
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
    return map
  }
  const rock=texture(ctx=>{
    ctx.fillStyle='#ded9d3';ctx.fillRect(0,0,512,512)
    for(let i=0;i<13000;i++){
      const r=1+random()**6*31,x=random()*512,y=random()*512
      ctx.fillStyle=i%2?'#574b4211':'#fffce51f'
      ctx.beginPath();ctx.ellipse(x,y,r,r*(.2+random()*.6),random()-.5,0,Math.PI*2);ctx.fill()
    }
    const edge=ctx.createRadialGradient(256,210,90,256,255,353)
    edge.addColorStop(0,'#1b080000');edge.addColorStop(1,'#29140d4d')
    ctx.fillStyle=edge;ctx.fillRect(0,0,512,512)
  })
  const grain=texture(ctx=>{
    ctx.fillStyle='#f8e9d7';ctx.fillRect(0,0,512,512)
    for(let i=0;i<750;i++){
      const x=random()*530-95,y=random()*512
      ctx.beginPath();ctx.moveTo(x,y)
      ctx.bezierCurveTo(x+76,y+random()*15,x+165,y-8,x+288,y)
      ctx.lineWidth=.6+random()**3*5
      ctx.strokeStyle=i%4?'#521d061c':'#fff6dd55';ctx.stroke()
    }
    for(let i=0;i<4;i++){
      const x=random()*512,y=random()*512
      for(let j=1;j<=6;j++){
        ctx.beginPath();ctx.ellipse(x,y,j*6,j*1.6,.03,0,Math.PI*2)
        ctx.strokeStyle='#4a200331';ctx.lineWidth=1.6;ctx.stroke()
      }
    }
  })
  const fade=texture(ctx=>{
    const f=ctx.createRadialGradient(256,256,0,256,256,256)
    for(const [x,a] of [[0,1],[.22,.72],[.52,.32],[.83,.05],[1,0]])f.addColorStop(x,'rgba(255,255,255,'+a+')')
    ctx.fillStyle=f;ctx.fillRect(0,0,512,512)
  })
  const plane=new T.PlaneGeometry()
  function wash(p,x,y,z,w,h,color,opacity,light=false){
    const m=new T.Mesh(plane,new T.MeshBasicMaterial({map:fade,transparent:true,color,opacity,depthWrite:false,blending:light?T.AdditiveBlending:T.NormalBlending}))
    m.position.set(x,y,z);m.scale.set(w,h,1);p.add(m);return m
  }
  // Batch by surface finish, retaining the local grain direction on each timber.
  function finish(p,batch){
    const sets=[[],[]]
    p.updateWorldMatrix(true,true)
    p.traverse(o=>{
      if(!o.isMesh||o.material.map||o.material.isMeshBasicMaterial)return
      const color=o.material.color.getHex()
      const timber=[0x66341f,0x925332,0x391d17,0x48251a,0x45231a].includes(color)
      const stone=[0x74625a,0x79675d,0x806b62,0x75635d,0x776659,0x85695a,0x604c42,0x776055,0x564744,0x625250,0x504240].includes(color)
      if(!timber&&!stone)return
      const geo=o.geometry=o.geometry.clone()
      geo.computeBoundingBox()
      const size=geo.boundingBox.getSize(new T.Vector3()).multiply(o.scale)
      const uv=geo.attributes.uv
      for(let i=0;i<uv.count;i++){
        const u=uv.getX(i),v=uv.getY(i)
        if(timber)uv.setXY(i,(size.y>size.x?v:u)*Math.max(size.x,size.y,size.z)/10,(size.y>size.x?u:v)*.9)
      }
      sets[+timber].push(o)
    })
    for(let j=0;j<2;j++){
      const g=new T.Group();p.add(g)
      for(const o of sets[j])g.attach(o)
      batch(g)
      g.children.at(-1).material.map=j?grain:rock
    }
    batch(p)
  }
  return {wash,finish}
}
