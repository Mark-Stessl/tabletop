/* the card fronts, drawn in code */
(()=>{
/* Stained-glass card fronts, style A (rosette). Figures are drawn in a window of radius 200 around 0,0. */
const TAU=Math.PI*2, LEAD='#160b10', INK='#2a130c';
const P={
 ruby:[['#d0303c','#5e0c1a'],['#e4483c','#80161f']], rose:[['#f08a8a','#a8343e']], wine:[['#9a2c46','#43101f']],
 sapphire:[['#3a7cc4','#102c5c'],['#2b8fac','#0c3a4c']], navy:[['#2c4a8e','#0d1638'],['#343f86','#12153a']],
 sky:[['#96d4f0','#35739f'],['#b0e4ee','#448aae']], teal:[['#3fbcb0','#0f5258'],['#52c4c0','#16626a']],
 emerald:[['#3cb27e','#0e4f3a'],['#5fbd52','#17582f']], moss:[['#8fae3e','#3a4e16'],['#7a9c38','#2e4214']],
 violet:[['#9a5ec4','#371a5c'],['#ae70bc','#4c1f62']], plum:[['#6c3a78','#27102f']],
 amber:[['#ffdc74','#c97c14'],['#ffc850','#ac5c0e']], orange:[['#ffa63e','#b0400c'],['#f78a2c','#96300c']],
 brown:[['#b5733f','#512a11'],['#985d34','#43210d']], umber:[['#7a4a2c','#2e170a'],['#6a3e26','#261308']],
 habit:[['#94714f','#43301f'],['#7f5c40','#382618']], leather:[['#a0603a','#4a2412']], wood:[['#d29a5c','#7a4a20'],['#c4884a','#6c3c18']],
 steel:[['#eef4f9','#7f8da0'],['#d6e0ea','#66748a']], mail:[['#aab8c6','#465466']], iron:[['#7c8694','#262e3a']],
 white:[['#fffef6','#c6ccd4'],['#f6f3e8','#bab8b0']], silver:[['#f4f6f8','#9aa4b4']], grey:[['#cfcbc4','#6e6a66']],
 skin:[['#ffe0bc','#eaa674']], tan:[['#f4c494','#c67e4e']], dark:[['#a86c48','#63361e']], pink:[['#ffc2b0','#e08070']],
 paper:[['#fff2c8','#efce8a'],['#ffeab4','#e6bf78']], gold:[['#fff4b4','#d28c1a'],['#ffe47c','#ba7218']],
 black:[['#44323c','#120a0e']], stone:[['#a8a0a0','#4c4650'],['#968e94','#3e3844']], fire:[['#fff39a','#f07a10'],['#ffd24a','#dc4a08']],
 water:[['#aee6ff','#2274c0']], cloud:[['#c4d4e8','#4a6086'],['#aec0da','#3c5074']]
};
let c, seed=1;
const rnd=()=>(seed=seed*16807%2147483647)/2147483647;

function pane(p,set,x,y,s,w){
 const [a,b]=set[Math.floor(rnd()*set.length)], ang=-2.25+rnd()*.7;
 const g=c.createLinearGradient(x+Math.cos(ang)*s,y+Math.sin(ang)*s,x-Math.cos(ang)*s,y-Math.sin(ang)*s);
 g.addColorStop(0,a); g.addColorStop(1,b); c.fillStyle=g; c.fill(p);
 if(s>14){
  c.save(); c.clip(p);
  const lx=x+(rnd()-.5)*s*.7, ly=y-rnd()*s*.5, r=c.createRadialGradient(lx,ly,0,lx,ly,s*.85);
  r.addColorStop(0,'#fff8da40'); r.addColorStop(1,'#fff8da00'); c.fillStyle=r; c.fillRect(x-s*2,y-s*2,s*4,s*4);
  if(s>26){c.lineWidth=1.4; c.strokeStyle='#ffffff18';
   for(let i=0;i<3;i++){const px=x+(rnd()-.5)*s*1.5, py=y+(rnd()-.5)*s*1.5; c.beginPath(); c.moveTo(px,py); c.quadraticCurveTo(px+s*.18,py-s*.13,px+s*.4,py-s*.36); c.stroke();}}
  c.restore();
 }
 if(w){c.lineJoin='round'; c.lineCap='round'; c.strokeStyle=LEAD; c.lineWidth=w; c.stroke(p);}
}
function G(d,set,w=5){
 const n=d.match(/-?\d+(\.\d+)?/g).map(Number); let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
 for(let i=0;i+1<n.length;i+=2){x0=Math.min(x0,n[i]);x1=Math.max(x1,n[i]);y0=Math.min(y0,n[i+1]);y1=Math.max(y1,n[i+1]);}
 pane(new Path2D(d),set,(x0+x1)/2,(y0+y1)/2,Math.max(x1-x0,y1-y0)/1.7+3,w);
}
function E(x,y,rx,ry,set,w=5,rot=0){const p=new Path2D(); p.ellipse(x,y,rx,ry,rot,0,TAU); pane(p,set,x,y,Math.max(rx,ry)*1.15,w);}
function O(x,y,r,set,w=5){E(x,y,r,r,set,w);}
function F(d,color){c.fillStyle=color; c.fill(new Path2D(d));}
function L(d,w=3.5,color=LEAD){c.lineCap='round'; c.lineJoin='round'; c.strokeStyle=color; c.lineWidth=w; c.stroke(new Path2D(d));}
function D(x,y,r,color){c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();}
function at(x,y,fn,rot=0,sx=1,sy=sx){c.save(); c.translate(x,y); c.rotate(rot); c.scale(sx,sy); fn(); c.restore();}
function mirror(fn){fn(1); c.save(); c.scale(-1,1); fn(-1); c.restore();}
function inside(d,fn){c.save(); c.clip(new Path2D(d)); fn(); c.restore();}
function shade(d,x0,y0,x1,y1,color='#3a0d0870'){inside(d,()=>{const g=c.createLinearGradient(x0,y0,x1,y1); g.addColorStop(0,color.slice(0,7)+'00'); g.addColorStop(1,color); c.fillStyle=g; c.fillRect(-260,-260,520,520);});}
function glow(x,y,r,color){const g=c.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00'); c.fillStyle=g; c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();}
/* draws a group on its own layer so that it throws one soft shadow as a whole */
function cast(fn,dx=6,dy=9,blur=9){const main=c,k=document.createElement('canvas');k.width=510;k.height=780;c=k.getContext('2d');c.setTransform(main.getTransform());try{fn();}finally{c=main;}
 c.save();c.setTransform(1,0,0,1,0,0);c.shadowColor='#0a0204a8';c.shadowBlur=blur;c.shadowOffsetX=dx;c.shadowOffsetY=dy;c.drawImage(k,0,0);c.restore();}
/* gold braid with a row of beads */
function trim(d,w=10){L(d,w+5); L(d,w,'#e9b23e'); L(d,w*.34,'#fff2b0'); c.setLineDash([0.1,w*1.5]); L(d,w*.55,'#8a2a14'); c.setLineDash([]);}
function jewel(x,y,r,set){O(x,y,r+4,P.gold,3.5); O(x,y,r,set,2.5); D(x-r*.32,y-r*.34,r*.3,'#ffffffe0');}
function star(x,y,r,set=P.gold,w=3,n=5,inner=.45){let d=''; for(let i=0;i<n*2;i++){const a=-Math.PI/2+i*Math.PI/n, q=i%2?r*inner:r; d+=(i?'L':'M')+(x+Math.cos(a)*q).toFixed(1)+' '+(y+Math.sin(a)*q).toFixed(1);} G(d+'Z',set,w);}
function spark(x,y,r,color='#fffbe0'){glow(x,y,r*1.3,'#fff2a060'); F(`M${x} ${y-r}Q${x+r*.12} ${y-r*.12} ${x+r} ${y}Q${x+r*.12} ${y+r*.12} ${x} ${y+r}Q${x-r*.12} ${y+r*.12} ${x-r} ${y}Q${x-r*.12} ${y-r*.12} ${x} ${y-r}Z`,color);}
function coin(x,y,r){O(x,y,r,P.gold,3.5); c.beginPath(); c.arc(x,y,r*.7,0,TAU); c.strokeStyle='#8a5410'; c.lineWidth=2; c.stroke();
 L(`M${x-r*.38} ${y+r*.28}L${x-r*.46} ${y-r*.26}L${x-r*.17} ${y}L${x} ${y-r*.38}L${x+r*.17} ${y}L${x+r*.46} ${y-r*.26}L${x+r*.38} ${y+r*.28}Z`,2,'#8a5410'); D(x-r*.34,y-r*.4,r*.13,'#fffbe0');}
function bell(x,y,s){at(x,y,()=>{G('M-22 16C-9 8 -17 -22 0 -22C17 -22 9 8 22 16Z',P.gold,4); L('M-14 9Q0 14 14 9',2,'#8a5410'); O(0,22,6,P.gold,3); O(0,-25,5,P.gold,3); D(-6,-8,3,'#fffbe0');},0,s);}

/* ---------- people ---------- */
function neck(skin=P.skin,w=22){const d=`M${-w} -8L${w} -8L${w+3} 46Q0 62 ${-w-3} 46Z`; G(d,skin,4); shade(d,0,42,0,0,'#5a1a1090');}
function head(o={}){
 const {y=-40,w=50,skin=P.skin,fem=false,ears=true}=o;
 if(ears)for(const s of [-1,1]){E(s*(w-1),y+6,10,15,skin,4); L(`M${s*(w+1)} ${y-1}Q${s*(w+6)} ${y+6} ${s*(w)} ${y+13}`,2.2,'#a05c3c');}
 const d=fem
  ?`M${-w} ${y-6}C${-w} ${y-74} ${w} ${y-74} ${w} ${y-6}C${w} ${y+28} 22 ${y+62} 0 ${y+62}C-22 ${y+62} ${-w} ${y+28} ${-w} ${y-6}Z`
  :`M${-w} ${y-10}C${-w} ${y-74} ${w} ${y-74} ${w} ${y-10}C${w} ${y+34} 30 ${y+63} 0 ${y+63}C-30 ${y+63} ${-w} ${y+34} ${-w} ${y-10}Z`;
 G(d,skin,5); shade(d,-4,y,w+6,y+10,'#8a2a1460'); inside(d,()=>glow(-w*.35,y-24,w*.75,'#fff6e050'));
}
function eyes(o={}){
 const {y=-40,gap=21,type='open',iris='#3c6a94',lash=false}=o;
 for(const s of [-1,1]){const x=s*gap, t=type==='wink'?(s>0?'happy':'open'):type;
  if(t==='happy'){L(`M${x-12} ${y+3}Q${x} ${y-11} ${x+12} ${y+3}`,4.5,INK);}
  else if(t==='closed'){L(`M${x-12} ${y-2}Q${x} ${y+8} ${x+12} ${y-2}`,4.5,INK);}
  else{const h=t==='sly'?6:10;
   const d=`M${x-13} ${y+1}Q${x} ${y-h} ${x+13} ${y}Q${x} ${y+9} ${x-13} ${y+1}Z`; F(d,'#fffaf0');
   inside(d,()=>{D(x+s*-1,y,7,iris); D(x+s*-1,y,3.6,'#140806'); D(x+s*-1-2.4,y-2.6,2.1,'#fff');});
   L(`M${x-14} ${y+1}Q${x} ${y-h-1} ${x+14} ${y}`,4,INK); L(`M${x-9} ${y+6}Q${x} ${y+10} ${x+9} ${y+6}`,1.6,'#a0583a');
  }
  L(`M${x-12} ${y-13}Q${x} ${y-18} ${x+12} ${y-12}`,1.6,'#b06a4850');
  if(lash){L(`M${x+s*12} ${y}Q${x+s*16} ${y-2} ${x+s*19} ${y-7}`,3,INK); L(`M${x+s*9} ${y-4}L${x+s*13} ${y-10}`,2.4,INK);}
 }
}
function brows(o={}){
 const {y=-58,gap=21,type='calm',color='#4a2410',w=7}=o;
 for(const s of [-1,1]){const x=s*gap; let a=y, b=y+1, m=y-7;
  if(type==='angry'){a=y+7; b=y-4; m=y-1;}
  if(type==='raised'){a=y-4; b=y-2; m=y-13;}
  if(type==='sly'&&s>0){a=y-7; b=y-6; m=y-15;}
  if(type==='kind'){a=y-4; b=y+3; m=y-8;}
  F(`M${x-s*13} ${a}Q${x} ${m} ${x+s*15} ${b}Q${x} ${m+w} ${x-s*12} ${a+w*.9}Z`,color);
 }
}
function nose(o={}){const {y=-14,s=1,color='#a4522f'}=o; L(`M${3*s} ${y-20}Q${12*s} ${y-4} ${8*s} ${y}Q${3*s} ${y+6} ${-6*s} ${y+1}`,3.2,color); D(4*s,y-3,2.6,'#fff0d880'); L(`M${-9*s} ${y-2}Q${-12*s} ${y+2} ${-8*s} ${y+4}`,2,color);}
function mouth(type='smile',y=3){
 if(type==='smile'){L(`M-17 ${y-3}Q0 ${y+11} 17 ${y-3}`,4,INK); L(`M-7 ${y+10}Q0 ${y+13} 7 ${y+10}`,2,'#a4522f'); L(`M-19 ${y-6}L-16 ${y-1}`,2,'#a4522f'); L(`M19 ${y-6}L16 ${y-1}`,2,'#a4522f');}
 else if(type==='grin'){const d=`M-21 ${y-6}Q0 ${y} 21 ${y-6}Q14 ${y+19} 0 ${y+19}Q-14 ${y+19} -21 ${y-6}Z`; F(d,'#5c101e'); inside(d,()=>{F(`M-24 ${y-10}L24 ${y-10}L20 ${y+1}Q0 ${y+5} -20 ${y+1}Z`,'#fffbef'); D(0,y+19,11,'#d8565c'); L(`M-8 ${y-4}L-8 ${y+2}M0 ${y-3}L0 ${y+3}M8 ${y-4}L8 ${y+2}`,1,'#c8bca8');}); L(d,3.5,INK);}
 else if(type==='smirk'){L(`M-15 ${y+2}Q2 ${y+8} 17 ${y-7}`,4,INK); L(`M18 ${y-11}Q22 ${y-7} 18 ${y-3}`,2,'#a4522f');}
 else if(type==='lips'){F(`M-15 ${y}Q-7 ${y-8} 0 ${y-3}Q7 ${y-8} 15 ${y}Q0 ${y+2} -15 ${y}Z`,'#b41f34'); F(`M-15 ${y}Q0 ${y+3} 15 ${y}Q8 ${y+12} 0 ${y+12}Q-8 ${y+12} -15 ${y}Z`,'#dc4450'); L(`M-16 ${y}Q0 ${y+4} 16 ${y}`,2.2,'#5c101e'); D(-4,y+6,2,'#ffb0b0');}
 else if(type==='o'){E(0,y+4,9,11,[['#6c1424','#3a0610']],3.5); D(0,y+10,5,'#d8565c');}
 else{L(`M-13 ${y+2}Q0 ${y+5} 13 ${y+1}`,4,INK);}
}
function cheeks(y=-18,x=31,a=.42){c.globalAlpha=a; glow(-x,y,15,'#e8303cff'); glow(x,y,15,'#e8303cff'); c.globalAlpha=1;}
function strands(list,color='#00000055',w=2.6){list.forEach(d=>L(d,w,color));}
/* a closed hand around something upright at x,y */
function fist(x,y,skin=P.skin,s=1,rot=0){at(x,y,()=>{
  G('M-20 -26C-4 -34 20 -28 23 -12L23 18C18 32 -10 34 -20 24Z',skin,4);
  for(let i=0;i<4;i++){const t=-24+i*13; G(`M-22 ${t+6}C-22 ${t-1} -4 ${t-2} 6 ${t}C13 ${t+2} 13 ${t+11} 6 ${t+12}C-4 ${t+14} -22 ${t+14} -22 ${t+6}Z`,skin,3); L(`M-16 ${t+3}L-6 ${t+3}`,1.5,'#fff2e070');}
  G('M10 -28C24 -34 34 -20 26 -8C20 0 6 -2 4 -10C2 -18 4 -25 10 -28Z',skin,3.5);
 },rot,s);}
/* an open hand, fingers up */
function palm(x,y,skin=P.skin,s=1,rot=0){at(x,y,()=>{
  [[-17,-24,-.28],[-6,-33,-.09],[7,-34,.09],[19,-27,.28]].forEach(([fx,fy,a])=>E(fx,fy,7,19,skin,3.5,a));
  G('M-25 -14C-22 -28 22 -28 26 -12C28 8 18 26 2 28C-16 28 -28 8 -25 -14Z',skin,4);
  E(-29,4,8,19,skin,3.5,-.85); L('M-14 -2Q0 6 16 -4M-8 10Q2 14 12 9',2,'#a4522f80');
 },rot,s);}

/* ---------- card ---------- */
function rr(x,y,w,h,r){const p=new Path2D(); p.roundRect(x,y,w,h,r); return p;}
function solid(p,f,w){c.fillStyle=f; c.fill(p); if(w){c.strokeStyle=LEAD; c.lineWidth=w; c.lineJoin='round'; c.stroke(p);}}
const FONT="'Sitka Text','Sitka','Palatino Linotype','Book Antiqua',Georgia,serif", NUM="'Palatino Linotype','Book Antiqua',Georgia,serif";
function lettering(text,x,y,size,max,fill='#fff0bd',stroke=9){c.font=`800 ${size}px ${/^[\d–-]+$/.test(text)?NUM:FONT}`; c.textAlign='center'; c.textBaseline='middle'; c.lineJoin='round'; c.strokeStyle=LEAD; c.lineWidth=stroke; c.strokeText(text,x,y,max); c.fillStyle=fill; c.fillText(text,x,y,max);}
const made=new Map();
/* price and bells: what this guest is worth right now, when it differs from the printed value */
function front18(n,price,bells){
 const printed=CARDS[n], action=n>=18, gold=price??printed.gold, time=bells??printed.bells, key=action?n:n+'-'+gold+'-'+time;
 if(made.has(key))return made.get(key);
 const d={...printed,gold,bells:time,text:n===4&&Number(gold)>=9?['Spitzenbonus','schon enthalten.']:printed.text};
 seed=7919+n*613;
 const C=document.createElement('canvas'); C.width=510; C.height=780; c=C.getContext('2d');
 const brass=c.createLinearGradient(0,0,510,780); ['#8a4b1f','#ffe08a','#a9611f','#fff3b4','#9a571d','#ffd779','#7a3f17'].forEach((v,i)=>brass.addColorStop(i/6,v));
 c.save(); c.clip(rr(0,0,510,780,33)); solid(rr(0,0,510,780,33),LEAD); solid(rr(9,9,492,762,27),brass,4); solid(rr(27,27,456,726,15),LEAD);
 /* diamond quarries */
 c.save(); c.clip(rr(57,57,396,666,4));
 for(let j=-1;j<16;j++)for(let i=-1;i<8;i++){const x=57+i*74+(j%2?37:0), y=57+j*48; pane(new Path2D(`M${x} ${y-48}L${x+37} ${y}L${x} ${y+48}L${x-37} ${y}Z`),P[d.bg],x,y,52,5);}
 c.restore();
 /* small border panes */
 const band=(x,y,w,h,i)=>pane(rr(x,y,w,h,2),i%2?P.amber:P.emerald,x+w/2,y+h/2,Math.max(w,h)/2,5);
 for(let i=0;i<8;i++){band(33+i*55.5,33,55.5,24,i); band(33+i*55.5,723,55.5,24,i+1);}
 for(let i=0;i<12;i++){band(33,57+i*55.5,24,55.5,i+1); band(453,57+i*55.5,24,55.5,i);}
 /* rose window */
 const cx=255, cy=280, circle=r=>{const p=new Path2D(); p.arc(cx,cy,r,0,TAU); return p;}, pt=(a,r)=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r];
 solid(circle(214),LEAD);
 for(let i=0;i<28;i++){const s=i/28*TAU,e=(i+1)/28*TAU,p=new Path2D(); p.arc(cx,cy,212,s,e); p.arc(cx,cy,199,e,s,true); p.closePath(); pane(p,i%2?P.amber:P[d.bg],...pt((s+e)/2,205),20,4);}
 for(let i=0;i<14;i++){const a=(i-.5)/14*TAU,m=i/14*TAU,b=(i+.5)/14*TAU,p=new Path2D(); p.moveTo(...pt(a,184)); p.quadraticCurveTo(...pt(a,196),...pt(m,199)); p.quadraticCurveTo(...pt(b,196),...pt(b,184)); p.closePath(); pane(p,i%2?P.ruby:P.emerald,...pt(m,191),20,4); solid((()=>{const q=new Path2D(); q.arc(...pt(b,196),4,0,TAU); return q;})(),brass,3);}
 solid(circle(188),brass,4); solid(circle(180),LEAD);
 c.save(); c.clip(circle(179));
 c.translate(cx,cy); c.scale(.9,.9);
 for(let i=0;i<18;i++){const s=i/18*TAU-.12,e=(i+1)/18*TAU-.12,p=new Path2D(); p.moveTo(0,-30); p.arc(0,-30,300,s,e); p.closePath(); pane(p,i%2?P[d.halo]:P[d.sky],Math.cos((s+e)/2)*130,-30+Math.sin((s+e)/2)*130,120,4);}
 {const hy=action?0:-46, hr=action?128:104; O(0,hy,hr,P[d.halo],5); c.beginPath(); c.arc(0,hy,hr-12,0,TAU); c.strokeStyle='#fff3c070'; c.lineWidth=3; c.stroke();}
 ART[n]();
 c.restore();
 c.strokeStyle=LEAD; c.lineWidth=5; c.stroke(circle(179)); c.strokeStyle='#fff3c055'; c.lineWidth=2; c.stroke(circle(183.5));
 /* name ribbon */
 const rib=new Path2D('M42 494C120 470 390 470 468 494L450 530L468 566C390 544 120 544 42 566L60 530Z');
 solid(rib,LEAD,10); pane(rib,P[d.ribbon],255,520,230,5);
 c.strokeStyle=brass; c.lineWidth=4; c.stroke(new Path2D('M56 501C132 481 378 481 454 501M56 556C132 537 378 537 454 556'));
 lettering(d.name,255,519,52,340);
 /* text */
 solid(rr(66,574,378,140,14),brass,6); pane(rr(74,582,362,124,8),P.paper,255,644,150,4);
 c.fillStyle='#34180c'; c.font=`700 31px ${FONT}`; c.textAlign='center'; c.textBaseline='middle';
 d.text.forEach((t,i)=>c.fillText(t,255,645+(i-(d.text.length-1)/2)*38,342));
 /* badges */
 if(!action){
  const badge=(x,set,value,icon)=>{solid(rr(x,48,132,80,40),brass,7); pane(rr(x+9,57,114,62,31),set,x+66,88,70,4); const small=String(value).length>2; lettering(value,x+43,91,small?38:52,66,'#fff8dc',9); at(x+96,88,icon);};
  badge(40,P.ruby,d.gold,()=>coin(0,0,23));
  badge(338,P.sapphire,d.bells,()=>bell(0,0,1.02));
 }else{
  for(const x of [86,424]){const p=new Path2D(); p.arc(x,88,44,0,TAU); solid(p,brass,6); O(x,88,34,P.emerald,5); at(x,89,()=>{G('M-19 9C-7 1 -13 -21 0 -21C13 -21 7 1 19 9Z',P.gold,4); O(0,16,5,P.gold,3);});}
 }
 const sun=c.createRadialGradient(150,150,20,255,390,540); sun.addColorStop(0,'#fff3c81a'); sun.addColorStop(.5,'#fff3c800'); sun.addColorStop(1,'#08020830'); c.fillStyle=sun; c.fillRect(33,33,444,714);
 c.restore(); made.set(key,C); return C;
}

/* Arms and hands. An arm is one piece from shoulder over elbow to wrist; a hand closes around what it holds. */
const mixP=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
function limb(S,E,W,r0,r1,r2,set){
 const [a,b]=set[0], A=mixP(E,S,.32), B=mixP(E,W,.32), pts=[];
 for(let i=0;i<=24;i++){const t=i/24; pts.push([mixP(S,A,t), r0+(r1-r0)*t]);}
 for(let i=1;i<=24;i++){const t=i/24; pts.push([mixP(mixP(A,E,t),mixP(E,B,t),t), r1]);}
 for(let i=1;i<=24;i++){const t=i/24; pts.push([mixP(B,W,t), r1+(r2-r1)*t]);}
 const disc=(p,r)=>{c.beginPath(); c.arc(p[0],p[1],r,0,TAU); c.fill();};
 c.fillStyle=LEAD; pts.forEach(([p,r])=>disc(p,r+3.8));
 const g=c.createLinearGradient(Math.min(S[0],E[0],W[0]),Math.min(S[1],E[1],W[1])-r0,Math.max(S[0],E[0],W[0]),Math.max(S[1],E[1],W[1])+r2); g.addColorStop(0,a); g.addColorStop(1,b);
 c.fillStyle=g; pts.forEach(([p,r])=>disc(p,r));
 /* a soft light along the arm and two folds in the crook */
 let ux=W[0]-S[0], uy=W[1]-S[1]; const len=Math.hypot(ux,uy)||1; let nx=-uy/len, ny=ux/len; if(ny>0){nx=-nx; ny=-ny;}
 c.strokeStyle='#ffffff30'; c.lineWidth=4; c.lineCap='round'; c.lineJoin='round'; c.beginPath();
 pts.forEach(([p,r],i)=>{const x=p[0]+nx*r*.48, y=p[1]+ny*r*.48; i>8&&i<64?c.lineTo(x,y):c.moveTo(x,y);}); c.stroke();
 const M=mixP(mixP(A,E,.5),mixP(E,B,.5),.5), mid=mixP(S,W,.5); let ix=mid[0]-M[0], iy=mid[1]-M[1]; const il=Math.hypot(ix,iy)||1; ix/=il; iy/=il;
 for(const k of [-1,1])L(`M${M[0]+ix*r1*.9+(-iy)*k*9} ${M[1]+iy*r1*.9+ix*k*9}Q${M[0]+ix*r1*.35+(-iy)*k*6} ${M[1]+iy*r1*.35+ix*k*6} ${M[0]-ix*r1*.1+(-iy)*k*2} ${M[1]-iy*r1*.1+ix*k*2}`,2.4,'#00000070');
}
function cuff(W,E,r,set){const a=Math.atan2(W[1]-E[1],W[0]-E[0]); at(W[0],W[1],()=>{G(`M-9 ${-r-4}L7 ${-r-6}L7 ${r+6}L-9 ${r+4}Z`,set,3.5); L(`M-1 ${-r-4}L-1 ${r+4}`,2,'#ffffff55');},a);}
/* A shoulder inside the window means the arm belongs to a body. The body already has its shoulders, so only the
   forearm shows: it rises from below the window, beside the body, to the hand. Other arms keep their own points. */
function pose(o){
 const {S,E,H}=o;
 if(Math.abs(S[0])>150)return {S,E};
 /* a high hand: the elbow sits outwards; a low one: it moves in, or the forearm would hide outside the window */
 const low=Math.max(0,Math.min(1,(H[1]-20)/100));
 const side=Math.sign(S[0]), foot=[side*Math.min(178,Math.max(100,Math.abs(H[0])+38-70*low)),232];
 const bend=mixP(foot,H,.45);
 return {S:foot, E:[bend[0]+side*9,bend[1]]};
}
/* o: S shoulder, E elbow, H hand; sleeve colour; r radii; band = cuff colour; bare = skin below the elbow */
function arm(o){
 const {H,sleeve,r=[28,21,14],band,bare}=o, {S,E}=pose(o);
 const d=[E[0]-H[0],E[1]-H[1]], l=Math.hypot(d[0],d[1])||1, k=Math.min(20,l*.6), W=[H[0]+d[0]/l*k, H[1]+d[1]/l*k];
 /* a rolled-up sleeve covers the lower part, the forearm above it is bare */
 if(bare){limb(S,E,W,r[0],r[1],r[2],bare); const top=mixP(S,W,.5); limb(S,mixP(S,top,.5),top,r[0]+3,r[1]+5,r[1]+4,sleeve); if(band)cuff(top,S,r[1]+4,band);}
 else limb(S,E,W,r[0],r[1],r[2],sleeve);
 if(band&&!bare)cuff(W,E,r[2],band);
}
/* a fist round a rod through H. angle: tilt of the rod from upright; side: where the arm comes from; rod: half width */
function grip(H,angle,side,skin=P.skin,rod=8,s=1){
 at(H[0],H[1],()=>{
  c.scale(side*s,s);
  const tip=-(rod+9), back=Math.max(4,rod-1);
  G(`M${back-6} -26C${back+12} -31 ${back+25} -16 ${back+25} 1C${back+25} 18 ${back+12} 30 ${back-6} 27Z`,skin,4);
  for(let i=0;i<4;i++){const y=-25+i*13, in_=i===3?3:0;
   G(`M${back+6} ${y}L${tip+in_+7} ${y}C${tip+in_-3} ${y} ${tip+in_-3} ${y+13} ${tip+in_+7} ${y+13}L${back+6} ${y+13}Z`,skin,3);
   L(`M${tip+in_+5} ${y+3.5}L${tip+in_+14} ${y+3.5}`,2,'#fff2e080'); L(`M${back-3} ${y+3}Q${back} ${y+7} ${back-3} ${y+10}`,1.6,'#8a3a2070');}
  G(`M${back+20} -20C${back+18} -37 ${back} -40 ${-rod+2} -33C${-rod-6} -28 ${-rod-2} -19 ${-rod+7} -22C${back+4} -25 ${back+8} -19 ${back+16} -12Z`,skin,3.5);
  L(`M${-rod+1} -29L${-rod+8} -30`,2,'#fff2e080');
 },angle);
}
/* arm plus fist in one go; the palm turns towards the elbow */
function hold(o){
 const {H,angle=0,rod=8,skin=P.skin,s=1}=o, {E}=pose(o);
 arm(o);
 const dx=E[0]-H[0], dy=E[1]-H[1], local=dx*Math.cos(angle)+dy*Math.sin(angle);
 grip(H,angle,local<0?-1:1,skin,rod,s);
}
/* a hand under something round: fingers curl up in front of it, the thumb on the arm side */
function cup(x,y,w,side,skin=P.skin){
 for(let i=0;i<3;i++)E(x-side*(w*.72-i*14), y-8-(i===1?3:0), 7.5, 15, skin, 3.2, side*(.42-i*.2));
 G(`M${x-w} ${y-6}C${x-w+3} ${y+24} ${x+w-3} ${y+26} ${x+w+2} ${y}C${x+w*.45} ${y+10} ${x-w*.45} ${y+9} ${x-w} ${y-6}Z`,skin,4);
 E(x+side*(w-1), y-14, 8.5, 19, skin, 3.5, -side*.3);
 L(`M${x-w*.5} ${y+12}Q${x} ${y+17} ${x+w*.5} ${y+11}`,2,'#8a3a2070');
}
/* thumb and forefinger holding a coin of radius r at x,y */
function pinch(x,y,r,side,skin=P.skin){
 for(let i=0;i<3;i++)E(x+side*(14+i*3), y+r+10+i*11, 14, 7, skin, 3, -side*.25);
 G(`M${x-side*6} ${y+r+4}C${x+side*4} ${y+r-6} ${x+side*28} ${y+r} ${x+side*30} ${y+r+20}C${x+side*30} ${y+r+40} ${x+side*8} ${y+r+46} ${x-side*2} ${y+r+32}Z`,skin,4);
 E(x+side*r*.78, y+r*.55, 7.5, 20, skin, 3.5, -side*.55);
 E(x-side*r*.12, y+r*.86, 9, 17, skin, 3.5, side*.7);
 L(`M${x-side*r*.28} ${y+r*.62}L${x-side*r*.06} ${y+r*.76}`,2,'#fff2e080');
}

const guest=(name,gold,bells,bg,sky,halo,ribbon,...text)=>({name,gold,bells,bg,sky,halo,ribbon,text});
const trick=(name,bg,sky,halo,...text)=>({name,bg,sky,halo,ribbon:'ruby',text});
const CARDS=[
 guest('Ritter',8,3,'sapphire','sky','amber','ruby','Im Rüsthaus bleibt','er nur 1 Glocke.'),
 guest('König',12,2,'ruby','wine','amber','sapphire','Braucht freie','Nachbarhäuser.'),
 guest('Hofnarr',3,1,'teal','teal','amber','violet','Zieh sofort','eine Karte.'),
 guest('Zecher',7,'1–3','orange','orange','amber','emerald','Bleibt 1 bis 3','Glocken.'),
 guest('Händlerin',6,2,'sapphire','teal','amber','ruby','Ganz vorn','+3 Gold.'),
 guest('Söldner',5,2,'ruby','ruby','orange','emerald','Stiehlt dem reichsten','Rivalen 2 Gold.'),
 guest('Alchemist',7,1,'violet','violet','moss','emerald','Sperrt das Haus','bei Abreise.'),
 guest('Mönch',3,1,'emerald','emerald','amber','sapphire','Putzt vor','der Abreise.'),
 guest('Bardin',5,2,'amber','violet','amber','teal','Je Nachbar mit Gast','+2 Gold.'),
 guest('Schmied',9,3,'ruby','umber','fire','ruby','Im Ausbau','nur eine Glocke.'),
 guest('Kräuterfrau',5,2,'emerald','sky','moss','violet','Reinigt bei Abreise','beide Nachbarn.'),
 guest('Bäcker',4,1,'amber','orange','amber','ruby','Andere Gäste im Hof','zahlen je 1 mehr.'),
 guest('Diebin',4,2,'violet','navy','violet','violet','Nimmt jedem Rivalen','bis zu 2 Gold.'),
 guest('Magier',6,2,'navy','navy','sapphire','sapphire','Nachbarn −1 Glocke,','mindestens 1.'),
 guest('Jägerin',3,1,'moss','emerald','moss','emerald','Am Rand des Hofs','+4 Gold.'),
 guest('Zöllner',6,2,'ruby','wine','amber','wine','Je freiem Haus der','Rivalen +1 Gold.'),
 guest('Wirtin',6,2,'orange','brown','amber','emerald','Je schmutzigem Haus','im Hof +2 Gold.'),
 guest('Pilger',2,1,'brown','sky','amber','sapphire','Kein neuer Schmutz.','Sauber +3 Gold.'),
 trick('Dietrich','sapphire','sapphire','sky','Verkürze den Aufenthalt','um 2 Glocken.'),
 trick('Holzwurm','emerald','emerald','moss','Blockiere ein freies','Haus beim Gegner.'),
 trick('Hofputz','teal','teal','sky','Putze alle Häuser','kostenlos.'),
 trick('Geheimgang','violet','violet','plum','Hole einen beliebigen','Gast ohne Aktion.'),
 trick('Freibier','ruby','ruby','amber','Neue Gäste.','Ein Zecher ist sicher.'),
 trick('Siegel','amber','orange','amber','Verdopple','eine Auszahlung.'),
 trick('Bestechung','emerald','emerald','moss','Stiehl bis zu 5 Gold','vom Reichsten.'),
 trick('Baumeister','orange','ruby','orange','Baue ein leeres Haus','gratis aus.'),
 trick('Überstunden','sapphire','navy','sapphire','Erhalte eine','weitere Aktion.'),
 trick('Gnadenfrist','violet','violet','violet','Ein Gast zahlt','und geht sofort.'),
 trick('Schlüsselbund','emerald','teal','emerald','Ein gesperrtes Haus','öffnen und ausbauen.'),
 trick('Ausgleich','sapphire','sapphire','sky','Halber Rückstand','als Gold, bis zu 7.'),
 trick('Aufgebot','sapphire','sky','sky','Alle Gäste im Hof','zahlen +3 Gold.'),
 trick('Doppelbrief','orange','orange','amber','Zieh zwei Aktionen.','Handlimit 5.'),
 trick('Schutzbrief','sapphire','navy','sapphire','Ein Haus bleibt bei','Abreise sauber.'),
 trick('Eilbote','emerald','emerald','sky','Zahle 3 Gold','für zwei Aktionen.'),
 trick('Karren','sky','sky','amber','Der letzte Gast','kommt nach vorn.'),
 trick('Nachtwache','navy','navy','navy','Alle Gäste −1 Glocke,','mindestens 1.'),
 trick('Kronengeld','violet','violet','amber','Je Ausbau','sofort 3 Gold.'),
 trick('Regenguss','sapphire','navy','cloud','Alle Höfe sauber.','Je Reinigung 2 Gold.')
];
CARDS.forEach((d,i)=>{if(i>=18)d.noHalo=false;});
const ART=[];

/* 0 Ritter */
ART[0]=()=>{
 /* castle */
 mirror(()=>{G('M-200 -10L-146 -10L-146 120L-200 120Z',P.stone,4); G('M-200 -30L-186 -30L-186 -18L-172 -18L-172 -30L-158 -30L-158 -18L-146 -18L-146 -6L-200 -6Z',P.stone,3.5); G('M-178 14Q-171 0 -164 14L-164 34L-178 34Z',P.black,3); L('M-200 56L-146 56M-172 56L-172 90M-200 90L-146 90',2);});
 /* plume */
 [['M10 -138C40 -200 128 -196 150 -128C116 -156 84 -150 60 -126Z',P.ruby],['M16 -134C62 -176 136 -154 142 -88C118 -130 80 -132 48 -116Z',P.wine],['M14 -130C66 -148 116 -112 108 -56C96 -100 62 -112 34 -108Z',P.ruby]].forEach(([d,s])=>{G(d,s,4);});
 strands(['M30 -146C68 -180 112 -176 140 -140','M42 -134C80 -154 118 -138 138 -108','M40 -122C72 -128 98 -106 106 -76'],'#ffd0b060',2.5);
 /* torso: mail, tabard, pauldrons */
 G('M-112 205C-116 96 -82 44 -36 32L36 32C82 44 116 96 112 205Z',P.mail);
 c.setLineDash([2,7]); for(let y=56;y<200;y+=11)L(`M-108 ${y}Q0 ${y+16} 108 ${y}`,4,'#2c384870'); c.setLineDash([]);
 G('M-58 46L58 46L70 205L-70 205Z',P.sapphire); trim('M-58 46L-70 205',9); trim('M58 46L70 205',9); trim('M-58 46Q0 72 58 46',9);
 G('M-10 84L10 84L10 106L34 106L34 126L10 126L12 184L-12 184L-10 126L-34 126L-34 106L-10 106Z',P.gold,4);
 G('M-72 156Q0 172 72 156L72 176Q0 192 -72 176Z',P.leather,4); G('M-15 156L15 156L15 186L-15 186Z',P.gold,4); G('M-7 164L7 164L7 178L-7 178Z',P.leather,3);
 mirror(()=>{G('M-44 40C-96 26 -148 62 -150 112C-124 92 -96 96 -70 112Z',P.steel); G('M-148 104C-124 86 -96 90 -72 106L-80 134C-106 118 -130 120 -146 134Z',P.steel,4.5); G('M-144 130C-124 116 -102 116 -84 130L-92 154C-112 142 -128 144 -140 154Z',P.steel,4.5); trim('M-44 42C-92 30 -142 62 -148 108',7); [[-134,108],[-108,100],[-86,110]].forEach(([x,y])=>D(x,y,4,LEAD)); L('M-104 52Q-126 74 -130 92',3,'#ffffff90');});
 neck(); G('M-46 20C-34 54 34 54 46 20L54 44C30 74 -30 74 -54 44Z',P.steel,4.5); trim('M-52 42C-28 70 28 70 52 42',6);
 head(); eyes({iris:'#46604a'}); brows({type:'angry',color:'#5a3012'}); nose();
 /* stubble + moustache */
 for(let i=0;i<60;i++){const x=-30+rnd()*60,y=4+rnd()*16; D(x,y,1,'#5a301250');}
 mouth('flat',5);
 mirror(()=>{G('M0 -10C-10 -20 -30 -18 -38 -4C-44 6 -54 4 -58 -10C-62 12 -42 18 -28 10C-18 4 -8 6 0 0Z',P.brown,3.5); L('M-6 -6Q-22 -8 -34 4',1.8,'#00000055');});
 L('M-28 -28L-20 -22',2.4,'#a4522f');
 /* sallet helmet */
 G('M-60 -52C-70 -130 -36 -160 0 -160C36 -160 70 -130 60 -52C40 -74 22 -80 0 -80C-22 -80 -40 -74 -60 -52Z',P.steel);
 mirror(()=>{G('M-60 -52C-58 -34 -54 -18 -46 -6L-66 -2C-74 -20 -74 -40 -70 -58Z',P.steel,4); D(-64,-40,3.5,LEAD); D(-60,-18,3.5,LEAD);});
 G('M-62 -92C-40 -108 -20 -112 0 -112C20 -112 40 -108 62 -92L60 -70C40 -88 20 -90 0 -90C-20 -90 -40 -88 -60 -70Z',P.steel,4.5);
 L('M-40 -97L-28 -92M-20 -102L-10 -98M10 -98L20 -102M28 -92L40 -97',4);
 trim('M-60 -66C-40 -84 -20 -88 0 -88C20 -88 40 -84 60 -66',7);
 G('M-8 -160L8 -160L6 -114L-6 -114Z',P.gold,3.5); O(0,-166,8,P.gold,3.5);
 mirror(()=>{D(-58,-96,6,'#3a4450'); D(-59,-97,2.5,'#fff'); }); L('M-42 -138Q-30 -152 -14 -154',5,'#ffffffa0');
 jewel(0,-100,7,P.ruby);
 /* sword */
 at(122,0,()=>{G('M-14 62L-14 -122L0 -156L14 -122L14 62Z',P.silver,4); L('M0 -128L0 56',5,'#7f8da0'); L('M-8 -116L-8 50',2.5,'#ffffffd0'); G('M-40 60C-28 52 28 52 40 60L40 74C28 68 -28 68 -40 74Z',P.gold,4); O(-42,67,8,P.gold,3.5); O(42,67,8,P.gold,3.5); jewel(0,66,6,P.ruby); G('M-9 74L9 74L9 132L-9 132Z',P.leather,3.5); L('M-9 86L9 80M-9 100L9 94M-9 114L9 108M-9 128L9 122',2.5); O(0,142,13,P.gold,4); jewel(0,142,4,P.ruby);},.1);
 hold({S:[84,64],E:[158,134],H:[112,102],angle:.1,rod:9,skin:P.iron,sleeve:P.mail,band:P.steel});
 arm({S:[-84,64],E:[-160,128],H:[-112,96],sleeve:P.mail});
 /* shield with lion */
 at(-116,92,()=>{const s='M-60 -58L60 -58C60 20 36 66 0 92C-36 66 -60 20 -60 -58Z'; G(s,P.ruby,8); trim('M-52 -50L52 -50C52 16 32 56 0 80C-32 56 -52 16 -52 -50Z',7);
  /* lion rampant */
  L('M20 34C40 30 42 6 30 -2C22 -8 30 -20 40 -16',6,'#d99a24'); E(40,-17,7,9,P.gold,2.5);
  G('M-6 -8C10 -10 24 8 22 30L14 52L4 50L8 34L-8 30L-20 46L-30 40L-18 22C-20 8 -16 -4 -6 -8Z',P.gold,3);
  G('M-8 -2L-30 4L-36 -6L-30 -10L-26 -6L-10 -14Z',P.gold,3); G('M-10 12L-30 24L-38 18L-32 12L-28 14L-12 2Z',P.gold,3);
  [[-20,-34],[-6,-38],[6,-30],[8,-16],[-2,-6],[-22,-18]].forEach(([x,y])=>O(x,y,9,P.orange,2.5)); E(-12,-22,13,14,P.gold,3); D(-16,-25,2.4,LEAD); L('M-24 -18L-20 -13L-14 -15',2.2);
 },-.08);
};
/* 1 König */
ART[1]=()=>{
 /* throne */
 G('M-112 205L-112 -60C-112 -130 -60 -170 0 -178C60 -170 112 -130 112 -60L112 205Z',P.ruby,6); trim('M-112 90L-112 -60C-112 -130 -60 -170 0 -178C60 -170 112 -130 112 -60L112 90',9);
 for(let y=-130;y<40;y+=34)for(let x=-90;x<=90;x+=36){D(x+((y/34)&1?18:0),y,3,'#ffd87090');}
 mirror(()=>{O(-112,-66,13,P.gold,4); O(-80,-138,9,P.gold,3.5);});
 /* robe */
 G('M-150 205C-146 90 -96 40 -46 32L46 32C96 40 146 90 150 205Z',P.navy);
 [[-92,120],[92,120],[-116,172],[116,172],[-58,180],[58,180]].forEach(([x,y])=>at(x,y,()=>{G('M0 -18C10 -8 8 4 0 10C-8 4 -10 -8 0 -18Z',P.gold,2.5); G('M-4 6C-18 -8 -26 4 -16 14C-12 6 -8 8 -4 12Z',P.gold,2.5); G('M4 6C18 -8 26 4 16 14C12 6 8 8 4 12Z',P.gold,2.5); L('M-10 13L10 13',5,'#e9b23e');}));
 G('M-30 60L30 60L44 205L-44 205Z',P.ruby); trim('M-30 60L-44 205',10); trim('M30 60L44 205',10);
 neck();
 /* ermine */
 G('M-112 92C-80 40 -44 24 0 24C44 24 80 40 112 92C84 124 40 100 0 118C-40 100 -84 124 -112 92Z',P.white);
 [[-88,84],[-62,66],[-70,100],[62,66],[88,84],[70,100],[-34,92],[34,92],[-40,54],[40,54]].forEach(([x,y])=>{F(`M${x} ${y-8}Q${x+5} ${y+4} ${x} ${y+10}Q${x-5} ${y+4} ${x} ${y-8}Z`,'#17100e'); D(x-5,y-7,1.8,'#17100e'); D(x+5,y-7,1.8,'#17100e');});
 /* chain */
 for(let i=0;i<=10;i++){const t=i/10,x=-70+140*t,y=96+Math.sin(t*Math.PI)*46; O(x,y,7,P.gold,3); D(x,y,2.4,'#7c1a24');}
 /* head */
 mirror(()=>{G('M-44 -70C-78 -56 -86 -14 -66 18C-70 -6 -56 -6 -50 6C-48 -20 -52 -38 -40 -58Z',P.white,4); strands(['M-62 -46C-74 -28 -74 -6 -68 8','M-50 -48C-60 -30 -60 -14 -56 -4'],'#80808880',2);});
 head(); eyes({iris:'#3a5a9a',y:-42}); brows({type:'kind',color:'#f4f0e4',w:10}); mirror(()=>L('M-34 -60Q-22 -74 -8 -62',2.5,'#8a7a6a'));
 L('M-22 -74Q0 -80 22 -74M-16 -82Q0 -86 16 -82',2,'#a4522f90'); mirror(()=>L('M-36 -34L-44 -38M-36 -30L-44 -28',1.8,'#a4522f'));
 E(0,-16,13,11,P.tan,3); D(-4,-20,3,'#ffffffb0'); cheeks(-18,32,.5);
 /* beard in locks */
 G('M-48 -30C-66 20 -54 84 -30 104C-28 122 -12 134 0 146C12 134 28 122 30 104C54 84 66 20 48 -30C32 -2 16 -8 0 0C-16 -8 -32 -2 -48 -30Z',P.white);
 [['M-40 20C-52 50 -44 80 -26 98C-36 74 -30 52 -22 36Z'],['M40 20C52 50 44 80 26 98C36 74 30 52 22 36Z'],['M-20 40C-30 76 -18 108 0 132C-8 102 -6 70 -2 48Z'],['M20 40C30 76 18 108 0 132C8 102 6 70 2 48Z']].forEach(([d])=>G(d,P.silver,2.5));
 strands(['M-38 4C-42 30 -38 52 -28 68','M38 4C42 30 38 52 28 68','M-14 30C-18 54 -14 78 -6 92','M14 30C18 54 14 78 6 92','M-50 6C-58 28 -54 54 -46 68','M50 6C58 28 54 54 46 68'],'#70707880',2);
 mouth('lips',7);
 mirror(()=>{G('M0 -10C-14 -20 -40 -16 -52 8C-58 18 -68 14 -70 4C-72 28 -48 34 -34 18C-22 6 -8 10 0 0Z',P.white,3.5); strands(['M-8 -8Q-30 -8 -44 12','M-8 -2Q-22 2 -32 14'],'#80808880',1.8);});
 /* crown */
 G('M-50 -90C-40 -140 40 -140 50 -90Z',P.wine,4);
 G('M-58 -88L-70 -160L-40 -126L-22 -178L0 -130L22 -178L40 -126L70 -160L58 -88Z',P.gold,5);
 G('M-60 -94L60 -94L58 -68Q0 -84 -58 -68Z',P.gold,4.5);
 [-70,-22,22,70].forEach((x,i)=>jewel(x,[-162,-180,-180,-162][i],6,i%2?P.ruby:P.sapphire));
 jewel(0,-86,10,P.ruby); jewel(-32,-84,6,P.sapphire); jewel(32,-84,6,P.sapphire); D(-48,-81,3.5,'#fff'); D(48,-81,3.5,'#fff');
 L('M-44 -118Q-34 -106 -34 -98M44 -118Q34 -106 34 -98M0 -124L0 -100',3,'#8a5410');
 L('M0 -152L0 -136M-7 -146L7 -146',5,'#ffe47c');
 /* sceptre */
 G('M118 -80L130 -80L132 205L120 205Z',P.gold,4); [-30,40,110].forEach(y=>E(125,y,11,6,P.gold,3)); O(124,-96,21,P.sapphire,4); trim('M104 -96L144 -96',5); G('M124 -148C134 -136 132 -124 124 -116C116 -124 114 -136 124 -148Z',P.gold,3); hold({S:[86,66],E:[164,146],H:[125,76],rod:6,sleeve:P.navy,band:P.white,r:[30,23,16]});
 /* orb */
 arm({S:[-86,66],E:[-164,140],H:[-122,154],sleeve:P.navy,band:P.white,r:[30,23,16]});
 O(-108,108,34,P.sapphire,4.5); trim('M-142 108Q-108 120 -74 108',7); trim('M-108 74L-108 108',6); L('M-108 74L-108 50M-119 60L-97 60',7,'#e9b23e'); D(-122,94,6,'#ffffffa0');
 cup(-108,140,32,-1);
};
/* 2 Hofnarr */
ART[2]=()=>{
 /* juggling arc */
 c.setLineDash([3,12]); L('M-150 40C-160 -150 160 -150 150 40',4,'#fff3c0a0'); c.setLineDash([]);
 [[-136,-62,P.ruby],[-78,-138,P.sapphire],[82,-136,P.moss],[140,-58,P.violet]].forEach(([x,y,s])=>{O(x,y,18,s,4); L(`M${x-12} ${y+4}Q${x} ${y+12} ${x+12} ${y+4}`,4,'#ffe47c'); D(x-6,y-7,4,'#ffffffc0');});
 /* doublet, motley */
 G('M-110 205C-110 98 -76 46 -34 34L0 40L0 205Z',P.ruby); G('M110 205C110 98 76 46 34 34L0 40L0 205Z',P.emerald);
 for(let r=0;r<4;r++)for(let k=0;k<2;k++){const y=96+r*30, x=30+k*40+(r%2?14:0); G(`M${-x} ${y-15}L${-x+13} ${y}L${-x} ${y+15}L${-x-13} ${y}Z`,P.amber,2.5); G(`M${x} ${y-15}L${x+13} ${y}L${x} ${y+15}L${x-13} ${y}Z`,P.violet,2.5);}
 trim('M0 70L0 205',8); [94,128,162].forEach(y=>O(0,y,7,P.gold,3));
 neck();
 /* dagged collar with bells */
 [[-108,86,P.emerald],[-70,114,P.amber],[-24,128,P.violet],[24,128,P.emerald],[70,114,P.amber],[108,86,P.ruby]].forEach(([x,y,s])=>{G(`M${x*.34} 34L${x-20} ${y-30}L${x} ${y}L${x+20} ${y-30}Z`,s,4); bell(x,y+12,.6);});
 G('M-44 24C-24 46 24 46 44 24L52 44C28 66 -28 66 -52 44Z',P.white,4); trim('M-50 46C-26 66 26 66 50 46',5);
 /* head */
 head(); eyes({type:'wink',iris:'#2a8a5a'}); brows({type:'sly',color:'#7a3a14'}); nose(); mouth('grin',2); cheeks(-18,33,.55);
 G('M-22 -34L-14 -22L-22 -10L-30 -22Z',P.ruby,2); G('M22 -68L28 -60L22 -52L16 -60Z',P.sapphire,2);
 /* hat: three tails */
 G('M-50 -74C-70 -130 -130 -130 -156 -74C-166 -50 -158 -30 -146 -24C-142 -74 -106 -94 -74 -66C-68 -58 -56 -60 -50 -74Z',P.ruby);
 G('M50 -74C70 -130 130 -130 156 -74C166 -50 158 -30 146 -24C142 -74 106 -94 74 -66C68 -58 56 -60 50 -74Z',P.emerald);
 G('M-40 -92C-36 -150 -6 -186 34 -182C54 -180 66 -168 66 -154C40 -168 18 -150 30 -122C36 -108 42 -100 44 -88Z',P.violet);
 G('M-56 -70C-60 -112 -30 -124 0 -110C30 -124 60 -112 56 -70C30 -92 -30 -92 -56 -70Z',P.amber);
 strands(['M-60 -84C-88 -112 -124 -108 -144 -64','M60 -84C88 -112 124 -108 144 -64','M-22 -104C-22 -140 0 -168 34 -170'],'#ffffff50',3);
 G('M-58 -76C-30 -100 30 -100 58 -76L56 -60C28 -82 -28 -82 -56 -60Z',P.gold,4); [-36,0,36].forEach(x=>jewel(x,-80+Math.abs(x)*.22,5,x?P.sapphire:P.ruby));
 bell(-150,-12,.85); bell(150,-12,.85); bell(70,-142,.85);
 /* marotte */
 at(-116,60,()=>{G('M-6 -10L6 -10L8 140L-8 140Z',P.wood,3.5); L('M-7 20L7 30M-7 44L7 54M-7 68L7 78',4,'#c02030'); E(0,-28,22,24,P.tan,4); D(-7,-32,2.6,LEAD); D(7,-32,2.6,LEAD); L('M-9 -18Q0 -10 9 -18',2.5); G('M-22 -40C-44 -60 -46 -30 -36 -22C-34 -40 -26 -36 -18 -34Z',P.emerald,3); G('M22 -40C44 -60 46 -30 36 -22C34 -40 26 -36 18 -34Z',P.ruby,3); G('M-20 -42C-12 -60 12 -60 20 -42Z',P.amber,3); O(-37,-18,6,P.gold,2.5); O(37,-18,6,P.gold,2.5);},-.18);
 hold({S:[-66,58],E:[-150,152],H:[-108,112],angle:-.18,rod:7,sleeve:P.ruby,band:P.white,r:[26,20,13]});
 arm({S:[66,58],E:[158,150],H:[110,136],sleeve:P.emerald,band:P.white,r:[26,20,13]});
 E(96,128,26,20,P.skin,4); [[80,112,-.5],[92,104,-.25],[106,102,0]].forEach(([x,y,r])=>E(x,y,7,17,P.skin,3,r));
 /* fan of cards: he draws one */
 at(112,92,()=>{[-.5,-.12,.26].forEach((r,i)=>at(0,38,()=>{G('M-23 -96L23 -96L23 -20L-23 -20Z',P.paper,4); G('M-16 -89L16 -89L16 -27L-16 -27Z',[P.ruby,P.sapphire,P.violet][i],2.5); star(0,-58,12,P.gold,2.5);},r)); spark(30,-70,13);});
 E(116,126,10,24,P.skin,3.5,.62); L('M108 112L116 108',2,'#fff2e080');
};
/* 3 Zecher */
ART[3]=()=>{
 /* barrels */
 for(const [x,y,r] of [[-138,30,52],[140,6,46],[118,96,50]]){O(x,y,r,P.wood,5); O(x,y,r*.72,P.brown,4); O(x,y,r*.72,P.wood,3); [-.45,0,.45].forEach(k=>L(`M${x+k*r} ${y-r*.55}L${x+k*r} ${y+r*.55}`,2.5)); c.beginPath(); c.arc(x,y,r*.86,0,TAU); c.strokeStyle='#4a5466'; c.lineWidth=6; c.stroke();}
 /* belly, shirt, vest */
 G('M-132 205C-136 90 -92 38 -40 30L40 30C92 38 136 90 132 205Z',P.white);
 mirror(()=>{G('M-44 34C-96 46 -128 100 -124 205L-30 205C-52 150 -44 90 -20 44Z',P.emerald); trim('M-20 44C-44 90 -52 150 -30 205',9); [[-52,100],[-56,130],[-52,160]].forEach(([x,y])=>O(x,y,7,P.gold,3)); L('M-96 90Q-86 130 -94 190',3); L('M-74 150L-104 146',3,'#00000060');});
 L('M-10 66L10 82M10 66L-10 82M-10 90L10 106M10 90L-10 106',3,'#7a4a20');
 G('M-118 158Q0 188 118 158L120 188Q0 218 -120 188Z',P.leather,4.5); G('M-22 164L22 164L22 200L-22 200Z',P.gold,4); G('M-12 173L12 173L12 192L-12 192Z',P.leather,3); L('M0 173L0 182',4,'#ffe47c');
 neck(P.pink,30);
 /* hair */
 G('M-62 -50C-80 -104 -44 -132 -8 -124C10 -142 56 -130 60 -102C84 -94 80 -56 62 -38C60 -62 52 -76 40 -84C0 -94 -40 -88 -52 -74C-56 -64 -60 -58 -62 -50Z',P.orange);
 head({w:56,skin:P.pink}); eyes({type:'happy'}); brows({type:'raised',color:'#a4440e',w:9,y:-56});
 cheeks(-20,36,.75); E(0,-20,17,14,[['#f08878','#c8404a']],3.5); D(-6,-26,4,'#ffffffb0');
 /* beard */
 G('M-58 -30C-78 14 -58 66 -26 70C-18 90 18 90 26 70C58 66 78 14 58 -30C44 -8 30 -6 18 -4L-18 -4C-30 -6 -44 -8 -58 -30Z',P.orange);
 [[-44,26],[-20,50],[6,58],[32,40],[-28,22],[24,18],[46,16],[-48,0]].forEach(([x,y])=>L(`M${x} ${y}C${x+14} ${y-6} ${x+14} ${y+14} ${x+2} ${y+12}`,2.6,'#6a200890'));
 mouth('grin',2);
 mirror(()=>{G('M0 -12C-16 -22 -38 -14 -44 2C-48 12 -60 12 -62 0C-66 22 -44 30 -32 16C-22 6 -8 6 0 -2Z',P.orange,3.5);});
 E(-26,-4,9,6,P.white,2); E(-18,0,7,5,P.white,2); E(20,-6,8,5,P.white,2); E(38,4,5,8,P.white,2);
 /* hat */
 G('M-64 -84C-56 -140 40 -156 62 -96C72 -90 74 -80 66 -74C24 -96 -30 -94 -68 -72C-76 -78 -72 -84 -64 -84Z',P.moss); trim('M-66 -82C-26 -106 26 -106 66 -84',7);
 G('M34 -128C56 -178 100 -180 112 -156C86 -158 66 -142 50 -114Z',P.ruby,4); strands(['M42 -122C62 -150 82 -164 106 -160','M62 -148L74 -138M76 -158L90 -148'],'#ffd0a080',2.5); jewel(36,-116,6,P.gold);
 /* raised tankard */
 at(108,22,()=>{G('M34 -20C84 -24 86 66 30 66L30 48C62 48 62 -2 34 0Z',P.wood,5); G('M-44 -46L36 -46L30 80C10 92 -26 92 -38 80Z',P.wood,5); [-26,-6,14].forEach(x=>L(`M${x} -44L${x+2} 82`,3)); G('M-43 -24L34 -24L33 -6L-42 -6Z',P.steel,4); G('M-40 52L32 52L31 70L-39 70Z',P.steel,4); [-28,-4,20].forEach(x=>{D(x,-15,3,LEAD); D(x,61,3,LEAD);});
  G('M-52 -48C-68 -70 -46 -92 -28 -80C-26 -108 10 -106 16 -86C34 -104 60 -86 46 -66C62 -52 48 -34 34 -42C24 -30 12 -48 0 -40C-12 -28 -26 -46 -36 -38C-48 -24 -62 -34 -52 -48Z',P.white,4); L('M-30 -76C-18 -72 -16 -62 -18 -56M14 -82C6 -74 6 -66 12 -60',2.5,'#90a0b0'); G('M-36 -42C-38 -26 -34 -8 -28 -8C-20 -10 -22 -26 -22 -40Z',P.white,3); [[-60,-92,7],[54,-96,5],[20,-114,6],[-10,-118,4]].forEach(([x,y,r])=>O(x,y,r,P.white,2.5));},.14);
 hold({S:[84,60],E:[166,128],H:[161,52],angle:.14,rod:8,skin:P.pink,sleeve:P.white,band:P.emerald,r:[31,24,15]});
 arm({S:[-86,62],E:[-162,142],H:[-112,104],sleeve:P.white,band:P.emerald,r:[31,24,15]});
 /* sausage on a fork */
 L('M-108 130L-130 -8',11,LEAD); L('M-108 130L-130 -8',5,'#c8d0dc'); L('M-146 6Q-132 -2 -130 -30M-130 -8Q-120 -4 -112 -34',9,LEAD); L('M-146 6Q-132 -2 -130 -30M-130 -8Q-120 -4 -112 -34',4,'#dfe8f0');
 at(-127,-28,()=>{G('M-44 6C-44 -18 -28 -18 -20 -10C-4 4 14 4 28 -12C40 -24 56 -10 46 6C24 34 -26 34 -44 6Z',[['#d8704a','#7a2a12']],5); L('M-30 6L-22 18M-8 12L-2 24M16 10L22 20',3.5,'#4a1808'); L('M-34 -6Q-28 -12 -22 -6M30 -6Q38 -14 44 -6',4,'#ffd0a0a0'); L('M-44 2L-56 -4M46 -2L58 -10',4,'#e8cf94');},-.15);
 L('M-138 -66q-8 -10 0 -20q8 -10 0 -20M-112 -70q-8 -10 0 -18',4,'#fff8e8b0');
 grip([-112,104],-.16,-1,P.pink,6);
};
/* 4 Händlerin */
ART[4]=()=>{
 /* awning */
 for(let i=0;i<8;i++){const x=-200+i*50; G(`M${x} -205L${x+50} -205L${x+50} -142Q${x+25} -112 ${x} -142Z`,i%2?P.ruby:P.paper,4.5);}
 /* hair behind */
 G('M-64 -74C-108 -40 -82 -6 -104 24C-84 22 -90 56 -66 68C-60 48 -44 62 -36 46L36 46C44 62 60 48 66 68C90 56 84 22 104 24C82 -6 108 -40 64 -74Z',P.umber);
 strands(['M-82 -20C-96 4 -78 18 -90 34','M-66 -4C-80 18 -62 36 -68 52','M82 -20C96 4 78 18 90 34','M66 -4C80 18 62 36 68 52'],'#d8905060',3);
 /* dress + shawl */
 G('M-112 205C-114 108 -80 50 -38 34L38 34C80 50 114 108 112 205Z',P.teal);
 G('M-24 52Q0 86 24 52L20 40L-20 40Z',P.white,3);
 mirror(()=>{G('M-42 36C-98 50 -130 110 -134 205L-78 205C-76 140 -56 92 -8 110C-28 84 -40 60 -42 36Z',P.ruby); trim('M-40 40C-38 62 -26 88 -8 108C-52 92 -76 140 -78 205',8); [[-116,140],[-98,112],[-110,180],[-90,158]].forEach(([x,y])=>star(x,y,8,P.gold,2,4,.4));});
 trim('M-30 120Q0 140 30 120',6); L('M-24 134L24 156M24 134L-24 156M-24 160L24 182M24 160L-24 182',3,'#e9b23e');
 G('M-64 186Q0 200 64 186L66 205L-66 205Z',P.wine,4);
 neck();
 /* necklaces */
 L('M-24 30Q0 58 24 30',3,'#e9b23e'); c.setLineDash([0.1,11]); L('M-30 36Q0 82 30 36',8,'#ffe47c'); c.setLineDash([]); jewel(0,72,8,P.teal);
 head({fem:true}); eyes({lash:true,iris:'#5a3818'}); brows({color:'#3a1c0c',w:5}); nose({s:.85}); mouth('lips',3); cheeks(-18,30,.4); D(24,-8,2.4,'#4a2010');
 /* front locks */
 mirror(()=>{G('M-6 -102C-30 -96 -48 -78 -50 -44C-52 -20 -64 -10 -58 8C-74 0 -74 -26 -66 -40C-72 -78 -44 -106 -6 -108Z',P.umber,4); L('M-14 -102C-38 -92 -52 -70 -56 -44C-58 -24 -68 -16 -62 -2',2.5,'#e0a06070');});
 /* headscarf with coin fringe */
 G('M-62 -68C-70 -138 -28 -154 0 -154C28 -154 70 -138 62 -68C40 -98 -40 -98 -62 -68Z',P.ruby);
 G('M52 -98C88 -108 108 -86 104 -52C92 -72 78 -74 64 -68Z',P.ruby,4); G('M60 -74C92 -70 96 -34 82 -12C82 -40 68 -52 54 -56Z',P.wine,4);
 trim('M-60 -76C-36 -104 36 -104 60 -76',9);
 [-44,-26,-8,10,28,46].forEach((x,i)=>coin(x,-84+Math.abs(x+1)*.3,8));
 strands(['M-40 -126Q0 -148 40 -126','M-48 -108Q0 -134 48 -108'],'#ffd07080',3); jewel(0,-126,8,P.teal);
 mirror(()=>{c.beginPath(); c.arc(-53,4,13,0,TAU); c.strokeStyle=LEAD; c.lineWidth=7; c.stroke(); c.strokeStyle='#ffd45a'; c.lineWidth=4; c.stroke(); D(-53,19,4,'#ffd45a');});
 /* balance */
 at(-118,44,()=>{L('M0 -40L0 74',9,'#8a5410'); L('M0 -40L0 74',4.5,'#ffe47c'); O(0,78,6,P.gold,2.5); L('M-46 -28Q0 -40 46 -28',6,'#8a5410'); L('M-46 -28Q0 -40 46 -28',2.5,'#ffe47c'); O(0,-44,8,P.gold,3); for(const s of [-1,1]){L(`M${s*44} -28L${s*44-20} 14M${s*44} -28L${s*44+20} 14`,2.5,'#e9b23e'); G(`M${s*44-24} 14L${s*44+24} 14C${s*44+18} 32 ${s*44-18} 32 ${s*44-24} 14Z`,P.gold,3.5);} coin(-48,9,9); coin(-36,12,8); jewel(46,8,7,P.ruby);},-.07);
 hold({S:[-74,62],E:[-156,142],H:[-114,100],angle:-.07,rod:5,sleeve:P.teal,band:P.gold,r:[25,18,12],s:.9});
 /* flipping a coin */
 arm({S:[74,62],E:[150,166],H:[112,112],sleeve:P.teal,band:P.gold,r:[25,18,12]}); palm(112,104,P.skin,.95,.25); coin(116,26,17); c.setLineDash([2,8]); L('M122 76C136 62 136 46 126 40',3,'#fff3c0'); c.setLineDash([]); spark(140,12,13);
};
/* 5 Söldner */
ART[5]=()=>{
 /* torn war banner */
 G('M-176 -150L-86 -150L-90 20L-108 -2L-122 40L-138 6L-156 30L-172 4Z',P.wine,4); G('M-152 -112L-110 -112L-112 -66L-131 -46L-150 -66Z',P.black,3); L('M-148 -106L-114 -60M-114 -106L-148 -60',4,'#e9b23e'); L('M-182 -154L-80 -154',9,'#4a2412');
 /* brigandine */
 G('M-126 205C-128 94 -88 42 -38 30L38 30C88 42 128 94 126 205Z',P.leather);
 for(let y=88;y<200;y+=28)for(let x=-84;x<=84;x+=28){const xx=x+((y-88)/28&1?14:0); if(Math.abs(xx)>18){O(xx,y,5,P.steel,2.5);}}
 L('M0 60L0 205',4); [86,112,138,164].forEach(y=>{L(`M-13 ${y}L13 ${y+14}M13 ${y}L-13 ${y+14}`,3,'#d9b060');});
 G('M-100 66L-70 52L92 190L68 205L60 205Z',P.umber,4); [[-62,80],[-20,116],[22,151]].forEach(([x,y])=>G(`M${x-12} ${y-6}L${x+4} ${y-14}L${x+14} ${y+6}L${x-2} ${y+14}Z`,P.steel,2.5));
 /* spiked pauldron */
 G('M-34 34C-90 24 -148 58 -152 118C-122 100 -86 100 -58 118Z',P.iron); G('M-150 110C-122 94 -92 96 -66 112L-74 140C-102 124 -126 126 -146 142Z',P.iron,4.5); [[-122,54,-.6],[-96,38,-.25],[-142,82,-1]].forEach(([x,y,r])=>at(x,y,()=>{G('M-9 6L0 -30L9 6Z',P.silver,3); D(0,6,5,LEAD);},r)); L('M-130 92Q-102 74 -70 84',3,'#ffffff70');
 G('M34 34C80 36 118 62 128 100C104 92 80 94 62 104Z',P.umber,4.5); c.setLineDash([3,6]); L('M50 46C86 52 108 70 120 90',2.5,'#e8c080'); c.setLineDash([]);
 neck(P.tan,27);
 /* scarf */
 G('M-48 18C-30 44 30 44 48 18L58 50C34 76 -10 84 -28 66C-44 70 -58 56 -48 18Z',P.ruby,4.5); G('M-30 62L-48 118L-30 108L-22 124L-6 66Z',P.wine,4); strands(['M-42 36Q0 66 46 36','M-44 50Q-10 74 30 66'],'#00000050',3);
 /* hair */
 G('M-58 -54C-74 -100 -44 -132 -6 -126C22 -142 66 -122 62 -82C76 -68 66 -34 58 -24C58 -50 52 -66 44 -74C14 -86 -34 -86 -50 -64C-54 -50 -54 -40 -52 -22C-62 -30 -64 -42 -58 -54Z',P.umber);
 head({w:52,skin:P.tan}); eyes({type:'sly',iris:'#3a4a58'}); brows({type:'angry',color:'#2c140a',w:8}); nose({s:1.1}); mouth('smirk',5);
 for(let i=0;i<150;i++){const x=-40+rnd()*80,y=-8+rnd()*28; if(Math.abs(x)<18&&y<8)continue; if((x*x)/1800+((y+40)*(y+40))/3900<1)D(x,y,1.1,'#2c140a70');}
 L('M16 -72L32 -14',4.5,'#b4483c'); L('M17 -60L27 -63M22 -40L32 -43M26 -26L35 -29',2.4,'#b4483c'); L('M-6 14L2 20',2,'#a4522f');
 /* headband + locks */
 G('M-56 -76C-30 -100 30 -100 56 -76L54 -58C28 -80 -28 -80 -54 -58Z',P.ruby,4); G('M50 -78C76 -86 90 -70 88 -46C78 -60 66 -62 56 -62Z',P.wine,3.5);
 G('M-26 -96C-14 -74 -24 -62 -34 -54C-30 -68 -36 -74 -44 -84Z',P.umber,3); strands(['M-40 -108C-20 -124 16 -126 44 -110','M-48 -98C-24 -112 10 -114 34 -106'],'#c0906050',3);
 c.beginPath(); c.arc(-52,-6,9,0,TAU); c.strokeStyle='#ffd45a'; c.lineWidth=4; c.stroke();
 /* halberd */
 G('M106 -168L120 -168L134 205L118 205Z',P.wood,4);
 G('M106 -112C66 -124 56 -84 66 -46C80 -68 94 -72 110 -68Z',P.silver,4.5); L('M70 -102C66 -86 66 -70 70 -58',3,'#ffffff'); G('M117 -102L152 -116L140 -84L118 -84Z',P.silver,4); G('M104 -168L112 -204L122 -168Z',P.silver,3.5); G('M104 -120L122 -122L124 -60L108 -58Z',P.iron,3.5); [-112,-90,-70].forEach(y=>D(115,y,3.5,'#e9eef4'));
 G('M110 -56C96 -40 96 -20 104 -8C106 -24 112 -30 116 -30C118 -24 124 -22 130 -4C136 -22 132 -44 122 -56Z',P.ruby,3.5);
 hold({S:[90,62],E:[164,134],H:[121,66],angle:-.037,rod:7,skin:P.leather,sleeve:P.umber,band:P.iron,r:[30,23,16],s:1.08});
 /* stolen purse */
 at(-92,106,()=>{G('M-14 -22C-46 6 -42 48 0 50C42 48 46 6 14 -22Z',P.amber,5); G('M-20 -40L-7 -30L0 -42L7 -30L20 -40L15 -20L-15 -20Z',P.amber,4); L('M-17 -20Q0 -13 17 -20',7,'#7a1c24'); coin(0,16,17); strands(['M-28 8Q-26 34 -10 42'],'#ffffff60',3.5);},.1,1.12);
 hold({S:[-90,60],E:[-162,128],H:[-93,70],angle:.1,rod:8,skin:P.tan,sleeve:P.leather,band:P.umber,r:[29,22,14]}); coin(-40,164,13); coin(-58,188,11); spark(-60,92,10);
};

/* 6 Alchemist */
ART[6]=()=>{
 /* shelf with bottles and herbs */
 L('M-200 -62L-92 -62M92 -62L200 -62',11,'#4a2412'); L('M-200 -64L-92 -64M92 -64L200 -64',3,'#c4884a');
 [[-168,P.emerald],[-136,P.ruby],[132,P.sapphire],[166,P.amber]].forEach(([x,s],i)=>{G(`M${x-7} -112L${x+7} -112L${x+7} -96C${x+22} -88 ${x+18} -66 ${x+12} -66L${x-12} -66C${x-18} -66 ${x-22} -88 ${x-7} -96Z`,s,3.5); G(`M${x-9} -122L${x+9} -122L${x+7} -112L${x-7} -112Z`,P.wood,3); D(x-6,-84,3,'#ffffffa0'); if(i%2)L(`M${x-10} -80L${x+10} -80`,8,'#f4e2b0');});
 /* robe + apron */
 G('M-128 205C-128 92 -88 42 -40 30L40 30C88 42 128 92 128 205Z',P.violet);
 mirror(()=>{G('M-34 26C-70 6 -96 -2 -92 46C-74 66 -52 62 -34 56Z',P.plum,4.5); trim('M-88 0C-98 30 -88 56 -36 54',6); L('M-100 90Q-86 140 -98 205',3.5); star(-92,128,9,P.gold,2); star(-106,166,6,P.gold,2); star(-72,178,7,P.gold,2);});
 G('M-56 94L56 94L68 205L-68 205Z',P.leather); trim('M-56 94L56 94',7); L('M-56 94L-34 40M56 94L34 40',9,'#4a2412');
 G('M-48 134L48 134L46 176L-46 176Z',P.umber,4);
 [[-34,P.emerald],[-8,P.ruby],[18,P.sky]].forEach(([x,s])=>{G(`M${x} 108L${x+16} 108L${x+16} 152Q${x+8} 162 ${x} 152Z`,s,3); G(`M${x-2} 98L${x+18} 98L${x+16} 108L${x} 108Z`,P.wood,2.5); D(x+4,126,2.4,'#ffffffb0');});
 E(30,168,9,6,[['#8fae3e','#3a4e16']],0); E(-22,186,7,9,[['#4a2412','#2a1008']],0);
 neck();
 /* wild white hair */
 mirror(()=>{G('M-42 -86C-70 -108 -92 -84 -82 -66C-110 -62 -108 -32 -88 -28C-104 -8 -84 14 -66 2C-70 22 -48 26 -42 8L-42 -50Z',P.white,4.5); strands(['M-52 -74C-72 -80 -82 -70 -78 -62','M-56 -54C-84 -54 -94 -42 -86 -34','M-54 -28C-74 -20 -80 -6 -70 -2'],'#70788090',2);});
 head(); eyes({iris:'#2e7a58',y:-40}); brows({type:'sly',color:'#e8e4da',w:10,y:-60}); nose({s:1.2}); cheeks(-18,30,.35);
 /* beard */
 G('M-44 -22C-58 28 -34 66 -18 74C-20 94 -4 110 0 122C4 110 20 94 18 74C34 66 58 28 44 -22C28 6 14 -6 0 4C-14 -6 -28 6 -44 -22Z',P.silver);
 strands(['M-30 6C-34 34 -24 56 -10 68','M30 6C34 34 24 56 10 68','M-12 30C-16 56 -8 84 0 104','M12 30C16 56 8 84 0 104'],'#70707890',2.2);
 mouth('o',6);
 mirror(()=>{G('M0 -10C-14 -18 -34 -14 -48 6C-52 14 -60 10 -60 2C-64 22 -44 28 -30 14C-20 4 -8 8 0 0Z',P.white,3.5);});
 /* brass goggles */
 mirror(()=>{c.beginPath(); c.arc(-22,-41,19,0,TAU); c.strokeStyle=LEAD; c.lineWidth=11; c.stroke(); c.strokeStyle='#d9a23c'; c.lineWidth=6; c.stroke(); glow(-28,-48,14,'#bfeaff70'); L('M-33 -50Q-27 -56 -19 -55',3,'#ffffffd0'); L('M-41 -42L-54 -46',7,'#4a2412'); D(-22,-60,2.5,'#fff0b0'); D(-41,-41,2.5,'#fff0b0');}); L('M-4 -45Q0 -50 4 -45',5,'#d9a23c');
 /* hat: tall soft cap */
 G('M-56 -78C-50 -130 -26 -170 14 -182C48 -192 82 -172 80 -138C64 -160 42 -158 38 -144C48 -124 52 -102 56 -78Z',P.emerald);
 G('M-72 -74C-44 -100 44 -100 72 -74C60 -60 30 -72 0 -72C-30 -72 -60 -60 -72 -74Z',P.emerald,4.5); trim('M-62 -82C-32 -100 32 -100 62 -82',8); jewel(0,-95,8,P.violet);
 strands(['M-36 -108C-26 -146 0 -168 32 -172','M22 -100C22 -124 14 -144 18 -156'],'#c0ffd860',3); [[-18,-128,8],[14,-150,6],[30,-114,5]].forEach(([x,y,r])=>star(x,y,r,P.gold,2,4,.4)); O(80,-132,9,P.gold,3);
 arm({S:[82,60],E:[162,138],H:[134,116],sleeve:P.violet,band:P.gold,r:[29,22,15]});
 /* bubbling flask */
 at(108,58,()=>{glow(0,6,70,'#8cff7060'); G('M-13 -66L13 -66L13 -30C48 -16 52 38 18 52L-18 52C-52 38 -48 -16 -13 -30Z',P.sky,5); inside('M-13 -66L13 -66L13 -30C48 -16 52 38 18 52L-18 52C-52 38 -48 -16 -13 -30Z',()=>{G('M-60 2Q-30 -12 0 2Q30 16 60 2L60 70L-60 70Z',P.emerald,3); [[-14,22,7],[8,34,5],[18,14,4],[-4,10,3]].forEach(([x,y,r])=>O(x,y,r,P.moss,2));}); G('M-18 -76L18 -76L18 -64L-18 -64Z',P.wood,3); L('M-30 -6Q-28 -20 -14 -28',4,'#ffffffd0'); D(-30,8,3,'#fff');});
 [[104,-20,11],[124,-46,8],[100,-64,6],[118,-92,13]].forEach(([x,y,r])=>{O(x,y,r,P.moss,3); D(x-r*.35,y-r*.35,r*.22,'#f0ffd0');}); spark(140,-22,11,'#e0ffb0');
 cup(108,112,34,1,P.leather);
 /* other hand with a pinch of powder */
 arm({S:[-82,60],E:[-160,138],H:[-106,108],sleeve:P.violet,band:P.gold,r:[29,22,15]}); palm(-104,100,P.skin,.85,-.3); [[-124,52],[-108,40],[-92,58],[-116,26],[-98,20]].forEach(([x,y],i)=>spark(x,y,6+i%3*2,'#fff0a0'));
};
/* 7 Mönch */
ART[7]=()=>{
 /* cloister window + candle */
 G('M-176 120L-176 -70C-176 -128 -146 -156 -130 -168C-114 -156 -84 -128 -84 -70L-84 120Z',P.stone,5); G('M-162 110L-162 -68C-162 -110 -142 -134 -130 -144C-118 -134 -98 -110 -98 -68L-98 110Z',P.navy,4); L('M-130 -144L-130 110M-162 -40L-98 -40M-162 20L-98 20',3.5); star(-146,-78,7,P.gold,2); O(-114,-108,7,P.paper,2);
 L('M96 -40L190 -40',9,'#4a2412'); G('M128 -110L150 -110L150 -42L128 -42Z',P.paper,4); L('M132 -106L132 -86Q136 -80 138 -90',5,'#fff8e0'); glow(139,-132,38,'#ffd86080'); G('M139 -150C152 -134 150 -116 139 -112C128 -116 126 -134 139 -150Z',P.fire,3); G('M112 -42L168 -42L160 -30L120 -30Z',P.gold,3.5);
 /* habit + hood */
 mirror(()=>{G('M-30 -10C-84 -20 -112 30 -96 72C-70 60 -48 46 -32 34Z',P.umber,4.5);});
 G('M-132 205C-132 94 -92 42 -42 30L42 30C92 42 132 94 132 205Z',P.habit);
 mirror(()=>{L('M-78 84C-70 126 -74 168 -86 205',4.5); L('M-108 120C-102 150 -104 180 -110 205',3.5); L('M-44 96C-40 130 -44 170 -48 205',3); L('M-72 96C-64 130 -68 168 -78 200',2,'#e0c09850');});
 neck();
 G('M-62 26C-40 64 40 64 62 26L82 62C44 112 -44 112 -82 62Z',P.umber); strands(['M-58 50C-30 84 30 84 58 50','M-68 66C-34 100 34 100 68 66'],'#00000050',2.5);
 head({w:53});
 /* tonsure */
 mirror(()=>{G('M-8 -100C-40 -100 -60 -78 -56 -40C-50 -30 -46 -34 -48 -48C-46 -70 -32 -84 -8 -88Z',P.brown,4); strands(['M-50 -60C-44 -80 -28 -92 -12 -94','M-52 -46C-52 -60 -46 -72 -38 -80'],'#e0a87070',2.4);});
 glow(-12,-86,20,'#fff8e8a0'); L('M-18 -90Q-6 -96 8 -93',3.5,'#ffffff90');
 eyes({type:'happy'}); brows({type:'raised',color:'#6a3a18',w:8,y:-58}); E(0,-16,12,10,P.pink,3); D(-4,-20,3,'#ffffffb0'); cheeks(-18,33,.6); mouth('grin',3);
 L('M-20 30Q0 40 20 30',2.6,'#a4522f'); L('M-40 -20Q-46 -10 -40 0M40 -20Q46 -10 40 0',2,'#a4522f');
 /* rope with knots */
 L('M-112 150Q0 186 112 150',15,LEAD); L('M-112 150Q0 186 112 150',9,'#e8cf94'); c.setLineDash([2,9]); L('M-112 150Q0 186 112 150',9,'#8a6a34'); c.setLineDash([]);
 L('M-18 170L-26 205M-8 172L-6 205',11,LEAD); L('M-18 170L-26 205M-8 172L-6 205',6,'#e8cf94'); [[-21,184],[-24,200],[-7,190]].forEach(([x,y])=>E(x,y,8,6,P.paper,2.5));
 /* rosary + wooden cross */
 c.setLineDash([0.1,13]); L('M-40 52Q-30 120 0 126Q30 120 40 52',11,LEAD); L('M-40 52Q-30 120 0 126Q30 120 40 52',7,'#c8552c'); c.setLineDash([]); G('M-7 122L7 122L7 136L19 136L19 150L7 150L7 178L-7 178L-7 150L-19 150L-19 136L-7 136Z',P.wood,3.5); jewel(0,143,4,P.ruby);
 /* broom */
 at(112,10,()=>{G('M-7 -150L7 -150L9 70L-9 70Z',P.wood,4); G('M-20 66L20 66L22 88L-22 88Z',P.ruby,4); G('M-22 86L22 86L52 176C20 196 -20 196 -52 176Z',P.gold,4.5); strands(['M-14 92L-34 182','M-6 92L-14 188','M2 92L6 188','M10 92L26 184','M17 92L42 176'],'#8a5410',2.6); trim('M-22 98L22 98',5);},.09);
 hold({S:[82,64],E:[158,126],H:[109,42],angle:.09,rod:8,sleeve:P.habit,band:P.umber,r:[31,25,17]});
 arm({S:[-82,64],E:[-164,70],H:[-124,82],sleeve:P.habit,band:P.umber,r:[31,25,17]});
 /* bucket with suds */
 at(-122,126,()=>{c.beginPath(); c.arc(0,-6,38,Math.PI,TAU); c.strokeStyle=LEAD; c.lineWidth=9; c.stroke(); c.strokeStyle='#8a94a4'; c.lineWidth=4; c.stroke(); G('M-40 -6L40 -6L32 60L-32 60Z',P.wood,4.5); [-18,0,18].forEach(x=>L(`M${x} -4L${x*.85} 58`,2.5)); G('M-39 4L39 4L37 16L-37 16Z',P.iron,3); G('M-35 40L35 40L33 52L-33 52Z',P.iron,3); [[-26,-10,13],[-4,-16,16],[20,-10,12],[34,-4,8],[2,-34,8],[-24,-34,6],[22,-44,5]].forEach(([x,y,r])=>{O(x,y,r,P.water,2.5); D(x-r*.3,y-r*.3,r*.24,'#fff');});});
 grip([-122,84],1.57,-1,P.skin,4,.9);
};
/* 8 Bardin */
ART[8]=()=>{
 /* notes */
 const note=(x,y,s,set)=>at(x,y,()=>{L('M9 4L9 -34Q22 -30 24 -18',6,LEAD); L('M9 4L9 -34Q22 -30 24 -18',2.5,'#fff0b0'); E(0,6,11,8,set,3,-.4);},0,s);
 note(-138,-60,1.2,P.gold); note(-112,-122,.9,P.sky); note(126,-108,1.1,P.rose); note(148,-36,.85,P.gold); note(-154,20,.8,P.rose);
 /* hair */
 G('M-60 -70C-112 -50 -84 -14 -112 10C-86 14 -104 50 -76 58C-92 80 -62 100 -44 82L44 82C62 100 92 80 76 58C104 50 86 14 112 10C84 -14 112 -50 60 -70Z',P.orange);
 strands(['M-76 -30C-96 -8 -70 8 -92 22','M-64 0C-80 22 -58 40 -78 62','M76 -30C96 -8 70 8 92 22','M64 0C80 22 58 40 78 62','M-48 30C-58 52 -42 66 -52 84','M48 30C58 52 42 66 52 84'],'#ffd08080',3);
 /* doublet with slashed puffed sleeves */
 G('M-84 205C-86 100 -62 48 -34 34L34 34C62 48 86 100 84 205Z',P.wine);
 mirror(()=>{O(-84,86,40,P.teal); [-.7,-.25,.2,.65].forEach(a=>L(`M${-84+Math.sin(a)*38} ${58}Q${-84+Math.sin(a)*52} 90 ${-84+Math.sin(a)*30} 116`,7,'#f4e2b0')); trim('M-112 112Q-84 132 -54 110',8); G('M-110 122C-118 150 -120 180 -116 205L-78 205C-78 172 -72 146 -60 122Z',P.teal,4);});
 trim('M-20 60L-30 205',8); trim('M20 60L30 205',8); L('M-14 74L14 92M14 74L-14 92M-16 96L16 114M16 96L-16 114',3,'#ffe47c');
 neck();
 G('M-38 30Q0 74 38 30L30 26L-30 26Z',P.white,3.5); L('M-20 32Q0 54 20 32',3,'#e9b23e'); jewel(0,56,7,P.teal);
 head({fem:true}); eyes({type:'open',lash:true,iris:'#2e7a50'}); brows({color:'#a4440e',w:5,type:'raised'}); nose({s:.8}); cheeks(-18,30,.45);
 F('M-14 0Q0 -6 14 0Q10 18 0 19Q-10 18 -14 0Z','#5c101e'); F('M-11 1Q0 -2 11 1L9 5Q0 7 -9 5Z','#fffbef'); E(0,13,6,4,[['#e0606a','#b42c40']],0); L('M-14 0Q0 -7 14 0Q10 18 0 19Q-10 18 -14 0Z',3.5,'#8a1c2c');
 mirror(()=>{G('M-4 -104C-34 -98 -52 -76 -52 -40C-52 -20 -66 -14 -60 4C-78 -4 -78 -30 -68 -42C-76 -80 -44 -108 -4 -110Z',P.orange,4); O(-52,6,7,P.gold,3);});
 /* feathered hat */
 G('M40 -116C70 -190 150 -196 172 -148C140 -160 118 -148 122 -132C102 -144 84 -130 88 -112C76 -124 62 -120 56 -104Z',P.white,4.5); strands(['M48 -112C80 -160 122 -180 164 -154','M80 -150L96 -136M104 -164L120 -150M128 -168L142 -154'],'#90a0b0',2.5);
 G('M-52 -90C-56 -150 40 -168 56 -96Z',P.teal);
 G('M-108 -76C-84 -112 -30 -106 0 -106C44 -106 86 -122 112 -100C100 -74 56 -84 8 -82C-40 -80 -80 -52 -108 -76Z',P.teal); trim('M-100 -76C-68 -68 -40 -90 8 -92C52 -92 90 -84 108 -98',6);
 trim('M-50 -106C-20 -120 30 -122 56 -104',8); jewel(40,-116,9,P.ruby); strands(['M-36 -134Q0 -154 36 -134'],'#c0fff060',3);
 /* lute */
 at(6,132,()=>{
  G('M30 -40L152 -112L166 -90L48 -12Z',P.wood,4.5); G('M148 -112L168 -142L196 -128L168 -88Z',P.umber,4); [[164,-134],[178,-122],[156,-120],[170,-108]].forEach(([x,y])=>O(x,y,5,P.gold,2.5)); L('M62 -46L70 -30M84 -60L92 -44M106 -72L114 -58M128 -86L136 -72',2.5,'#e9b23e');
  G('M46 -28C60 4 30 66 -28 68C-86 70 -108 20 -86 -14C-66 -44 -30 -36 -8 -42C12 -52 36 -52 46 -28Z',P.amber,6); trim('M38 -26C48 6 22 56 -28 58C-76 58 -96 18 -76 -10C-58 -34 -28 -28 -6 -34C12 -42 30 -44 38 -26Z',5);
  O(-30,8,22,P.umber,4); c.beginPath(); c.arc(-30,8,14,0,TAU); c.strokeStyle='#e9b23e'; c.lineWidth=3; c.stroke(); for(let a=0;a<6;a++)L(`M-30 8L${-30+Math.cos(a)*14} ${8+Math.sin(a)*14}`,2,'#e9b23e');
  G('M-82 22L-62 -2L-54 4L-74 30Z',P.umber,3); [-6,0,6,12].forEach(o=>L(`M${-72+o*.5} ${16+o}L${150+o*.6} ${-106+o}`,1.3,'#fff8d8'));
 });
 hold({S:[76,62],E:[156,132],H:[108,66],angle:1.03,rod:12,sleeve:P.teal,band:P.white,r:[24,18,12],s:.92});
 arm({S:[-84,86],E:[-128,160],H:[-52,142],sleeve:P.teal,band:P.white,r:[25,18,12]});
 at(-44,139,()=>{[[18,-9,1.35],[22,3,1.55],[20,15,1.75],[14,25,1.95]].forEach(([x,y,a])=>E(x,y,6,16,P.skin,3,a)); E(0,4,19,17,P.skin,4); E(6,-14,7,15,P.skin,3.5,1.1);},.12);
};
/* 9 Schmied */
ART[9]=()=>{
 /* forge */
 G('M-200 -40C-190 -108 -128 -124 -100 -86L-96 80L-200 80Z',P.stone,5); G('M-180 -20C-168 -70 -128 -80 -114 -52L-112 60L-180 60Z',P.black,4); glow(-148,24,80,'#ff8a10a0'); G('M-172 52C-178 10 -156 16 -154 -22C-138 4 -126 2 -130 -30C-108 4 -114 34 -122 52Z',P.fire,3.5); G('M-160 52C-160 28 -146 34 -144 8C-134 26 -126 34 -132 52Z',P.amber,2.5);
 [[-118,-90],[-140,-112],[-96,-124],[148,-112],[170,-60],[132,-140],[-168,-84]].forEach(([x,y],i)=>spark(x,y,5+i%3*2,'#ffd060'));
 /* huge hammer behind shoulder */
 at(96,-44,()=>{G('M-9 -40L9 -40L12 140L-12 140Z',P.wood,4.5); G('M-52 -84L52 -84L58 -74L58 -44L52 -34L-52 -34L-58 -44L-58 -74Z',P.iron,6); G('M-34 -84L-20 -84L-20 -34L-34 -34Z',P.steel,3.5); G('M20 -84L34 -84L34 -34L20 -34Z',P.steel,3.5); L('M-48 -74L-40 -74M40 -74L48 -74',4,'#ffffffa0'); D(0,-59,7,'#2a303c'); D(0,-59,3,'#c0c8d4'); [30,50,70].forEach(y=>L(`M-10 ${y}L10 ${y+8}`,3,'#4a2412'));},.34);
 /* torso */
 G('M-136 205C-140 84 -100 34 -46 24L46 24C100 34 140 84 136 205Z',P.ruby);
 G('M-30 24L0 72L30 24Z',P.tan,4);
 G('M-62 78L62 78L80 205L-80 205Z',P.umber); L('M-58 80L-40 26M58 80L40 26',13,LEAD); L('M-58 80L-40 26M58 80L40 26',8,'#8a5030'); [[-54,86],[54,86],[-60,108],[60,108]].forEach(([x,y])=>O(x,y,5,P.gold,2.5));
 G('M-44 132L44 132L48 180L-48 180Z',P.leather,4); c.setLineDash([3,7]); L('M-40 138L40 138L42 174L-42 174Z',2,'#e8c080'); c.setLineDash([]);
 G('M-32 112L-20 112L-18 150L-30 150Z',P.iron,3); G('M-38 100L-14 100L-14 114L-38 114Z',P.iron,3); G('M16 118L24 118L20 150L14 150Z',P.iron,3); O(20,113,8,P.steel,3);
 neck(P.tan,33);
 head({w:55,skin:P.tan});
 G('M-56 -66C-52 -118 52 -118 56 -66C30 -84 -30 -84 -56 -66Z',P.ruby); trim('M-54 -70C-28 -88 28 -88 54 -70',6); G('M48 -78C76 -92 96 -76 90 -52C82 -66 68 -66 56 -62Z',P.ruby,3.5); G('M52 -68C70 -62 76 -44 70 -28C66 -46 58 -52 48 -54Z',P.wine,3.5); [[-30,-94],[0,-100],[30,-94],[-15,-86],[15,-86]].forEach(([x,y])=>D(x,y,3,'#ffe0b0'));
 eyes({iris:'#3a2a1a'}); brows({type:'angry',color:'#23100a',w:11,y:-58}); nose({s:1.35}); cheeks(-18,34,.35);
 F('M-44 -14Q-32 -20 -26 -10Q-34 -4 -42 -6Z','#2a160c40'); F('M24 -66Q36 -68 40 -58Q30 -56 22 -60Z','#2a160c40');
 /* braided beard */
 G('M-55 -34C-74 20 -56 68 -30 80L-18 68L0 84L18 68L30 80C56 68 74 20 55 -34C40 -6 22 -6 0 -2C-22 -6 -40 -6 -55 -34Z',P.umber);
 for(const x of [-28,28]){for(let i=0;i<4;i++){E(x+(i%2?4:-4),86+i*17,13,11,P.umber,3.5,i%2?.6:-.6); L(`M${x-4} ${80+i*17}Q${x+1} ${86+i*17} ${x+6} ${91+i*17}`,2,'#c8906070');} G(`M${x-13} 146L${x+13} 146L${x+11} 160L${x-11} 160Z`,P.gold,3); G(`M${x-10} 160L${x+10} 160L${x+4} 180L${x-4} 180Z`,P.umber,3);}
 strands(['M-44 8C-48 36 -40 56 -28 66','M-22 24C-26 46 -18 62 -12 68','M22 24C26 46 18 62 12 68','M44 8C48 36 40 56 28 66','M0 30L0 70'],'#c8906060',3);
 mouth('smile',8);
 mirror(()=>{G('M0 -8C-14 -18 -38 -16 -50 0C-58 14 -56 30 -48 38C-46 18 -34 12 -24 12C-14 10 -6 8 0 2Z',P.umber,3.5); L('M-8 -4Q-28 -4 -42 12',2,'#c8906070');});
 arm({S:[-72,92],E:[-140,196],H:[-121,96],sleeve:P.ruby,bare:P.tan,band:P.wine,r:[33,25,18]});
 /* tongs with a glowing horseshoe */
 glow(-126,6,62,'#ff9a20b0');
 L('M-124 176L-132 52',13,LEAD); L('M-124 176L-132 52',7,'#aab6c6'); L('M-102 174L-120 52',13,LEAD); L('M-102 174L-120 52',7,'#8a94a4');
 L('M-132 52L-142 30M-120 52L-110 30',13,LEAD); L('M-132 52L-142 30M-120 52L-110 30',7,'#aab6c6'); O(-126,56,8,P.gold,3);
 G('M-150 30C-172 -30 -82 -36 -98 24L-108 42L-124 36L-113 18C-108 -8 -142 -10 -138 14L-128 34L-144 44Z',P.fire,4.5);
 [[-148,4],[-138,-14],[-116,-16],[-104,0]].forEach(([x,y])=>D(x,y,3.2,'#8a2a08')); spark(-90,-22,11,'#ffd060'); spark(-160,-22,8,'#ffd060');
 grip([-121,94],-.09,-1,P.tan,15,1.12);
 hold({S:[110,86],E:[146,168],H:[63,62],angle:.34,rod:10,skin:P.tan,sleeve:P.ruby,bare:P.tan,band:P.wine,r:[33,25,18],s:1.12});
};
/* 10 Kräuterfrau */
ART[10]=()=>{
 /* drying herbs + mushrooms */
 L('M-200 -156Q0 -130 200 -156',6,'#6a3e26');
 [[-140,-148],[-98,-142],[102,-142],[144,-148]].forEach(([x,y],i)=>{L(`M${x} ${y}L${x} ${y+22}`,3,'#e8cf94'); for(const a of [-.5,-.17,.17,.5]){L(`M${x} ${y+22}Q${x+a*20} ${y+44} ${x+a*44} ${y+68}`,3,'#2e4a14'); [.45,.7,.95].forEach(t=>E(x+a*44*t,y+22+46*t,5,9,i%2?P.moss:P.emerald,2,-a));} E(x,y+24,8,5,P.ruby,2);});
 const shroom=(x,y,s)=>at(x,y,()=>{G('M-9 0L9 0L12 30L-12 30Z',P.paper,3.5); G('M-30 4C-30 -36 30 -36 30 4C10 -4 -10 -4 -30 4Z',P.ruby,4); [[-14,-14,5],[4,-20,4],[16,-8,4]].forEach(([a,b,r])=>D(a,b,r,'#fff8e8'));},0,s);
 shroom(152,86,1); shroom(174,110,.7);
 /* hood + shawl */
 G('M-78 -20C-112 -168 112 -168 78 -20C86 30 66 54 40 56L-40 56C-66 54 -86 30 -78 -20Z',P.emerald);
 G('M-122 205C-124 100 -90 48 -40 34L40 34C90 48 124 100 122 205Z',P.plum);
 mirror(()=>{G('M-40 34C-92 42 -130 92 -128 160C-90 130 -50 120 -6 124C-22 94 -34 62 -40 34Z',P.moss); trim('M-124 154C-88 128 -50 118 -10 122',7); for(const [x,y] of [[-104,120],[-78,100],[-56,74],[-46,104],[-90,138]])E(x,y,5,9,P.emerald,2,.7); L('M-70 56Q-96 90 -100 120',3);});
 neck();
 L('M-22 40Q0 70 22 40',3,'#e8cf94'); at(0,78,()=>{G('M0 -16C14 -6 14 10 0 18C-14 10 -14 -6 0 -16Z',P.sky,3.5); D(-4,-4,3,'#fff');});
 /* silver hair */
 mirror(()=>{G('M-30 -96C-64 -86 -70 -44 -62 -10C-70 12 -58 30 -70 46C-46 46 -44 20 -50 4C-50 -30 -46 -70 -16 -88Z',P.silver,4); strands(['M-52 -70C-62 -40 -58 -20 -56 0','M-58 10C-60 24 -58 34 -62 40'],'#68707890',2);});
 head({fem:true,w:47}); eyes({iris:'#4a7a3a',lash:true}); brows({type:'kind',color:'#9aa0a8',w:6}); nose({s:.95}); mouth('smile',4); cheeks(-17,28,.45);
 L('M-20 -74Q0 -79 20 -74M-14 -81Q0 -84 14 -81',1.8,'#a4522f80'); mirror(()=>{L('M-36 -40L-44 -44M-36 -36L-45 -35M-35 -32L-43 -27',1.8,'#a4522f'); L('M-24 -4Q-28 6 -22 14',1.8,'#a4522f80');});
 G('M-50 -68C-48 -112 -10 -112 0 -92C10 -112 48 -112 50 -68C30 -90 -30 -90 -50 -68Z',P.silver,4); strands(['M-40 -82Q-20 -100 -4 -90','M40 -82Q20 -100 4 -90'],'#68707890',2);
 /* flower wreath */
 for(let i=0;i<9;i++){const a=Math.PI*(1.1+i*.1), x=Math.cos(a)*60, y=-52+Math.sin(a)*52; E(x-6,y+6,6,12,P.emerald,2.5,a); E(x+8,y+4,6,12,P.moss,2.5,a+1.2); if(i%2===0){const s=[P.rose,P.white,P.violet,P.white,P.rose][i/2]; for(let p=0;p<5;p++)O(x+Math.cos(p*1.257)*9,y+Math.sin(p*1.257)*9,6.5,s,2); O(x,y,5,P.gold,2);} else {O(x,y,5,P.ruby,2);}}
 /* lavender sprig */
 at(-110,70,()=>{for(const [a,h] of [[-.32,112],[-.06,130],[.2,108]]){L(`M0 40Q${a*40} ${-h*.4} ${a*h} ${-h}`,7,LEAD); L(`M0 40Q${a*40} ${-h*.4} ${a*h} ${-h}`,3.5,'#5fbd52'); for(let i=0;i<6;i++){const t=.56+i*.085; E(a*h*t+(i%2?7:-7),-h*t+(1-t)*14,6,9,P.violet,2,i%2?.6:-.6);} E(a*h,-h-8,5,9,P.violet,2);} G('M-10 24L10 24L8 40L-8 40Z',P.ruby,3);});
 hold({S:[-78,66],E:[-156,148],H:[-108,104],rod:7,sleeve:P.moss,band:P.plum,r:[27,20,13]});
 /* basket */
 at(98,142,()=>{c.beginPath(); c.arc(0,0,52,Math.PI,TAU); c.strokeStyle=LEAD; c.lineWidth=15; c.stroke(); c.strokeStyle='#c4884a'; c.lineWidth=8; c.stroke();
  for(const [x,y,a,s] of [[-42,-10,-.8,P.emerald],[-26,-20,-.4,P.moss],[-8,-24,0,P.emerald],[34,-18,.6,P.moss],[46,-6,1,P.emerald]])E(x,y,9,22,s,3,a);
  shroom(14,-26,.75); [[-30,-6],[-18,-10],[-26,-16],[30,-4]].forEach(([x,y])=>O(x,y,7,P.ruby,2.5));
  G('M-58 0L58 0L44 58L-44 58Z',P.wood,5); for(let y=14;y<54;y+=14)L(`M${-56+y*.24} ${y}L${56-y*.24} ${y}`,3); for(let x=-40;x<=40;x+=16)L(`M${x} 2L${x*.8} 56`,2.5,'#6a3e26'); G('M-62 -6L62 -6L60 8L-60 8Z',P.brown,4);});
 hold({S:[86,66],E:[168,134],H:[135,105],angle:-.79,rod:6,sleeve:P.moss,band:P.plum,r:[27,20,13]});
 /* a little cat on her shoulder */
 at(96,28,()=>{G('M-26 40C-34 -6 34 -6 26 40Z',P.black,4); O(0,-10,24,P.black,4); G('M-22 -18L-26 -46L-4 -32Z',P.black,3.5); G('M22 -18L26 -46L4 -32Z',P.black,3.5); E(-9,-12,6,7,P.gold,2); E(9,-12,6,7,P.gold,2); E(-9,-12,2,5,P.black,0); E(9,-12,2,5,P.black,0); D(0,-1,3,'#f08890'); L('M-6 4L-26 2M-6 7L-24 12M6 4L26 2M6 7L24 12',1.4,'#e8e8f0'); L('M24 34C52 36 54 8 38 4',9,LEAD); L('M24 34C52 36 54 8 38 4',5,'#32242c');});
};
/* 11 Bäcker */
ART[11]=()=>{
 /* brick oven */
 G('M-176 120L-176 -40C-176 -192 176 -192 176 -40L176 120Z',P.ruby,6);
 for(let i=0;i<=12;i++){const a=Math.PI+i*Math.PI/12; L(`M${Math.cos(a)*128} ${-40+Math.sin(a)*112}L${Math.cos(a)*176} ${-40+Math.sin(a)*152}`,4);} L('M-176 0L-128 0M-176 44L-128 44M176 0L128 0M176 44L128 44',4);
 G('M-128 120L-128 -40C-128 -154 128 -154 128 -40L128 120Z',P.black,5); glow(0,90,170,'#ff8a10b0');
 for(const [x,h] of [[-104,74],[-78,44],[84,52],[108,80]])G(`M${x-22} 100C${x-28} ${100-h*.6} ${x} ${100-h*.6} ${x-4} ${100-h}C${x+20} ${100-h*.55} ${x+30} ${100-h*.3} ${x+20} 100Z`,P.fire,3);
 /* shirt + apron */
 G('M-112 205C-114 100 -80 48 -38 34L38 34C80 48 114 100 112 205Z',P.white);
 G('M-58 92L58 92L68 205L-68 205Z',P.paper); trim('M-58 92L58 92',6); L('M-56 94L-30 42M56 94L30 42',10,LEAD); L('M-56 94L-30 42M56 94L30 42',6,'#d0303c');
 G('M-40 130L40 130L38 172L-38 172Z',P.white,3.5); L('M-24 130L-28 116M-24 130L-16 118',4,'#d9b060'); [[-36,108],[30,116],[42,154],[-48,170],[20,186],[-8,120]].forEach(([x,y],i)=>glow(x,y,9+i%3*3,'#ffffffb0'));
 neck();
 G('M-34 30L-8 58L0 36L8 58L34 30L26 24L-26 24Z',P.white,3.5); [54,70].forEach(y=>O(0,y+8,4,P.gold,2));
 head({w:51}); eyes({iris:'#3a78b0'}); brows({type:'raised',color:'#c88a20',w:7}); nose(); mouth('grin',3); cheeks(-18,32,.55);
 for(let i=0;i<14;i++){const x=(i%2?1:-1)*(18+rnd()*20), y=-26+rnd()*14; D(x,y,1.6,'#b06a3090');}
 /* curls */
 mirror(()=>{[[-48,-70,14],[-56,-50,13],[-54,-28,11],[-34,-80,13],[-16,-84,12]].forEach(([x,y,r])=>{O(x,y,r,P.gold,3.5); c.beginPath(); c.arc(x,y,r*.5,0,4.4); c.strokeStyle='#8a5410'; c.lineWidth=2.2; c.stroke();});});
 glow(30,-4,12,'#ffffffa0');
 /* toque */
 G('M-48 -96C-92 -96 -100 -154 -56 -158C-58 -194 -6 -204 8 -178C30 -204 82 -188 68 -156C106 -148 92 -96 50 -96Z',P.white,5.5); strands(['M-36 -100C-44 -124 -52 -140 -56 -154','M0 -100C-2 -126 2 -152 8 -176','M36 -100C46 -124 58 -140 68 -154'],'#90a0b0a0',3);
 G('M-52 -102L52 -102L54 -76C20 -90 -20 -90 -54 -76Z',P.white,4.5); trim('M-52 -90C-20 -102 20 -102 52 -90',5);
 /* loaf on the peel */
 at(0,152,()=>{G('M-18 30L18 30L22 62L-22 62Z',P.wood,4); G('M-118 14L118 14L104 36L-104 36Z',P.wood,5); G('M-96 16C-102 -44 -48 -66 0 -66C48 -66 102 -44 96 16C50 28 -50 28 -96 16Z',[['#f4b450','#8a460e']],6);
  for(const x of [-46,0,46]){G(`M${x-22} -40C${x-6} -56 ${x+14} -52 ${x+22} -40C${x+8} -32 ${x-6} -30 ${x-22} -40Z`,P.paper,3.5);} [[-70,-8],[-30,-6],[14,-12],[62,-4],[40,6],[-52,8],[0,4]].forEach(([x,y])=>E(x,y,3,5,P.paper,1.5,.6));});
 for(const k of [-1,1])hold({S:[k*80,62],E:[k*154,128],H:[k*108,176],angle:1.57,rod:10,sleeve:P.white,bare:P.skin,band:P.white,r:[29,21,14]});
 [[-64,56],[68,48],[14,62]].forEach(([x,y])=>L(`M${x} ${y+34}Q${x-10} ${y+18} ${x} ${y+6}Q${x+8} ${y-4} ${x} ${y-16}`,3.5,'#fff8e8a0'));
 /* wheat + pretzel */
 mirror(()=>{L('M-164 205Q-156 100 -134 34',3.5,'#d9a23c'); for(let i=0;i<5;i++){E(-134-i*5-7,42+i*14,5,11,P.gold,2,-.6); E(-134-i*4+6,44+i*14,5,11,P.gold,2,.6);} E(-132,24,5,12,P.gold,2,.2);});
 at(132,-10,()=>{L('M0 -40L0 -18',3,'#e8cf94'); const d='M-6 20C-46 4 -34 -26 -12 -18C8 -10 14 12 20 22M6 20C46 4 34 -26 12 -18C-8 -10 -14 12 -20 22'; L(d,17,LEAD); L(d,11,'#c8701e'); L(d,3,'#ffc870'); [[-28,-6],[28,-6],[0,0],[-12,-14],[12,-14]].forEach(([x,y])=>D(x,y,2.2,'#fff'));});
};

/* 12 Diebin */
ART[12]=()=>{
 /* moon over roofs */
 O(-118,-112,34,P.paper,4.5); O(-104,-120,27,P.navy,3); [[96,-150],[140,-100],[60,-166],[-62,-160],[166,-40]].forEach(([x,y],i)=>spark(x,y,6+i%3*2));
 G('M-200 70L-156 20L-112 70L-112 150L-200 150Z',P.plum,4.5); G('M100 90L140 36L176 74L176 46L190 46L190 90L200 100L200 150L100 150Z',P.plum,4.5); [[-170,82],[-140,100],[128,96],[166,112]].forEach(([x,y])=>G(`M${x-7} ${y}L${x+7} ${y}L${x+7} ${y+16}L${x-7} ${y+16}Z`,P.amber,3));
 /* hood */
 G('M-84 14C-116 -80 -74 -152 -16 -170C4 -196 44 -188 50 -168C36 -172 28 -166 28 -158C92 -134 112 -60 84 14C92 50 60 66 40 60L-40 60C-60 66 -92 50 -84 14Z',P.violet);
 G('M-64 0C-86 -70 -46 -132 0 -132C46 -132 86 -70 64 0C66 34 40 50 0 50C-40 50 -66 34 -64 0Z',P.plum,4.5);
 /* cloak, corset */
 G('M-124 205C-124 92 -90 42 -40 30L40 30C90 42 124 92 124 205Z',P.violet);
 G('M-46 66C-20 84 20 84 46 66L52 205L-52 205Z',P.black); for(let y=96;y<190;y+=20){L(`M-16 ${y}L16 ${y+14}M16 ${y}L-16 ${y+14}`,2.6,'#c8a0e0'); D(-18,y,3.5,'#e9b23e'); D(18,y,3.5,'#e9b23e');}
 neck();
 mirror(()=>{G('M-42 28C-86 44 -108 100 -104 205L-68 205C-64 130 -44 90 -10 82C-24 66 -36 48 -42 28Z',P.plum,4.5); trim('M-38 34C-30 56 -22 70 -12 80C-46 90 -66 130 -70 205',6);});
 L('M-64 100L58 168',11,LEAD); L('M-64 100L58 168',6,'#8a5030'); G('M-12 124L12 132L6 152L-18 144Z',P.gold,3.5);
 /* dark hair */
 mirror(()=>{G('M-20 -96C-58 -82 -64 -40 -56 -6C-64 14 -48 28 -62 46C-36 44 -30 22 -42 4C-46 -30 -40 -66 -10 -84Z',P.black,4); strands(['M-46 -66C-56 -40 -52 -18 -48 0','M-52 10C-50 24 -48 32 -54 40'],'#a080c060',2);});
 head({fem:true,w:47}); shade('M-52 -100L52 -100L52 -44L-52 -44Z',0,-44,0,-92,'#2a0a3080'); eyes({type:'sly',lash:true,iris:'#3aa860'}); brows({type:'sly',color:'#1c0a14',w:5}); nose({s:.8}); mouth('smirk',6);
 F('M-13 7Q2 13 16 0Q6 17 -13 7Z','#b41f34'); D(-26,-10,2.4,'#4a2010'); mirror(()=>L('M-34 -44Q-28 -52 -12 -50',5,'#7a4aa840'));
 G('M-46 -82C-16 -112 20 -110 50 -76C22 -90 -6 -86 -14 -64C-18 -80 -32 -84 -46 -82Z',P.black,4); strands(['M-34 -88C-10 -102 22 -100 40 -84'],'#a080c060',2.4);
 trim('M-62 -30C-70 -92 -36 -130 0 -130C36 -130 70 -92 62 -30',7); jewel(0,-132,7,P.violet);
 c.beginPath(); c.arc(-48,6,10,0,TAU); c.strokeStyle='#ffd45a'; c.lineWidth=4; c.stroke();
 /* golden key held up */
 at(106,4,()=>{glow(0,-52,52,'#ffe06080'); O(0,-58,25,P.gold,4.5); O(0,-58,11,P.navy,3); [[0,-88],[-29,-58],[29,-58]].forEach(([x,y])=>O(x,y,8,P.gold,3)); G('M-7 -34L7 -34L7 66L-7 66Z',P.gold,4); G('M7 34L30 34L30 46L18 46L18 52L30 52L30 64L7 64Z',P.gold,3.5); E(0,-24,13,6,P.gold,3); E(0,20,11,5,P.gold,3); L('M-2 -24L-2 58',2.5,'#fff8d0');},.16);
 hold({S:[76,60],E:[154,134],H:[99,47],angle:.16,rod:7,sleeve:P.violet,band:P.black,r:[27,19,13]});
 spark(142,-92,13); spark(84,-58,8);
 arm({S:[-78,60],E:[-160,128],H:[-102,74],sleeve:P.violet,band:P.black,r:[27,19,13]});
 /* loot */
 at(-102,112,()=>{G('M-18 -26C-52 4 -46 54 0 56C46 54 52 4 18 -26Z',P.leather,5); G('M-24 -46L-10 -34L0 -48L10 -34L24 -46L18 -22L-18 -22Z',P.leather,3.5); L('M-20 -24Q0 -16 20 -24',6,'#e9b23e'); coin(0,18,17); strands(['M-30 14Q-26 40 -8 46'],'#ffd0a060',3.5);});
 grip([-102,74],-.15,-1,P.skin,8); coin(-58,172,13); coin(-84,186,11); coin(-144,170,12);
 at(48,176,()=>{G('M-5 -52L5 -52L5 -10L-5 -10Z',P.leather,3); G('M-16 -12L16 -12L16 -4L-16 -4Z',P.gold,3); G('M-7 -4L7 -4L0 34Z',P.silver,3); O(0,-58,7,P.gold,2.5);},-.5);
};
/* 13 Magier */
ART[13]=()=>{
 [[-156,-96],[-118,-154],[128,-150],[166,-74],[-170,-10],[150,30],[-92,-108],[92,-112]].forEach(([x,y],i)=>i%3?spark(x,y,7+i%4*2,'#cfe8ff'):star(x,y,9,P.gold,2.5));
 G('M-160 -76C-136 -74 -122 -54 -128 -32C-136 -50 -150 -58 -166 -52C-158 -58 -156 -68 -160 -76Z',P.paper,3);
 /* robe */
 G('M-136 205C-138 92 -96 40 -42 28L42 28C96 40 138 92 136 205Z',P.navy);
 [[-104,104,11],[-72,148,8],[-112,166,7],[104,100,9],[76,160,11],[112,180,6],[-54,88,6],[58,96,7],[-30,184,8],[34,188,6]].forEach(([x,y,r])=>star(x,y,r,P.gold,2.5));
 G('M-118 132C-104 122 -90 128 -88 140C-100 136 -110 140 -112 148C-124 146 -126 136 -118 132Z',P.paper,2.5);
 G('M-26 66L26 66L38 205L-38 205Z',P.sapphire); trim('M-26 66L-38 205',9); trim('M26 66L38 205',9);
 L('M-124 156Q0 188 124 156',15,LEAD); L('M-124 156Q0 188 124 156',9,'#e9b23e'); c.setLineDash([3,8]); L('M-124 156Q0 188 124 156',9,'#8a5410'); c.setLineDash([]); jewel(0,171,13,P.sky);
 G('M40 168C26 188 30 205 52 205C74 205 78 188 64 168Z',P.leather,4); L('M40 172L64 172',5,'#e9b23e');
 neck();
 mirror(()=>{G('M-38 24C-66 8 -96 14 -100 58C-80 72 -56 70 -38 60Z',P.sapphire,4.5); trim('M-96 20C-108 44 -96 68 -40 60',6);});
 /* long hair */
 mirror(()=>{G('M-44 -74C-72 -58 -66 -20 -80 4C-86 26 -70 40 -76 56C-52 52 -48 30 -46 10L-40 -50Z',P.white,4); strands(['M-56 -54C-64 -30 -66 -8 -72 4','M-62 18C-68 32 -64 40 -68 50','M-50 -20C-54 0 -54 18 -58 34'],'#80889890',2);});
 head({w:47}); eyes({iris:'#2a86c8',y:-40}); brows({type:'calm',color:'#f4f2ea',w:11,y:-57}); nose({s:1.25}); cheeks(-18,29,.3); mirror(()=>L('M-34 -38L-43 -41M-34 -33L-42 -30',1.8,'#a4522f'));
 /* great beard */
 G('M-44 -24C-66 30 -52 80 -36 104C-44 112 -34 130 -20 126C-24 152 -4 168 8 184C4 164 22 152 22 128C38 132 46 112 36 104C52 80 66 30 44 -24C28 8 14 -6 0 2C-14 -6 -28 8 -44 -24Z',P.white,5);
 [['M-34 26C-46 56 -40 84 -26 100C-30 78 -26 56 -18 40Z'],['M34 26C46 56 40 84 26 100C30 78 26 56 18 40Z'],['M-12 40C-20 80 -18 112 -6 136C-2 108 4 80 2 46Z'],['M14 56C20 84 16 112 6 134C20 122 28 96 24 70Z']].forEach(([d])=>G(d,P.silver,2.5));
 strands(['M-32 6C-44 34 -46 60 -36 86','M32 6C44 34 46 60 36 86','M-6 30C-10 70 -4 96 -10 118','M10 30C12 60 8 84 14 100','M0 128C-4 148 2 162 6 172'],'#80889890',2);
 mouth('smile',5);
 mirror(()=>{G('M0 -10C-12 -20 -36 -16 -50 6C-58 22 -54 40 -64 52C-44 46 -40 24 -28 16C-16 8 -8 8 0 0Z',P.white,3.5); strands(['M-8 -8C-30 -8 -42 14 -52 36'],'#80889890',2);});
 /* the hat: tall, bent tip, moon and stars, buckled band */
 G('M-62 -82C-52 -122 -34 -156 -10 -178C8 -204 46 -214 74 -196C96 -182 100 -160 92 -144C84 -166 66 -174 48 -164C36 -156 34 -146 40 -132C50 -112 58 -98 62 -82Z',P.sapphire,5.5);
 strands(['M-40 -102C-30 -140 -4 -176 30 -188','M46 -96C36 -116 24 -132 26 -152','M30 -188C50 -194 72 -188 82 -174'],'#9cc8ff70',3.5);
 G('M-20 -150C-2 -156 8 -138 0 -124C-2 -138 -12 -142 -22 -138C-14 -138 -16 -146 -20 -150Z',P.gold,2.5); star(22,-118,11,P.gold,2.5); star(-30,-116,7,P.gold,2); star(14,-168,6,P.gold,2); star(58,-182,7,P.gold,2); O(93,-140,8,P.gold,3); L('M93 -132L93 -120',2.5,'#e9b23e'); star(93,-114,8,P.paper,2);
 G('M-60 -102C-30 -114 30 -114 60 -102L62 -80C30 -94 -30 -94 -62 -80Z',P.plum,4.5); G('M-13 -112L13 -112L13 -82L-13 -82Z',P.gold,4); jewel(0,-97,7,P.sky); mirror(()=>[-32,-48].forEach(x=>star(x,-93-(x===-48?-3:2),6,P.gold,1.5,4,.4)));
 G('M-102 -68C-72 -94 -36 -92 0 -92C36 -92 72 -94 102 -68C90 -56 60 -70 0 -70C-60 -70 -90 -56 -102 -68Z',P.sapphire,5); trim('M-96 -68C-60 -86 60 -86 96 -68',6);
 /* staff with crystal */
 G('M-126 -86L-112 -86C-104 -10 -124 80 -110 205L-124 205C-138 80 -118 -10 -126 -86Z',P.wood,4); L('M-118 -40Q-112 -30 -118 -18M-116 130Q-110 140 -116 152',3,'#4a2412');
 glow(-119,-116,62,'#8ce0ffb0'); G('M-119 -154L-100 -122L-119 -88L-138 -122Z',P.sky,4); L('M-119 -154L-119 -88M-138 -122L-100 -122',2,'#ffffffa0'); D(-126,-128,4,'#fff');
 G('M-122 -84C-148 -90 -150 -116 -138 -132C-138 -110 -130 -100 -119 -96C-108 -100 -100 -110 -100 -132C-88 -116 -90 -90 -116 -84Z',P.gold,4);
 hold({S:[-84,58],E:[-156,142],H:[-119,56],angle:-.04,rod:7,sleeve:P.navy,band:P.gold,r:[29,24,18]});
 /* casting an hourglass */
 glow(112,6,62,'#bfe4ff90');
 at(112,4,()=>{G('M-18 -30L18 -30C18 -12 4 -6 3 0C4 6 18 12 18 30L-18 30C-18 12 -4 6 -3 0C-4 -6 -18 -12 -18 -30Z',P.sky,3.5); G('M-10 -18L10 -18L0 -4Z',P.gold,1.5); G('M-13 28L13 28L0 14Z',P.gold,1.5); L('M0 -4L0 16',2,'#ffd45a'); G('M-24 -40L24 -40L24 -30L-24 -30Z',P.gold,3.5); G('M-24 30L24 30L24 40L-24 40Z',P.gold,3.5);},.18);
 for(let i=0;i<9;i++){const a=i/9*TAU; spark(112+Math.cos(a)*48,6+Math.sin(a)*52,4+i%3*2.5,'#e8f6ff');}
 arm({S:[84,58],E:[162,136],H:[108,94],sleeve:P.navy,band:P.gold,r:[29,24,18]}); palm(108,84,P.skin,.95,0);
};
/* 14 Jägerin */
ART[14]=()=>{
 /* forest */
 for(const [x,y,s] of [[-156,40,1.15],[-108,10,.85],[128,20,1],[168,60,.8]])at(x,y,()=>{G('M-8 40L8 40L8 90L-8 90Z',P.umber,3); G('M0 -130L42 -58L22 -62L54 2L28 -4L60 52L-60 52L-28 -4L-54 2L-22 -62L-42 -58Z',P.emerald,4.5);},0,s);
 /* quiver */
 at(78,6,()=>{for(const [x,a] of [[-18,-.14],[2,0],[22,.16]])at(x,-40,()=>{L('M0 0L0 -96',7,LEAD); L('M0 0L0 -96',3,'#d9b060'); for(const s of [-1,1]){G(`M0 -96L${s*13} -84L${s*12} -52L0 -66Z`,P.ruby,2.5); L(`M${s*3} -82L${s*11} -76M${s*3} -70L${s*11} -64`,1.4,'#ffd0c0');} L('M0 -96L0 -108',4,'#f4e2b0');},a); G('M-34 -46L34 -46L24 110L-24 110Z',P.leather,5); trim('M-32 -36L32 -36',7); trim('M-28 20L28 20',5); star(0,-6,12,P.gold,2);},.38);
 /* her longbow rides on her back: the upper limb and string stand over the shoulder */
 const limbPath='M-128 -138C-150 -126 -170 -92 -164 -48C-156 10 -108 66 -52 106';
 L('M-128 -138L-58 66',5,LEAD); L('M-128 -138L-58 66',2,'#fff8e0');
 L(limbPath,19,LEAD); L(limbPath,12,'#b5733f'); L('M-140 -125C-160 -102 -166 -76 -158 -42C-150 -8 -130 18 -108 42',2.5,'#ffd8a0');
 L('M-128 -138Q-122 -152 -108 -152',13,LEAD); L('M-128 -138Q-122 -152 -108 -152',7,'#b5733f');
 O(-128,-137,6.5,P.gold,3);
 at(-160,-28,()=>{G('M-9 -22L9 -24L11 22L-7 24Z',P.leather,3.5); L('M-8 -10L10 -13M-7 4L11 1M-6 17L11 14',2.5,'#e8cf94');},-.06);
 /* hood */
 G('M-76 6C-110 -80 -64 -156 0 -168C64 -156 110 -80 76 6C86 42 58 58 40 54L-40 54C-58 58 -86 42 -76 6Z',P.emerald);
 /* leather vest over shirt */
 G('M-118 205C-120 98 -86 46 -40 32L40 32C86 46 120 98 118 205Z',P.moss);
 G('M-52 52C-30 76 -12 88 0 92C12 88 30 76 52 52L62 205L-62 205Z',P.leather); trim('M-52 54C-30 78 -12 90 0 94C12 90 30 78 52 54',6);
 for(let y=106;y<168;y+=18)L(`M-11 ${y}L11 ${y+12}M11 ${y}L-11 ${y+12}`,3,'#f4e2b0');
 G('M-78 170Q0 194 78 170L80 196Q0 220 -80 196Z',P.umber,4); G('M-14 176L14 176L14 204L-14 204Z',P.gold,3.5);
 L('M-92 70L66 174',12,LEAD); L('M-92 70L66 174',7,'#7a4a2c'); O(-42,103,8,P.gold,3);
 neck();
 G('M-32 28L0 66L32 28L24 24L-24 24Z',P.paper,3.5);
 mirror(()=>{G('M-40 30C-70 30 -100 52 -110 86C-84 74 -60 72 -36 76Z',P.emerald,4.5); L('M-98 74Q-72 56 -46 58',2.5,'#a0e8b060');});
 head({fem:true,w:47}); eyes({lash:true,iris:'#3a8a3a'}); brows({type:'calm',color:'#8a3410',w:5.5}); nose({s:.8}); mouth('smile',5); cheeks(-18,29,.4);
 for(let i=0;i<22;i++){const x=(i%2?1:-1)*(8+rnd()*28), y=-28+rnd()*14; D(x,y,1.5,'#a4522fa0');}
 G('M-48 -40C-56 -102 -10 -116 12 -104C40 -102 56 -76 48 -40C38 -70 20 -84 -4 -80C-10 -64 -30 -52 -48 -40Z',P.orange,4); strands(['M-40 -58C-28 -88 0 -100 22 -94','M-44 -46C-34 -68 -18 -76 -10 -80'],'#ffd08080',2.5);
 trim('M-56 -36C-66 -100 -34 -134 0 -136C34 -134 66 -100 56 -36',6); G('M-16 -156C-2 -160 14 -160 20 -150L4 -134Z',P.moss,3);
 /* braid over the shoulder */
 for(let i=0;i<7;i++){const x=-46-i*3+(i%2?7:-7), y=2+i*21; E(x,y,15-i*.8,14,P.orange,3.5,i%2?.6:-.6); L(`M${x-5} ${y-6}Q${x} ${y} ${x+6} ${y+5}`,2,'#ffd08080');}
 G('M-76 146L-52 144L-54 158L-76 160Z',P.emerald,3); G('M-74 160L-56 158L-58 190L-68 178L-80 192Z',P.orange,3);
 /* a hunting horn at her side, so no hand has to do anything */
 L('M-92 70L-118 108',7,LEAD); L('M-92 70L-118 108',3.5,'#7a4a2c');
 at(-112,126,()=>{G('M-34 -22C-36 16 -4 40 40 34L46 14C20 16 -4 4 -10 -24Z',P.paper,4.5); G('M-37 -30L-6 -32L-8 -20L-35 -18Z',P.gold,3.5); G('M38 9L54 6L56 38L40 40Z',P.gold,3.5); L('M-24 4Q-12 20 8 26',2.5,'#b0884c'); trim('M-28 8Q-18 0 -6 -4',5);},-.12);
 /* falcon */
 arm({S:[80,62],E:[146,172],H:[116,116],sleeve:P.moss,band:P.leather,r:[27,19,13]});
 at(108,52,()=>{G('M-6 36L-20 76L0 64L12 80L14 36Z',P.umber,4); G('M-26 -18C-44 20 -14 52 16 42C40 30 38 -10 18 -30Z',P.brown,4.5); G('M-2 -14C30 -10 40 30 22 52C16 26 2 14 -12 8Z',P.umber,4); strands(['M6 2C20 12 26 26 24 38','M0 8C12 18 18 30 16 40'],'#e8c08080',2.2); E(-12,12,13,22,P.paper,3,.3); [[-16,4],[-10,14],[-14,24],[-6,28]].forEach(([x,y])=>D(x,y,2,'#6a3e26')); O(2,-36,21,P.brown,4); G('M-17 -40C-34 -40 -38 -28 -32 -20C-28 -28 -22 -28 -14 -28Z',P.gold,3); O(-4,-40,7,P.gold,2.5); D(-5,-40,3.6,'#160b10'); D(-6.5,-41.5,1.4,'#fff'); L('M-14 -50L8 -48',3.5); L('M-4 42L-6 54M10 40L10 54',5,'#e9b23e');});
 grip([111,114],1.45,1,P.leather,8,1.12);
};
/* 15 Zöllner */
ART[15]=()=>{
 /* toll gate */
 G('M-200 -40L-128 -40L-128 150L-200 150Z',P.stone,4.5); G('M128 -40L200 -40L200 150L128 150Z',P.stone,4.5); [-4,34,72,110].forEach(y=>L(`M-200 ${y}L-128 ${y}M128 ${y}L200 ${y}`,3.5)); L('M-164 -40L-164 -4M164 -4L164 34M-164 34L-164 72M164 72L164 110',3.5);
 mirror(()=>{G('M-196 -40L-164 -78L-128 -40Z',P.ruby,4.5); G('M-170 -14Q-164 -28 -158 -14L-158 2L-170 2Z',P.black,3);});
 /* coat with fur collar */
 G('M-130 205C-132 94 -92 42 -42 30L42 30C92 42 132 94 130 205Z',P.wine);
 G('M-24 62L24 62L30 205L-30 205Z',P.navy); trim('M-24 62L-30 205',8); trim('M24 62L30 205',8); [96,124,152,180].forEach(y=>O(0,y,6,P.gold,2.5));
 mirror(()=>{L('M-82 100C-76 140 -80 176 -90 205',3.5); trim('M-124 164C-100 156 -70 168 -46 164',6);});
 neck(P.dark);
 G('M-108 96C-92 44 -48 24 -22 28L-6 84C-24 108 -38 152 -38 205L-74 205C-72 150 -88 118 -108 96Z',P.brown); G('M108 96C92 44 48 24 22 28L6 84C24 108 38 152 38 205L74 205C72 150 88 118 108 96Z',P.brown);
 mirror(()=>{for(const [x,y] of [[-86,82],[-62,56],[-40,48],[-48,82],[-66,112],[-56,146],[-58,180],[-30,66]]){L(`M${x-4} ${y-2}q2 8 -1 13M${x+3} ${y}q2 8 -1 13M${x+9} ${y-3}q2 7 0 11`,2.4,'#f0c890c0'); L(`M${x} ${y+2}q1 7 -2 11`,2,'#2a120890');}});
 for(let i=0;i<=12;i++){const t=i/12,x=-78+156*t,y=70+Math.sin(t*Math.PI)*66; E(x,y,9,7,P.gold,2.8);} O(0,150,22,P.gold,4); jewel(0,150,11,P.emerald);
 head({skin:P.dark,w:50}); eyes({iris:'#2a1408'}); brows({type:'sly',color:'#140806',w:8}); nose({s:1.2,color:'#4a2010'}); cheeks(-18,30,.22);
 G('M-50 -28C-58 20 -36 58 0 66C36 58 58 20 50 -28C40 -4 30 4 18 4L-18 4C-30 4 -40 -4 -50 -28Z',P.black);
 [[-34,26],[-16,44],[4,48],[24,36],[-24,14],[36,12],[0,28],[18,20],[-6,56]].forEach(([x,y])=>{c.beginPath(); c.arc(x,y,6,0,4.6); c.strokeStyle='#9a7a7080'; c.lineWidth=2.2; c.stroke();});
 mouth('smile',8); mirror(()=>G('M0 -8C-10 -16 -30 -14 -36 4C-42 14 -50 8 -50 2C-50 20 -34 22 -24 10C-16 4 -6 6 0 0Z',P.black,3));
 /* monocle */
 c.beginPath(); c.arc(21,-40,19,0,TAU); c.strokeStyle=LEAD; c.lineWidth=8; c.stroke(); c.strokeStyle='#ffd45a'; c.lineWidth=4; c.stroke(); glow(14,-48,12,'#ffffff80'); c.setLineDash([2,6]); L('M38 -30C56 -6 48 30 36 50',2.5,'#ffd45a'); c.setLineDash([]);
 /* beret with feather */
 G('M36 -100C54 -168 116 -186 140 -160C108 -166 92 -150 96 -132C78 -142 62 -126 66 -108Z',P.gold,4); strands(['M44 -102C64 -146 98 -170 132 -162','M70 -144L84 -132M92 -162L104 -150'],'#8a5410',2.5);
 G('M-74 -82C-92 -136 -30 -160 16 -150C76 -150 98 -112 70 -82C44 -96 -40 -98 -74 -82Z',P.ruby); G('M-68 -84C-30 -108 34 -108 68 -84L62 -66C30 -88 -30 -88 -62 -66Z',P.wine,4.5); trim('M-64 -78C-30 -100 30 -100 64 -78',7); jewel(36,-108,10,P.emerald); strands(['M-54 -110Q-20 -142 30 -138','M-40 -102Q0 -122 56 -112'],'#ffb0a060',3);
 mirror(()=>G('M-48 -74C-62 -60 -58 -44 -52 -30C-46 -44 -44 -58 -40 -68Z',P.black,3));
 arm({S:[-86,62],E:[-166,148],H:[-92,156],sleeve:P.wine,band:P.paper,r:[30,22,14]});
 /* ledger */
 at(-108,104,()=>{G('M-42 -54L42 -54L42 58L-42 58Z',P.leather,5); G('M36 -50L48 -44L48 52L36 56Z',P.paper,3); G('M-42 -54L-28 -54L-28 58L-42 58Z',P.umber,3.5); trim('M-20 -44L32 -44L32 48L-20 48Z',5); coin(6,0,18); L('M-42 -28L-28 -28M-42 30L-28 30',3,'#e9b23e'); G('M10 58L22 58L22 84L16 76L10 84Z',P.ruby,3);},-.14);
 grip([-92,156],1.43,-1,P.dark,6);
 /* coin between fingers, quill */
 arm({S:[86,62],E:[164,132],H:[128,62],sleeve:P.wine,band:P.paper,r:[30,22,14]}); coin(108,6,22); pinch(108,6,22,1,P.dark); spark(132,-14,11); [[90,58],[132,64]].forEach(([x,y])=>jewel(x,y,4,P.ruby));
 coin(70,180,12); coin(94,190,11); coin(132,176,13);
 at(-156,30,()=>{G('M0 40C-26 -10 -20 -70 8 -96C18 -50 18 -6 4 40Z',P.white,3.5); L('M2 48L8 -90',2.5,'#6a7080'); L('M4 -20L-14 -34M6 -44L-10 -60M5 4L-12 -8',1.8,'#90a0b0');},.25);
};
/* 16 Wirtin */
ART[16]=()=>{
 /* tavern shelf */
 for(const y of [-92,-10]){L(`M-200 ${y}L-86 ${y}M86 ${y}L200 ${y}`,11,'#4a2412'); L(`M-200 ${y-3}L-86 ${y-3}M86 ${y-3}L200 ${y-3}`,3,'#d29a5c');}
 [[-156,-98,P.wood],[-112,-98,P.steel],[118,-98,P.steel],[160,-98,P.wood],[-154,-16,P.gold],[152,-16,P.ruby]].forEach(([x,y,s])=>{G(`M${x-16} ${y-44}L${x+16} ${y-44}L${x+14} ${y}L${x-14} ${y}Z`,s,3.5); L(`M${x+17} ${y-36}Q${x+32} ${y-24} ${x+15} ${y-12}`,5); L(`M${x-15} ${y-32}L${x+15} ${y-32}M${x-14} ${y-10}L${x+14} ${y-10}`,3,'#4a5466');});
 /* blouse, bodice, apron */
 G('M-108 205C-110 100 -78 48 -36 34L36 34C78 48 110 100 108 205Z',P.white);
 G('M-56 96C-30 112 30 112 56 96L62 205L-62 205Z',P.emerald); trim('M-56 98C-30 114 30 114 56 98',6);
 G('M-20 110L20 110L22 172L-22 172Z',P.paper,3.5); for(let y=116;y<164;y+=16){L(`M-20 ${y}L20 ${y+12}M20 ${y}L-20 ${y+12}`,3,'#8a2a14'); D(-22,y,3,'#e9b23e'); D(22,y,3,'#e9b23e');}
 G('M-70 172L70 172L84 205L-84 205Z',P.paper); trim('M-68 176L68 176',6);
 mirror(()=>{O(-86,84,34,P.white); strands(['M-108 70Q-92 88 -102 108','M-90 56Q-72 80 -82 112','M-70 66Q-62 86 -66 100'],'#90a0b0a0',2.6); trim('M-112 106Q-88 124 -62 106',7);});
 neck();
 L('M-36 34Q0 80 36 34',5,'#e0e8f0'); L('M-22 46Q0 64 22 46',2.5,'#e9b23e'); O(0,62,6,P.gold,2.5);
 head({fem:true,w:51}); eyes({type:'happy'}); brows({type:'raised',color:'#a4380e',w:6}); nose({s:.9}); cheeks(-18,33,.65); mouth('grin',4);
 for(let i=0;i<20;i++){const x=(i%2?1:-1)*(10+rnd()*30), y=-30+rnd()*14; D(x,y,1.5,'#a4522f90');}
 /* hair + braids */
 mirror(()=>{G('M-2 -102C-36 -100 -56 -74 -52 -36C-44 -44 -40 -60 -30 -68C-16 -76 -6 -84 -2 -90Z',P.orange,4); strands(['M-10 -92C-30 -86 -44 -70 -46 -52'],'#ffd08080',2.4);
  for(let i=0;i<6;i++){const x=-60-i*3+(i%2?7:-7), y=-20+i*20; E(x,y,14-i*.6,13,P.orange,3.5,i%2?.6:-.6); L(`M${x-4} ${y-6}Q${x+1} ${y} ${x+6} ${y+4}`,2,'#ffd08080');}
  G('M-84 100L-62 104L-70 116Z',P.emerald,3); G('M-84 100L-92 118L-76 114Z',P.emerald,3); G('M-80 108L-64 108L-66 136L-74 126L-84 134Z',P.orange,3);});
 /* bonnet with lace */
 G('M-60 -68C-72 -140 72 -140 60 -68C36 -96 -36 -96 -60 -68Z',P.white,5);
 for(let i=0;i<=10;i++){const t=i/10,x=-58+116*t,y=-68-Math.sin(t*Math.PI)*22; O(x,y,8,P.white,2.5); D(x,y,2,'#90a0b0');}
 strands(['M-36 -104Q0 -126 36 -104','M-48 -90Q0 -112 48 -90'],'#90a0b0a0',2.6); G('M38 -112C58 -134 76 -122 66 -106C76 -96 62 -86 50 -96Z',P.emerald,3.5); O(46,-106,6,P.gold,2.5);
 for(const k of [-1,1])arm({S:[k*84,82],E:[k*168,158],H:[k*157,118],sleeve:P.white,bare:P.skin,band:P.emerald,r:[27,20,13]});
 /* two foaming mugs */
 mirror(s=>{at(-106,108,()=>{if(s>0){c.beginPath(); c.arc(-32,10,20,0,TAU); c.strokeStyle=LEAD; c.lineWidth=15; c.stroke(); c.strokeStyle='#c4884a'; c.lineWidth=8; c.stroke();}
   else{c.beginPath(); c.arc(-32,10,20,0,TAU); c.strokeStyle=LEAD; c.lineWidth=15; c.stroke(); c.strokeStyle='#c4884a'; c.lineWidth=8; c.stroke();}
   G('M-32 -36L32 -36L28 48L-28 48Z',P.wood,5); [-13,6].forEach(x=>L(`M${x} -34L${x+1} 46`,3)); G('M-31 -22L31 -22L30 -8L-30 -8Z',P.steel,3.5); G('M-29 24L29 24L28 36L-28 36Z',P.steel,3.5);
   G('M-38 -38C-52 -56 -32 -72 -18 -62C-16 -86 14 -84 18 -66C36 -80 50 -58 36 -48C50 -36 32 -26 22 -36C14 -24 -2 -38 -10 -32C-22 -22 -26 -40 -38 -38Z',P.white,4); G('M14 -34C12 -18 16 -10 22 -10C28 -12 28 -24 27 -36Z',P.white,3); [[-30,-78,6],[22,-90,5],[0,-94,4]].forEach(([x,y,r])=>O(x,y,r,P.white,2.5));},-.08);});
 for(const k of [-1,1])grip([k*157,118],k*.08,-k,P.skin,6);
 /* key ring at the belt */
 c.beginPath(); c.arc(52,180,11,0,TAU); c.strokeStyle=LEAD; c.lineWidth=8; c.stroke(); c.strokeStyle='#ffd45a'; c.lineWidth=4; c.stroke(); L('M52 191L52 205M52 200L60 200',5,'#ffd45a');
};
/* 17 Pilger */
ART[17]=()=>{
 /* road to a far church at sunset */
 O(112,-70,38,P.fire,4);
 G('M-200 40C-150 -10 -100 0 -60 34C-20 62 60 -6 110 8C150 18 180 0 200 -6L200 205L-200 205Z',P.moss,4.5); G('M-200 90C-130 40 -70 76 -10 92C60 108 130 50 200 66L200 205L-200 205Z',P.emerald,4.5); G('M128 66C100 96 150 120 110 205L176 205C192 130 124 100 140 66Z',P.paper,4);
 G('M-168 -2L-168 -52L-150 -52L-150 -2Z',P.paper,3.5); G('M-172 -52L-159 -92L-146 -52Z',P.ruby,3.5); G('M-150 -30L-112 -30L-112 6L-150 6Z',P.paper,3.5); G('M-154 -30L-131 -52L-108 -30Z',P.ruby,3.5); L('M-159 -92L-159 -106M-165 -100L-153 -100',3,'#ffe47c');
 /* hood */
 G('M-74 0C-102 -90 -56 -142 0 -142C56 -142 102 -90 74 0C88 40 66 60 42 56L-42 56C-66 60 -88 40 -74 0Z',P.umber);
 /* cloak */
 G('M-126 205C-126 96 -92 44 -40 30L40 30C92 44 126 96 126 205Z',P.habit);
 mirror(()=>{G('M-38 28C-88 40 -124 88 -126 140C-92 116 -52 108 -8 112C-22 86 -32 56 -38 28Z',P.brown); trim('M-122 134C-90 114 -52 106 -12 110',5); L('M-66 56Q-92 80 -100 108',3); L('M-84 140C-80 164 -84 186 -92 205',4); L('M-44 130C-40 160 -44 186 -48 205',3);});
 neck();
 /* satchel strap + rosary */
 L('M70 56L-70 190',13,LEAD); L('M70 56L-70 190',8,'#8a5030'); c.setLineDash([4,8]); L('M70 56L-70 190',2,'#e8c080'); c.setLineDash([]);
 G('M-114 158L-58 150L-52 205L-112 205Z',P.leather,4.5); G('M-116 154L-58 146L-60 176Q-86 186 -112 180Z',P.umber,4); O(-86,174,6,P.gold,2.5);
 head({w:47}); eyes({iris:'#5a6a78'}); brows({type:'kind',color:'#c8c4bc',w:9}); nose({s:1.2}); cheeks(-18,29,.3); mirror(()=>L('M-34 -38L-43 -42M-34 -34L-44 -32M-28 -26Q-22 -22 -14 -26',1.8,'#a4522f'));
 L('M-18 -72Q0 -76 18 -72',1.8,'#a4522f80');
 G('M-46 -24C-64 26 -48 70 -30 90C-26 106 -10 112 0 126C10 112 26 106 30 90C48 70 64 26 46 -24C30 8 14 -4 0 2C-14 -4 -30 8 -46 -24Z',P.grey);
 strands(['M-34 8C-44 36 -40 62 -26 82','M34 8C44 36 40 62 26 82','M-14 32C-20 62 -12 90 0 110','M14 32C20 62 12 90 0 110','M-44 0C-52 22 -52 40 -46 54'],'#f4f2ea90',2.4);
 mouth('smile',5); mirror(()=>{G('M0 -10C-12 -20 -34 -16 -46 6C-52 20 -50 34 -58 42C-40 38 -36 20 -26 14C-14 6 -8 8 0 0Z',P.silver,3.5);});
 /* pilgrim hat with scallop */
 G('M-48 -86C-52 -148 52 -148 48 -86Z',P.umber,5);
 G('M-118 -66C-92 -100 -40 -94 0 -94C40 -94 92 -100 118 -66C104 -54 66 -72 0 -72C-66 -72 -104 -54 -118 -66Z',P.brown,5.5); c.setLineDash([3,8]); L('M-108 -68C-70 -88 70 -88 108 -68',2.2,'#f0d0a0'); c.setLineDash([]);
 G('M-48 -106C-16 -118 16 -118 48 -106L48 -90C16 -102 -16 -102 -48 -90Z',P.leather,3.5);
 const shell=(x,y,s)=>at(x,y,()=>{G('M0 20C-10 16 -26 4 -28 -8C-26 -28 -10 -30 0 -28C10 -30 26 -28 28 -8C26 4 10 16 0 20Z',P.paper,4); [-20,-10,0,10,20].forEach(a=>L(`M0 18L${a} ${-24+Math.abs(a)*.25}`,2,'#a06a30')); G('M-10 16L10 16L7 25L-7 25Z',P.gold,2.5);},0,s);
 shell(0,-120,1.05); shell(-70,86,.9);
 /* staff with gourd */
 G('M108 -140L122 -140L130 205L116 205Z',P.wood,4); G('M104 -150C96 -176 130 -186 134 -162C136 -150 126 -146 122 -138L108 -138C108 -148 122 -154 122 -162C120 -170 108 -168 108 -156Z',P.wood,4);
 L('M116 -104Q96 -90 96 -70',3,'#e8cf94'); O(94,-50,14,P.amber,4); O(92,-18,24,P.amber,4.5); G('M87 -68L101 -68L100 -60L88 -60Z',P.umber,3); L('M76 -30Q86 -44 98 -42',3,'#ffffffa0'); L('M76 -36Q92 -28 112 -36',4,'#8a2a14');
 G('M108 -108L124 -108L124 -92L108 -92Z',P.ruby,3); G('M110 -94L96 -62L108 -66L116 -94Z',P.ruby,3);
 hold({S:[80,58],E:[156,138],H:[119,64],angle:-.04,rod:7,sleeve:P.habit,band:P.umber,r:[29,22,15]});
 arm({S:[-82,58],E:[-168,110],H:[-116,54],sleeve:P.habit,band:P.umber,r:[29,22,15]});
 /* small lantern */
 at(-116,78,()=>{glow(0,16,48,'#ffd86090'); L('M0 -26Q14 -14 0 -6',4,'#8a5410'); G('M-20 -2L20 -2L14 -10L-14 -10Z',P.iron,3.5); G('M-18 -2L18 -2L18 36L-18 36Z',P.amber,4); G('M0 6C10 16 8 28 0 30C-8 28 -10 16 0 6Z',P.fire,2.5); L('M-6 -2L-6 36M6 -2L6 36',3); G('M-22 36L22 36L18 46L-18 46Z',P.iron,3.5);});
 grip([-116,54],1.57,1,P.skin,4,.9);
};

const ring=(x,y,r,w,color)=>{c.beginPath(); c.arc(x,y,r,0,TAU); c.strokeStyle=LEAD; c.lineWidth=w+6; c.stroke(); c.strokeStyle=color; c.lineWidth=w; c.stroke();};
const rope=(d,w=12)=>{L(d,w+6); L(d,w,'#d9b878'); c.setLineDash([3,9]); L(d,w,'#8a6a34'); c.setLineDash([]);};
/* 18 Dietrich */
ART[18]=()=>{
 at(-18,8,()=>{
  G('M-66 -30L-66 -74C-66 -168 66 -168 66 -74L66 -30L36 -30L36 -72C36 -126 -36 -126 -36 -72L-36 -30Z',P.steel,6); L('M-52 -44L-52 -76C-52 -132 -10 -142 8 -138',5,'#ffffffb0'); [-44,44].forEach(x=>G(`M${x-22} -42L${x+22} -42L${x+22} -26L${x-22} -26Z`,P.iron,4));
  G('M-102 -32L102 -32L102 92C102 124 62 146 0 160C-62 146 -102 124 -102 92Z',P.gold,8); G('M-82 -14L82 -14L82 88C82 110 50 128 0 140C-50 128 -82 110 -82 88Z',P.amber,5);
  mirror(()=>{L('M-70 -2C-40 -6 -34 24 -54 26C-66 26 -64 12 -54 14',4,'#8a5410'); L('M-70 100C-44 108 -30 84 -50 76C-62 74 -64 86 -54 88',4,'#8a5410'); L('M-70 34Q-58 56 -70 74',3.5,'#8a5410');});
  [[-92,-22],[92,-22],[-92,88],[92,88],[0,150]].forEach(([x,y])=>{O(x,y,8,P.brown,3.5); D(x-2,y-2,2.5,'#ffe8b0');});
  O(0,42,40,P.gold,5); ring(0,42,31,3,'#8a5410'); O(0,32,17,P.black,4); G('M-9 40L-18 76L18 76L9 40Z',P.black,4); D(-6,26,3,'#ffffff60');
 },-.04);
 /* pick in the keyhole, tension wrench */
 G('M-24 72L-18 58L-92 116L-84 128Z',P.silver,4); G('M-92 114L-132 146C-140 156 -128 170 -116 164L-80 128Z',P.leather,4.5); L('M-120 148L-108 160M-108 138L-96 150',3,'#e8cf94');
 L('M-10 48L44 0L52 -16',9,LEAD); L('M-10 48L44 0L52 -16',4,'#dfe8f0');
 G('M42 -4L96 -46L106 -32L52 8Z',P.silver,3.5); G('M94 -46L152 -92C168 -100 184 -82 172 -68L112 -26Z',P.wood,5); L('M110 -52L124 -34M126 -64L140 -46M142 -76L154 -60',4,'#4a2412'); D(162,-78,5,'#ffe8b0');
 /* gloved hand holding the pick */
 hold({S:[232,110],E:[196,16],H:[135,-59],angle:.93,rod:13,skin:P.leather,sleeve:P.umber,band:P.gold,r:[36,29,20],s:1.2});
 spark(-4,42,26); spark(-104,-86,15); spark(66,-118,11);
};
/* 19 Holzwurm */
ART[19]=()=>{
 at(0,22,()=>{
  G('M-220 -56L200 -96L212 40L-214 92Z',P.wood,8); G('M-214 92L212 40L204 80L-206 134Z',P.umber,7);
  strands(['M-210 -30C-120 -52 -40 -26 40 -54C100 -72 160 -58 206 -66','M-212 8C-130 -10 -110 24 -40 14','M-212 46C-120 38 -60 66 30 44C90 28 140 40 208 12','M20 -16C80 -34 130 -14 208 -32','M-206 108C-100 96 80 80 204 58'],'#5a3010a0',3.5);
  for(const [x,y] of [[-138,30],[140,-22]]){E(x,y,26,17,P.brown,4,-.12); E(x,y,16,10,P.umber,2.5,-.12); E(x,y,6,4,P.black,2);}
  for(const [x,y,r] of [[-70,-44,11],[96,30,14],[-108,66,8],[52,-60,7],[170,8,9]]){O(x,y,r,P.black,4); ring(x,y,r+4,2,'#d29a5c');}
  L('M-168 -62L-150 -20L-166 4',4); L('M186 -90L170 -62L182 -44',4);
  [[-188,-42],[188,20],[-184,66],[176,-70]].forEach(([x,y])=>{O(x,y,8,P.iron,3.5); L(`M${x-5} ${y}L${x+5} ${y}`,2.5);});
 });
 /* the worm, popping out of its hole */
 E(6,44,62,30,P.black,6,-.1); ring(6,44,4,1,'#000000');
 const seg=[[10,34,44],[30,-2,41],[34,-40,39],[18,-74,40]];
 seg.forEach(([x,y,r])=>{O(x,y,r,[['#ffd75a','#c4700c']],6); L(`M${x-r*.8} ${y+r*.25}Q${x} ${y+r*.72} ${x+r*.8} ${y+r*.18}`,4,'#8a4a08'); E(x-r*.35,y-r*.3,r*.22,r*.14,P.paper,0,-.6);});
 O(-6,-106,56,[['#ffe06a','#d0800e']],6);
 mirror(()=>{}); [[-32,-160,-56,-182],[20,-160,46,-184]].forEach(([x1,y1,x2,y2])=>{L(`M${x1} ${y1+8}Q${x1} ${y2} ${x2} ${y2}`,9); L(`M${x1} ${y1+8}Q${x1} ${y2} ${x2} ${y2}`,4,'#ffc83c'); O(x2,y2,10,P.ruby,3.5);});
 for(const x of [-30,18]){O(x,-116,21,P.white,4.5); D(x+3,-114,10,'#160b10'); D(x-1,-119,3.6,'#fff');}
 c.beginPath(); c.arc(-30,-116,26,0,TAU); c.strokeStyle='#4a2412'; c.lineWidth=5; c.stroke(); c.beginPath(); c.arc(18,-116,26,0,TAU); c.stroke(); L('M-6 -120Q-6 -124 -4 -120',6,'#4a2412');
 F('M-36 -80Q-6 -70 24 -84Q14 -50 -8 -50Q-28 -52 -36 -80Z','#6a1420'); F('M-18 -74L-6 -72L-7 -62L-17 -63Z','#fffbef'); F('M-4 -72L8 -74L8 -64L-3 -62Z','#fffbef'); L('M-36 -80Q-6 -70 24 -84Q14 -50 -8 -50Q-28 -52 -36 -80Z',4);
 cheeks(-88,42,.6);
 /* shavings and crumbs */
 for(const [x,y,a] of [[-86,66,.3],[88,88,-.5],[-36,108,1.2],[46,118,.1]])at(x,y,()=>{L('M-16 8C-20 -14 12 -18 12 0C12 12 -4 12 -4 2',11,LEAD); L('M-16 8C-20 -14 12 -18 12 0C12 12 -4 12 -4 2',6,'#f0c884');},a);
 [[-70,96],[-14,132],[20,96],[76,66],[-104,44],[108,52],[66,140],[-60,140]].forEach(([x,y],i)=>O(x,y,3+i%3*2,P.wood,2.5));
};
/* 20 Hofputz */
ART[20]=()=>{
 /* broom */
 at(-22,-22,()=>{G('M-10 -172L10 -172L12 66L-12 66Z',P.wood,5); L('M-4 -164L-3 56',3,'#ffd8a0'); O(0,-176,13,P.wood,4);
  G('M-28 62L28 62L34 92L-34 92Z',P.ruby,5); trim('M-30 77L30 77',8);
  G('M-34 90L34 90L84 190C40 214 -40 214 -84 190Z',P.gold,6); for(let x=-28;x<=28;x+=8)L(`M${x} 96Q${x*1.8} 140 ${x*2.6} 194`,2.6,'#8a5410'); for(let x=-24;x<=24;x+=12)L(`M${x} 96Q${x*1.6} 140 ${x*2.3} 196`,1.6,'#fff0b0');
  rope('M-48 122Q0 134 48 122',7);
 },.55);
 /* scrub brush */
 at(56,-24,()=>{G('M-66 -30C-60 -54 60 -54 66 -30L64 6L-64 6Z',P.wood,6); G('M-30 -48C-20 -74 20 -74 30 -48L18 -46C10 -60 -10 -60 -18 -46Z',P.leather,4); strands(['M-52 -28C-20 -36 20 -36 52 -28','M-54 -12C-20 -18 20 -18 54 -12'],'#4a241290',3); [-44,44].forEach(x=>{O(x,-8,7,P.gold,3);});
  for(let i=0;i<9;i++){const x=-58+i*13; G(`M${x} 6L${x+13} 6L${x+15+(i-4)} 46L${x+(i-4)} 46Z`,i%2?P.paper:P.amber,3);}
 },-.5);
 /* bucket */
 at(56,98,()=>{ring(0,-22,58,7,'#aab4c4'); G('M-66 -18L66 -18L50 92L-50 92Z',P.wood,7); [-36,-12,12,36].forEach(x=>L(`M${x} -16L${x*.78} 90`,3.5)); G('M-64 -4L64 -4L61 14L-61 14Z',P.iron,4); G('M-55 60L55 60L52 76L-52 76Z',P.iron,4); [-42,0,42].forEach(x=>{D(x,5,3.5,'#e8eef4'); D(x*.85,68,3.5,'#e8eef4');});
  E(0,-18,66,17,P.water,5); [[-44,-24,17],[-16,-30,22],[18,-24,18],[44,-20,13],[2,-44,13],[-30,-46,9]].forEach(([x,y,r])=>{O(x,y,r,P.water,3); D(x-r*.35,y-r*.35,r*.24,'#fff');});
  G('M50 -14C66 0 74 26 68 40C60 48 52 40 54 28C56 14 46 0 40 -8Z',P.water,3);});
 for(const [x,y,r] of [[-140,-42,24],[-104,-108,16],[98,-112,27],[146,-44,15],[-132,66,13],[-54,148,11],[-158,4,9],[52,-150,11],[132,-92,8],[-70,-150,8]]){O(x,y,r,P.water,3.5); D(x-r*.34,y-r*.36,r*.24,'#ffffff'); L(`M${x+r*.2} ${y+r*.6}Q${x+r*.6} ${y+r*.4} ${x+r*.66} ${y}`,2,'#ffffffb0');}
 spark(-58,-86,18); spark(128,6,16); spark(10,-124,11);
};
/* 21 Geheimgang */
ART[21]=()=>{
 /* wall */
 for(let row=0;row<9;row++)for(let k=-4;k<4;k++){const y=-200+row*46, x=k*68+(row%2?34:0); G(`M${x} ${y}L${x+68} ${y}L${x+68} ${y+46}L${x} ${y+46}Z`,P.stone,4);}
 /* opening with stairs going down into warm light */
 const hole='M-84 156L-84 -46C-84 -100 -46 -130 0 -130C46 -130 84 -100 84 -46L84 156Z';
 G(hole,P.fire,4); inside(hole,()=>{glow(0,-10,150,'#fff0a0e0'); for(let i=0;i<6;i++){const y=34+i*22, w=36+i*12; G(`M${-w} ${y}L${w} ${y}L${w+7} ${y+13}L${-w-7} ${y+13}Z`,P.amber,3.5); G(`M${-w-7} ${y+13}L${w+7} ${y+13}L${w+7} ${y+23}L${-w-7} ${y+23}Z`,P.umber,3);} mirror(()=>G('M-90 -140L-52 -100L-60 156L-90 156Z',P.umber,4));});
 /* arch stones */
 for(let i=0;i<9;i++){const a=Math.PI+i*Math.PI/9, b=a+Math.PI/9, p=(an,r)=>`${(Math.cos(an)*r).toFixed(1)} ${(-46+Math.sin(an)*r).toFixed(1)}`; G(`M${p(a,84)}L${p(a,124)}L${p(b,124)}L${p(b,84)}Z`,P.silver,5);}
 mirror(()=>{for(let i=0;i<4;i++){const y=-46+i*52; G(`M-124 ${y}L-84 ${y}L-84 ${y+52}L-124 ${y+52}Z`,P.silver,5); D(-104,y+16,2.5,'#8a94a4'); D(-96,y+36,2,'#8a94a4');}});
 G('M-20 -178L20 -178L13 -126L-13 -126Z',P.gold,5); star(0,-153,13,P.ruby,3);
 /* door standing open */
 G('M84 -46L164 -84L164 176L84 156Z',P.wood,7); [104,124,144].forEach((x,i)=>L(`M${x} ${-55-i*10}L${x} ${160+i*5}`,3.5)); for(const [y0,y1] of [[-26,-52],[116,134]]){G(`M84 ${y0}L150 ${y1}L156 ${y1+9}L150 ${y1+18}L84 ${y0+20}Z`,P.iron,4); [96,114,132].forEach(x=>D(x,y0+10+(y1-y0)*(x-84)/66,3.5,'#c8d0dc'));} O(146,34,8,P.iron,3); ring(146,52,14,5,'#8a94a4');
 /* torch */
 glow(-148,-78,66,'#ffb030b0'); G('M-156 -48L-138 -48L-142 26L-152 26Z',P.wood,4); G('M-166 -56L-128 -56L-136 -38L-158 -38Z',P.iron,4); G('M-147 -132C-118 -108 -124 -66 -147 -56C-170 -66 -176 -108 -147 -132Z',P.fire,4); G('M-147 -100C-134 -86 -136 -68 -147 -64C-158 -68 -160 -86 -147 -100Z',P.amber,2.5); G('M-168 -4L-132 -4L-132 12L-168 12Z',P.iron,3.5);
 /* floor + key on a hook */
 G('M-200 156L200 156L200 205L-200 205Z',P.umber,6); L('M-120 156L-130 205M-30 156L-36 205M62 156L70 205M146 160L160 205',3.5);
 spark(-22,-60,15); spark(30,-16,10); spark(8,-94,8);
};
/* 22 Freibier */
ART[22]=()=>{
 /* barrel behind */
 O(0,40,132,P.wood,7); O(0,40,104,P.brown,5); O(0,40,96,P.wood,4); for(let x=-72;x<=72;x+=36)L(`M${x} ${40-Math.sqrt(96*96-x*x)}L${x} ${40+Math.sqrt(96*96-x*x)}`,4); ring(0,40,118,10,'#7c8694'); for(let i=0;i<12;i++)D(Math.cos(i/12*TAU)*118,40+Math.sin(i/12*TAU)*118,4,'#e8eef4');
 /* hops */
 const hop=(x,y,a)=>at(x,y,()=>{for(let r=0;r<4;r++)for(let k=0;k<(r<3?3-(r>1):1);k++){const n=r<3?3-(r>1):1; E((k-(n-1)/2)*14,r*14,10,13,P.moss,3);} L('M0 -14L0 -28',5,'#3a5a16');},a);
 hop(-134,-96,-.5); hop(140,-90,.5); hop(-160,-36,-.9); hop(164,-30,.9); E(-104,-130,30,14,P.emerald,3.5,-.5); E(108,-130,30,14,P.emerald,3.5,.5);
 /* two tankards toasting */
 mirror(()=>{at(-82,34,()=>{ring(-52,10,32,13,'#c4884a');
  G('M-52 -62L52 -62L42 84C16 96 -16 96 -42 84Z',P.wood,7); [-28,-4,20].forEach(x=>L(`M${x} -60L${x*.86} 86`,3.5)); G('M-51 -40L51 -40L49 -18L-49 -18Z',P.gold,4); G('M-45 48L45 48L43 70L-43 70Z',P.gold,4); [-34,-10,14,36].forEach(x=>{D(x,-29,3.5,'#8a5410'); D(x*.92,59,3.5,'#8a5410');});
  G('M-62 -64C-82 -90 -56 -116 -34 -102C-34 -136 14 -138 24 -110C46 -134 82 -110 64 -86C82 -72 70 -50 50 -58C38 -44 16 -62 2 -52C-14 -38 -34 -60 -46 -50C-58 -40 -72 -52 -62 -64Z',P.white,6); strands(['M-36 -100C-24 -94 -20 -84 -22 -76','M22 -108C10 -98 10 -88 16 -80','M62 -84C50 -84 44 -78 42 -68'],'#90a0b0',3);
  G('M24 -52C22 -30 26 -18 34 -18C44 -20 44 -36 42 -56Z',P.white,4); G('M-46 -48C-48 -34 -44 -26 -38 -26C-32 -28 -32 -38 -32 -50Z',P.white,3.5);
  for(const [x,y,r] of [[-24,-90,7],[2,-104,9],[30,-86,6],[-44,-74,5]])O(x,y,r,P.paper,2);
 },.2);});
 /* splash */
 G('M-10 -92C-26 -118 -20 -144 -8 -156C-8 -136 0 -124 2 -100Z',P.gold,4); G('M10 -98C12 -124 30 -144 46 -148C34 -130 26 -116 22 -92Z',P.gold,4); G('M-20 -84C-46 -96 -62 -118 -60 -134C-48 -116 -32 -108 -10 -96Z',P.gold,4);
 for(const [x,y,r] of [[0,-170,9],[-40,-156,7],[44,-170,6],[68,-128,8],[-76,-150,5],[24,-132,5]])O(x,y,r,P.gold,3);
 for(const k of [-1,1])hold({S:[k*262,150],E:[k*214,82],H:[k*166,28],angle:-k*.2,rod:8,sleeve:P.white,band:P.gold,r:[32,25,18],s:1.15});
 spark(0,-72,26); spark(-92,-112,9);
};
/* 23 Siegel */
ART[23]=()=>{
 /* quill and candle */
 at(128,-52,()=>{G('M-14 104C-58 30 -30 -70 34 -114C38 -40 22 34 0 108Z',P.white,5); L('M-8 126L28 -104',4,'#6a7080'); for(let i=0;i<8;i++){const y=70-i*22; L(`M${-4+i*3.2} ${y}L${-30+i*3} ${y-22}M${-2+i*3.2} ${y}L${20+i*2} ${y-20}`,2.2,'#90a0b0');}},.18);
 G('M-152 -72L-116 -72L-116 40L-152 40Z',P.paper,5); G('M-152 -72C-150 -58 -140 -60 -142 -44C-146 -34 -156 -40 -152 -52Z',P.paper,3); L('M-122 -62L-122 -30Q-116 -22 -116 -40',6,'#fff8e0'); L('M-134 -72L-134 -82',4); glow(-134,-106,52,'#ffd060b0'); G('M-134 -132C-112 -110 -116 -86 -134 -82C-152 -86 -156 -110 -134 -132Z',P.fire,4); G('M-180 40L-88 40L-100 56L-168 56Z',P.gold,5); ring(-84,50,10,5,'#e9b23e');
 /* letter */
 at(-6,42,()=>{G('M-124 -78L124 -78L124 84L-124 84Z',P.paper,8); G('M-124 84L-14 -2L14 -2L124 84Z',P.paper,5); G('M-124 -78L-124 84L-22 6Z',P.amber,4); G('M124 -78L124 84L22 6Z',P.amber,4); G('M-124 -78L124 -78L12 22Q0 32 -12 22Z',P.paper,6); trim('M-112 -70L0 26L112 -70',5);
  strands(['M-100 60L-54 60','M-104 72L-68 72','M62 64L104 64','M76 74L106 74'],'#8a5a20a0',3);},-.07);
 /* ribbons + seal */
 G('M-28 66L-62 160L-38 150L-24 172L2 82Z',P.ruby,5); G('M16 72L52 164L60 142L84 148L40 62Z',P.wine,5);
 G('M-50 28C-58 -4 -28 -22 -6 -16C10 -30 46 -18 46 6C68 14 64 50 44 56C44 82 10 94 -8 80C-32 92 -62 72 -52 52C-68 44 -64 30 -50 28Z',P.ruby,7); ring(-4,32,40,4,'#8a1420');
 at(-4,32,()=>{G('M0 -32C16 -18 12 0 0 12C-12 0 -16 -18 0 -32Z',P.wine,3.5); G('M-6 8C-28 -18 -40 6 -24 18C-20 8 -12 10 -6 18Z',P.wine,3.5); G('M6 8C28 -18 40 6 24 18C20 8 12 10 6 18Z',P.wine,3.5); G('M-18 16L18 16L18 24L-18 24Z',P.gold,3); G('M-6 24L6 24L0 36Z',P.wine,3);});
 E(-30,6,9,5,P.rose,0,-.7); G('M30 74C28 92 32 104 40 104C50 102 50 90 44 68Z',P.ruby,4);
 /* two coins: doubled payout */
 [[110,122,30],[140,96,25]].forEach(([x,y,r])=>coin(x,y,r)); [[-132,112],[-108,132]].forEach(([x,y],i)=>coin(x,y,22+i*3));
 spark(46,-40,18); spark(-78,-24,11); spark(150,60,10);
};
/* 24 Bestechung */
ART[24]=()=>{
 /* sack tipped over */
 at(-40,-18,()=>{G('M-44 -70C-124 -20 -140 84 -60 112C0 128 72 108 86 58C96 4 48 -42 6 -64Z',P.leather,8);
  strands(['M-80 -6C-96 34 -86 76 -56 98','M-44 -36C-60 6 -62 30 -54 54','M14 -36C40 -18 58 6 62 34','M-26 100C6 108 40 98 60 82'],'#4a2412',3.5); L('M-92 6C-100 30 -96 54 -82 74',5,'#ffd0a070');
  G('M-52 -92L-32 -74L-20 -104L-4 -76L16 -108L18 -74L38 -88L12 -58L-42 -62Z',P.leather,5); rope('M-48 -66Q-16 -48 20 -62',10); L('M14 -60C34 -46 34 -22 26 -8',6,'#d9b878'); G('M20 -12L34 -12L38 14L16 14Z',P.paper,3);
  O(-14,32,40,P.gold,5); ring(-14,32,30,3,'#8a5410'); G('M-34 46L-40 20L-24 34L-14 12L-4 34L12 20L6 46Z',P.amber,4); D(-14,54,3,'#8a5410');
 },-.14);
 /* the open mouth and spilling coins */
 for(const [x,y,r] of [[34,22,22],[62,48,24],[44,70,21],[92,72,26],[68,100,23],[120,102,24],[96,128,27],[40,116,22],[138,136,22],[64,146,24],[112,160,20],[10,146,21],[-28,152,23],[-72,142,20],[-112,128,18],[150,72,15]])coin(x,y,r);
 /* stacks */
 for(const [x,n] of [[-146,4],[154,3]])for(let i=0;i<n;i++){E(x,150-i*13,30,11,P.gold,3.5); L(`M${x-18} ${152-i*13}L${x+18} ${152-i*13}`,1.6,'#8a5410');}
 /* a sleeved hand slipping a purse across */
 at(62,-22,()=>{G('M-10 -8C-34 14 -30 46 0 48C30 46 34 14 10 -8Z',P.umber,5); G('M-14 -22L-4 -16L0 -26L4 -16L14 -22L10 -6L-10 -6Z',P.umber,3.5); L('M-12 -6Q0 0 12 -6',5,'#e9b23e'); coin(0,22,13);},-.2);
 hold({S:[238,-84],E:[168,-106],H:[68,-34],angle:-.2,rod:9,skin:P.tan,sleeve:P.wine,band:P.white,r:[36,29,20],s:1.15});
 G('M84 -48C96 -38 98 -20 90 -12C80 -10 76 -22 76 -36Z',P.tan,4); ring(96,-56,7,4,'#e9b23e'); jewel(96,-63,4,P.emerald);
 spark(100,40,15); spark(-118,-86,12); spark(16,108,10); spark(52,-104,9);
};
/* 25 Baumeister */
ART[25]=()=>{
 c.scale(1.07,1.07);c.translate(0,-3);
 /* trampled earth */
 G('M-220 122C-120 106 40 118 220 108L220 220L-220 220Z',P.brown,6);
 strands(['M-170 150C-110 142 -60 158 0 150','M20 178C70 170 120 182 180 168'],'#3a1c0870',4);
 cast(()=>{
  /* the back of the hut, still dark inside */
  G('M-86 -46L58 -46L58 126L-86 126Z',P.umber,6);
  for(const y of [-4,44,90])L('M-84 '+y+'L56 '+y,9,'#8a5a2c');
  L('M-82 -40L52 122',9,'#8a5a2c');
  /* boards nailed up so far */
  const tall=[126,126,126,64,26];
  tall.forEach((h,i)=>{const x=-86+i*29,top=126-(h===126?172:h);G('M'+x+' '+top+'L'+(x+29)+' '+(top+(i>2?6:0))+'L'+(x+29)+' 126L'+x+' 126Z',P.wood,4.5);L('M'+(x+9)+' '+(top+12)+'L'+(x+10)+' 118',1.6,'#6a3c1880');D(x+15,116,3.2,'#2a1a10');D(x+15,top+14,3.2,'#2a1a10');});
  F('M-42 36C-42 22 -24 20 -22 32C-20 20 -2 22 -2 36C-2 50 -16 58 -22 66C-28 58 -42 50 -42 36Z','#2a1208');
  for(const x of [-94,54])G('M'+x+' -52L'+(x+14)+' -52L'+(x+14)+' 134L'+x+' 134Z',P.umber,5);
  G('M-102 -58L76 -58L76 -40L-102 -40Z',P.wood,5);
  /* rafters, tiles only on the left half */
  for(const x of [20,50])L('M'+x+' '+(-134+(x+14)*.86)+'L'+x+' -54',8,'#8a5a2c');
  G('M-14 -146L-2 -134L-108 -48L-124 -54Z',P.ruby,5);
  G('M-14 -146L20 -122L-78 -34L-124 -54Z',P.ruby,5);for(let r=0;r<2;r++)for(let i=0;i<5;i++)at(-16-i*21.6+r*13,-139+i*18.5+r*10,()=>G('M-13 -9L13 -9L13 3C13 14 -13 14 -13 3Z',P.ruby,3.5),-.71);
  G('M-22 -148L-8 -152L96 -56L84 -44Z',P.wood,5);
  L('M2 -122L42 -84M24 -104L58 -72',6,'#c4884a');
  O(-14,-148,11,P.gold,4);
 },7,9);
 /* ladder leaning on the roof */
 cast(()=>{
  for(const dx of [0,34]){L('M'+(112+dx)+' 148L'+(62+dx)+' -74',15);L('M'+(112+dx)+' 148L'+(62+dx)+' -74',9,'#d29a5c');}
  for(let i=0;i<7;i++){const t=(i+.6)/7.6,x=112-50*t,y=148-222*t;L('M'+x+' '+y+'L'+(x+34)+' '+y,12);L('M'+x+' '+y+'L'+(x+34)+' '+y,6,'#e0b070');}
 },6,8);
 /* sawhorse with saw and hammer */
 cast(()=>{
  L('M-150 176L-126 112M-108 176L-124 112M-42 172L-58 112M-18 172L-56 112',17);L('M-150 176L-126 112M-108 176L-124 112M-42 172L-58 112M-18 172L-56 112',10,'#a86c34');
  G('M-166 100L-10 94L-10 116L-166 122Z',P.wood,6);strands(['M-156 110C-120 106 -90 114 -54 108C-40 106 -28 108 -18 106'],'#5a301090',2.5);
  at(-128,78,()=>{G('M-8 -10L86 -6L86 6L-8 14Z',P.steel,4.5);let d='M-8 14';for(let x=-2;x<=86;x+=10)d+='L'+x+' '+(x%20===8?20-(x+8)*.09:13-(x+8)*.09);L(d,2.5);G('M-40 -18L-6 -12L-6 16L-40 18C-48 6 -48 -8 -40 -18Z',P.leather,5);E(-27,1,8,9,P.umber,3);},-.09);
  at(-12,148,()=>{G('M-6 -8L84 -5L84 6L-6 8Z',P.wood,5);G('M-30 -20L2 -20L2 18L-30 18Z',P.iron,6);G('M-44 -16L-30 -20L-30 18L-44 14Z',P.steel,5);L('M-24 -12L-4 -12',4,'#ffffff80');},-.1);
 },5,8);
 /* nails, shavings, the plan */
 for(const [x,y,a] of [[88,158,.5],[106,170,-.4],[78,178,1.3],[-70,168,2.4]])at(x,y,()=>{L('M0 -12L0 12',5.5);L('M0 -12L0 12',2.5,'#dfe6ee');L('M-7 -12L7 -12',7);L('M-7 -12L7 -12',3.5,'#dfe6ee');},a);
 for(const [x,y,a] of [[-92,172,.4],[58,174,-.5]])at(x,y,()=>{L('M-14 7C-18 -12 10 -16 10 0C10 10 -3 10 -3 2',10,LEAD);L('M-14 7C-18 -12 10 -16 10 0C10 10 -3 10 -3 2',5,'#f0c884');},a);
 at(150,142,()=>{G('M-15 -40L15 -40L15 30L-15 30Z',P.paper,5);E(0,-40,15,7,P.paper,4);E(0,30,15,7,P.paper,4);L('M-15 -6L15 -6',7,'#a8242e');},.3);
 spark(-96,-108,13);spark(122,-104,10);
};
/* 26 Überstunden */
ART[26]=()=>{
 const gear=(x,y,r,n,set,turn=0)=>at(x,y,()=>{let d=''; for(let i=0;i<n;i++){const a=i/n*TAU, s=TAU/n, p=(an,q)=>`${(Math.cos(an)*q).toFixed(1)} ${(Math.sin(an)*q).toFixed(1)}`; d+=(i?'L':'M')+p(a,r)+'L'+p(a+s*.12,r*1.18)+'L'+p(a+s*.42,r*1.18)+'L'+p(a+s*.54,r);} G(d+'Z',set,6); O(0,0,r*.76,set,4); for(let i=0;i<5;i++){const a=i/5*TAU; E(Math.cos(a)*r*.48,Math.sin(a)*r*.48,r*.17,r*.12,P.black,3,a);} O(0,0,r*.24,P.silver,4); D(0,0,r*.08,'#2a303c'); c.beginPath(); c.arc(0,0,r*.64,-2.6,-1.3); c.strokeStyle='#ffffff80'; c.lineWidth=4; c.stroke();},turn);
 gear(-102,54,72,12,P.gold,.1); gear(106,74,54,10,P.iron,.3); gear(98,-102,42,9,P.gold,.2); gear(-126,-76,30,8,P.iron);
 /* clock */
 O(6,-14,104,P.gold,8); O(6,-14,88,P.paper,6); ring(6,-14,74,2,'#8a5a20');
 ['XII','III','VI','IX'].forEach((t,i)=>lettering(t,6+Math.sin(i*Math.PI/2)*63,-14-Math.cos(i*Math.PI/2)*63,21,60,'#3a2008',0));
 for(let i=0;i<12;i++){if(i%3===0)continue; const a=i/12*TAU; D(6+Math.sin(a)*66,-14-Math.cos(a)*66,4,'#5a3a10');}
 G('M2 -10L-32 -46L-22 -54L12 -18Z',P.black,3); G('M2 -14L48 -66L52 -58L12 -8Z',P.black,3); G('M-32 -46L-46 -62L-26 -58Z',P.black,3); O(6,-14,11,P.ruby,4); D(3,-17,3,'#ffd0d0');
 /* crown knob + bells */
 G('M-12 -118L24 -118L24 -136L-12 -136Z',P.gold,5); ring(6,-148,15,7,'#e9b23e'); mirror(()=>{at(-58,-118,()=>{G('M-30 16C-30 -30 30 -30 30 16Z',P.gold,5); O(0,-20,7,P.gold,3);},-.6);});
 /* one extra action token */
 at(0,128,()=>{G('M0 -44L44 0L0 44L-44 0Z',P.ruby,8); G('M0 -28L28 0L0 28L-28 0Z',P.rose,4); G('M-6 -18L6 -18L6 -6L18 -6L18 6L6 6L6 18L-6 18L-6 6L-18 6L-18 -6L-6 -6Z',P.gold,4);});
 spark(-64,108,14); spark(64,124,12); spark(150,-32,11); spark(-40,-142,9);
};
/* 27 Gnadenfrist */
ART[27]=()=>{
 /* wings */
 mirror(()=>{[[-176,-108,-58,-34],[-190,-60,-60,-12],[-180,-10,-58,12],[-156,34,-52,34]].forEach(([x,y,bx,by],i)=>{G(`M${bx} ${by-20}C${(x+bx)/2} ${y-30} ${x+30} ${y-20} ${x} ${y}C${x+34} ${y+26} ${(x+bx)/2} ${by+20} ${bx} ${by+22}Z`,i%2?P.silver:P.white,5); L(`M${bx-6} ${by}Q${(x+bx)/2} ${(y+by)/2} ${x+22} ${y+6}`,2.6,'#8a94a4');});});
 /* glass */
 const glass='M-66 -100L66 -100C66 -46 14 -26 10 0C14 26 66 46 66 100L-66 100C-66 46 -14 26 -10 0C-14 -26 -66 -46 -66 -100Z';
 G(glass,P.sky,7); inside(glass,()=>{G('M-70 -52Q0 -66 70 -52L40 -20L6 -2L-6 -2L-40 -20Z',P.gold,4); G('M-80 110L-80 76Q-30 66 0 34Q30 66 80 76L80 110Z',P.gold,4); L('M0 -2L0 40',5,'#ffd45a'); c.setLineDash([2,8]); L('M-6 8L-10 44M7 10L11 48',3,'#ffe47c'); c.setLineDash([]); for(let i=0;i<40;i++){D(-50+rnd()*100,78+rnd()*18,1.6,'#8a5410');}});
 L('M-48 -86C-48 -52 -20 -34 -14 -16M-48 86C-48 56 -26 42 -18 26',5,'#ffffffb0');
 /* frame */
 mirror(()=>{G('M-92 -100L-74 -100L-74 100L-92 100Z',P.gold,5); [-64,-22,22,64].forEach(y=>E(-83,y,14,8,P.gold,3.5)); jewel(-83,0,7,P.ruby);});
 for(const s of [-1,1]){const y=s*118; G(`M-112 ${y-18}L112 ${y-18}L112 ${y+18}L-112 ${y+18}Z`,P.gold,7); G(`M-90 ${y-s*30}L90 ${y-s*30}L90 ${y-s*18}L-90 ${y-s*18}Z`,P.amber,5); trim(`M-100 ${y}L100 ${y}`,8); [-70,0,70].forEach(x=>jewel(x,y,8,x?P.sapphire:P.violet));}
 G('M-30 -136C-30 -170 30 -170 30 -136Z',P.gold,5); O(0,-168,11,P.violet,4); G('M-30 136C-30 170 30 170 30 136Z',P.gold,5); O(0,168,11,P.violet,4);
 spark(40,-64,14); spark(-128,108,13); spark(132,112,11); spark(0,62,9);
};

/* an ornate key lying along -y, bow at the bottom */
const key=(x,y,a,s,set,style)=>at(x,y,()=>{
 G('M-9 -132L9 -132L9 36L-9 36Z',set,5); L('M-3 -124L-3 28',2.5,'#ffffffa0');
 G(style===1?'M9 -128L44 -128L44 -108L26 -108L26 -98L44 -98L44 -76L9 -76Z':style===2?'M9 -128L40 -128L32 -112L44 -100L30 -92L42 -76L9 -76Z':'M9 -126L36 -126L36 -112L20 -112L20 -92L40 -92L40 -74L9 -74Z',set,4.5);
 O(0,-138,10,set,4); [-58,8,28].forEach(v=>E(0,v,17,7,set,3.5));
 if(style===0){for(const [bx,by] of [[0,56],[-26,86],[26,86]]){O(bx,by,23,set,5); O(bx,by,9,P.black,3);} jewel(0,78,7,P.ruby);}
 else if(style===1){G('M0 34C40 44 52 92 0 122C-52 92 -40 44 0 34Z',set,6); G('M0 54C20 62 26 86 0 100C-26 86 -20 62 0 54Z',P.black,4); jewel(0,112,6,P.emerald);}
 else{O(0,76,40,set,6); O(0,76,20,P.black,4); for(let i=0;i<8;i++){const t=i/8*TAU; D(Math.cos(t)*30,76+Math.sin(t)*30,4,'#8a5410');} O(0,122,9,set,3.5);}
},a,s);
/* 28 Schlüsselbund */
ART[28]=()=>{
 /* an old plank door fills the window */
 for(let i=0;i<7;i++){const x=-203+i*58;G('M'+x+' -220L'+(x+58)+' -220L'+(x+58)+' 220L'+x+' 220Z',P.wood,6);strands(['M'+(x+16)+' -200C'+(x+28)+' -110 '+(x+10)+' -20 '+(x+20)+' 190','M'+(x+42)+' -180C'+(x+34)+' -60 '+(x+50)+' 40 '+(x+40)+' 200'],'#5a301080',2.6);}
 glow(-70,-110,190,'#fff0b860');
 shade('M-220 -220L220 -220L220 220L-220 220Z',-80,-100,190,210,'#2a0e04a0');
 /* iron strap across the top */
 G('M-210 -182L140 -182C160 -182 164 -171 180 -168C164 -165 160 -154 140 -154L-210 -154Z',P.iron,6);for(const x of [-112,-60,60,112])jewel(x,-168,4,P.iron);
 /* hasp with the opened padlock */
 cast(()=>{
  G('M104 -4L182 -4L182 30L104 30Z',P.iron,5);D(118,13,4.5,'#e8eef4');D(168,13,4.5,'#e8eef4');ring(140,32,13,8,'#9aa4b4');
  at(138,42,()=>{L('M-24 56C-30 6 -18 -14 0 -14C16 -14 22 4 22 18',17);L('M-24 56C-30 6 -18 -14 0 -14C16 -14 22 4 22 18',9,'#c4ccd8');G('M-42 48L36 48C40 78 30 106 -3 114C-36 106 -46 78 -42 48Z',P.gold,6);O(-3,72,9,P.black,3);G('M-6 76L0 76L3 96L-9 96Z',P.black,3);L('M-32 58L24 58',3,'#fffbe0');},.12,.82);
 },7,11);
 /* the nail, the ring and three keys hanging from it */
 const ry=-74,R=60,hang=(off,t,s,set,style)=>{const bx=R*Math.sin(off),by=ry+R*Math.cos(off);key(bx-76*s*Math.sin(t),by+76*s*Math.cos(t),Math.PI+t,s,set,style);};
 cast(()=>{
  ring(0,ry,R,13,'#9aa4b4');c.beginPath();c.arc(0,ry,R,-2.7,-1.5);c.strokeStyle='#ffffffc0';c.lineWidth=4.5;c.stroke();
  hang(.86,-.44,.7,P.gold,2);hang(-.86,.44,.7,P.gold,1);hang(0,.02,.8,P.silver,0);
  for(const a of [Math.PI/2,Math.PI/2+.86,Math.PI/2-.86]){c.beginPath();c.arc(0,ry,R,a-.2,a+.2);c.lineCap='butt';c.strokeStyle=LEAD;c.lineWidth=19;c.stroke();c.beginPath();c.arc(0,ry,R,a-.26,a+.26);c.strokeStyle='#9aa4b4';c.lineWidth=12;c.stroke();}
  /* red ribbon tied to the ring */
  G('M-34 -96C-62 -92 -78 -66 -92 -34L-74 -40L-68 -24C-60 -54 -48 -74 -24 -84Z',P.ruby,4.5);O(-33,-94,10,P.ruby,4);
  O(0,ry-R-8,13,P.iron,5);D(-4,ry-R-12,4,'#e8eef4');
 },9,13);
 spark(-132,44,14);spark(82,-84,10);spark(-44,160,9);
};
/* 29 Ausgleich */
ART[29]=()=>{
 /* column */
 G('M-48 150L48 150L60 170L-60 170Z',P.gold,6); G('M-76 170L76 170L86 192L-86 192Z',P.amber,6); G('M-14 -112L14 -112L20 150L-20 150Z',P.gold,6); [-60,40,120].forEach(y=>E(0,y,27,11,P.gold,4.5)); L('M-5 -100L-7 140',3.5,'#fff8d0'); for(let y=-40;y<20;y+=20)L(`M-13 ${y}L13 ${y+10}`,3,'#8a5410');
 /* finial */
 O(0,-136,30,P.gold,6); jewel(0,-136,13,P.sapphire); G('M0 -196C14 -184 10 -172 0 -164C-10 -172 -14 -184 0 -196Z',P.gold,4); mirror(()=>G('M-26 -150C-54 -168 -66 -140 -44 -134C-48 -148 -36 -150 -26 -138Z',P.gold,3.5));
 /* beam */
 at(0,-108,()=>{G('M-138 -9C-90 -22 -40 -12 0 -14C40 -12 90 -22 138 -9L138 7C90 -4 40 12 0 12C-40 12 -90 -4 -138 7Z',P.gold,5.5); O(0,0,17,P.gold,4.5); D(0,0,5,'#8a5410'); mirror(()=>{O(-140,-1,12,P.gold,4); L('M-96 -8Q-84 -30 -66 -12',4,'#e9b23e');});},-.04);
 /* pans */
 for(const [s,y] of [[-1,44],[1,28]]){const x=s*128; L(`M${x} ${-104+s*-4}L${x-48} ${y}M${x} ${-104+s*-4}L${x+48} ${y}M${x} ${-104+s*-4}L${x} ${y}`,6,LEAD); c.setLineDash([3,6]); L(`M${x} ${-104+s*-4}L${x-48} ${y}M${x} ${-104+s*-4}L${x+48} ${y}M${x} ${-104+s*-4}L${x} ${y}`,3,'#ffe47c'); c.setLineDash([]);
  if(s<0){[[-22,-14],[4,-16],[28,-12],[-8,-32],[16,-30],[4,-48]].forEach(([a,b])=>coin(x+a,y+b,17));}else{coin(x-14,y-14,17); coin(x+14,y-12,16);}
  G(`M${x-58} ${y}L${x+58} ${y}C${x+50} ${y+44} ${x-50} ${y+44} ${x-58} ${y}Z`,P.gold,6); E(x,y,58,9,P.amber,4); L(`M${x-40} ${y+18}Q${x} ${y+30} ${x+40} ${y+18}`,3,'#8a5410'); O(x,y+40,9,P.gold,3.5);}
 spark(-108,-8,13); spark(66,-60,10); spark(150,100,12);
};
/* 30 Aufgebot */
ART[30]=()=>{
 /* pole */
 G('M-112 -158L-92 -158L-92 205L-112 205Z',P.wood,5); L('M-106 -150L-106 196',3,'#ffd8a0'); G('M-102 -200C-78 -180 -82 -168 -94 -156L-110 -156C-122 -168 -126 -180 -102 -200Z',P.gold,5); E(-102,-154,18,7,P.gold,4); [60,110].forEach(y=>E(-102,y,15,7,P.gold,3.5));
 /* waving banner */
 G('M-92 -142C-40 -172 4 -112 60 -134C104 -152 140 -136 164 -124L128 -66L166 -10C130 -26 100 -20 62 -4C10 18 -40 -30 -92 -2Z',P.ruby,7);
 inside('M-92 -142C-40 -172 4 -112 60 -134C104 -152 140 -136 164 -124L128 -66L166 -10C130 -26 100 -20 62 -4C10 18 -40 -30 -92 -2Z',()=>{G('M-30 -200C-6 -130 -24 -40 -6 40L28 40C8 -40 30 -130 6 -200Z',P.wine,0); G('M70 -200C96 -130 74 -40 96 40L126 40C106 -40 128 -130 104 -200Z',P.wine,0);});
 trim('M-88 -130C-40 -158 4 -100 60 -121C100 -138 132 -126 148 -118',8); trim('M-88 -15C-40 -42 10 4 62 -16C96 -30 126 -38 148 -26',8);
 bell(26,-70,2); for(const [x,y] of [[-44,-84],[92,-78]])star(x,y,17,P.gold,3.5);
 for(let x=-78;x<140;x+=26){const y=x<0?-4+Math.sin(x/30)*9:-6-x*.08; G(`M${x-7} ${y}L${x+7} ${y}L${x} ${y+22}Z`,P.gold,3);}
 /* herald trumpet */
 at(12,82,()=>{G('M-138 -8L70 -11L70 11L-138 8Z',P.gold,5); E(-142,0,7,16,P.gold,4); G('M66 -11C92 -13 106 -32 126 -46L126 46C106 32 92 13 66 11Z',P.gold,6); E(127,0,13,48,P.amber,5); E(129,0,6,31,P.umber,3); [-84,-40,26].forEach(x=>G(`M${x-6} -15L${x+6} -15L${x+6} 15L${x-6} 15Z`,P.amber,3.5)); L('M-130 -3L60 -5',3,'#fff8d0');
  G('M-34 10L44 10L40 78L22 62L6 82L-10 62L-28 78Z',P.sapphire,5); trim('M-30 18L40 18',6); G('M-10 30C4 26 16 34 8 48L2 58L-4 48C-14 38 -16 32 -10 30Z',P.gold,3);},-.18);
 [[156,26],[174,56],[160,96]].forEach(([x,y],i)=>{L(`M${x-14} ${y}Q${x} ${y-10+i*4} ${x+14} ${y-4+i*6}`,8); L(`M${x-14} ${y}Q${x} ${y-10+i*4} ${x+14} ${y-4+i*6}`,4,'#fff0a0');});
 /* gathered coins */
 coin(-44,152,19); coin(-12,166,22); coin(28,156,18); coin(58,172,15); spark(-52,-114,13); spark(120,-160,11);
};
/* 31 Doppelbrief */
ART[31]=()=>{
 const scroll=(x,y,a,len)=>at(x,y,()=>{G(`M${-len} -34L${len} -34L${len} 34L${-len} 34Z`,P.paper,7); shade(`M${-len} -34L${len} -34L${len} 34L${-len} 34Z`,0,0,0,34,'#8a5a1080'); strands([`M${-len+14} -14L${len-14} -14`,`M${-len+14} 16L${len-14} 16`],'#c09040',2);
  for(const s of [-1,1]){E(s*len,0,18,36,P.amber,6); E(s*len,0,10,21,P.paper,3.5); E(s*len,0,4,9,P.umber,2.5);}
  G('M-18 -38L18 -38L18 38L-18 38Z',P.ruby,5); trim('M0 -36L0 36',5); O(0,4,23,P.wine,5); star(0,4,13,P.gold,2.5); G('M-12 34L-26 84L-10 74L0 90L4 36Z',P.ruby,4.5); G('M10 34L28 78L14 72L8 90L-2 38Z',P.wine,4.5);},a);
 /* ink pot and quills */
 at(-92,-92,()=>{for(const [a,s] of [[-.5,P.white],[.12,P.rose]])at(0,0,()=>{G('M0 10C-30 -30 -24 -80 6 -108C18 -60 16 -26 6 10Z',s,4.5); L('M2 20L8 -100',3,'#6a7080'); L('M4 -30L-14 -46M6 -54L-9 -72M5 -10L-12 -24',2,'#90a0b0');},a); G('M-30 14L30 14C44 30 44 58 30 66L-30 66C-44 58 -44 30 -30 14Z',P.sapphire,6); G('M-16 0L16 0L16 16L-16 16Z',P.black,4); L('M-28 30Q-34 44 -26 54',4,'#ffffffa0'); G('M-18 32L18 32L18 50L-18 50Z',P.paper,3);});
 /* seal stamp */
 at(108,-92,()=>{G('M-14 -62C-30 -90 30 -90 14 -62L10 0L-10 0Z',P.wood,5); E(0,-70,22,18,P.wood,5); G('M-26 0L26 0L30 22L-30 22Z',P.gold,5); E(0,22,30,9,P.ruby,4);},.25);
 scroll(8,-2,-.34,112); scroll(-4,96,.2,122);
 spark(126,26,15); spark(-140,28,11); spark(20,-134,10);
};
/* 32 Schutzbrief */
ART[32]=()=>{
 /* rays + laurel */
 for(let i=0;i<16;i++){const a=i/16*TAU; G(`M${Math.cos(a-.07)*110} ${Math.sin(a-.07)*110}L${Math.cos(a)*(i%2?168:196)} ${Math.sin(a)*(i%2?168:196)}L${Math.cos(a+.07)*110} ${Math.sin(a+.07)*110}Z`,P.gold,3);}
 mirror(()=>{for(let i=0;i<9;i++){const a=1.9+i*.19, x=Math.cos(a)*138, y=Math.sin(a)*138; E(x-9,y-3,9,21,P.emerald,4,a-.5); E(x+10,y+4,9,21,P.moss,4,a+.6);} L('M-44 131C-150 100 -164 -30 -104 -92',5,'#2e4a14');});
 /* shield */
 G('M-108 -112C-60 -100 -30 -112 0 -138C30 -112 60 -100 108 -112C116 20 74 100 0 142C-74 100 -116 20 -108 -112Z',P.silver,8);
 G('M-88 -90C-52 -84 -24 -92 0 -112C24 -92 52 -84 88 -90C92 14 60 80 0 116C-60 80 -92 14 -88 -90Z',P.sapphire,6); inside('M-88 -90C-52 -84 -24 -92 0 -112C24 -92 52 -84 88 -90C92 14 60 80 0 116C-60 80 -92 14 -88 -90Z',()=>{G('M0 -130L120 -130L120 130L0 130Z',P.navy,4);});
 for(const [x,y] of [[-98,-104],[98,-104],[-90,0],[90,0],[-58,76],[58,76],[0,128],[0,-126]]){O(x,y,7,P.iron,3); D(x-2,y-2,2.4,'#fff');}
 star(0,-6,74,P.gold,5,8,.38); star(0,-6,44,P.amber,3.5,4,.28); jewel(0,-6,17,P.ruby);
 /* ribbon with a little seal */
 G('M-112 92C-60 116 60 116 112 92L98 118L116 142C60 164 -60 164 -116 142L-98 118Z',P.ruby,6); trim('M-96 104C-50 124 50 124 96 104',5); trim('M-100 137C-50 156 50 156 100 137',5);
 at(0,126,()=>{O(0,0,20,P.gold,4); L('M-9 0L-2 8L10 -8',5,'#2e6a2a');});
 spark(-56,-64,17); spark(60,40,11);
};
/* 33 Eilbote */
ART[33]=()=>{
 /* speed lines + road dust */
 for(const [x,y,w] of [[-196,-52,70],[-188,-6,92],[-196,46,62],[-180,96,76]]){L(`M${x} ${y}L${x+w} ${y}`,12); L(`M${x} ${y}L${x+w} ${y}`,6,'#fff6d0');}
 G('M-200 146L200 130L200 205L-200 205Z',P.umber,6);
 [[-132,138,30],[-92,152,22],[-158,160,20],[-62,162,15]].forEach(([x,y,r])=>O(x,y,r,P.paper,4));
 at(10,10,()=>{
  /* boot */
  G('M-42 -112L44 -112L40 20C62 42 118 40 134 72C144 96 134 112 114 114L-52 118C-68 96 -60 44 -46 18Z',P.leather,8);
  G('M-56 108L118 104L136 94L132 128L60 132L54 122L20 124L14 134L-52 136Z',P.umber,6); [-34,-12,10].forEach(x=>D(x,128,3.5,'#e9b23e'));
  G('M-52 -130L54 -130L52 -96L-50 -96Z',P.brown,6); c.setLineDash([3,8]); L('M-44 -120L46 -120M-42 -106L44 -106',2.4,'#f0d0a0'); c.setLineDash([]);
  strands(['M-34 24C-14 36 8 36 30 26','M-42 92C0 84 60 86 124 80','M64 52C72 64 74 74 70 88','M-22 -84L-26 10'],'#4a2412',3.5);
  for(let i=0;i<5;i++){const y=-74+i*19; L(`M14 ${y}L40 ${y+12}M40 ${y}L14 ${y+12}`,7); L(`M14 ${y}L40 ${y+12}M40 ${y}L14 ${y+12}`,3,'#f4e2b0'); D(12,y,4.5,'#e9b23e'); D(42,y,4.5,'#e9b23e');}
  G('M-52 30L44 30L44 50L-54 50Z',P.umber,4); G('M-18 24L10 24L10 56L-18 56Z',P.gold,5); G('M-10 32L2 32L2 48L-10 48Z',P.umber,3);
  L('M96 62Q118 70 122 90',6,'#ffd0a080'); L('M-30 -86L-32 0',5,'#ffd0a060');
  /* wing: three layers of feathers */
  const f=(bx,by,tx,ty,w,set)=>{G(`M${bx} ${by-w}C${(bx+tx)/2} ${ty-w*1.6} ${tx+24} ${ty-w} ${tx} ${ty}C${tx+30} ${ty+w} ${(bx+tx)/2} ${by+w*.7} ${bx} ${by+w}Z`,set,5); L(`M${bx-6} ${by}Q${(bx+tx)/2} ${(by+ty)/2-6} ${tx+20} ${ty+2}`,2.4,'#8a94a4');};
  f(-30,-46,-176,-132,20,P.white); f(-32,-30,-188,-84,19,P.silver); f(-34,-14,-176,-40,18,P.white); f(-34,0,-146,-2,15,P.silver);
  f(-30,-42,-128,-98,17,P.white); f(-32,-26,-134,-58,16,P.white); f(-32,-10,-116,-20,13,P.silver);
  G('M-48 -62C-20 -70 -4 -48 -8 -22C-12 2 -34 12 -50 6C-30 -8 -26 -44 -48 -62Z',P.gold,5); O(-28,-30,9,P.gold,3.5); jewel(-28,-30,4,P.emerald);
 },-.08);
 coin(118,-78,22); coin(148,-42,18); coin(152,-106,14); spark(96,-122,13); spark(-130,-160,12); spark(150,40,9);
};
/* 34 Karren */
ART[34]=()=>{
 /* meadow and sky */
 O(116,-108,30,P.fire,4); [[-96,-132],[-128,-118],[-72,-116]].forEach(([x,y],i)=>O(x,y,22+i%2*6,P.white,4));
 G('M-200 96C-100 62 40 120 200 80L200 205L-200 205Z',P.emerald,6); G('M-200 140C-60 112 60 170 200 128L200 205L-200 205Z',P.moss,5);
 for(const [x,y] of [[-156,150],[-70,170],[82,168],[150,154],[10,180]]){L(`M${x} ${y}Q${x-6} ${y-18} ${x-12} ${y-24}M${x} ${y}Q${x} ${y-20} ${x+2} ${y-28}M${x} ${y}Q${x+6} ${y-16} ${x+14} ${y-20}`,4,'#2e4a14'); D(x+2,y-30,5,'#ffe47c');}
 /* hay */
 G('M-124 16C-140 -46 -96 -62 -74 -48C-66 -96 -10 -104 8 -68C30 -104 90 -88 84 -46C120 -60 144 -16 124 16Z',P.gold,6);
 for(let i=0;i<70;i++){const x=-108+rnd()*216, y=-60+rnd()*72, a=-1.6+rnd()*1.4-.1; L(`M${x} ${y}l${Math.cos(a)*22} ${Math.sin(a)*22}`,2.6,i%3?'#8a5410':'#fff3b0');}
 /* pitchfork */
 L('M72 -40L116 -100',12,LEAD); L('M72 -40L116 -100',6,'#b5733f'); at(122,-108,()=>{L('M-18 6Q0 16 18 -4M-18 6L-26 -30M0 6L-2 -32M18 -4L20 -40',11,LEAD); L('M-18 6Q0 16 18 -4M-18 6L-26 -30M0 6L-2 -32M18 -4L20 -40',5,'#aab4c4');},.1);
 /* cart body */
 G('M-140 8L138 8L120 76L-120 76Z',P.wood,8); G('M-148 -2L146 -2L142 18L-144 18Z',P.brown,6); L('M-126 42L126 42',4); for(const x of [-90,-40,40,90])L(`M${x} 18L${x*.95} 74`,4); [-104,104].forEach(x=>{G(`M${x-8} -14L${x+8} -14L${x+8} 82L${x-8} 82Z`,P.umber,5); O(x,-18,9,P.iron,3.5);});
 G('M128 50L198 96L192 112L120 70Z',P.wood,5);
 /* wheel */
 const wheel=(x,y,r)=>at(x,y,()=>{ring(0,0,r,15,'#c4884a'); ring(0,0,r+10,5,'#7c8694'); for(let i=0;i<10;i++){const a=i/10*TAU+.15; L(`M0 0L${Math.cos(a)*r} ${Math.sin(a)*r}`,13,LEAD); L(`M0 0L${Math.cos(a)*r} ${Math.sin(a)*r}`,7,'#d29a5c');} O(0,0,17,P.iron,5); O(0,0,7,P.gold,3); for(let i=0;i<10;i++){const a=i/10*TAU+.15; D(Math.cos(a)*(r+10),Math.sin(a)*(r+10),3,'#e8eef4');}});
 wheel(-24,94,58);
 /* lantern on the post */
 at(-132,-34,()=>{L('M28 -10L0 -22L0 -8',6); G('M-16 -8L16 -8L10 -16L-10 -16Z',P.iron,3); G('M-13 -8L13 -8L13 24L-13 24Z',P.amber,4); G('M0 0C8 10 6 18 0 20C-6 18 -8 10 0 0Z',P.fire,2); G('M-17 24L17 24L13 32L-13 32Z',P.iron,3);});
 spark(48,-74,13); spark(-30,-48,9);
};
/* 35 Nachtwache */
ART[35]=()=>{
 /* moon, stars, town wall */
 O(-116,-108,38,P.paper,5); O(-98,-118,31,P.navy,3); [[100,-148],[146,-92],[64,-166],[-52,-166],[170,-30],[-166,-20],[128,-124]].forEach(([x,y],i)=>i%2?spark(x,y,8+i%3*2,'#e8f0ff'):star(x,y,9,P.gold,2.5));
 G('M-200 96L-200 66L-170 66L-170 96L-134 96L-134 66L-104 66L-104 96L104 96L104 66L134 66L134 96L170 96L170 66L200 66L200 205L-200 205Z',P.stone,6); [128,166].forEach(y=>L(`M-200 ${y}L200 ${y}`,4)); for(let x=-160;x<200;x+=64)L(`M${x} 96L${x} 128M${x+32} 128L${x+32} 166M${x} 166L${x} 205`,4);
 /* crossed halberd */
 at(96,-6,()=>{G('M-6 -130L6 -130L8 180L-8 180Z',P.wood,4.5); G('M-6 -98C-40 -106 -50 -76 -44 -46C-32 -66 -20 -70 -6 -66Z',P.silver,4.5); G('M6 -92L34 -102L24 -76L6 -76Z',P.silver,4); G('M-8 -130L0 -176L8 -130Z',P.silver,4); G('M-10 -62L10 -62L10 -48L-10 -48Z',P.gold,3.5);},.3);
 /* lantern */
 glow(-4,22,150,'#ffd060c0');
 ring(-4,-106,22,9,'#e9b23e');
 G('M-30 -84L22 -84L16 -66L-24 -66Z',P.iron,5); G('M-4 -98C48 -88 72 -68 80 -44L-88 -44C-80 -68 -56 -88 -4 -98Z',P.iron,7); trim('M-78 -48L70 -48',8); jewel(-4,-72,8,P.ruby);
 G('M-70 -44L62 -44L52 90L-60 90Z',P.amber,7); inside('M-70 -44L62 -44L52 90L-60 90Z',()=>{glow(-4,34,86,'#fff8c0f0');});
 G('M-18 46L10 46L12 90L-20 90Z',P.paper,4); G('M-18 46C-18 58 -12 60 -12 66L-20 68Z',P.paper,2); L('M-4 46L-4 34',4); G('M-4 -24C30 6 26 36 -4 40C-34 36 -38 6 -4 -24Z',P.fire,5); G('M-4 6C10 18 8 32 -4 34C-16 32 -18 18 -4 6Z',P.amber,3);
 L('M-30 -44L-26 90M22 -44L18 90',8); L('M-30 -44L-26 90M22 -44L18 90',3.5,'#8a94a4'); L('M-66 20Q-4 6 58 20',8); L('M-66 20Q-4 6 58 20',3.5,'#8a94a4');
 G('M-78 90L70 90L58 112L-66 112Z',P.iron,7); G('M-46 112L38 112L26 134L-34 134Z',P.iron,5); O(-4,146,12,P.gold,4);
 /* watchman's hand */
 arm({S:[-240,-106],E:[-132,-136],H:[-14,-128],sleeve:P.sapphire,band:P.gold,r:[30,24,16]}); grip([-8,-128],1.57,-1,P.leather,5,1.05);
 /* a small bell: every guest one stroke less */
 bell(132,128,1.5); lettering('−1',132,174,34,70,'#fff0bd',8);
};
/* 36 Kronengeld */
ART[36]=()=>{
 /* rays */
 for(let i=0;i<14;i++){const a=i/14*TAU-.2; G(`M0 -40L${Math.cos(a-.09)*200} ${-40+Math.sin(a-.09)*200}L${Math.cos(a+.09)*200} ${-40+Math.sin(a+.09)*200}Z`,P.wine,0);} O(0,-46,122,P.plum,5); glow(0,-70,120,'#ffd86070');
 /* cushion */
 G('M-150 70C-100 40 -40 50 0 48C40 50 100 40 150 70C130 96 130 112 150 132C100 152 40 138 0 142C-40 138 -100 152 -150 132C-130 112 -130 96 -150 70Z',P.violet,8);
 strands(['M-132 76C-96 92 -70 90 -40 82','M132 76C96 92 70 90 40 82','M-132 126C-90 114 -60 118 -20 124','M132 126C90 114 60 118 20 124'],'#2a0a3a',4); trim('M-134 100C-70 116 70 116 134 100',9);
 mirror(()=>{O(-152,72,13,P.gold,4); G('M-162 80L-142 80L-134 130L-148 120L-156 134L-170 122Z',P.gold,4); O(-152,134,11,P.gold,4); strands(['M-158 90L-162 124','M-150 90L-148 120'],'#8a5410',2);});
 /* crown */
 G('M-76 -62C-60 -128 60 -128 76 -62L70 20L-70 20Z',P.wine,6);
 G('M-96 20L-112 -86L-72 -44L-48 -112L-24 -48L0 -128L24 -48L48 -112L72 -44L112 -86L96 20Z',P.gold,8);
 G('M-100 16L100 16L94 58Q0 76 -94 58Z',P.gold,8); trim('M-94 26Q0 42 94 26',6); trim('M-90 52Q0 68 90 52',6);
 jewel(0,42,16,P.ruby); jewel(-48,39,10,P.sapphire); jewel(48,39,10,P.sapphire); jewel(-78,35,7,P.emerald); jewel(78,35,7,P.emerald);
 for(const [x,y,s] of [[-112,-90,P.ruby],[-48,-118,P.sapphire],[0,-136,P.ruby],[48,-118,P.sapphire],[112,-90,P.ruby]]){O(x,y,13,P.gold,4); jewel(x,y,6,s);}
 [[-60,-30,P.emerald],[0,-44,P.sapphire],[60,-30,P.emerald]].forEach(([x,y,s])=>jewel(x,y,9,s)); L('M-72 -34Q-60 -10 -64 6M72 -34Q60 -10 64 6M0 -108L0 -68',4,'#8a5410');
 G('M-5 -176L5 -176L5 -165L16 -165L16 -155L5 -155L5 -142L-5 -142L-5 -155L-16 -155L-16 -165L-5 -165Z',P.gold,4);
 /* coins */
 coin(-118,160,21); coin(-84,172,18); coin(108,162,22); coin(76,178,16); coin(-20,170,20); coin(22,164,17); coin(150,30,17); coin(-154,24,15);
 spark(-64,-84,17); spark(78,-20,13); spark(134,-118,14); spark(-140,-110,11);
};
/* 37 Regenguss */
ART[37]=()=>{
 const rain=(n,w,color,len)=>{for(let i=0;i<n;i++){const x=-200+rnd()*420,y=-190+rnd()*360,l=len*(.6+rnd()*.7);L('M'+x+' '+y+'l'+(-l*.28)+' '+l,w,color);}};
 rain(70,2.2,'#d8efff66',30);
 /* wet ground and puddle */
 G('M-220 124C-110 104 100 108 220 122L220 220L-220 220Z',P.moss,6);
 E(-6,158,132,28,P.water,6);c.strokeStyle='#e8f8ffb0';c.lineWidth=2.4;for(const [x,y,r] of [[-58,156,26],[-58,156,13],[40,166,32],[40,166,17],[8,148,12]]){c.beginPath();c.ellipse(x,y,r,r*.3,0,0,TAU);c.stroke();}
 /* the little house, washed clean */
 c.save();c.translate(0,134);c.scale(1.08,1.08);c.translate(0,-134);
 cast(()=>{
  G('M-68 -26L0 -84L68 -26L68 134L-68 134Z',P.wood,6);
  for(const x of [-46,-23,0,23,46])L('M'+x+' '+(-42+Math.abs(x)*.5)+'L'+x+' 132',3.5);
  G('M-34 14L34 14L34 134L-34 134Z',P.amber,5);for(const x of [-11,11])L('M'+x+' 18L'+x+' 132',2.5,'#7a4a10');
  F('M-16 48C-16 36 -2 34 0 45C2 34 16 36 16 48C16 60 6 66 0 74C-6 66 -16 60 -16 48Z','#2a1208');D(24,92,6,'#3a2408');
  G('M0 -122L-112 -30L-96 -10L0 -90L96 -10L112 -30Z',P.ruby,6);
  for(const s of [-1,1])for(let i=1;i<6;i++){const t=i/6.3;L('M'+(s*112*t)+' '+(-122+92*t)+'L'+(s*96*t)+' '+(-90+80*t),3.5);}
  trim('M-112 -30L0 -122L112 -30',8);O(0,-124,10,P.gold,4);
  L('M-86 -30L-30 -76M30 -76L70 -43',4,'#ffffffa0');
 },7,10);
 c.restore();
 /* water pouring off both eaves */
 const pour=(x,s)=>{const d='M'+x+' -14C'+(x+s*16)+' 4 '+(x+s*16)+' 60 '+(x+s*12)+' 132';L(d,13);L(d,8,'#7cc8f4');L(d,2.5,'#f0fbff');G('M'+(x+s*12-20)+' 138Q'+(x+s*12-12)+' 118 '+(x+s*12-3)+' 134Q'+(x+s*12)+' 112 '+(x+s*12+4)+' 134Q'+(x+s*12+13)+' 118 '+(x+s*12+20)+' 138Q'+(x+s*12)+' 148 '+(x+s*12-20)+' 138Z',P.water,3.5);};
 pour(-113,-1);pour(113,1);
 /* drops bursting on the roof */
 for(const [x,y] of [[-60,-84],[-18,-122],[44,-98],[88,-60]]){for(const [dx,dy,r] of [[-13,-9,3.6],[-4,-17,2.8],[8,-15,3.2],[17,-6,2.6]]){O(x+dx,y+dy,r,P.water,1.8);}L('M'+(x-9)+' '+y+'Q'+x+' '+(y-9)+' '+(x+9)+' '+y,2.6,'#e8f8ff');}
 rain(34,3,'#eaf7ffd0',34);
 /* a thin fork of lightning, then the cloud bank over it */
 glow(124,-56,62,'#fff6a860');G('M130 -122L96 -52L122 -56L102 26L160 -72L132 -68L156 -122Z',P.fire,4.5);L('M134 -112L110 -62L126 -64',3,'#fffbe0');
 for(const [x,y,r] of [[-156,-126,46],[-106,-156,52],[-44,-172,48],[24,-176,52],[90,-160,56],[152,-132,48],[-118,-116,36],[118,-118,40]]){O(x,y,r,P.cloud,5);c.beginPath();c.arc(x,y,r*.64,-2.8,-1.2);c.strokeStyle='#ffffff55';c.lineWidth=4;c.stroke();}
 coin(-108,166,19);coin(-74,174,16);spark(-38,-52,12);spark(52,36,9);spark(-104,162,9);
};

window.front19=front18;
})()