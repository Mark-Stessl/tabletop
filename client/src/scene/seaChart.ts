import * as T from 'three';
import { ACTION_INFO, actionAt, boardColors, type BoardSize, type Color } from '@tabletop/shared';
import { BUOY_ICONS } from './buoyArt';
import { seaLayout, harborPoint, viewAzimuth } from './layout';
import { HEX_PRINT_R } from './hex';
import { PRINT_SIZE } from './textures';

const ink = '#07354b', cream = '#fff2ca', brass = '#efad48';
const paint = {red:'#f73735',blue:'#2071ff',orange:'#ff8121',green:'#26c66a',yellow:'#ffda25',purple:'#b65aff'};
const tau=Math.PI*2;

/** Bake the miniature archipelago once, so the water and ornament cost one draw. */
export function seaChart(board:BoardSize,actions=false){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d')!;
  const scale=2048/(board===6?HEX_PRINT_R*2:PRINT_SIZE);
  c.translate(1024,1024);c.scale(scale,scale);
  const circle=(x:number,y:number,r:number,f:string,edge='',w=.02)=>{
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=f;c.fill();
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  };
  function poly(f:string,...v:number[]){
    c.beginPath();for(let i=0;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
    c.closePath();c.fillStyle=f;c.fill();
  }
  function frame(r:number,f:string){
    if(board===4){c.fillStyle=f;c.fillRect(-r,-r,r*2,r*2)}
    else poly(f,...Array.from({length:6},(_,i)=>[Math.cos(i*tau/6)*r,Math.sin(i*tau/6)*r]).flat());
  }
  const edge=board===6?HEX_PRINT_R:PRINT_SIZE/2;
  frame(edge+.02,ink);frame(edge-.08,brass);frame(edge-.12,ink);// Clip every layer, including the painted islands, to the inside of the brass rail.
  c.save();
  c.beginPath();
  const inset=edge-.24;
  if(board===6){
    for(let i=0;i<6;i++)c.lineTo(inset*Math.cos(i*tau/6),inset*Math.sin(i*tau/6));
    c.closePath();
  }else c.rect(-inset,-inset,2*inset,2*inset);
  c.clip();
  const {radius,port,shore,dock,spacing}=seaLayout(board);
  const water=c.createRadialGradient(0,0,.1,0,0,radius+2.1);
  ['#134563','#126684','#118c9e','#13afad','#71d8be'].forEach((v,i)=>water.addColorStop(i/4,v));
  c.fillStyle=water;c.fillRect(-edge,-edge,edge*2,edge*2);
  let seed=812;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<1300;i++){
    const x=(rand()-.5)*14,y=(rand()-.5)*14;
    if(Math.hypot(x,y)>radius+1.32)continue;
    c.fillStyle=i%2?'#ddfff638':'#00527736';c.beginPath();
    c.ellipse(x,y,.026+rand()*.12,.008+rand()*.01,0,0,tau);c.fill();
  }
  function palm(x:number,y:number){
    c.save();c.translate(x,y);
    circle(.05,.07,.29,'#31543570');
    for(let i=0;i<8;i++){
      c.rotate(.7854);
      poly('#167154',0,0,-.085,-.17,0,-.37,.1,-.17);
      poly('#92cf47',0,0,-.085,-.17,0,-.37);
    }
    circle(0,0,.056,brass);c.restore();
  }
  circle(0,0,radius+.39,'#0b445c',cream,.03);
  circle(0,0,radius+.32,'#12617a',brass);
  circle(0,0,radius-.34,'#06476566',cream,.03);
  circle(0,0,radius-.41,'transparent',brass);
  for(const color of boardColors(board)){
    const hue=paint[color];
    const a=Math.PI/2-viewAzimuth(color,board);
    c.save();c.rotate(a+Math.PI/board);c.translate(port,0);
    if(board===4){
      // Original scalloped beaches on the square chart.
      for(const [r,f] of [[1.03,'#8de6da'],[.97,cream],[.91,'#de944d'],[.84,'#ffcb71']] as const){
        circle(0,0,r,f);
        for(let j=0;j<12;j++)circle(.72*r*Math.cos(j*tau/12),.72*r*Math.sin(j*tau/12),r*.33,f);
      }
      palm(-.7,.52);palm(-.47,.84);palm(.14,-.86);
    }else{
      // Broader beaches along the coast, tapering into each corner.
      for(const [inset,f] of [[0,'#83decd'],[.04,cream],[.097,'#de944d'],[.14,'#ffce78']] as const){
        c.beginPath();
        for(let j=0;j<144;j++){
          const t=j*tau/144;
          const wave=.966+.021*Math.sin(7*t+a)+.013*Math.cos(11*t-a);
          const x=(shore-inset)*Math.cos(t)*wave;
          const y=(1.16-inset)*Math.sin(t)*wave;
          c.lineTo(x-.12*y*y,y);
        }
        c.closePath();c.fillStyle=f;c.fill();
      }
      for(const [x,y,k] of [[-.19,.94,.79],[-.47,.88,.53],[-.06,-.96,.82]]){
        c.save();c.translate(x,y);c.scale(k,k);palm(0,0);c.restore();
      }
    }
    c.restore();
    for(let i=0;i<4;i++){
      const [x,y]=harborPoint(color,-1,i,board);
      circle(x,y,.31,ink);circle(x,y,.275,hue,cream,.035);circle(x,y,.185,'#00000030');
    }
    c.save();c.rotate(a-tau/(board*10));
    for(let j=0;j<4;j++){
      const r=radius-dock-j*spacing;
      c.fillStyle='#653a21';c.fillRect(r-.30,-.32,.60,.64);
      for(let p=0;p<4;p++){c.fillStyle=p%2?'#c88044':'#e29650';c.fillRect(r-.28+p*.145,-.29,.125,.58)}
      circle(r,0,.273,ink);circle(r,0,.232,hue,cream,.03);
      circle(r,0,.088,'transparent',cream,.025);
    }
    c.restore();
    for(let i=0;i<10;i++){
      const [x,y]=harborPoint(color,i,0,board);
      c.save();c.translate(x,y);c.rotate(a+i*tau/(board*10));
      const r=board===6?.249:.292;
      circle(0,0,r,ink);
      circle(0,0,r-.036,i?cream:hue,i?'#c99850':cream,.026);
      if(!i)poly(cream,...Array.from({length:10},(_,j)=>[Math.sin(j*tau/10)*(j%2?.07:.165),Math.cos(j*tau/10)*(j%2?.07:.165)]).flat());
      else if(board===6 && i===4){
        circle(0,0,.187,'#006c81');
        c.rotate(-Math.PI/2); // Shield tip points radially outward along local +x.
        poly(cream,-.118,-.104,0,-.135,.118,-.104,.097,.043,0,.143,-.097,.043);
      }
      else if(i%3===1)poly(ink,-.113,-.083,0,-.022,.113,-.083,0,.113);
      else circle(0,0,.044,'#c89956');
      // a buoy field: its colour and icon over the plain harbour stone, readable from outside
      const action=actions?actionAt(boardColors(board).indexOf(color)*10+i):null;
      if(action){
        const big=r*1.08;
        circle(0,0,big,ink);circle(0,0,big-.03,ACTION_INFO[action].color,'#ffffff',.032);
        c.rotate(-Math.PI/2);
        const k=big*1.34/24;c.scale(k,k);c.translate(-12,-12);
        c.strokeStyle='#ffffff';c.lineWidth=2.4;c.lineCap=c.lineJoin='round';
        c.stroke(new Path2D(BUOY_ICONS[action]));
      }
      c.restore();
    }
    c.save();c.rotate(a+Math.PI/board-.12);c.translate(radius-.39-1.08,0);
    for(let j=0;j<3;j++){
      const x=j*.35-.36,y=j===1?.26:-.12;
      circle(x,y,.39,'#60d6c6');circle(x,y,.33,cream);circle(x,y,.29,'#e8ae54');palm(x,y);
    }
    c.restore();
  }
  // Flat enamel lighthouse: the rolling die can cross the centre.
  circle(0,0,1.1,ink,brass,.05);circle(0,0,.98,'#15506d',cream,.022);
  for(let i=0;i<48;i++){c.rotate(tau/48);c.fillStyle=cream;c.fillRect(-.013,.84,.026,i%6?.055:.115)}
  poly('#ffe384',-.2,-.48,-.77,-.27,-.8,.04,-.2,-.28);
  poly('#ffe384',.2,-.48,.77,-.27,.8,.04,.2,-.28);
  poly(cream,-.32,.56,-.17,-.27,.17,-.27,.32,.56);
  poly('#ed4730',-.27,.3,.22,.02,.18,-.21,-.23,.06);
  c.fillStyle=brass;c.fillRect(-.16,-.51,.32,.24);
  poly('#f55237',-.31,-.51,0,-.75,.31,-.51);
  c.fillStyle=ink;c.fillRect(-.25,-.31,.5,.07);c.fillRect(-.08,.32,.16,.24);
  for(let j=-2;j<=2;j++)circle(j*.21,.64-Math.abs(j)*.04,.138,'#35bbc4');
  c.restore();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const bump=new T.CanvasTexture(canvas);return {map,bump};
}

// A shared vertex-coloured mesh per fleet; one draw call per selectable vessel.
const fleet=new Map<Color,T.BufferGeometry>();
export function cutter(color:Color){
  const cached=fleet.get(color);if(cached)return cached;
  const pos:number[]=[],rgb:number[]=[];
  type V=[number,number,number];
  function face(f:string,...points:V[]){
    const tint=new T.Color(f);
    for(let i=2;i<points.length;i++){
      const p=points[0],q=points[i-1],r=points[i];
      for(const v of [p,q,r,r,q,p]){pos.push(...v);rgb.push(tint.r,tint.g,tint.b)}
    }
  }
  const hue=paint[color];
  // Three chines and a raised gunwale give the hull a readable silhouette at table scale.
  const profile=[[-.206,-.103],[-.045,-.146],[.106,-.118],[.244,0],[.106,.118],[-.045,.146],[-.206,.103]];
  const hull=(k:number,h:number):V[]=>profile.map(([x,z])=>[x*k,h+Math.max(0,x)*.13,z*k]);
  const levels=[hull(.68,0),hull(.93,.083),hull(.97,.112),hull(1,.164),hull(1,.19)];
  for(let n=0;n<4;n++){
    const a=levels[n],b=levels[n+1];
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length;
      face(['#542a1b',cream,hue,'#d39035'][n],a[j],a[k],b[k],b[j]);
    }
  }
  face('#b3632d',...levels[4]);face(ink,...levels[0]);
  for(let j=0;j<7;j++){
    const p=(a:number,y:number):V=>[-.032+.014*Math.cos(a*tau/7),y,.014*Math.sin(a*tau/7)];
    face('#693723',p(j,.17),p(j+1,.17),p(j+1,.73),p(j,.73));
  }
  // Billowed canvas, stitched cream stripe and swallowtail pennant.
  for(const side of [-1,1]){
    const sail=(u:number,v:number):V=>[
      -.032+side*(.015+u*(1-v)*(side===1?.222:.166)),
      .251+v*(side===1?.34:.401)+.023*u,
      Math.sin(u*Math.PI)*.084*(1-v)+.034*Math.sin(v*Math.PI)
    ];
    for(let j=0;j<5;j++)for(let row=0;row<8;row++){
      const u=j/5,v=row/8;
      face(row===1||side===1&&row===6?cream:hue,sail(u,v),sail(u+.2,v),sail(u+.2,v+.125),sail(u,v+.125));
    }
  }
  face(hue,[-.032,.755,0],[-.032,.664,0],[-.202,.68,.055]);
  face(hue,[-.032,.755,0],[-.15,.709,.038],[-.202,.76,.045]);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.rotateY(-.48);g.computeVertexNormals();fleet.set(color,g);return g;
}
