// The winners' towers: every house stands on a battlement of its own, the higher the further it came, with fireworks in
// the winner's colours behind. ui/zinnenwacht/ZwWin.tsx puts the names in front.
import * as T from 'three'
import {group,mesh,box,cyl,lump,batch,masonry,curtain,crag,woods,cottage,knight,ashlar} from './world.js'
import {tinctures,charges} from './arms.js'

/** `houses`: the winner's first; `place(i,x,y)`: where the plate of a place belongs on the screen; `arrive(i)`: its knight has landed */
export function podium(canvas,houses,place,arrive){
  const N=houses.length,pi=Math.PI,{sin:s,cos:c}=Math,still=matchMedia('(prefers-reduced-motion: reduce)').matches
  const r=new T.WebGLRenderer({canvas,antialias:true});r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,300)
  const sun=new T.DirectionalLight(0xffe0b0,2.4),sky=new T.HemisphereLight(0xfff4e0,0x8f88a8,1.3)
  sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.1,far:70});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03
  scene.add(sun,sky,sun.target)
  const tint=h=>parseInt(tinctures[h].slice(1),16)
  const gold=0xe6b55e,oak=0x66371e
  const glow=(()=>{const k=document.createElement('canvas');k.width=k.height=64;const x=k.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.3,'#fff9');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(k)})()
  function cloth(h,tail=true){
    const k=document.createElement('canvas');k.width=256;k.height=512;const x=k.getContext('2d')
    x.beginPath();x.moveTo(0,0);x.lineTo(256,0);x.lineTo(256,tail?440:512);if(tail)x.lineTo(128,512);x.lineTo(0,tail?440:512);x.closePath();x.clip()
    x.fillStyle=tinctures[h];x.fillRect(0,0,256,512)
    for(let i=0;i<256;i+=4){x.fillStyle=i%8?'#0000000d':'#ffffff0a';x.fillRect(i,0,2,512)}
    x.strokeStyle='#ffda87';x.lineWidth=20;x.beginPath();x.moveTo(12,0);x.lineTo(12,tail?430:500);if(tail)x.lineTo(128,492);x.lineTo(244,tail?430:500);x.lineTo(244,0);x.stroke()
    x.translate(24,70);x.scale(3.25,3.25);x.fillStyle=h===2?'#211d26':'#fff1c1';x.fill(new Path2D(charges[h]))
    const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return new T.MeshStandardMaterial({map:t,side:2,roughness:.85,alphaTest:.5})
  }
  const waving=[]
  function pole(p,h,x,y,z,tall,w){
    cyl(p,oak,x,y+tall/2,z,.05,tall);lump(p,gold,x,y+tall+.06,z,.11)
    const mat=cloth(h,false);mat.map.center.set(.5,.5);mat.map.rotation=0
    const geo=new T.PlaneGeometry(w,w*1.25,16,10);geo.translate(w/2,0,0)
    const m=mesh(p,geo,mat,x+.05,y+tall-w*.66,z);waving.push({m,base:geo.attributes.position.array.slice(),w,ph:x})
  }
  const fires=[]
  function fire(p,x,y,z,k=1,light=0){
    for(let i=0;i<4;i++){const m=new T.Sprite(new T.SpriteMaterial({map:glow,color:[0xff7a22,0xffa534,0xffcf5c,0xff5a1c][i],blending:T.AdditiveBlending,depthWrite:false,transparent:true}));m.position.set(x,y,z);p.add(m);fires.push({m,x,y,k,i})}
    if(light){const l=new T.PointLight(0xffa04a,light,14,1.7);l.position.set(x,y+.3,z+.3);p.add(l)}
  }
  function brazier(p,x,y,z,k=1,light=0){
    const g=group(p,x,y,z);g.scale.setScalar(k)
    for(let i=0;i<3;i++){const b=box(g,0x30292b,.26*s(i*2.1),.5,.26*c(i*2.1),.07,1.05,.07);b.rotation.set(.22*c(i*2.1),0,-.22*s(i*2.1))}
    cyl(g,0x30292b,0,1.05,0,.42,.26,.26,10);cyl(g,gold,0,1.17,0,.44,.06,.44,10);for(let i=0;i<5;i++)lump(g,0x4b2413,.2*s(i*1.3),1.2,.2*c(i*1.3),.13)
    fire(p,x,y+1.4*k,z,k,light)
  }
  function numeral(p,n,x,y,z,w){
    const k=document.createElement('canvas');k.width=k.height=256;const g=k.getContext('2d');g.textAlign='center';g.textBaseline='middle';g.font='900 210px Georgia';g.fontVariantNumeric='lining-nums'
    g.fillStyle='#2a1a0c';g.fillText(['I','II','III','IV'][n-1],128,140);g.fillStyle=['#ffd467','#e4e8ec','#e09a5c','#b9a88c'][n-1];g.fillText(['I','II','III','IV'][n-1],128,131)
    const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
    const m=mesh(p,new T.PlaneGeometry(w,w),new T.MeshStandardMaterial({map:t,transparent:true,roughness:.5}),x,y,z);m.castShadow=false
  }
  const men=[],anchors=[],landed=[]
  function man(i,x,y,z,k){ // i = place
    const g=group(scene,x,y,z),m=knight(g,houses[i]);m.scale.setScalar(k)
    if(!i){const cr=group(m,0,.87,0);cr.scale.set(1.32,1.1,1.32) // the winner wears a crown
      cyl(cr,gold,0,0,0,.17,.09,.165,12);for(let j=0;j<8;j++)mesh(cr,new T.ConeGeometry(.036,.13,5),gold,.15*s(j*pi/4),.1,.15*c(j*pi/4));for(let j=0;j<4;j++)lump(cr,0xc62e2d,.17*s(j*pi/2),0,.17*c(j*pi/2),.032)}
    men.push({m,i,k})
  }
  // where the places stand: 2 1 3 (4), the group in the middle of the picture
  const slot=[0,-1,1,2],mid=N===4?.5:N===2?-.5:0
  const seeded=(k=>()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296))(77)
  function dome(top,middle,low){
    const g=new T.SphereGeometry(140,32,20),col=new Float32Array(g.attributes.position.count*3),a=new T.Color(top),b=new T.Color(middle),d=new T.Color(low),o=new T.Color()
    for(let i=0;i<g.attributes.position.count;i++){const y=g.attributes.position.getY(i)/140;y>.24?o.lerpColors(b,a,Math.min(1,(y-.24)/.5)):o.lerpColors(d,b,Math.max(0,y/.24));o.toArray(col,i*3)}
    g.setAttribute('color',new T.BufferAttribute(col,3));const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:1,fog:false}));scene.add(m)
  }
  dome(0x141c46,0x55406f,0xff9a5a);scene.fog=new T.Fog(0x8a5a72,40,125)
  sun.color.set(0xffb47c);sun.position.set(-10,8,13);sun.intensity=2.3;sky.color.set(0xb9b4f0);sky.groundColor.set(0x6a4a5c);sky.intensity=1.25
  const st=new Float32Array(900);for(let i=0;i<300;i++){const a=seeded()*pi,e=.25+seeded()*1.1;st.set([130*c(a)*c(e),130*s(e),-130*s(a)*c(e)],i*3)}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(st,3));scene.add(new T.Points(sg,new T.PointsMaterial({map:glow,color:0xffeed0,size:1.5,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false})))
  const far=group(scene,0,-9,0);for(let i=0;i<19;i++)crag(far,(i-9)*7.5,-38-(i%4)*8,7+i%3,5,13+(i*11)%9)
  const val=mesh(scene,new T.CircleGeometry(120,30),0x4c5c40,0,-9,0);val.rotation.x=-pi/2
  const vill=group(scene,0,-9,0);for(let i=0;i<16;i++){const g=group(vill,(i-7.5)*4.4,0,-19-(i*5)%11);g.scale.setScalar(2.4);i%3?woods(g,0,0,1.2):cottage(g,0,0,1,i)}
  const fort=group(scene),R=1.18
  const xs=houses.map((_,i)=>slot[i]*3),tops=[3,2.1,1.45,.85]
  for(const i of houses.keys()){
    const x=xs[i],t=tops[i],g=group(fort,x,0,0),k=2.05
    const m=group(g,0,-6,0);m.scale.setScalar(k);masonry(m,0,.001,0,(t+6)/k,R/k,(R+.12)/k)
    cyl(g,0xe3cd9f,0,t,0,R+.2,.16,R+.06,32)
    for(let j=0;j<12;j++){const a=j*pi/6;const e=box(g,0x927c61,(R+.08)*s(a),t-.2,(R+.08)*c(a),.22,.28,.24);e.rotation.y=a
      if(c(a)>.45)continue
      const z=box(g,ashlar[j%5],(R+.03)*s(a),t+.32,(R+.03)*c(a),.46,.5,.24);z.rotation.y=a;const y=box(g,0xe6cfaa,(R+.03)*s(a),t+.59,(R+.03)*c(a),.52,.07,.3);y.rotation.y=a}
    cyl(g,tint(houses[i]),0,t+.1,0,.86,.06,.86,32);cyl(g,gold,0,t+.085,0,.93,.05,.93,32)
    man(i,x,t+.14,.05,i?1.5:1.9);anchors[i]=[x,t-.35,1.3]
    pole(scene,houses[i],x+(i===1?-.82:.72),t,-.62,i?2.9:3.35,i?1.15:1.45);numeral(scene,i+1,x,t-1.95,R+.1,.8)
  }
  const ord=[...xs.keys()].sort((a,b)=>xs[a]-xs[b]);const L=xs[ord[0]],Rr=xs[ord.at(-1)]
  const walls=[...ord.slice(1).map((b,j)=>[xs[ord[j]]+1,xs[b]-1,Math.min(tops[ord[j]],tops[b])-.75]),[L-13,L-1,.7],[Rr+1,Rr+13,.1]]
  for(const [a,b,t] of walls){const g=group(fort,(a+b)/2,t-6,-.25);g.scale.setScalar(1.7);curtain(g,0,0,(b-a)/1.7,4);g.position.y=t-1.36-.5;const u=group(fort,(a+b)/2,0,-.25);for(let y=0;y<9;y++)for(let i=0,n=Math.round((b-a)/.75);i<n;i++)box(u,ashlar[Math.floor(seeded()*5)],a-(a+b)/2+(i+.5)*(b-a)/n,t-1.95-y*.34,0,(b-a)/n-.02,.32,.66)}
  batch(fort)
  for(const k of [-1,1])brazier(scene,k<0?L-2.7:Rr+2.7,k<0?.62:.02,-.15,.95,16)
  const look=[mid*3,2.75,0],eye=[mid*3,3.1,17.4]
  // fireworks in the colours of the winner
  const F=[...Array(5)].map((_,k)=>{const n=90,p=new Float32Array(n*3),d=[];for(let i=0;i<n;i++){const u=seeded()*2-1,a=seeded()*2*pi,w=Math.sqrt(1-u*u),v=.75+seeded()*.25;d.push([w*c(a)*v,u*v,w*s(a)*v])}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));const m=new T.Points(g,new T.PointsMaterial({map:glow,size:.62,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,color:[tinctures[houses[0]],'#ffd467','#ff7a4a','#ffe9b0','#ff5050'][k]}));m.frustumCulled=false;scene.add(m);return {m,p,d,k,o:[[-9,9.6],[8.5,10.4],[-4.2,11.2],[12.5,8.2],[4.4,11.6]][k]}})
  const rockets=t=>{for(const f of F){const u=((t-2.6-f.k*.75)%3.9)/2.3,on=t>2.6+f.k*.75&&u<1;f.m.visible=on;if(!on)continue;const R=4*(1-Math.pow(1-u,3));f.d.forEach((e,i)=>{f.p[i*3]=look[0]+f.o[0]*1.1+e[0]*R;f.p[i*3+1]=f.o[1]+e[1]*R-u*u*1.6;f.p[i*3+2]=-16+e[2]*R});f.m.geometry.attributes.position.needsUpdate=true;f.m.material.opacity=Math.min(1,(1-u)*1.8)}}

  function size(){
    const w=innerWidth,h=innerHeight,need=(N===4?13.5:N===2?8.4:10.6)/(w/h)/(2*Math.tan(16*pi/180)),d=Math.max(1,need/eye[2])
    r.setPixelRatio(Math.min(2,devicePixelRatio));r.setSize(w,h,false);cam.aspect=w/h
    cam.position.set(eye[0],look[1]+(eye[1]-look[1])*d,eye[2]*d);cam.lookAt(...look);cam.updateProjectionMatrix();cam.updateMatrixWorld()
    anchors.forEach((a,i)=>{const p=new T.Vector3(...a).project(cam);place(i,(p.x+1)*w/2,(1-p.y)*h/2)})
  }
  size();addEventListener('resize',size)
  // the clock starts with the first picture, however long the towers took to build
  let t0=0
  r.setAnimationLoop(now=>{
    t0||=now
    const t=(now-t0)/1000+(still?9:0)
    for(const {m,i} of men){
      const u=Math.max(0,t-.4-(N-1-i)*.55),f=Math.min(1,u/.5)
      m.visible=u>0;m.position.y=(1-f*f)*3.2+(f===1&&!still?Math.max(0,.22*s((u-.5)*11)*Math.exp(-(u-.5)*5)):0)
      if(!i&&t>3&&!still)m.position.y+=.1*Math.abs(s((t-3)*2.6))*Math.max(0,1-(t-3)/6)
      if(f===1&&!landed[i]){landed[i]=true;arrive(i)}
    }
    if(!still||!landed.done){
      const time=still?1:t
      for(const o of waving){
        const a=o.m.geometry.attributes.position,b=o.base
        for(let i=0;i<b.length;i+=3){const k=b[i]/o.w;a.array[i+2]=b[i+2]+.2*k*s(time*3.4-k*5+o.ph);a.array[i+1]=b[i+1]-.12*k*k+.04*k*s(time*2.7-k*4)}
        a.needsUpdate=true;o.m.geometry.computeVertexNormals()
      }
      for(const {m,x,y,k,i} of fires){const u=(time*1.5+i*.25)%1;m.position.set(x+.07*s(time*5+i*2),y-.12*k+u*.62*k,m.position.z);m.scale.setScalar(k*(.95-u*.62));m.material.opacity=.85*(1-u)}
      rockets(still?0:t);landed.done=true
    }
    r.render(scene,cam)
  })
  return ()=>{
    r.setAnimationLoop(null);removeEventListener('resize',size)
    scene.traverse(o=>{o.geometry?.dispose();for(const m of [o.material??[]].flat()){m.map?.dispose();m.dispose()}})
    r.dispose()
  }
}
