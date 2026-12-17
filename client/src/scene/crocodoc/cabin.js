import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function cabin(scene, table) {
  const tau=Math.PI*2;
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group(); parent.add(g);g.position.set(x,y,z);return g;
  };
  const room=group(scene);
  room.rotation.y=.607;
  const clock={value:0};
  const portAngle=.398;
  const bearing=room.rotation.y+portAngle;
  const portAxis=new T.Vector2(Math.sin(bearing),Math.cos(bearing));
  // Satin cabinet finish. Keep the studio softboxes off the vertical woodwork.
  const wood=table.clone();
  wood.bumpMap=null;
  wood.roughness=.88;
  wood.envMap=scene.environment;
  wood.envMapIntensity=.055;
  function shimmer(m){
    m.onBeforeCompile=shader=>{
      shader.uniforms.seconds=clock;
      shader.uniforms.portAxis={value:portAxis};
      shader.vertexShader='varying vec3 world;\n'+shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n world=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 world; uniform float seconds; uniform vec2 portAxis;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        // Project both opposing ports into one local frame.
        float depth=abs(dot(world.xz,portAxis));
        float lateral=dot(world.xz,vec2(portAxis.y,-portAxis.x));
        float time=seconds*.34;
        float height=mix(depth*.48,world.y,smoothstep(8.,12.,depth));
        vec2 uv=vec2(lateral*.85,height*2.7);
        float wave=sin(uv.y+.67*sin(uv.x*1.52+time)+time)
                  +.49*cos(uv.x*2.2-time*.75+.55*sin(uv.y));
        float glow=.17+.83*exp(-5.*wave*wave);
        float radius=length(world.xz);
        float edge=smoothstep(4.,7.5,radius);
        outgoingLight*=mix(vec3(1.),vec3(.69,.58,.52),edge);
        if(radius>14.){
          outgoingLight*=.45+.55*smoothstep(-1.4,1.8,world.y);
          float theta=atan(-world.x,-world.z);
          float a=sin(theta-.078);
          float b=sin(theta+.538);
          float halo=exp(-.30*(225.*min(a*a,b*b)+pow(abs(world.y-3.),2.)));
          outgoingLight+=vec3(.45,.14,.015)*halo;
        }
        if(radius<7.51 && abs(world.y)<.04){
          float gold=exp(-.105*pow(abs(world.z+4.4),2.)-1.6*pow(abs(world.x-.4),2.));
          float pool=exp(-.27*lateral*lateral-.19*(depth-6.)*(depth-6.));
          outgoingLight+=vec3(.36,.117,.016)*gold+vec3(.003,.026,.032)*pool*glow;
          outgoingLight*=.58+.42*smoothstep(4.14,4.35,radius);
        }
        float dist=length(vec2(lateral,world.y-1.97));
        float spill=smoothstep(13.,15.,depth)*(1.-smoothstep(3.,5.6,dist));
        outgoingLight+=vec3(.001,.028,.039)*spill*glow;
        #include <opaque_fragment>`);
    };
  }
  shimmer(table);
  const mat=(color,metalness=0,roughness=.55)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const brass=mat(0xe4a24e,.73,.28), trim=mat(0x653519), dark=mat(0x082b32), seat=mat(0x0b3847);
  const ball=new T.SphereGeometry(1,16,12);
  function put(g,geo,m,x,y,z){
    const o=new T.Mesh(geo,m);g.add(o);o.position.set(x,y,z);return o;
  }
  function oval(g,m,x,y,z,a,b,c){
    const o=put(g,ball,m,x,y,z);o.scale.set(a,b,c);return o;
  }
  const box=(g,m,x,y,z,a,b,c,r=.05)=>put(g,new RoundedBoxGeometry(a,b,c,1,r),m,x,y,z);
  // Build roundovers on a unit cube before extending the flat faces. This
  // keeps the corner normals from folding back across thin upholstery.
  function fittedBox(g,m,x,y,z,w,h,d,r){
    const geometry=new RoundedBoxGeometry(1,1,1,4,r);
    const pos=geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
      pos.setXYZ(i,a+Math.sign(a)*(w-1)/2,b+Math.sign(b)*(h-1)/2,c+Math.sign(c)*(d-1)/2);
    }
    return put(g,geometry,m,x,y,z);
  }
  const ring=(g,m,y,r,t)=>put(g,new T.TorusGeometry(r,t,12,128),m,0,y,0);
  const V=T.Vector3;
  function tube(g,m,points,r,closed=false){
    const path=new T.CatmullRomCurve3(points,closed);
    return put(g,new T.TubeGeometry(path,Math.max(14,points.length*2),r,8,closed),m,0,0,0);
  }
  function turned(g,m,path,y=0){
    return put(g,new T.LatheGeometry(path.map(([x,z])=>new T.Vector2(x,z)),96),m,0,y,0);
  }
  function arc(g,m,y,r,start,end,t){
    tube(g,m,Array.from({length:27},(_,j)=>{
      const a=start+(end-start)*j/26;
      return new V(Math.sin(a)*r,y,-Math.cos(a)*r);
    }),t);
  }
  const shade=document.createElement('canvas');
  shade.width=shade.height=128;
  const brush=shade.getContext('2d'),grad=brush.createRadialGradient(64,64,0,64,64,64);
  for(const [x,a] of [[0,1],[.32,.56],[.68,.16],[1,0]])grad.addColorStop(x,'rgba(255,255,255,'+a+')');
  brush.fillStyle=grad;brush.fillRect(0,0,128,128);
  const fade=new T.CanvasTexture(shade);
  function shadow(g,x,y,z,w,d){
    const o=put(g,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:fade,color:0x160b05,transparent:true,opacity:.83,depthWrite:false}),x,y,z);
    o.rotation.x=-tau/4;
  }
  const rail=wood.clone();rail.color.set(0xba8667);
  // A diffuse finish keeps the studio lights out of the cabinet doors.
  const cabinet=new T.MeshBasicMaterial({map:table.map,color:0xdfd2bf});
  cabinet.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 lip=smoothstep(vec2(0.),vec2(.045),min(vMapUv,1.-vMapUv));
      diffuseColor.rgb*=(.73+.27*lip.x*lip.y)*(.74+.26*vMapUv.y);
    `);
  };
  const panels=[0x1e6365,0x1c6064,0x1c5f60,0x205d60].map(color=>{
    const m=table.clone();m.map=wood.map.clone();m.map.rotation=tau/4;
    m.map.repeat.set(.19,.83);m.map.needsUpdate=true;
    m.bumpMap=null;m.color.set(color).multiply(new T.Color(1.33,3.8,13));
    m.roughness=.9;shimmer(m);return m;
  });
  put(room,new T.CylinderGeometry(16.2,16.2,16,96,1,true),dark,0,2,0);
  dark.side=T.DoubleSide;
  // Solid knees: the flat back beds into the planking, the top into the ceiling.
  const profile=new T.Shape();
  profile.moveTo(0,0);
  profile.lineTo(.41,0);
  profile.bezierCurveTo(.41,1.43,.95,1.95,2.13,1.95);
  profile.lineTo(2.13,2.25);
  profile.lineTo(0,2.25);
  profile.closePath();
  const knee=new T.ExtrudeGeometry(profile,{depth:.38,bevelThickness:.025,bevelSize:.025,bevelSegments:3,curveSegments:20});
  knee.rotateY(-Math.PI/2);
  knee.translate(.19,3.72,-15.92);
  for(let i=0;i<96;i++){
    const s=group(room);s.rotation.y=i*tau/96;
    box(s,panels[(i*7+Math.floor(i/3))%4],0,1,-16,1.04,13,.24,.038);
    if(i%12===0){
      const rib=group(s);rib.rotation.y=.153;
      box(rib,rail,0,-.585,-15.718,.43,8.75,.444,.034);
      put(rib,knee,rail,0,0,0);
      box(rib,rail,0,3.72,-15.703,.54,.24,.53,.034);
      box(rib,brass,0,3.74,-15.703,.56,.052,.55,.013);
    }
  }
  // Continuous closed moulding, flush against the wall instead of free tubes.
  turned(room,rail,[[15.96,5.97],[15.96,5.32],[15.72,5.32],[15.62,5.43],[15.58,5.7],[15.36,5.86],[15.36,5.97],[15.96,5.97]].reverse());
  ring(room,brass,5.44,15.624,.038).rotation.x=tau/4;
  ring(room,rail,-1.46,15.71,.19).rotation.x=tau/4;
  ring(room,brass,-1.29,15.68,.038).rotation.x=tau/4;
  put(room,new T.CylinderGeometry(16.4,16.4,.3,96),rail,0,-5,0);
  const overhead=put(room,new T.CircleGeometry(16.2,96),wood,0,5.94,0);
  overhead.rotation.x=tau/4;
  for(let i=0;i<2;i++){
    const bay=group(room);bay.rotation.y=i*Math.PI+.392;
    // The rear corners clear the circular wall rail on both sides.
    const chest=group(bay,0,0,.68);
    fittedBox(chest,cabinet,0,-1.62,-14.38,8.52,.38,1.76,.11);
    fittedBox(chest,rail,0,-3.39,-14.61,8.44,3.34,1.24,.1);
    for(let k=-2;k<=2;k++){
      fittedBox(chest,cabinet,k*1.65,-3.2,-13.96,1.54,2.4,.12,.036);
      oval(chest,brass,k*1.65,-2.46,-13.82,.095,.095,.074);
    }
    const hook=group(bay,-4.58,2.49,-14.72);
    oval(hook,brass,0,0,0,.24,.24,.2);
    const rope=mat(0xc58a4d);
    for(let j=0;j<4;j++){
      const pts=Array.from({length:48},(_,k)=>{
        const a=tau*k/48;
        return new V((.36+.07*j)*Math.sin(a),1.35*(Math.cos(a)-1)-.055*j,.17+.048*Math.sin(3*a+j));
      });
      tube(hook,rope,pts,.071,true);
    }
    for(let j=0;j<7;j++)box(hook,rope,0,-.34-j*.078,.18,.73,.081,.324,.04);
  }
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
  // A tapered body with countershading, a hinged tail and paired pectoral fins.
  function reefFish(port,i,phase){
    const fish=group(port);
    fish.userData.dynamic=true;
    const [back,flank,belly,finColor]=[
      [0x9e3524,0xff9637,0xffdfb1,0xdf5925],
      [0x0c4167,0x3eb7cf,0xdafff7,0xf3b736],
      [0x8e5716,0xf2c84c,0xffedbe,0xe68c23]
    ][i].map(c=>new T.Color(c));
    const geo=new T.SphereGeometry(1,64,32);
    const pos=geo.attributes.position, colors=[];
    for(let n=0;n<pos.count;n++){
      const x=pos.getX(n),y=pos.getY(n),z=pos.getZ(n);
      const width=.41+.59*T.MathUtils.smoothstep(x,-.95,.27);
      pos.setXYZ(n,.42*x,y*width*[.172,.195,.143][i],z*width*.104);
      const color=flank.clone().lerp(y>0?back:belly,Math.pow(Math.abs(y),1.55));
      const band=x+.11*y*y;
      if(i===1)color.lerp(back,.78*Math.pow(.5+.5*Math.cos(band*16),4)*(1-Math.abs(y)));
      if(i===0)color.lerp(belly,.89*(1-T.MathUtils.smoothstep(Math.min(Math.abs(band-.26),Math.abs(band+.48)),.057,.135)));
      if(i===2)color.lerp(back,.54*Math.exp(-52*y*y));
      colors.push(color.r,color.g,color.b);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    put(fish,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.48}),0,0,0);
    const fins=mat(finColor);fins.side=T.DoubleSide;
    function fin(parent,points,z){
      const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
      return put(parent,new T.ShapeGeometry(shape),fins,0,0,z);
    }
    const tail=group(fish,-.369,0,0);
    tail.userData.dynamic=true;
    fin(tail,[[.045,.04],[-.07,.075],[-.252,.183],[-.23,.116],[-.164,0],[-.23,-.116],[-.252,-.183],[-.07,-.075],[.045,-.04]],0);
    fin(fish,[[.18,.1],[.06,.186],[-.086,.226],[-.18,.219],[-.128,.162],[-.303,.053],[-.24,.018]],0);
    fin(fish,[[-.056,-.099],[-.225,-.16],[-.198,-.094],[-.31,-.03]],0);
    const iris=mat(0xffdf8b);
    for(const sign of [-1,1]){
      oval(fish,iris,.266,.036,sign*.078,.042,.042,.019);
      oval(fish,dark,.272,.036,sign*.091,.029,.03,.013);
      fin(fish,[[.103,.005],[-.087,-.048],[-.143,-.115],[.093,-.055]],sign*.108);
    }
    fish.scale.setScalar([.87,1,.76][i]);
    moving.push(time=>{
      const a=time*[.32,.265,.37][i]+phase+i*2.15+.43;
      const beat=Math.sin(time*5.7+i*2.7);
      fish.position.set(1.63*Math.sin(a),.73*(i-1)+.14*Math.sin(a*2.0),.82+.24*Math.cos(a));
      fish.rotation.set(0,Math.atan2(.24*Math.sin(a),1.63*Math.cos(a))+.065*beat,.075*Math.cos(a*2),'YXZ');
      tail.rotation.y=.56*beat;
    });
  }
  for(const angle of [portAngle, portAngle+Math.PI]){
    const axis=group(room);axis.rotation.y=angle;
    const port=group(axis,0,1.97,-15.35);
    put(port,new T.CircleGeometry(2.94,96),seaMat,0,0,0);
    for(const [r,t,m] of [[3.06,.28,brass],[2.8,.07,dark],[3.32,.052,trim]])ring(port,m,0,r,t);
    for(let i=0;i<16;i++)oval(port,brass,3.06*Math.cos(i*tau/16),3.06*Math.sin(i*tau/16),.276,.091,.091,.076);
    for(let i=0;i<3;i++)reefFish(port,i,angle-portAngle);
    for(let i=0;i<14;i++){
      const b=oval(port,seaMat,0,0,.145,.04,.04,.04);
      b.material=new T.MeshBasicMaterial({color:0xbfffff,transparent:true,opacity:.54});
      moving.push(t=>b.position.set(1.7*Math.sin(i*12)+.07*Math.sin(t*2+i),(i*.691+t*.38)%4-2,.14));
    }
  }
  const fabric=(color)=>{
    const cloth=mat(color,0,.94);
    const weave=new Uint8Array(128*128*4);
    for(let i=0;i<128*128;i++){
      const n=202+Math.random()*40+12*((i+(i>>7))%2);
      weave.set([n,n,n,255],i*4);
    }
    const map=new T.DataTexture(weave,128,128);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(3,3);
    map.generateMipmaps=true;map.minFilter=T.LinearMipMapLinearFilter;map.needsUpdate=true;
    cloth.map=map;return cloth;
  };
  const denim=fabric(0x10495a),piping=mat(0x568998),mustard=fabric(0xffad21);
  const canopy=[0x388523,0x236222,0x65a225,0x196332].map(c=>{
    const m=mat(c);m.side=T.DoubleSide;return m;
  });
  const vein=mat(0x86b949),terra=mat(0xb24e27),rim=mat(0xe49555);
  function plant(axis){
    const pot=group(axis,0,-.922,-13.49);
    put(pot,new T.CylinderGeometry(1.48,1.52,4.24,48),rail,0,-2.19,0);
    put(pot,new T.CylinderGeometry(1.61,1.6,.18,48),wood,0,-.09,0);
    shadow(pot,0,.01,0,3.21,3.21);
    turned(pot,terra,[[0,0],[.59,0],[.75,.12],[.92,.59],[.94,1.02],[1.01,1.08],[1.01,1.24],[.94,1.32],[.81,1.3],[.77,1],[0,.94]]);
    for(const y of [.22,.88,1.18])ring(pot,rim,y,y<.5?.802:y<1?.94:1.014,.026).rotation.x=tau/4;
    tube(pot,rim,Array.from({length:96},(_,k)=>{
      const a=k*tau/96;return new V(.94*Math.sin(a),.738+.068*Math.sin(12*a),.94*Math.cos(a));
    }),.024,true);
    put(pot,new T.CylinderGeometry(.838,.82,.1,36),trim,0,1.17,0);
    for(let j=0;j<15;j++){
      const leaf=group(pot,0,1.19,0);leaf.rotation.y=j*2.4+.83;
      if(j>=13)leaf.rotation.y=j===13?.39:-.53;
      const h=1.18+(j%5)*.55,z=.34+(4-j%5)*.24,len=1.58+.22*(j%3);
      tube(leaf,canopy[0],[new V(0,0,0),new V(.075,h*.64,z*.36),new V(0,h,z)],.04);
      const point=(u,v)=>{
        const w=Math.pow(Math.sin(Math.PI*u),.58)*.892*(1.31-.7*u);
        return new V(v*w,h+u*(2.44-z)-(j>=13?3.13:2.01)*u*u-.24*v*v*w,z+len*u*.74+.14*v*v);
      };
      const verts=[],indices=[],N=36;
      for(let k=0;k<=N;k++)for(let l=-6;l<=6;l++){
        const u=k/N,v=l/6;
        const split=u>.19&&u<.79?Math.pow(.5+.5*Math.cos(u*37+Math.sign(v)),8):0;
        verts.push(...point(u-.04*Math.abs(v)*Math.sin(u*Math.PI),v*(1-.64*split*Math.abs(v))).toArray());
        if(k<N&&l<6){const a=k*13+l+6;indices.push(a,a+13,a+1,a+1,a+13,a+14)}
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
      geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*verts.length/3),2));
      put(leaf,geo,canopy[j%4],0,0,0);
      tube(leaf,vein,Array.from({length:14},(_,k)=>point(k/14,0)),.016);
      for(const u of [.22,.39,.56,.73])for(const sign of [-1,1])
        tube(leaf,vein,[point(u,0),point(u+.05,sign*.31),point(u+.084,sign*.61)],.007);
    }
  }
  function lantern(axis){
    const lamp=group(axis,0,3.02,-14.96);
    const bronze=mat(0xb66422,.68,.34);
    oval(lamp,bronze,0,.46,-.84,.49,.79,.146);
    tube(lamp,brass,[new V(0,.69,-.85),new V(0,1.39,-.61),new V(0,1.32,-.06),new V(0,.97,0)],.084);
    turned(lamp,bronze,[[.01,.71],[.62,.71],[.64,.77],[.54,.84],[.41,.94],[.17,1.01],[.14,1.14],[0,1.14]]);
    const bulb=new T.MeshBasicMaterial({color:0xffe6a1});
    oval(lamp,bulb,0,0,0,.385,.817,.385);
    for(const y of [-.61,0,.63])ring(lamp,brass,y,.483,.038).rotation.x=tau/4;
    for(let k=0;k<6;k++){
      const bar=group(lamp);bar.rotation.y=tau*(k+.5)/6;
      tube(bar,bronze,[new V(0,.77,.48),new V(0,-.52,.48),new V(0,-.83,.34),new V(0,-.91,0)],.033);
    }
    const halo=new T.Sprite(new T.SpriteMaterial({map:fade,transparent:true,opacity:.56,depthWrite:false,blending:T.AdditiveBlending,color:0xff931e}));
    halo.position.z=.61;halo.scale.set(3.12,3.48,1);lamp.add(halo);
    const light=new T.PointLight(0xff9827,45,9);lamp.add(light);light.position.z=.49;
  }
  // Wrap the base, seat and wood surround on concentric radii.
  function curved(g,m,r,y,h,d,angle,round){
    const geo=new T.BoxGeometry(2*angle*r,h,d,64,12,12);
    const pos=geo.attributes.position;
    for(let k=0;k<pos.count;k++){
      const point=new V().fromBufferAttribute(pos,k);
      const inner=new V(angle*r-round,h/2-round,d/2-round);
      const core=point.clone().clamp(inner.clone().negate(),inner);
      point.sub(core).setLength(round).add(core);
      const a=point.x/r,rad=r-point.z;
      pos.setXYZ(k,Math.sin(a)*rad,point.y,-Math.cos(a)*rad);
    }
    geo.computeVertexNormals();put(g,geo,m,0,y,0);
  }
  function cushion(axis,color){
    const pillow=group(axis,0,-.735,-12.84);
    pillow.rotation.set(-.33,.126,-.13);
    const geo=new T.SphereGeometry(1,56,36);
    const pos=geo.attributes.position;
    const power=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
    function stuff(a,b,c){
      const x=power(a,.36),y=power(b,.36);
      const wrinkle=.025*Math.sin(x*25+y*8)*Math.pow(Math.abs(y),7);
      return new V(x*(1.105+.14*y*y),y*(1.076+.15*x*x),power(c,.72)*(.643+wrinkle));
    }
    for(let i=0;i<pos.count;i++){
      const v=stuff(pos.getX(i),pos.getY(i),pos.getZ(i));
      pos.setXYZ(i,v.x,v.y,v.z);
    }
    geo.computeVertexNormals();put(pillow,geo,color,0,0,0);
    const welt=Array.from({length:96},(_,k)=>{
      const a=k*tau/96;return stuff(Math.sin(a),Math.cos(a),0);
    });
    tube(pillow,color===mustard?rim:piping,welt,.026,true);
    shadow(axis,0,-1.708,-12.67,3.51,2.18);
  }
  for(let i=0;i<2;i++){
    const side=group(room);side.rotation.y=i*Math.PI;
    const bench=group(side);bench.rotation.y=-.83;
    curved(bench,rail,13.43,-3.54,2.72,4.52,.562,.15);
    curved(bench,wood,14.61,-.58,4.49,1.94,.56,.45);
    curved(bench,seat,13.9,-.61,4.18,1.11,.546,.46);
    curved(bench,denim,12.76,-2.14,.91,3.61,.531,.27);
    for(let k=-10;k<=10;k++){
      const channel=group(bench);channel.rotation.y=k*.051;
      box(channel,denim,0,-.48,-13.63,.756,3.87,1.038,.37);
    }
    arc(bench,piping,-2.07,10.945,-.53,.53,.037);
    arc(bench,brass,-2.84,11.148,-.553,.553,.036);
    arc(bench,wood,1.491,13.92,-.532,.532,.136);
    for(const sign of [-1,1]){
      const arm=group(bench);arm.rotation.y=sign*.548;
      // The arm stands on the plinth and ends at the upholstered back.
      fittedBox(arm,rail,0,-1.568,-12.346,.486,1.25,2.38,.074);
      fittedBox(arm,denim,0,-.802,-12.31,.558,.36,2.45,.123);
      const pad=group(bench);pad.rotation.y=sign*.315;
      cushion(pad,sign>0?mustard:fabric(0x149e99));
    }
    const lamp=group(side);lamp.rotation.y=-.529;lantern(lamp);
    const lamp2=group(side);lamp2.rotation.y=-1.145;lantern(lamp2);
    const plantAxis=group(side);plantAxis.rotation.y=-.104;plant(plantAxis);
  }
  // The short wall between the booths holds a ship's wheel on a hardwood plaque.
  for(const angle of [1.315,1.315+Math.PI]){
    const axis=group(room);axis.rotation.y=angle;
    const wheel=group(axis,0,1.96,-15.34);
    oval(wheel,rail,0,0,-.394,.81,.81,.24);
    for(const [r,t,m] of [[1.29,.138,wood],[1.154,.032,brass],[.38,.074,brass]])
      ring(wheel,m,0,r,t);
    for(let k=0;k<8;k++){
      const spoke=group(wheel);spoke.rotation.z=tau*k/8;
      turned(spoke,wood,[[.13,0],[.096,.53],[.063,.78],[.103,1.07],[.095,1.42],[.133,1.62],[.115,1.8],[.01,1.84]]);
      for(const h of [1.04,1.45])ring(spoke,brass,h,.104,.032).rotation.x=tau/4;
    }
    oval(wheel,wood,0,0,0,.39,.39,.19);
    oval(wheel,brass,0,0,.165,.252,.252,.09);
    const locker=group(axis,0,-2.98,-14.13);
    box(locker,rail,0,0,0,6.52,3.98,2.4,.136);
    box(locker,cabinet,0,2.01,0,6.68,.22,2.61,.083);
    for(let j=-1;j<=1;j++){
      box(locker,cabinet,j*2.08,0,1.2,2,3.44,.14,.065);
      oval(locker,brass,j*2.08,1.13,1.34,.14,.14,.083);
    }
  }
  // Batch immobile furnishings by material, keeping only fish and bubbles dynamic.
  room.updateMatrixWorld(true);
  const batches=new Map();
  room.traverse(o=>{
    if(!o.isMesh||o.material.transparent||o.material===wood&&o.geometry.type==="CircleGeometry")return;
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
  moving.forEach(update=>update(1.33));
  return time=>{clock.value=time;moving.forEach(update=>update(time))};
}
