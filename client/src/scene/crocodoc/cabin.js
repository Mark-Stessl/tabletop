import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function cabin(scene, wood) {
  const tau=Math.PI*2;
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group(); parent.add(g);g.position.set(x,y,z);return g;
  };
  const room=group(scene);
  room.rotation.y=.607;
  const clock={value:0};
  function shimmer(m){
    m.onBeforeCompile=shader=>{
      shader.uniforms.seconds=clock;
      shader.vertexShader='varying vec3 world;\n'+shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n world=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 world; uniform float seconds;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 uv=vec2(world.x+world.z*.41,world.y+world.z*.62);
        float time=seconds*.49;
        vec2 q=uv*2.35+sin(uv.yx*2.1+time)+.45*sin(uv*3.1-time);
        float ridge=abs(sin(q.x+time)+cos(q.y-time)+.54*cos(q.x+q.y));
        float glow=exp(-ridge*11.)+.23*exp(-ridge*2.);
        outgoingLight+=vec3(.012,.43,.49)*glow*(1.-smoothstep(3.,11.,length(world-vec3(-12.,2.,-9.))));
        #include <opaque_fragment>`);
    };
  }
  shimmer(wood);
  const mat=(color,metalness=0,roughness=.55)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const brass=mat(0xe4a24e,.73,.28), trim=mat(0x653519), dark=mat(0x082b32), seat=mat(0x12607a), amber=mat(0xffad27);
  const ball=new T.SphereGeometry(1,20,14);
  function put(g,geo,m,x,y,z){
    const o=new T.Mesh(geo,m);g.add(o);o.position.set(x,y,z);return o;
  }
  function oval(g,m,x,y,z,a,b,c){
    const o=put(g,ball,m,x,y,z);o.scale.set(a,b,c);return o;
  }
  const box=(g,m,x,y,z,a,b,c,r=.05)=>put(g,new RoundedBoxGeometry(a,b,c,2,r),m,x,y,z);
  const ring=(g,m,y,r,t)=>put(g,new T.TorusGeometry(r,t,12,128),m,0,y,0);
  const panels=[0x125052,0x11484d,0x124c51,0x13494d].map(c=>mat(c));
  panels.forEach(shimmer);
  put(room,new T.CylinderGeometry(16.2,16.2,17,96,1,true),dark,0,3,0);
  dark.side=T.DoubleSide;
  for(let i=0;i<96;i++){
    const s=group(room);s.rotation.y=i*tau/96;
    box(s,panels[i%4],0,3,-16,1.04,17,.24);
    if(i%12===6)box(s,wood,0,3,-15.73,.42,17,.43);
  }
  for(const y of [-1.4,6.1,10.6])ring(room,wood,y,15.68,.22).rotation.x=tau/4;
  const y=-5;put(room,new T.CylinderGeometry(16.4,16.4,.3,96),wood,0,y,0);
  // A circular underwater vista with a separate moving layer for the shoal.
  const c=document.createElement('canvas');c.width=c.height=768;
  const ctx=c.getContext('2d');
  const sea=ctx.createLinearGradient(0,0,0,768);
  ['#adffeb','#07cbd6','#027995','#003650','#022b38'].forEach((v,i)=>sea.addColorStop(i/4,v));
  ctx.fillStyle=sea;ctx.fillRect(0,0,768,768);
  for(let i=0;i<48;i++){
    const x=Math.random()*768;
    const ray=ctx.createLinearGradient(x,0,x-125,640);
    ray.addColorStop(0,'#d7ffff30');ray.addColorStop(1,'#ffffff00');
    ctx.fillStyle=ray;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+Math.random()*40,0);
    ctx.lineTo(x*1.6-200,690);ctx.fill();
  }
  for(let i=0;i<210;i++){
    const x=Math.random()*768,y=Math.random()*104;
    ctx.fillStyle='#edffff66';ctx.beginPath();ctx.ellipse(x,y,Math.random()*49,2,.05,0,tau);ctx.fill();
  }
  for(let i=0;i<90;i++){
    const x=Math.random()*768,y=680-Math.pow((x-384)/384,2)*340+Math.random()*130;
    ctx.fillStyle=['#06394b','#046269','#008178'][i%3];
    ctx.beginPath();ctx.ellipse(x,y,62,40,0,0,tau);ctx.fill();
    if(i%3)continue;
    ctx.fillStyle=i%2?'#13936e':'#27ad82';ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x-80,y-70,x+60,y-140,x,y-205);
    ctx.bezierCurveTo(x+104,y-118,x-33,y-72,x,y);ctx.fill();
  }
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  const seaMat=new T.MeshBasicMaterial({map:texture});
  const moving=[];
  for(const angle of [.398, .398+Math.PI]){
    const axis=group(room);axis.rotation.y=angle;
    const port=group(axis,0,1.93,-15.33);
    put(port,new T.CircleGeometry(2.94,96),seaMat,0,0,0);
    for(const [r,t,m] of [[3.06,.28,brass],[2.8,.07,dark],[3.32,.052,trim]])ring(port,m,0,r,t);
    for(let i=0;i<16;i++)oval(port,brass,3.06*Math.cos(i*tau/16),3.06*Math.sin(i*tau/16),.276,.091,.091,.076);
    for(let i=0;i<3;i++){
      const fish=group(port), color=mat([0xff9623,0x46bcee,0xffd350][i]);
      fish.userData.dynamic=true;oval(fish,color,0,0,0,.32,.17,.086);
      const fin=put(fish,new T.ConeGeometry(.19,.28,3),color,-.34,0,0);fin.rotation.z=-tau/4;
      oval(fish,dark,.182,.04,.078,.035,.035,.02);
      oval(fish,mat(0xfff9d1),-.08,0,0,.044,.162,.09);
      moving.push(t=>{
        const f=.48*t+i*2.15;
        fish.position.set(1.63*Math.sin(f),.72*(i-1)+.19*Math.sin(f*3),.15);
        fish.scale.x=Math.tanh(7*Math.cos(f));
      });
    }
    for(let i=0;i<14;i++){
      const b=oval(port,seaMat,0,0,.145,.04,.04,.04);
      b.material=new T.MeshBasicMaterial({color:0xbfffff,transparent:true,opacity:.54});
      moving.push(t=>b.position.set(1.7*Math.sin(i*12)+.07*Math.sin(t*2+i),(i*.691+t*.38)%4-2,.14));
    }
  }
  for(let i=0;i<4;i++){
    const axis=group(room);axis.rotation.y=-.63+i*tau/4;
    const lamp=group(axis,0,3.06,-15.26);
    box(lamp,brass,0,0,-.39,.47,1.61,.47);
    oval(lamp,new T.MeshBasicMaterial({color:0xffefb4}),0,0,0,.31,.66,.31);
    for(const y of [-.64,0,.64])ring(lamp,brass,y,.396,.044).rotation.x=tau/4;
    for(const x of [-.29,.29])box(lamp,brass,x,0,.254,.056,1.31,.056);
    oval(lamp,brass,0,.67,0,.51,.21,.51);
    oval(lamp,brass,0,-.67,0,.45,.136,.45);
    const light=new T.PointLight(0xffa245,39,9);lamp.add(light);light.position.z=1.13;
    const bench=group(axis,0,0,-12.97);
    box(bench,wood,0,-3.52,0,8.94,2.1,3.94,.18);
    box(bench,seat,0,-2.14,0,8.9,.8,3.98,.37);
    box(bench,trim,0,-.73,-1.95,9,3.98,.64,.31);
    for(let j=-5;j<=5;j++)box(bench,seat,j*.79,-.67,-1.56,.851,3.72,.92,.4);
    const pillow=box(bench,amber,-1.86,-.55,-.58,2.49,2.38,.95,.46);
    pillow.rotation.set(-.31,.21,-.19);
    const pot=group(axis,-5.27,-1.18,-13.11);
    box(pot,wood,0,-2,0,2.47,4,2.47,.1);
    put(pot,new T.CylinderGeometry(.96,.62,1.56,36),mat(0xb34e29),0,.78,0);
    ring(pot,trim,1.48,.926,.084).rotation.x=tau/4;
    for(let j=0;j<12;j++){
      const leaf=group(pot,0,1.42,0);leaf.rotation.y=j*2.4;
      const len=2.1+(j%5)*.49;
      leaf.rotation.x=.32+(j%4)*.25;
      const green=mat([0x428e2f,0x206440,0x54a436][j%3]);
      oval(leaf,green,0,len*.66,0,.55,len*.43,.117);
      oval(leaf,mat(0x82ad42),0,len*.48,.091,.032,len*.48,.031);
    }
  }
  // Batch immobile furnishings by material, keeping only fish and bubbles dynamic.
  room.updateMatrixWorld(true);
  const batches=new Map();
  room.traverse(o=>{
    if(!o.isMesh||o.material.transparent)return;
    if(o.parent.userData.dynamic)return;
    if(!batches.has(o.material))batches.set(o.material,[]);
    batches.get(o.material).push(o);
  });
  for(const [material,objects] of batches){
    if(objects.length<4)continue;
    const pieces=objects.map(o=>(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld));
    const merged=mergeGeometries(pieces);
    if(merged){scene.add(new T.Mesh(merged,material));objects.forEach(o=>o.removeFromParent())}
    pieces.forEach(p=>p.dispose());
  }
  return time=>{clock.value=time;moving.forEach(update=>update(time))};
}
