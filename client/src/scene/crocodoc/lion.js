import * as T from 'three';

// Coordinates match the shared tooth tray, with the upper jaw at rest.
export function lionHead({toy,jaw,plastic,mould,mesh,oval,wheel,egg,blend,footprint,base,white}){
  const sun=plastic(0xffbd25,.33), honey=plastic(0xffcc48,.32);
  const mane=plastic(0x783022,.35), cocoa=plastic(0x501e18,.26);
  const gold=plastic(0xe8951a), blue=plastic(0x29bada), ink=plastic(0x111623,.22);
  const pi=Math.PI;
  mould(jaw,sun,(x,y,z)=>{
    x=Math.abs(x);
    const bottom=1.006-.38*Math.exp(-((z+1.23)**2)/.36);
    let d=-blend(-footprint(x,z),-Math.max(bottom-y,y-1.42),.22);
    d=blend(d,Math.max(egg(x/1.82,(y-1.5)/1.32,(z+.17)/1.77),1.04-y),.19);
    d=blend(d,egg((x-1.21)/.62,(y-1.47)/.522,(z-.64)/.85)*.61,.14);
    d=blend(d,egg((x-1.03)/.552,(y-2.128)/.522,(z-.812)/.525)*.51,.155);
    return -blend(-d,z+1.93,.11);
  },112);
  // One continuous fluted collar. The tips sweep back and alternate in height.
  const verts=[],indices=[],steps=224,rings=36;
  for(let i=0;i<=steps;i++){
    const u=i/steps, a=(u-.5)*3.68, edge=Math.sin(pi*u)**.36;
    for(let k=0;k<=rings;k++){
      const b=k*2*pi/rings;
      const phase=2*pi*16*u+.91*Math.sin(b)+.37*Math.cos(2*b);
      const tuft=(.5+.5*Math.cos(phase))**2;
      const depth=.453+.218*tuft+.043*Math.sin(phase*2);
      const r=edge*(.86+.14*Math.cos(a));
      const x=Math.sin(a)*(1.703+r*depth*Math.cos(b));
      const y=1.312+Math.cos(a)*(1.432+r*depth*Math.cos(b));
      const z=-.925+.27*Math.cos(a)+edge*(.59*Math.sin(b)-.114*tuft);
      verts.push(x,y,z);
      if(i<steps&&k<rings){
        const p=i*(rings+1)+k,q=p+rings+1;
        indices.push(p,p+1,q,q,p+1,q+1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  mane.side=T.DoubleSide;
  mesh(jaw,geo,mane);
  oval(jaw,mane,0,1.628,-1.315,1.659,1.124,.642);
  // Paired muzzle lobes with recessed whisker lines cut into the front.
  mould(jaw,honey,(x,y,z)=>{
    x=Math.abs(x);
    const v=y-1.224;
    let d=blend(egg((x-.664)/.938,v/.913,(z-1.742)/.849),
      egg(x/.569,(y-1.721)/.598,(z-1.404)/.79),.175);
    d=-blend(-d,y-1.004,.095);
    if(z>2.05&&x>.153&&x<1.46){
      const t=(x-.153)/1.307;
      const ly=1.287+.17*t+.056*Math.sin(pi*t);
      const stripe=Math.min(Math.abs(y-ly),Math.abs(y-ly-.212),Math.abs(y-ly-.413));
      d+=Math.max(0,1-stripe/.044)*.044*Math.sin(pi*t);
    }
    return d;
  },126,1);
  const button=oval(jaw,cocoa,0,2.021,2.174,.554,.417,.37);
  button.geometry=button.geometry.clone();
  const pos=button.geometry.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)*(1+.52*pos.getY(i)));
  button.geometry.computeVertexNormals();
  for(const s of [-1,1]){
    const ear=new T.Group();
    jaw.add(ear);
    ear.position.set(s*1.684,2.129,.018);
    ear.rotation.y=s*.498;
    oval(ear,sun,0,0,0,.365,.391,.185);
    oval(ear,gold,0,0,.111,.244,.25,.097);
    const eye=new T.Group();
    jaw.add(eye);
    eye.position.set(s*1.147,2.182,1.264);
    eye.rotation.order='YXZ';
    eye.rotation.y=s*.535;
    eye.rotation.x=-.19;
    oval(eye,white,0,0,0,.366,.319,.121);
    oval(eye,blue,-s*.014,0,.089,.235,.259,.075);
    oval(eye,ink,-s*.023,.025,.129,.185,.217,.063);
    oval(eye,white,-.074,.095,.189,.05,.052,.016);
    oval(eye,white,.051,-.079,.185,.021,.022,.012);
    oval(eye,sun,0,.26,.086,.446,.113,.124).rotation.z=s*.252;
    oval(eye,sun,0,-.268,.012,.342,.066,.081).rotation.z=s*.133;
    oval(jaw,mane,s*1.712,1.188,-1.054,.348,.528,.457);
    wheel(toy,mane,s*1.817,.84,-1.23,.368,.396);
    wheel(toy,white,s*2.027,.84,-1.23,.183,.041);
  }
  // Low crouching body and two short, outboard paws on each side.
  mould(toy,base,(x,y,z)=>{
    x=Math.abs(x);
    let d=egg(x/1.56,(y-.698)/.91,(z+2.254)/1.47);
    d=blend(d,egg((x-1.224)/.657,(y-.581)/.739,(z+2.695)/.709),.18);
    return Math.max(.012-y,d);
  },84,-2.16);
  for(const s of [-1,1])for(const rear of [false,true]){
    const foot=new T.Group();toy.add(foot);
    // Keep the shoulder behind the moving mane and the white pivot cap.
    foot.position.set(s*(rear ? 1.736 : 2.132),0,rear ? -3.112 : -2.043);
    foot.rotation.y=s*(rear ? .954 : .678);
    oval(foot,base,-s*.183,.365,-.126,.471,.353,.408);
    oval(foot,sun,0,.251,.063,.454,.241,.453);
    for(let i=-1;i<=1;i++)
      oval(foot,sun,i*.259,.191,.398-.071*Math.abs(i),.176,.179,.198);
  }
}
