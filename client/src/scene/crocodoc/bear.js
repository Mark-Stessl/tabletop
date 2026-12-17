import * as T from 'three';

// All landmarks are in the closed jaw's coordinate system.
export function bearHead({toy,jaw,plastic,mould,mesh,oval,wheel,egg,blend,footprint,base,white,steel}){
  const coat=plastic(0xb65a28,.37), caramel=plastic(0xf5b86b,.41);
  const chocolate=plastic(0x48201a,.34), inner=plastic(0xe38655,.42);
  const nose=plastic(0x281a1c,.21), pupil=plastic(0x140e12,.23), iris=plastic(0x884323,.31);
  const pi=Math.PI;
  // Rounded crown and cheek pads blend into the moulded lip.
  mould(jaw,coat,(x,y,z)=>{
    x=Math.abs(x);
    const bottom=1.008-.46*Math.exp(-((z+1.23)**2)/.29);
    let d=-blend(-footprint(x,z),-Math.max(bottom-y,y-1.46),.202);
    const crown=egg(x/1.948,(y-1.536)/1.51,(z-.028)/1.93);
    d=blend(d,Math.max(crown,1.055-y),.174);
    d=blend(d,egg((x-1.21)/.65,(y-1.48)/.54,(z-.93)/.807)*.61,.14);
    d=blend(d,egg((x-1.348)/.509,(y-1.21)/.633,(z+1.04)/.732)*.54,.127);
    // Round the rear edge so it clears the mat in the overhead pose.
    return -blend(-d,z+2.041,.076);
  },112);
  function stroke(points,r){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    mesh(jaw,new T.TubeGeometry(curve,24,r,10),chocolate);
    for(const i of [0,points.length-1])oval(jaw,chocolate,...points[i],r,r,r);
  }
  for(const s of [-1,1]){
    const ear=new T.Group();
    jaw.add(ear);
    ear.position.set(s*1.445,2.716,.125);
    ear.rotation.y=s*.19;
    oval(ear,coat,0,0,0,.672,.676,.356);
    oval(ear,chocolate,0,0,.217,.493,.5,.161);
    oval(ear,inner,0,0,.253,.441,.445,.146);
    const eye=new T.Group();
    jaw.add(eye);
    eye.position.set(s*.842,2.185,1.502);
    eye.rotation.y=s*.356;
    eye.rotation.x=-.19;
    oval(eye,white,0,0,0,.406,.456,.194);
    oval(eye,iris,-s*.05,-.012,.133,.279,.351,.122);
    oval(eye,pupil,-s*.066,.005,.185,.224,.299,.105);
    oval(eye,white,-.118,.128,.277,.063,.071,.022);
    oval(eye,white,.026,-.112,.282,.024,.024,.014);
    oval(jaw,chocolate,s*.826,2.567,1.098,.298,.078,.115).rotation.set(0,s*.457,-s*.192);
    wheel(toy,base,s*1.68,.84,-1.23,.371,.329);
    wheel(toy,coat,s*1.856,.84,-1.23,.306,.057);
    wheel(toy,steel,s*1.895,.84,-1.23,.091,.022);
    for(const a of [0,pi/2])mesh(toy,new T.BoxGeometry(.012,.024,.114),pupil,s*1.908,.84,-1.23).rotation.x=a;
  }
  mould(jaw,caramel,(x,y,z)=>{
    const cheek=egg((Math.abs(x)-.322)/.672,(y-1.465)/.463,(z-1.951)/.566);
    return blend(cheek,egg(x/.645,(y-1.682)/.533,(z-1.845)/.507),.37);
  },98,1);
  // Broad triangular nose with rounded corners.
  const button=oval(jaw,nose,0,1.896,2.329,.469,.293,.255);
  button.geometry=button.geometry.clone();
  const pos=button.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);
    pos.setX(i,pos.getX(i)*(1+.368*y));
  }
  button.geometry.computeVertexNormals();
  stroke([[0,1.69,2.426],[0,1.56,2.471],[0,1.438,2.463]],.031);
  for(const s of [-1,1]){
    stroke([[0,1.438,2.463],[s*.166,1.331,2.491],[s*.316,1.337,2.497],[s*.44,1.414,2.508]],.027);
    for(const [x,y,z] of [[.556,1.585,2.471],[.67,1.498,2.434],[.546,1.465,2.487]])
      oval(jaw,base,s*x,y,z,.035,.035,.032);
  }
}
