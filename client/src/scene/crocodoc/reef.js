import * as T from 'three';

// Both characters share the toy's hinge, tooth sockets and collision timing.
export function reefHead({toy,jaw,plastic,mould,mesh,oval,wheel,egg,blend,footprint,white},kora){
  const skin=plastic(kora?0xff816f:0x154590,.34);
  const mid=plastic(kora?0xc22852:0x007fa0);
  const light=plastic(kora?0xffb49c:0x38e2ce);
  const trim=plastic(kora?0xffdaae:0x83efda);
  const brass=plastic(0xf6af44,.26,.38);
  const ink=plastic(0x0b1431,.22);
  const blush=plastic(kora?0xff4961:0x12adc4);
  const glow=plastic(0xffdb70,.26);
  glow.emissive.set(0xff960c);
  const group=(parent,x,y,z)=>{
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  };
  const tube=(p,m,r,points)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),24,r,9,false),m);
  mould(jaw,skin,(x,y,z)=>{
    x=Math.abs(x);
    const bottom=1.008-.46*Math.exp(-((z+1.23)**2)/.29);
    const lip=-blend(-footprint(x,z),-Math.max(bottom-y,y-1.48),.195);
    const dome=egg(x/(kora?2.02:1.955),(y-1.53)/(kora?1.18:1.51),(z-.11)/2.07);
    let d=blend(lip,Math.max(dome,1.055-y),.174);
    d=blend(d,egg((x-1.29)/.68,(y-1.44)/.58,(z-.96)/.77)*.6,.15);
    d=blend(d,egg((x-1.38)/.56,(y-1.21)/.645,(z+1.04)/.732)*.54,.12);
    return -blend(-d,z+2.041,.076);
  },96);
  oval(toy,skin,0,.53,-2.14,1.42,.51,1.34);
  const pupils=[],fins=[],eyes=[];
  for(const s of [-1,1]){
    wheel(toy,mid,s*1.82,.84,-1.23,.355,.38);
    wheel(toy,trim,s*2.016,.84,-1.23,.236,.05);
    wheel(toy,brass,s*2.055,.84,-1.23,.106,.043);
    const eye=group(jaw,s*(kora?1.01:.853),kora?1.94:2.026,kora?1.61:1.73);
    eye.rotation.y=s*.28;eye.rotation.x=.08;eyes.push(eye);
    const r=kora?.37:.47;
    oval(eye,mid,0,0,-.045,r+.082,r+.1,.31);
    oval(eye,kora?trim:white,0,0,.025,r,r+.027,.32);
    const gaze=group(eye,-s*.045,0,.24);pupils.push(gaze);
    oval(gaze,kora?ink:light,0,0,0,r*.76,r*.81,.116);
    oval(gaze,ink,0,0,.046,r*.635,r*.725,.115);
    oval(gaze,white,-.082,.107,.158,.068,.081,.033);
    oval(gaze,white,.069,-.067,.159,.028,.027,.02);
    const cheek=group(jaw,s*1.395,1.54,1.727);
    cheek.rotation.y=s*.55;
    oval(cheek,blush,0,0,0,.284,.148,.073);
    for(let i=0;i<3;i++)oval(cheek,trim,(i-1)*.119,i===1?.037:-.018,.071,.032,.031,.023);
    for(let i=0;i<3;i++){
      oval(jaw,light,s*(1.71+.1*i),1.81+i*.13,.95-i*.35,.105-i*.012,.094-i*.012,.105-i*.012);
    }
    const fin=group(jaw,s*1.68,1.73,.11);fins.push(fin);
    if(kora){
      for(let i=-1;i<=1;i++){
        const sprig=group(fin,0,0,0);
        sprig.rotation.z=s*(.12+i*.72);
        oval(sprig,mid,s*.61,0,0,.78,.144,.152);
        for(let k=0;k<4;k++)for(const side of [-1,1]){
          const leaf=oval(sprig,k===3?light:blush,s*(.52+k*.217),side*.129,.045,.112,.233-k*.019,.111);
          leaf.rotation.z=-s*side*.68;
        }
        oval(sprig,light,s*1.301,0,.02,.165,.135,.144);
        oval(sprig,trim,s*.89,0,.15,.41,.035,.035);
      }
    }else{
      for(let i=0;i<3;i++){
        const feather=oval(fin,i===1?mid:light,s*.57,.12-i*.266,-.15,.88-i*.12,.262,.275);
        feather.rotation.z=s*(.44-i*.36);feather.rotation.y=s*.42;
      }
    }
    for(let i=0;i<3;i++){
      const flipper=oval(toy,i===1?light:mid,s*(2.03+i*.105),.232,-.14-i*.32,.55,.189,.232);
      flipper.rotation.y=s*(.04+i*.28);
    }
    oval(jaw,mid,s*.175,1.59,2.284,.049,.069,.035).rotation.z=s*.32;
  }
  const lamp=group(jaw,0,2.84,.22);
  if(!kora){
    tube(lamp,mid,.075,[[0,0,0],[.018,.58,.32],[.16,.94,1.06],[.32,.819,1.85],[.38,.49,2.21]]);
    oval(lamp,brass,.38,.48,2.21,.17,.13,.166);
    oval(lamp,glow,.38,.243,2.21,.279,.287,.279);
    oval(lamp,white,.277,.311,2.459,.056,.073,.028);
    for(const s of [-1,1])for(let i=0;i<3;i++){
      oval(jaw,light,s*(.32+.21*i),2.72-.075*i,1.27-i*.075,.085,.064,.091);
    }
  }else{
    for(let i=-1;i<=1;i++)oval(jaw,i?blush:mid,i*.23,2.67,.24,.14,i?.22:.35,.53).rotation.z=-i*.39;
  }
  const pearl=oval(toy,white,.04,.805,.38,.146,.146,.146);
  const bubbles=Array.from({length:5},()=>oval(toy,light,0,0,0,.05,.05,.05));
  for(const bubble of bubbles)bubble.raycast=()=>{};
  return (time,hit,aim,calm,color)=>{
    const t=calm?0:time,blink=calm?0:Math.pow(Math.max(0,Math.cos(t*1.74)),96);
    const jolt=hit<0||calm?0:Math.sin(hit*19)*Math.exp(-hit*3.25);
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      eyes[i].scale.y=1-.89*blink;
      pupils[i].position.x=-sign*.044+aim*.049;
      pupils[i].position.y=-.037+.026*Math.sin(t*1.8);
      fins[i].rotation.z=sign*(Math.sin(t*2.91)*.08+jolt*.46);
    }
    lamp.rotation.x=.047*Math.sin(t*2.4)+.43*jolt;
    glow.color.set(color);glow.emissive.set(color);
    glow.emissiveIntensity=hit>=0&&hit<.24?.06:1.16+.39*Math.sin(t*2.61);
    pearl.visible=hit<0||hit>.75;
    bubbles.forEach((b,i)=>{
      const u=(hit-.23-i*.058)/.65;
      b.visible=!calm&&u>0&&u<1;
      if(b.visible){
        b.position.set(1.72+.23*Math.sin(6*u+i),1.18+u*2.3,.97+.08*i);
        b.scale.setScalar((.06+.033*(i%3))*Math.sin(Math.PI*u));
      }
    });
  };
}
