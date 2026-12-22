import * as T from 'three';

// The tail lies on the table all the way round; the hoard keeps clear of the same curve.
const TAIL=[[0,.42,-2.9],[1.3,.36,-3.75],[2.95,.3,-3.05],[3.62,.22,-1.45],[3.66,.15,.15],[3.3,.13,1.05]];
const TAIL_R=[.5,.085];

// Glimm, the little hoard dragon: same hinge, tooth sockets and timing as the other heads.
// Landmarks are in the closed jaw's coordinate system.
export function dragonHead({toy,jaw,plastic,mould,mesh,oval,wheel,egg,blend,footprint,base,white}){
  const pi=Math.PI;
  const skin=plastic(0x6b34b8,.33), deep=plastic(0x45207f,.36), light=plastic(0xb388f0,.38);
  const gold=plastic(0xf7b733,.24,.55), flame=plastic(0xff7a2f,.4), flameDark=plastic(0xe0462b,.42);
  const amber=plastic(0xffc02e,.2), ink=plastic(0x150a24,.2), blush=plastic(0xff6fa8,.4);
  const gem=plastic(0xffdb70,.12,.2);
  gem.emissive.set(0xff960c);
  const group=(parent,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g};
  /** a curved horn, tail or claw that gets thinner towards its tip */
  const taper=(parent,mat,points,r0,r1,segments=28,radial=12)=>{
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const geo=new T.TubeGeometry(curve,segments,1,radial,false);
    const pos=geo.attributes.position, c=new T.Vector3(), v=new T.Vector3();
    for(let i=0;i<=segments;i++){
      const u=i/segments, r=r0+(r1-r0)*u;
      curve.getPointAt(u,c);
      for(let j=0;j<=radial;j++){
        const k=i*(radial+1)+j;
        v.fromBufferAttribute(pos,k).sub(c).multiplyScalar(r).add(c);
        pos.setXYZ(k,v.x,v.y,v.z);
      }
    }
    mesh(parent,geo,mat);
    const [a,b]=[points[0],points[points.length-1]];
    oval(parent,mat,a[0],a[1],a[2],r0,r0,r0);
    oval(parent,mat,b[0],b[1],b[2],r1,r1,r1);
  };
  /** a thin rounded plate cut from a 2D outline */
  const plate=(parent,mat,outline,depth=.06)=>{
    const s=new T.Shape();
    outline(s);
    return mesh(parent,new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:3,curveSegments:24}),mat);
  };

  // Low skull, a long snout and two mounds that carry the eyes.
  mould(jaw,skin,(x,y,z)=>{
    x=Math.abs(x);
    const bottom=1.008-.46*Math.exp(-((z+1.23)**2)/.29);
    let d=-blend(-footprint(x,z),-Math.max(bottom-y,y-1.46),.2);
    d=blend(d,Math.max(egg(x/1.9,(y-1.5)/1.08,(z+.2)/1.82),1.055-y),.17);
    d=blend(d,egg(x/1.2,(y-1.55)/.66,(z-1.28)/1.0)*.66,.2);
    d=blend(d,egg((x-.46)/.4,(y-2.02)/.33,(z-1.9)/.36)*.33,.11);
    d=blend(d,egg((x-.93)/.66,(y-2.34)/.62,(z-.4)/.6)*.6,.2);
    d=blend(d,egg((x-1.36)/.57,(y-1.3)/.62,(z-.55)/.9)*.57,.16);
    return -blend(-d,z+2.041,.076);
  },112);
  oval(toy,skin,0,.53,-2.14,1.42,.51,1.34);

  const eyes=[],pupils=[],brows=[],wings=[],frills=[];
  for(const s of [-1,1]){
    wheel(toy,deep,s*1.82,.84,-1.23,.355,.38);
    wheel(toy,gold,s*2.016,.84,-1.23,.236,.05);
    wheel(toy,flame,s*2.055,.84,-1.23,.106,.043);

    const eye=group(jaw,s*.93,2.47,.9);
    eye.rotation.set(-.2,s*.26,0);eyes.push(eye);
    oval(eye,deep,0,0,-.08,.5,.52,.26);
    oval(eye,white,0,0,.02,.42,.45,.27);
    const gaze=group(eye,-s*.04,-.02,.21);pupils.push(gaze);
    oval(gaze,amber,0,0,0,.31,.34,.11);
    oval(gaze,ink,0,0,.055,.13,.28,.085);
    oval(gaze,white,-.1,.11,.14,.075,.085,.035);
    oval(gaze,white,.08,-.09,.135,.032,.032,.02);
    const brow=group(jaw,s*.93,2.93,1.0);brows.push(brow);
    taper(brow,deep,[[-s*.42,-.03,.1],[0,.11,.12],[s*.46,.05,-.12]],.1,.045,16,10);

    // horns with two darker rings
    taper(jaw,gold,[[s*1.02,2.66,-.12],[s*1.36,3.22,-.34],[s*1.5,3.5,-.82],[s*1.42,3.62,-1.34]],.23,.028);
    for(const [x,y,z,r] of [[1.2,2.96,-.22,.205],[1.42,3.34,-.52,.152]]){
      const ring=mesh(jaw,new T.TorusGeometry(r,.028,10,32),flameDark,s*x,y,z);
      ring.lookAt(s*(x+.3),y+.5,z-.3);
    }

    // cheek frill: three spines with a web between them
    const frill=group(jaw,s*1.72,1.62,-.05);frills.push(frill);
    frill.rotation.y=s*.34;
    const web=plate(frill,flame,p=>{
      p.moveTo(0,-.42);
      p.quadraticCurveTo(s*.55,-.5,s*.92,-.34);p.quadraticCurveTo(s*.6,-.05,s*1.12,.2);
      p.quadraticCurveTo(s*.66,.3,s*.8,.82);p.quadraticCurveTo(s*.3,.56,0,.52);
    },.05);
    web.position.z=-.06;
    for(const [x,y] of [[.92,-.34],[1.12,.2],[.8,.82]])taper(frill,flameDark,[[0,y*.3,0],[s*x*.55,y*.72,.03],[s*x,y,0]],.085,.02,14,8);

    const cheek=group(jaw,s*1.5,1.56,1.36);
    cheek.rotation.y=s*.75;
    oval(cheek,blush,0,0,0,.25,.14,.075);
    oval(jaw,ink,s*.43,2.17,2.19,.1,.075,.06).rotation.z=s*.5;
    for(let i=0;i<4;i++)oval(jaw,light,s*(1.62-.04*i),1.86+.02*(i%2),.55-i*.36,.085,.07,.1);

    // wings behind the hinge
    const wing=group(toy,s*1.55,.95,-1.95);wings.push(wing);
    wing.rotation.set(-.12,s*.28,0);
    plate(wing,flame,p=>{
      p.moveTo(0,0);
      p.quadraticCurveTo(s*.55,1.5,s*2.3,2.05);
      p.quadraticCurveTo(s*2.0,1.35,s*2.25,.78);p.quadraticCurveTo(s*1.7,.98,s*1.55,.34);
      p.quadraticCurveTo(s*1.1,.66,s*.82,.04);p.quadraticCurveTo(s*.45,.3,0,-.18);
    },.06);
    taper(wing,deep,[[0,0,.05],[s*.65,1.25,.09],[s*2.3,2.05,.05]],.17,.035);
    for(const tip of [[2.25,.78],[1.55,.34],[.82,.04]])taper(wing,deep,[[s*.55,.92,.09],[s*tip[0]*.82,(.92+tip[1])*.56,.1],[s*tip[0],tip[1],.06]],.07,.022,14,8);
    oval(wing,gold,s*.66,1.29,.1,.1,.13,.1);

    // legs: a shoulder or haunch on the body, a forearm or shin, and a paw with toes resting on the table
    const toes=(x,z)=>{
      oval(toy,skin,s*x,.15,z,.29,.15,.34);
      for(const k of [-1,0,1]){
        const tx=x+k*.17;
        oval(toy,skin,s*tx,.11,z+.27-Math.abs(k)*.05,.105,.11,.14);
        const tz=z+.36-Math.abs(k)*.05;
        taper(toy,gold,[[s*tx,.13,tz],[s*(tx+k*.015),.11,tz+.12],[s*(tx+k*.025),.018,tz+.19]],.062,.014,10,8);
      }
    };
    oval(toy,skin,s*2.07,.5,.78,.29,.35,.42).rotation.z=-s*.25;
    taper(toy,skin,[[s*2.13,.49,.8],[s*2.36,.3,.98],[s*2.36,.17,1.34]],.26,.17,18,14);
    toes(2.38,1.47);
    const haunch=oval(toy,skin,s*2.14,.45,-.5,.36,.42,.62);haunch.rotation.x=.18;
    taper(toy,skin,[[s*2.27,.34,-.78],[s*2.48,.2,-.45],[s*2.45,.15,.08]],.25,.15,18,14);
    toes(2.45,.2);
    for(const [y,z,r] of [[.66,-.62,.11],[.56,-.3,.085],[.46,-.72,.075]])oval(toy,light,s*2.46,y,z,.05,r*.8,r);
    oval(toy,light,s*2.33,.55,.82,.05,.07,.09);
  }
  // a row of spines down the crown
  for(let i=0;i<5;i++){
    const z=.3-i*.47, y=1.5+1.08*Math.sqrt(Math.max(0,1-((z+.2)/1.82)**2));
    const spike=mesh(jaw,new T.ConeGeometry(.2-i*.016,.52-i*.045,16),i%2?flame:gold,0,y+.14,z);
    spike.rotation.x=-.3-i*.13;
    spike.scale.x=.55;
  }
  mesh(jaw,new T.ConeGeometry(.12,.3,16),gold,0,2.33,1.92).rotation.x=.42;
  // the forehead jewel shows whose turn it is
  const socket=mesh(jaw,new T.TorusGeometry(.2,.05,12,32),gold,0,2.6,1.02);
  socket.rotation.x=-.85;
  const jewel=mesh(jaw,new T.OctahedronGeometry(.2,1),gem,0,2.62,1.04);
  jewel.scale.set(1,1,.7);jewel.rotation.x=-.85;

  // tail curling round the right side of the hoard, with a spade tip
  const tail=group(toy,0,0,0);
  taper(tail,skin,TAIL,TAIL_R[0],TAIL_R[1],72,16);
  const spade=plate(tail,flame,p=>{
    p.moveTo(0,.62);p.quadraticCurveTo(.52,.14,.34,-.14);p.quadraticCurveTo(.12,-.22,0,0);
    p.quadraticCurveTo(-.12,-.22,-.34,-.14);p.quadraticCurveTo(-.52,.14,0,.62);
  },.09);
  spade.position.set(3.29,.13,1.08);spade.rotation.set(Math.PI/2,0,.38);

  const pearl=oval(toy,gold,.04,.805,.38,.146,.146,.146);
  const smoke=new T.MeshStandardMaterial({color:0xe8ddf5,roughness:1,transparent:true,opacity:.55,depthWrite:false});
  const puffs=Array.from({length:8},()=>{const p=oval(jaw,smoke,0,0,0,.05,.05,.05);p.castShadow=false;p.raycast=()=>{};return p});
  return (time,hit,aim,calm,color)=>{
    const t=calm?0:time, blink=calm?0:Math.pow(Math.max(0,Math.cos(t*1.5)),96);
    const jolt=hit<0||calm?0:Math.sin(hit*19)*Math.exp(-hit*3.25);
    for(let i=0;i<2;i++){
      const s=i?1:-1;
      eyes[i].scale.y=1-.9*blink;
      pupils[i].position.x=-s*.04+aim*.045;
      brows[i].position.y=2.93+.17*Math.abs(jolt);
      wings[i].rotation.y=s*(.28+.16*Math.sin(t*2.2)+jolt*.6);
      frills[i].rotation.z=s*(.06*Math.sin(t*2.9)+jolt*.4);
    }
    tail.rotation.y=.025*Math.sin(t*1.6);
    gem.color.set(color);gem.emissive.set(color);
    gem.emissiveIntensity=.55+.3*Math.sin(t*2.6);
    pearl.visible=hit<0||hit>.75;
    // a lazy wisp from each nostril, a big snort on a bite
    puffs.forEach((p,i)=>{
      const s=i%2?1:-1, big=hit>=0&&hit<1.2;
      const u=calm?-1:big?(hit-.2-(i>>1)*.09)/.75:((t*.33+(i>>1)*.11)%1.7);
      p.visible=u>0&&u<1&&(big||i<4);
      if(!p.visible)return;
      p.position.set(s*(.43+u*(big?.7:.2)),2.22+u*(big?1.5:.8),2.24+u*(big?.6:.1));
      p.scale.setScalar((big?.23:.085)*Math.sin(pi*u)+.02);
    });
  };
}

/** Glimm's table: coins, crystal clusters and cut gems around the toy. Everything rests on the mat. */
export function hoard(scene,{plastic,mesh}){
  const coin=plastic(0xf5b52e,.26,.75), coinDark=plastic(0xc98a16,.34,.7), rock=plastic(0x4a3d5e,.85);
  const stones=[0xe0374a,0x22c7a9,0x3f7dff,0xb45cff].map(c=>{
    const m=new T.MeshStandardMaterial({color:c,roughness:.08,metalness:.35,flatShading:true});
    m.emissive.set(c).multiplyScalar(.16);
    return m;
  });
  const glint=plastic(0xffffff,.1);glint.emissive.set(0x8a8a8a);
  const disc=new T.CylinderGeometry(.21,.21,.052,28), rim=new T.TorusGeometry(.15,.014,6,28);
  const shaft=new T.CylinderGeometry(.82,1,1,6,1), tip=new T.ConeGeometry(.82,1,6,1);
  // a brilliant cut: flat table on top, a ring of crown facets, a pointed pavilion
  const cut=new T.LatheGeometry([[0,-.66],[.55,-.3],[1,0],[1,.07],[.8,.25],[.56,.36],[0,.36]].map(p=>new T.Vector2(...p)),8,Math.PI/8);
  const boulder=new T.DodecahedronGeometry(1,0), spark=new T.OctahedronGeometry(1,0);
  let n=11;
  const rand=()=>(n=(n*16807)%2147483647)/2147483647;
  /** drops an object until its lowest point touches the mat */
  const ground=(o,sink=0)=>{
    o.updateMatrixWorld(true);
    o.position.y-=new T.Box3().setFromObject(o,true).min.y+sink;
  };

  // what is already taken, so nothing sits inside something else
  const taken=[];
  const tail=new T.CatmullRomCurve3(TAIL.map(p=>new T.Vector3(...p)));
  for(let i=0;i<=80;i++){
    const p=tail.getPointAt(i/80);
    // the tail swings a little, so leave room on both sides of it
    taken.push([p.x,p.z,TAIL_R[0]+(TAIL_R[1]-TAIL_R[0])*i/80+.14]);
  }
  // the flat spade at its end, from its lobes to its point
  taken.push([3.37,.9,.58],[3.24,1.22,.64],[3.1,1.58,.52]);
  for(const s of [-1,1])taken.push([s*2.3,-.6,.42],[s*2.46,-.1,.36],[s*2.45,.35,.36],[s*2.3,.95,.34],[s*2.38,1.6,.38]);
  const free=(x,z,r)=>Math.abs(x)-r>2.2&&Math.hypot(x,z)+r<4.02&&taken.every(([a,b,c])=>Math.hypot(x-a,z-b)>r+c);
  /** a free spot near the wanted one */
  const spot=(x,z,r)=>{
    for(let i=0;i<400;i++){
      const d=i*.004, a=i*2.4;
      const px=x+Math.cos(a)*d, pz=z+Math.sin(a)*d;
      if(free(px,pz,r)){taken.push([px,pz,r]);return [px,pz]}
    }
    return null;
  };

  const cluster=(x,z,mat,size)=>{
    const at=spot(x,z,.34*size);
    if(!at)return;
    const g=new T.Group();g.position.set(at[0],0,at[1]);g.rotation.y=rand()*6;g.scale.setScalar(size);scene.add(g);
    const base=mesh(g,boulder,rock,0,.05,0);base.scale.set(.25,.1,.22);
    const lower=mesh(g,boulder,rock,.15,.03,-.1);lower.scale.set(.12,.07,.11);
    // one tall crystal in the middle, shorter ones leaning away from it
    for(let i=0;i<6;i++){
      const a=i*1.26+rand()*.4, out=i?.1+rand()*.06:0;
      const h=i?.19+rand()*.17:.52, r=i?.055+rand()*.025:.105;
      const c=new T.Group();g.add(c);
      c.position.set(Math.cos(a)*out,.07,Math.sin(a)*out);
      c.rotation.set(Math.sin(a)*(i?.62:.05),rand()*3,-Math.cos(a)*(i?.62:.05));
      const body=mesh(c,shaft,mat,0,h/2,0);body.scale.set(r,h,r);
      const point=mesh(c,tip,mat,0,h+r*.75,0);point.scale.set(r,r*1.5,r);
      const edge=mesh(c,shaft,glint,r*.66,h*.55,r*.38);edge.scale.set(r*.07,h*.7,r*.07);edge.castShadow=false;
    }
    const star=mesh(g,spark,glint,.06,.72,.06);star.scale.set(.012,.075,.012);star.castShadow=false;
    const bar=mesh(g,spark,glint,.06,.72,.06);bar.scale.set(.06,.012,.012);bar.castShadow=false;
    ground(g,.004);
  };
  const jewel=(x,z,mat,r,lie)=>{
    const at=spot(x,z,r*1.05);
    if(!at)return;
    const g=new T.Group();g.position.set(at[0],0,at[1]);g.rotation.y=rand()*6;scene.add(g);
    const stone=mesh(g,cut,mat);stone.scale.setScalar(r);
    // either leaning on a lower facet, or turned over onto its flat table
    stone.rotation.z=lie?-Math.atan(.66/.92):Math.PI;
    ground(g);
  };
  const piece=(x,y,z)=>{
    const c=mesh(scene,disc,coin,x,y,z);c.rotation.y=rand()*6;
    const r=mesh(c,rim,coinDark,0,.028,0);r.rotation.x=Math.PI/2;
  };

  for(const [x,z,m,size] of [[-3.45,-1.2,3,1.15],[-3.3,1.5,1,.95],[-2.95,-2.25,2,.8],[3.0,-1.5,2,1],[3.0,-.35,0,.9]])cluster(x,z,stones[m],size);
  for(const [x,z,h] of [[-3.1,-.5,7],[-2.9,-1.45,4],[-3.55,.25,3],[3.05,.35,6],[2.98,.95,3],[-2.9,2.0,4],[2.95,2.45,2]]){
    const at=spot(x,z,.23);
    if(at)for(let i=0;i<h;i++)piece(at[0]+(rand()-.5)*.06,.026+i*.052,at[1]+(rand()-.5)*.06);
  }
  for(let i=0;i<14;i++){
    const side=i%2?1:-1;
    jewel(side*(2.85+rand()*.85),-1.9+rand()*4.3,stones[(i*3)%4],.12+rand()*.07,i%3!==0);
  }
  for(let i=0;i<60;i++){
    const side=i%2?1:-1;
    const at=spot(side*(2.85+rand()*.95),-2.1+rand()*4.7,.215);
    if(!at)continue;
    piece(at[0],.026,at[1]);
    // every third one carries a second coin, lying flat on it
    if(i%3===0)piece(at[0]+(rand()-.5)*.14,.078,at[1]+(rand()-.5)*.14);
  }
}
