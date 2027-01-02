'use strict';
// Wolkenkurbel, second map: the "Sternenfähre", an airship with four decks of 25 fields each.
// Only the looks; the fields and rules are the same as on the islands. Built once somebody picks it.
// Fills t.points (1 to 100), t.berths (the places before the first throw), t.tick and t.cloudLayer; the fields go into `at`.
window.wkShip = async ({ T, K, COLORS, lantern: g, Loader: load, breathe, baking, bake, group, mesh, box, gem, cylinder, ring, rod, glow, shine, canvasMap, vec, rand, WOOD, COPPER, CREAM, at, t, root: i }) => {
const { Vector2, LatheGeometry, Shape, ExtrudeGeometry, MeshStandardMaterial, MeshBasicMaterial, TubeGeometry, CatmullRomCurve3, BufferGeometry, Float32BufferAttribute, PlaneGeometry, SphereGeometry, Sprite, SpriteMaterial, DoubleSide, MathUtils } = T, PI = Math.PI, { sin, cos } = Math;
const navy=0x122549,teal=0x08747e,brass=0xffbc53,red=0xad3137,light=shine(0xffdf8c),v=vec;
const rig=group(i),ship=group(i),cables=group(i),hull=group(ship),orn=group(ship),rotors=[],fans=[];
t.rig=rig;t.cables=cables;t.ship=ship;
const tube=(par,col,pts,width,loop=false)=>mesh(par,new TubeGeometry(new CatmullRomCurve3(pts.map(p=>vec(...p)),loop),Math.max(14,pts.length*2),width,6,loop),col,0,0,0)
const hoop=(p,col,x,y,z,r,w)=>{const a=ring(p,col,x,y,z,r,w);a.rotation.x=0;return a}
const facet=(p,col,pts,z,depth)=>{let path=new Shape(pts.map(([x,y])=>new Vector2(x,y)));path.closePath();return mesh(p,new ExtrudeGeometry(path,{depth,bevelThickness:.03,bevelSize:.034,bevelSegments:2}),col,0,0,z)}
function star(p,x,y,z,r,mat=brass){const q=[];for(let j=0;j<16;j++){let a=j*PI/8,k=r*(j%2?.28:j%4?.64:1);q.push([x+k*sin(a),y+k*cos(a)])}return facet(p,mat,q,z,.05)}
function crest(p,x,y,z,r){
let a=group(p,x,y,z);a.scale.setScalar(r);
for(let f of [-1,1])for(let j=0;j<3;j++){let h=.4-j*.28;facet(a,brass,[[f*.74,h],[f*(2.5-j*.35),h+.45],[f*(2.2-j*.35),h+.13],[f*.72,h-.14]],-.06,.09)}
cylinder(a,navy,0,0,.1,.91,.16,.91,48).rotation.x=PI/2;hoop(a,brass,0,0,.22,.88,.067);hoop(a,teal,0,0,.22,.69,.038);star(a,0,0,.24,.77);gem(a,light,0,0,.38,.17);return a
}
const contour=(k=1)=>{let arr=[];for(let j=0;j<80;j++){let a=2*PI*j/80;arr.push([14.6*k*Math.sign(cos(a))*Math.pow(Math.abs(cos(a)),.52),6.85*k*Math.sign(sin(a))*Math.pow(Math.abs(sin(a)),.6)])}return arr}
const rim=(k,h)=>contour(k).map(([x,z])=>[x,h,z])
function shell(p,coords,col){let geo=new BufferGeometry(),pos=[],idx=[];for(let a of coords)pos.push(...a.flat())
let len=coords[0].length;for(let j=0;j<coords.length-1;j++)for(let n=0;n<len;n++){let a=j*len+n,b=j*len+(n+1)%len;idx.push(a,b,a+len,b,b+len,a+len)}
geo.setAttribute("position",new Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals()
let obj=mesh(p,geo,new MeshStandardMaterial({color:col,side:DoubleSide,roughness:.72}),0,0,0);return obj}
await breathe()
function board(parent,x,y,z,title,col,w=2.1,h=.58){
const tex=canvasMap((p,S)=>{p.fillStyle='#ffcb70';p.beginPath();p.roundRect(0,0,S,S,37);p.fill();p.fillStyle=col;p.beginPath();p.roundRect(5,15,S-10,S-30,31);p.fill();p.fillStyle='#fff4c9';p.scale(h/w,1);p.font='bold '+Math.round(S*.48)+'px Georgia';p.textAlign='center';const ink=p.measureText(title);p.fillText(title,S*w/h/2,256+(ink.actualBoundingBoxAscent-ink.actualBoundingBoxDescent)*.5,(S-56)*w/h)},512)
box(parent,WOOD,x,y,z,w+.06,h+.07,.105)
mesh(parent,new PlaneGeometry(w,h),new MeshBasicMaterial({map:tex,alphaTest:.5}),x,y,z+.064)
}
function brassPost(x,y,z){cylinder(fittings,navy,x,y+.374,z,.078,.949);for(let h of [.075,.43,.815])cylinder(fittings,brass,x,y+h,z,.105,.092);roundStud(fittings,brass,x,y+.917,z,.09)}
const oak=[0x9b4726,0xb6602b,0x964622,0xca7841,0x9e4e25],iron=0x29354a,copper=0xbc682f,trim=0xf5c273
const lamps=[shine(0xffdf8c),shine(0xffb956),shine(0xffe6a1),shine(0x213451),shine(0x132339)]
let paneIndex=0
function pane(){return lamps[[0,3,4,1,2,1,3,0,1,4,3,2,1,0,0,4,2,3,1,0,3,4,2][paneIndex++%23]]}
function barrel(X,Y,Z){
let b=group(orn,X,Y,Z);b.rotation.y=Z
const profile=[[.38,0],[.412,.095],[.463,.32],[.478,.56],[.46,.79],[.407,1.034],[.384,1.11]].map(([r,h])=>new Vector2(r,h))
for(let k=0;k<16;k++){
let a=k*PI/8
mesh(b,new LatheGeometry(profile,2,a+.006,PI/8-.012),oak[(k*7)%5],0,0,0)
gem(b,brass,.484*sin(a),.57,.484*cos(a),.018)
}
cylinder(b,0x542619,0,.546,0,.381,1.072,.381,24)
for(let [h,r] of [[.11,.427],[.563,.487],[.997,.429]]){
cylinder(b,iron,0,h,0,r,.088,r,32)
for(let s of [-1,1])ring(b,copper,0,h+.044*s,0,r,.01)
}
ring(b,trim,0,1.102,0,.374,.022)
cylinder(b,oak[3],0,1.074,0,.366,.032,.366,32)
for(let x of [-.22,-.08,.08,.22])box(b,WOOD,x,1.092,0,.01,.004,2*Math.sqrt(.36**2-x*x))
cylinder(b,0x51241d,.15,1.11,.093,.058,.052)
for(let h of [.214,.256])ring(b,0xd19954,0,h,0,.453,.023)
}
await breathe()
function crate(X,Y,Z,k){
const b=group(orn,X,Y,Z);b.rotation.y=k
box(b,WOOD,0,.452,0,.846,.852,.846)
for(let n=0;n<4;n++){
let side=group(b);side.rotation.y=n*PI/2
for(let m=0;m<5;m++)box(side,oak[m],(m-2)*.154,.46,.424,.147,.708,.035)
for(let f of [-1,1]){
box(side,0xda8b48,0,.46+f*.391,.449,.88,.092,.057)
box(side,0xb56732,f*.388,.46,.453,.096,.734,.06)
for(let r of [-1,1]){box(side,iron,r*.37,.46+f*.379,.487,.146,.114,.016);gem(side,brass,r*.37,.46+f*.379,.508,.024)}
}
box(side,trim,0,.46,.465,.929,.077,.046).rotation.z=n%2?.783:-.783
}
for(let n=0;n<6;n++)box(b,oak[n%5],(n-2.5)*.148,.887,0,.142,.054,.862)
for(let m of [-1,1])box(b,iron,m*.265,.924,0,.064,.029,.935)
star(b,0,0,0,.151).rotation.x=-PI/2;b.children.at(-1).position.y=.919
}
await breathe()
function cabinWindow(w,x,y){
let a=group(w,x,y,0)
box(a,0x281b26,0,0,0,.622,.732,.084)
box(a,pane(),0,0,.046,.53,.631,.031)
for(let f of [-1,1]){
box(a,trim,.29*f,0,.075,.038,.738,.068)
box(a,copper,0,.35*f,.079,.651,.044,.067)
}
box(a,WOOD,0,0,.091,.042,.663,.04)
box(a,WOOD,0,.095,.089,.568,.035,.04)
box(a,trim,0,-.394,.087,.711,.069,.154)
box(a,navy,0,.415,.127,.748,.073,.214).rotation.x=.19
}
function shingleRoof(b,c){
for(let f of [-1,1]){
let wing=group(b,0,1.879,0);wing.rotation.z=-f*.539
box(wing,WOOD,.778*f,0,0,1.601,.132,3.664)
for(let k=0;k<5;k++)for(let m=0;m<11;m++){
box(wing,c[(k*2+m*7)%c.length],f*(.169+.31*k),.143-.013*k,(m-5)*.33,.354,.068,.317).rotation.z=-f*.082
}
for(let m of [-1,1])box(wing,trim,f*.77,.117,m*1.829,1.679,.144,.069)
box(wing,brass,f*1.54,.065,0,.072,.118,3.71)
}
rod(b,brass,[0,2.025,-1.89],[0,2.025,1.89],.074)
for(let f of [-1,1]){
let ped=group(b,0,0,1.626*f);if(f<0)ped.rotation.y=PI
facet(ped,navy,[[-1.126,1.034],[1.126,1.034],[0,1.83]],0,.056)
hoop(ped,brass,0,1.391,.084,.2,.031);cylinder(ped,light,0,1.391,.094,.17,.029,.17,24).rotation.x=PI/2
box(ped,WOOD,0,1.391,.124,.036,.342,.035);box(ped,WOOD,0,1.391,.124,.342,.036,.035)
}
}
await breathe()

const centers=[-15.75,-5.25,5.25,15.75],rise=1.44,W=4.57,colors=[0x087677,0x972d32,0x214788,0x70285e],names=['FRACHTDECK','MASCHINEN','STERNWARTE','BRÜCKE'],fittings=orn
rig.rotation.y=PI;rig.scale.set(1.86,1.52,1.52);rig.position.y=.4
// The ship narrows at both ends, with the gunwales rising to meet each deck.
const top=x=>centers.slice(0,3).reduce((h,c)=>h+rise*MathUtils.clamp((x-c-4.05)/2.4,0,1),.2)
const stations=[-24.075,-24.018,-23.73,-23.55,-22.94,-21.82,-20.58,20.58,21.82,22.94,23.55,23.73,24.018,24.075,-24.1,-23.9,-23.3,-22.5,-21.5,-20.4,-19.8,-11.7,-9.3,-1.2,1.2,9.3,11.7,19.8,20.4,21.5,22.5,23.3,23.9,24.1].sort((a,b)=>a-b)
function width(x){if(Math.abs(x)>=24.09999)return 0;return W*Math.sqrt(Math.max(0,1-(Math.max(0,Math.abs(x)-19.8)/4.3)**2))}
function strip(a,b,col){const pp=[],idx=[];for(let j=0;j<a.length;j++){pp.push(...a[j],...b[j]);let n=2*j;if(j)idx.push(n-2,n-1,n,n-1,n+1,n)}
let geo=new BufferGeometry();geo.setAttribute("position",new Float32BufferAttribute(pp,3));geo.setIndex(idx);geo.computeVertexNormals();mesh(hull,geo,new MeshStandardMaterial({color:col,side:DoubleSide}),0,0,0)}
const line=(pts,c,r)=>{for(let j=1;j<pts.length;j++)rod(orn,c,pts[j-1],pts[j],r)}
for(let side of [-1,1]){
// Level keel and continuous strakes below the stepped gunwales
const bottom=[[-1.40,1,0x96482b],[-1.65,.982,0x713421],[-1.98,.951,0x9a4926],[-2.31,.903,0x7d351c],[-2.63,.829,0x4c2630],[-2.96,.68,navy],[-3.23,.47,0x124458],[-3.4,.16,navy],[-3.4,0,navy]]
const layers=[[0,1,0x9e4826],[-.245,1,navy],[-1.36,1,0x125367],...bottom]
let prev
for(let [n,[d,f,c]] of layers.entries()){
let curve=stations.map(x=>[x*(.96+.04*f),n<3?top(x)+d:d,side*width(x)*f])
if(prev)strip(prev,curve,prev.col)
line(curve,n<4||n===8||n===10?brass:0x50211b,n<4?.064:.038);prev=curve;prev.col=c
}
for(let j=1;j<=3;j++){
const start=centers[j]-4.05,stop=19.8
const y0=.2+(j-1)*rise-1.6
box(orn,brass,(start+stop)/2,y0,side*(W+.012),stop-start,.063,.078)
// Centre each light within a bay clear of the vertical frames.
const bays=centers.slice(j).flatMap((cx,k)=>[...(k?[cx-5.25]:[]),...[-3.1,-1.55,0,1.55,3.1].map(dx=>cx+dx)])
for(let x of bays){
if(j===3&&x>15.5)continue
let z=side*(W+.038)
let a=group(orn,x,y0+.72,z)
a.rotation.y=side<0?PI:0
box(a,navy,0,0,0,1.14,.91,.084)
box(a,WOOD,0,0,.039,.86,.79,.087)
box(a,pane(),0,0,.097,.71,.605,.04)
for(let dx of [-.353,0,.353])box(a,COPPER,dx,0,.132,.047,.681,.034)
box(a,COPPER,0,.035,.134,.777,.042,.044)
box(a,brass,0,.41,.122,.96,.073,.105)
box(a,brass,0,-.389,.121,.94,.062,.122)
}
}
for(let X of centers){
for(let dx of [-4.05,4.05]){
let xx=X+dx,ht=top(xx)
box(orn,COPPER,xx,(ht-1.41)/2,side*(W+.055),.16,ht+1.41,.16)
for(let y=-1.24;y<ht-.13;y+=.44)gem(orn,brass,xx,y,side*(W+.138),.052)
}
}
for(let x of [-10.5,0,10.5]){
// Solid sloped bulwark shields the cut ends of all eight risers.
let edge=group(orn,x,top(x),side*(W-.105))
facet(edge,navy,[[-1.2,-2.015],[1.2,-.575],[1.2,.875],[-1.2,-.565]],-.101,.202)
for(let end of [-1,1])box(edge,navy,end*1.175,end*.72-.5,0,.095,1.35,.24);for(let dy of [.175,-.06])rod(edge,brass,[-1.2,-.72+dy,side*.12],[1.2,.72+dy,side*.12],.049)
let crestY=top(x)-.85
crest(orn,x,crestY,side*(W+.035),.43).rotation.y=side<0?PI:0
}

for(let j=0;j<4;j++){
let X=centers[j],h=top(X)
for(let n of [-3,-2,2,3]){
let x=X+n*1.03,z=side*(W-.018);hoop(orn,brass,x,h-.82,z,.283,.047)
cylinder(orn,pane(),x,h-.82,z,.239,.062,.239,24).rotation.x=PI/2;box(orn,WOOD,x,h-.82,z+.045*side,.043,.47,.03)
}
let sign=group(i,X,h-.803,side*(W+.046));sign.rotation.y=side<0?PI:0;board(sign,0,0,0,names[j],['#075758','#883127','#252c64','#6b1742'][j],j===3?2.54:3,.69)
for(let x of [-4.05,-2.025,0,2.025,4.05])brassPost(X+x,h,side*W)
for(let x of [-3.8,3.8])g(orn,X+x,h,side*4.25)
}
for(let dh of [.43,.815]){
 const path=stations.map(x=>[x,top(x)+dh,side*width(x)])
 line(path,dh>.6?brass:WOOD,.047)
 for(let p of path)if(Math.abs(p[0])>19.81)roundStud(orn,dh>.6?brass:WOOD,...p,.048)
}
for(let x of [-10.5,0,10.5])brassPost(x,top(x),side*W)
for(let x of [-23.9,-22.5,-21.5,21.5,22.5,23.9])brassPost(x,top(x),side*width(x))
}
await breathe()
for(let side of [-1,1]){let xs=stations.filter(x=>x*side>=19.8)
strip(xs.map(x=>[x,top(x),width(x)]),xs.map(x=>[x,top(x),-width(x)]),0xaa5e2e)
for(let x of xs.slice(1,-1))rod(orn,WOOD,[x,top(x),-width(x)],[x,top(x),width(x)],.017)
}
for(let j=0;j<4;j++){
let X=centers[j],h=top(X),dir=j%2?1:-1
for(let k=0;k<30;k++)box(orn,[0x9d4827,0xb66633,0xbd6d3e][k%3],X,h-.079,(k-14.5)*W/15,8.1,.15,W/15-.01)
box(orn,0x632f1c,X,h+.05,0,7.72,.1,6.45)
for(let s of [-1,1]){
box(orn,brass,X,h+.108,s*3.19,7.7,.04,.055)
box(orn,brass,X+s*3.84,h+.108,0,.052,.04,6.4)
for(let k=0;k<5;k++)box(orn,[0x814121,0x773a20][k%2],X,h+.104,s*(k+.5)*.63,7.62,.023,.618)
}
for(let a of [-1,1])for(let f of [-1,1]){let corner=group(orn,X+a*3.84,h+.111,f*3.19);corner.rotation.x=-PI/2;facet(corner,brass,[[0,0],[-a*.405,0],[0,f*.405]],-.028,.019);roundStud(corner,navy,-a*.112,f*.112,.018,.062)}
for(let k=0;k<25;k++){
let row=Math.floor(k/5),col=row%2?4-k%5:k%5,id=j*25+k+1
let x=X+(col-2)*1.43,z=(2-row)*1.2*dir
t.points.push(vec(x,h+.204,z));cylinder(orn,COPPER,x,h+.153,z,.6,.093,.622,32)
let geo=new PlaneGeometry(1.21,1.21),uv=geo.attributes.uv
for(let m=0;m<4;m++)uv.setXY(m,(uv.getX(m)+(id-1)%10)/10,(uv.getY(m)+9-Math.floor((id-1)/10))/10)
geo.rotateX(-PI/2);geo.translate(x,h+.202,z);at.push(geo)
if(k%5!==4){let f=row%2?-1:1;for(let s of [-1,1])box(orn,light,x+f*.714,h+.17,z+s*.05,.168,.026,.057).rotation.y=f*s*.76}
else if(k<24){
let s=row%2?-1:1;tube(orn,brass,[[x,h+.155,z],[x+.67*s,h+.155,z],[x+.84*s,h+.155,z-.6*dir],[x+.67*s,h+.155,z-1.2*dir],[x,h+.155,z-1.2*dir]],.04)
}}
if(j===3)continue
let start=X+4.05,z=-2.4*dir
for(let m=0;m<8;m++){
let x=start+(m+.5)*.3,y=h+(m+1)*.18
// Closed stair stringer and a separate level plinth on the cabin side.
let mid=-dir*(W-.53-.165)/2,span=W+.53-.165
box(orn,0x884022,x,(y+h)/2-.09,mid,.303,y-h+.14,span)
box(orn,0xd78e50,x,y-.018,mid,.308,.04,span)
box(orn,brass,x-.15,y-.021,mid,.04,.042,span)
box(orn,colors[j+1],x,y+.011,z,.305,.026,1.63);box(orn,colors[j+1],x-.163,y-.083,z,.023,.18,1.63)
for(let f of [-1,1])box(orn,light,x,y+.027,z+.754*f,.31,.009,.038)
}
for(let f of [-1,1]){
for(let k of [0,.5,1])brassPost(start+k*2.4,h+k*rise,z+.98*f)
for(let y of [.43,.815])rod(orn,y>.6?brass:WOOD,[start,h+y,z+.98*f],[start+2.4,h+rise+y,z+.98*f],.048)
}
let cabin=group(orn,start+1.2,h+rise,-z)
box(cabin,navy,0,-.8,0,2.4,1.58,3.8)
for(let m=0;m<8;m++){
  const y=-.103-m*.18
  for(let f of [-1,1]){
    box(cabin,oak[m%5],1.196*f,y,0,.026,.172,3.8)
    box(cabin,oak[m%5],0,y,1.901*f,2.4,.172,.028)
  }
}
for(let f of [-1,1]){
  for(let k of [-1,0,1]){
    box(cabin,WOOD,1.157*f,-.72,k*1.825,.151,1.45,.222)
    for(let y of [-.21,-1.23])gem(cabin,brass,1.235*f,y,k*1.825,.046)
  }
}
box(cabin,WOOD,0,-.085,0,2.48,.158,3.91)
box(cabin,brass,0,-.102,0,2.498,.031,3.932)
box(cabin,navy,0,.5,0,2.19,1.01,3.205)
for(let f of [-1,1]){
for(let k of [-1,0,1])box(cabin,WOOD,1.116*f,.376,1.535*k,.146,1.336,.125)
for(let m=0;m<9;m++){
box(cabin,[0x833e28,0x904933,0x723628][m%3],1.109*f,.073+m*.111,0,.042,.101,3.217)
box(cabin,oak[m%5],0,.073+m*.111,1.611*f,2.182,.101,.042)
}
let front=group(cabin,0,.522,1.666*f);if(f<0)front.rotation.y=PI
for(let d of [-1,1])cabinWindow(front,d*.498,0)
let wall=group(cabin,1.152*f,.525,0);wall.rotation.y=f*PI/2
for(let d of [-1,1])cabinWindow(wall,d*1.015,0)
box(wall,0x482229,0,-.14,.033,.82,1.185,.071)
for(let k=0;k<5;k++)box(wall,[teal,0x105366,0x8c2630][j],.134*(k-2),-.165,.086,.128,1.125,.037)
for(let d of [-1,1])box(wall,copper,d*.38,-.11,.098,.067,1.16,.098)
hoop(wall,brass,0,.14,.12,.166,.024);cylinder(wall,pane(),0,.14,.117,.148,.029,.148,18).rotation.x=PI/2
gem(wall,brass,.215,-.194,.153,.045)
box(wall,trim,0,-.641,.194,.907,.089,.331)
}
for(let h of [.01,1.011]){box(cabin,WOOD,0,h,0,2.395,.118,3.477);box(cabin,brass,0,h+.044,0,2.417,.035,3.489)}
if(j===0){
shingleRoof(cabin,[0xbe4834,0xa33828,0xce5431,0x942e29])
for(let f of [-1,1]){
let pipe=group(cabin,.25,1.61,.764*f)
// Lathed open casing, rolled top lip and soot-black return wall.
function turned(color,profile){
 const geo=new T.LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),64)
 mesh(pipe,geo,color,0,0,0)
}
turned(iron,[[.358,-.1],[.322,1.14],[.355,1.2],[.355,1.26]])
turned(navy,[[.35,1.205],[.407,1.257],[.407,1.357]])
turned(brass,[[.407,1.346],[.424,1.367],[.42,1.393],[.398,1.41],[.316,1.41],[.293,1.386],[.293,1.348]])
turned(0x482632,[[.293,1.35],[.286,1.264],[.264,1.16]])
turned(0x191424,[[.264,1.16],[.27,.1]])
cylinder(pipe,0x0b0810,0,.1,0,.273,.015,.273,48)
for(let [y,r] of [[.188,.354],[.716,.339],[1.217,.37]])ring(pipe,copper,0,y,0,r,.032)
for(let n=0;n<10;n++)roundStud(pipe,brass,.406*cos(n*PI/5),1.304,.406*sin(n*PI/5),.016)
tube(pipe,brass,[[.309,.212,0],[.499,.276,0],[.514,.931,0],[.317,1.049,0]],.057)
}
}else if(j===1){
// Hipped copper eaves and a twelve-bay lantern under a segmented dome.
const rimCorners=(y,x,z)=>[[-x,y,-z],[x,y,-z],[x,y,z],[-x,y,z]]
const foot=rimCorners(1.09,1.3,1.804),cap=rimCorners(1.438,1.041,1.122)
for(let n=0;n<4;n++){
 const a=foot[n],b=foot[(n+1)%4],c=cap[n],d=cap[(n+1)%4]
 const geo=new BufferGeometry()
 geo.setAttribute('position',new Float32BufferAttribute([a,c,b,b,c,d].flat(),3));geo.computeVertexNormals()
 mesh(cabin,geo,n%2?0x124758:0x195d70,0,0,0)
 rod(cabin,brass,a,b,.042);rod(cabin,brass,a,c,.033)
 for(let u of [.25,.5,.75])rod(cabin,copper,a.map((v,k)=>v+(b[k]-v)*u),c.map((v,k)=>v+(d[k]-v)*u),.018)
}
box(cabin,navy,0,1.405,0,2.1,.084,2.26)
cylinder(cabin,navy,0,1.57,0,1.055,.292,1.065,48)
for(let k=0;k<12;k++){
 let w=group(cabin);w.rotation.y=k*PI/6
 box(w,brass,0,1.575,1.058,.384,.207,.04)
 box(w,k%4===1?0x155367:light,0,1.575,1.086,.329,.15,.022)
 box(w,navy,0,1.575,1.104,.026,.173,.02)
}
for(let y of [1.451,1.712])ring(cabin,brass,0,y,0,1.096,.04)
const profile=[[1.712,1.103],[1.81,1.077],[1.95,1.008],[2.075,.89],[2.176,.726],[2.24,.519],[2.26,.352]]
for(let n=0;n<12;n++){
 let bay=group(cabin);bay.rotation.y=n*PI/6
 const lathe=new T.LatheGeometry(profile.map(([y,r])=>new Vector2(r,y)),6,0,PI/6)
 mesh(bay,lathe,[0x123859,0x126678,0x124566][n%3],0,0,0)
 for(let k=1;k<profile.length;k++){
  let [y,r]=profile[k-1],[Y,R]=profile[k]
  rod(bay,brass,[0,y,r],[0,Y,R],.022)
 }
}
ring(cabin,copper,0,1.813,0,1.077,.018)
cylinder(cabin,navy,0,2.301,0,.395,.139,.5,48)
ring(cabin,brass,0,2.368,0,.397,.036)
cylinder(cabin,brass,0,2.445,0,.117,.157,.211,32)
let axis=group(i,start+1.2,h+rise+3.68,-z)
function arc(parent,r,w,mat){return mesh(parent,new T.TorusGeometry(r,w,10,96),mat,0,0,0)}
let meridian=group(axis);meridian.rotation.y=-.83
arc(meridian,1.162,.058,brass)
arc(meridian,1.09,.019,copper)
for(let d of [-1,1]){
 cylinder(meridian,brass,0,d*1.126,0,.076,.259,.076,32)
 roundStud(meridian,teal,0,d*1.23,0,.109)
}
let globe=group(axis)
arc(globe,.992,.037,brass)
arc(globe,.986,.032,copper).rotation.y=PI/2
let belt=group(globe);belt.rotation.x=1.19
for(let d of [-1,1])arc(belt,1.018,.021,brass).position.z=d*.058
mesh(belt,new T.CylinderGeometry(1.015,1.015,.104,80,1,true),new MeshStandardMaterial({color:navy,side:DoubleSide}),0,0,0).rotation.x=PI/2
for(let k=0;k<16;k++){
 let a=k*PI/8
 roundStud(belt,k%4?brass:light,1.028*cos(a),1.028*sin(a),0,k%4?.026:.046)
}
for(let k=0;k<3;k++){
 const pivot=group(globe);pivot.rotation.y=k===1?PI/2:0
 const a=[.71,2.38,4.05][k]
 roundStud(pivot,[0x38bfb0,0xde713d,0x68a6ed][k],.992*cos(a),.992*sin(a),0,.105)
}
t.tick.push(time=>globe.rotation.y=time*.23)
}else{
shingleRoof(cabin,[0x155873,0x076673,0x18446e,0x157780])
cylinder(cabin,brass,0,2.732,0,.042,1.456);gem(cabin,light,0,3.468,0,.09)
facet(cabin,red,[[0,3.388],[-1.36,3.257],[-1.08,2.949],[-1.36,2.658],[0,2.731]],0,.038)
star(cabin,-.545,3.042,.061,.215)
}}
await breathe()


{
let base=group(orn,21.58,top(22),0);base.rotation.y=PI/2
// Raised quarterdeck with inlaid floor, twin binnacles and an aft guardrail.
// Raised stern platform follows the hull and continues its brass trim.
function aft(w){return 4.3*Math.sqrt(1-((Math.abs(w)+.165)/W)**2)-1.88}
for(let n=-8;n<=8;n++){
 let w=n*.326,end=aft(w),z=(end-.93)/2
 box(base,navy,w,.079,z,.326,.168,end+.93)
 box(base,oak[(n+10)%5],w,.17,z,.321,.058,end+.93)
 if(n>-8)for(let y of [.205]){
   rod(base,y===.57?WOOD:brass,[w-.326,y,aft(w-.326)],[w,y,end],y===.205?.062:.047)
 }

}
box(base,brass,0,.212,-.896,5.51,.045,.072)
box(base,navy,0,.59,-.615,3.79,.786,.48)
box(base,WOOD,0,.977,-.615,3.86,.125,.549)
box(base,brass,0,1.04,-.615,3.9,.038,.571)
for(let k=-7;k<=7;k++)box(base,oak[(k+10)%5],k*.245,.59,-.864,.231,.679,.033)
for(let d of [-1,1]){
 box(base,brass,d*2.675,.212,.325,.072,.052,2.44)
 let lamp=group(base,d*2.47,.2,1.18)
 cylinder(lamp,navy,0,.68,0,.075,1.36)
 for(let y of [.088,1.24,1.72])cylinder(lamp,brass,0,y,0,.169,.065)
 cylinder(lamp,light,0,1.478,0,.135,.411,.135,8)
 cylinder(lamp,navy,0,1.83,0,.044,.194,.244,8)
 gem(lamp,brass,0,1.97,0,.077)
 let desk=group(base,d*1.68,.19,-.172)
 box(desk,navy,0,.45,0,.677,.91,.69)
 for(let y of [.08,.798])box(desk,brass,0,y,0,.727,.062,.741)
 box(desk,WOOD,0,.912,0,.726,.052,.755)
 cylinder(desk,brass,0,.965,0,.161,.065,.219,40)
 cylinder(desk,navy,0,1.084,0,.109,.211,.125,40)
 roundStud(desk,brass,0,1.19,0,.12)
 let dial=group(desk,0,1.316,.064);dial.rotation.x=.66
 cylinder(dial,navy,0,0,0,.448,.179,.331,64)
 ring(dial,copper,0,.055,0,.428,.027)
 cylinder(dial,brass,0,.104,0,.451,.055,.449,64)
 const face=canvasMap((p,S)=>{
 p.translate(S/2,S/2);p.fillStyle=d<0?'#142d4b':'#fbe2aa';p.fillRect(-256,-256,S,S)
 const ink=d<0?'#ffde89':'#192e48'
 p.strokeStyle=p.fillStyle=ink
 for(let r of [168,230]){p.beginPath();p.arc(0,0,r,0,2*PI);p.lineWidth=3;p.stroke()}
 for(let k=0;k<60;k++){p.rotate(PI/30);p.fillRect(-2,186,k%5?3:7,k%5?14:32)}
 p.textAlign='center';p.textBaseline='middle';p.font='bold 49px Georgia'
 for(let k=0;k<4;k++){let a=k*PI/2;p.fillText((d<0?['N','O','S','W']:['0','5','10','15'])[k],sin(a)*132,-cos(a)*132)}
 for(let k=0;k<8;k++){p.rotate(PI/4);p.beginPath();p.moveTo(-14,0);p.lineTo(0,-95);p.lineTo(14,0);p.fill()}
 },512)
 mesh(dial,new T.CircleGeometry(.405,64),new MeshBasicMaterial({map:face}),0,.134,0).rotation.x=-PI/2
 ring(dial,brass,0,.145,0,.427,.026)
 let hand=group(dial,0,.154,0);hand.rotation.y=d*.89
 for(let f of [-1,1])cylinder(hand,f>0?red:teal,0,0,f*.135,.004,.26,.036,10).rotation.x=f*PI/2
 roundStud(hand,brass,0,.023,0,.042)
 for(let n of [-1,1])box(desk,brass,n*.31,.442,.34,.026,.713,.04)
}
let helm=group(base,0,.2,.147)
cylinder(helm,navy,0,.091,0,.664,.15,.78,36);ring(helm,brass,0,.17,0,.67,.04)
let wheel=group(helm,0,1.48,0)
hoop(wheel,WOOD,0,0,0,.76,.103);hoop(wheel,brass,0,0,.081,.79,.04)
hoop(wheel,copper,0,0,-.076,.78,.042);for(let k=0;k<10;k++){let a=group(wheel);gem(a,brass,0,.755,.093,.041);cylinder(a,WOOD,0,.979,0,.073,.214,.072);a.rotation.z=k*PI/5;cylinder(a,COPPER,0,.55,0,.05,1.1);gem(a,brass,0,1.08,0,.08,.14,.08)}
cylinder(wheel,brass,0,0,0,.22,.41).rotation.x=PI/2;hoop(wheel,navy,0,0,.214,.156,.036);gem(wheel,teal,0,0,.241,.124,.124,.077);box(helm,WOOD,0,.88,-.25,.33,1.36,.33);for(let y of [.34,1.34])box(helm,brass,0,y,-.25,.39,.09,.39)
}
await breathe()
for(let f of [-1,1]){
barrel(-20.64,.2,2.24+f*.59);if(f>0)crate(-21.89,.2,1.33,.06)
// Outboard nacelles on paired triangular trusses.
const offset=7.39,cy=top(18.3)-1.9
for(let mx of [16.73,19.01]){
 const pad=group(orn,mx,cy,f*(W+.074))
 box(pad,navy,0,0,0,.62,1.09,.17)
 for(let dy of [-.39,.39]){
  box(pad,brass,0,dy,0,.63,.123,.22)
  for(let dx of [-.235,.235])roundStud(pad,copper,dx,dy,f*.119,.051)
  rod(orn,COPPER,[mx,cy+dy,f*(W+.16)],[mx,cy+dy*.57,f*(offset-.63)],.111)
 }
 box(orn,teal,mx,cy,f*(W+1.115),.377,.19,2.01)
 for(let dz of [.32,1.95])box(orn,brass,mx,cy,f*(W+dz),.424,.23,.095)
}
let engine=group(i,18.3,cy,offset*f)
turned(engine,teal,[[-2.08,.731],[-1.95,.779],[-1.52,.8],[1.5,.85],[1.94,.837],[2.12,.748],[2.27,.493],[2.34,.249]])
for(let k of [-1.57,1.58,2.01])ring(engine,brass,k,0,0,k<0?.802:.838,.049).rotation.set(0,PI/2,0)
const inlet=group(engine,-2,0,0);inlet.rotation.y=PI
vent(inlet,.745,false)
cylinder(engine,navy,2.36,0,0,.28,.84,.27,48).rotation.z=PI/2
let blades=group(i,20.99,cy,offset*f);rotors.push(blades)
for(let k=0;k<4;k++)paddle(blades,k,2.16)
turned(blades,brass,[[-.227,.222],[-.17,.392],[-.093,.439],[.124,.44],[.21,.38],[.236,.27]])
}
await breathe()
// Turned engine cowls. Local +X points out of the mouth.
function turned(parent,color,profile){
 const geo=new T.LatheGeometry(profile.map(([x,r])=>new Vector2(r,x)),64)
 const m=mesh(parent,geo,new MeshStandardMaterial({color,side:DoubleSide,roughness:.48,metalness:.17}),0,0,0)
 m.rotation.z=-PI/2
}
function vent(parent,size,hot){
 const q=group(parent);q.scale.setScalar(size)
 turned(q,brass,[[-.14,1.02],[0,1.062],[.098,1.045],[.16,.973],[.16,.85],[.108,.804],[.025,.8]])
 turned(q,iron,[[.03,.8],[-.29,.772],[-.59,.671],[-.71,.622]])
 cylinder(q,0x0c1021,-.72,0,0,.627,.035,.627,52).rotation.z=PI/2
 for(let x of [-.21,-.51])ring(q,copper,x,0,0,x===-.21?.76:.686,.027).rotation.set(0,PI/2,0)
 const core=group(q,-.57,0,0)
 const ember=shine(hot?0xff8829:0x65cdd4)
 ring(q,ember,-.653,0,0,.527,.046).rotation.set(0,PI/2,0)
 for(let k=0;k<12;k++){
  const vane=group(core);vane.rotation.x=k*PI/6
  box(vane,hot?0x9b5931:0x58728a,0,.406,0,.126,.516,.07).rotation.y=.58
  const rim=group(q);rim.rotation.x=k*PI/6
  roundStud(rim,copper,.159,.916,0,.035)
 }
 cylinder(core,navy,0,0,0,.252,.183,.265,32).rotation.z=PI/2
 roundStud(core,hot?ember:brass,.086,0,0,.176)
 bake(core);t.tick.push(time=>core.rotation.x=time*(hot?-4:3))
}
await breathe()
function paddle(parent,k,length){
 const blade=group(parent);blade.rotation.x=k*PI/2;blade.scale.setScalar(length)
 const pos=[],idx=[],N=40,M=18
 for(let n=0;n<=N;n++){
  let u=n/N,v=u<.8?u:.8+.2*sin((u-.8)*PI/.4)
  const width=(.048+.073*sin(v*2.35))*Math.sqrt(Math.max(.0001,1-Math.max(0,(v-.76)/.24)**2))
  const pitch=.69-.54*v
  for(let m=0;m<M;m++){
   let a=m*2*PI/M,th=.032*sin(a)*width/.108,z=width*cos(a)
   pos.push(th*cos(pitch)+z*sin(pitch),.126+.874*v,z*cos(pitch)-th*sin(pitch)+.05*v*v)
   if(n){let p=(n-1)*M+m,q=(n-1)*M+(m+1)%M;idx.push(p,p+M,q,q,p+M,q+M)}
  }
 }
 const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals()
 let cut=34*M*6
 geo.addGroup(0,cut,0);geo.addGroup(cut,idx.length-cut,1)
 blade.add(new T.Mesh(geo,[0x9c342a,brass].map(color=>new MeshStandardMaterial({color,side:DoubleSide,roughness:.47}))))
 cylinder(blade,brass,0,.204,0,.059,.071,.055,32)
}
await breathe()

// Brass handrails, pennants strung between lanterns and mooring gear.
for(let [j,X] of centers.entries()){
const h=top(X)
for(let f of [-1,1]){
const z=f*4.29
for(let d of [-1,1]){
let xx=X+3.8*d
cylinder(orn,navy,xx,h+1.16,z,.045,2.32)
gem(orn,brass,xx,h+2.35,z,.12)
}
let catenary=u=>h+2.25-.77*(1-u*u)
tube(orn,0x613524,Array.from({length:15},(_,j)=>[X+(j-7)*3.8/7,catenary((j-7)/7),z]),.025)
for(let k=-5;k<=5;k++){
let u=k/6,xx=X+3.8*u,yy=catenary(u)
if(k%2===0){gem(orn,light,xx,yy-.045,z,.082,.107,.082);continue}
let fl=group(orn,xx,yy,z);fl.rotation.z=Math.atan(.405*u)
facet(fl,[teal,red,navy,0xea9131][(k+5)/2%4],[[-.195,0],[.195,0],[0,-.39]],-.02,.02)
gem(fl,brass,0,-.116,.043,.053,.071,.02)
}
}
}
await breathe()
// Rounded stern gallery, with the winged star above the waterline.
for(let level of [-.42,1.02,2.46]){
let path=stations.filter(x=>x>=19.8)
for(let side of [-1,1])line(path.map(x=>[x,level-.81,side*width(x)]),brass,.045)
for(let side of [-1,1])for(let x of [20.58,21.82,22.94]){
let a=group(orn,x,level,side*width(x))
a.rotation.y=side>0?Math.asin((x-19.8)/4.3):PI-Math.asin((x-19.8)/4.3)
hoop(a,brass,0,0,.03,.312,.046)
cylinder(a,pane(),0,0,.04,.265,.074,.265,22).rotation.x=PI/2
for(let d of [-1,1])box(a,COPPER,0,0,.091,.042,.55,.033).rotation.z=d*.785
}
}
crest(orn,24.13,1.04,0,1.04).rotation.y=PI/2
for(let d of [-1,1]){
let ax=stations.filter(x=>x>=19.8)
for(let y of [2.85,-.9])line(ax.map(x=>[x,y,width(x)*d]),COPPER,.061)
}
await breathe()
// Front mooring bollards and a brass compass inlaid in the bow.
for(let f of [-1,1]){
if(f<0)continue;const peg=group(orn,-21.98,.21,2.39*f)
cylinder(peg,navy,0,.32,0,.18,.62);cylinder(peg,brass,0,.66,0,.29,.12)
for(let j=0;j<4;j++)ring(peg,0xe7ad65,0,.137+j*.089,0,.21,.046)
tube(orn,0xedc586,[[ -21.98,.61,2.39*f],[-22.38,.41,2.4*f],[-22.45,.25,1.93*f],[-22.68,.251,1.34*f]],.052)
}
// Flight muster deck, 2 rows of 3 at full player scale.
const berths=Array.from({length:K.MAX_PLAYERS},(_,k)=>vec(-20.53-1.21*Math.floor(k/3),.488,-2.41+1.14*(k%3)+.12*Math.floor(k/3)))
let dock=group(orn,-21.22,.2,-1.21)
box(dock,navy,0,.104,0,2.82,.208,3.55)
for(let k=-5;k<=5;k++)box(dock,oak[(k+5)%5],0,.214,.312*k,2.8,.056,.305)
box(dock,teal,.052,.245,0,2.56,.02,3.34)
for(let d of [-1,1]){
 box(dock,brass,0,.244,d*1.72,2.85,.052,.059)
 box(dock,brass,d*1.389,.244,0,.058,.052,3.5)
 box(dock,brass,0,.262,d*1.627,2.66,.018,.021)
 cylinder(dock,navy,1.337,.448,d*1.692,.068,.41)
 gem(dock,light,1.337,.672,d*1.692,.102)
 for(let x of [-1.34,.04])brassPost(x-21.22,.46,d*1.717-1.21)
 for(let h of [.59,.99])rod(dock,h>.7?brass:WOOD,[-1.34,h,d*1.717],[.04,h,d*1.717],.042)
}
await breathe()
berths.forEach((v,k)=>{
 cylinder(orn,navy,v.x,.462,v.z,.472,.014,.472,32)
 ring(orn,brass,v.x,.468,v.z,.47,.02)
 ring(orn,COLORS[k],v.x,.476,v.z,.397,.022)
})
box(dock,WOOD,1.53,.059,-1.19,.31,.121,1.14)
for(let f of [-1,1])box(dock,light,1.512,.128,-1.19+.108*f,.306,.02,.046).rotation.y=f*.79
let compass=group(orn,-23.28,.228,0);compass.scale.setScalar(.49)
cylinder(compass,navy,0,.036,0,1.04,.09,1.09,36)
for(let r of [1,.81])ring(compass,brass,0,.085,0,r,.028)
let needle=group(compass,0,.12,0);needle.rotation.x=-PI/2;star(needle,0,0,0,.743)
for(let j=0;j<24;j++){let k=group(compass);k.rotation.y=j*PI/12;box(k,brass,0,.095,.913,.029,.019,.105)}
// Tilted, double-sided enamel boards with fixed pivots on the posts.
for(let [x,z,title] of [[-22.49,-1.21,'START'],[20.14,-2.4,'ZIEL']]){
const y=top(x),finish=title==='ZIEL',base=group(orn,x,y,z)
if(!finish)base.position.y+=.82;base.rotation.y=finish?-PI/2:PI/2
const plaque=group(i,x,base.position.y+1.19,z)
plaque.rotation.order='YXZ'
plaque.rotation.y=base.rotation.y;plaque.rotation.x=-.47
let col=finish?'#9c2735':'#075965'
for(let s of [-1,1]){
let sign=group(plaque,0,0,.036*s);sign.rotation.y=s===1?0:PI
board(sign,0,0,0,title,col,1.96,.73)
for(let j of [-1,1])gem(sign,brass,j*.91,0,.077,.046)
cylinder(base,navy,s*1.097,finish?.605:.307,0,.059,finish?1.21:1.817)
for(let dy of [.106,.87,1.19])cylinder(base,brass,s*1.097,dy,0,.1,.104)
gem(base,light,s*1.097,1.357,0,.116)
}
rod(base,brass,[-1.1,1.19,0],[1.1,1.19,0],.049)
if(finish){rod(plaque,brass,[0,.33,0],[0,.543,0],.038);star(plaque,0,.531,0,.151)}
}
await breathe()
// Each turbo propeller has an annular exhaust nozzle aft of the rotating hub.
let puff=canvasMap((ctx,w)=>{
for(let n=0;n<28;n++){
let a=n*2.399,r=Math.sqrt(n/28)*w*.29,x=w/2+r*cos(a),y=w/2+r*sin(a),d=w*(.15+.085*(.5+.5*cos(n*4.3)))
let grad=ctx.createRadialGradient(x,y,0,x,y,d);grad.addColorStop(0,'rgba(255,255,255,.55)');grad.addColorStop(.58,'rgba(235,246,255,.23)');grad.addColorStop(1,'rgba(230,235,255,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,w,w)
}},128)
for(let side of [-1,1]){
let pos=vec(21.54,top(18.3)-1.9,7.39*side)
let n=group(orn,...pos.toArray())
let nozzle=group(i,...pos.toArray())
turned(nozzle,navy,[[-.42,.321],[-.327,.398],[-.241,.409],[.13,.377],[.207,.389]])
ring(nozzle,copper,-.245,0,0,.412,.035).rotation.set(0,PI/2,0)
vent(group(nozzle,.197,0,0),.386,true)
for(let k=0;k<8;k++){
let a=group(n);a.rotation.x=k*PI/4;box(a,COPPER,-3.18,.79,0,2.22,.087,.134)
for(let x of [-4.25,-2.19])gem(a,brass,x,.86,0,.087)
}
for(let k=0;k<26;k++){
let mat=new SpriteMaterial({map:puff,depthWrite:false,transparent:true,color:0xbbcff3}),cloud=new Sprite(mat);i.add(cloud)
let shift=rand()*6.28,offset=(k+rand())/26,rate=.46+rand()*.16
t.tick.push(time=>{
let age=(time*rate+offset)%1,bloom=age*(.66+.23*sin(shift*3)),size=.32+age*1.81
cloud.position.set(pos.x+.36+6.48*age,pos.y+age*age*1.28+sin(shift+age*4.2)*bloom,pos.z+cos(shift+age*3.4)*bloom)
cloud.scale.set(size*1.32,size,1);mat.rotation=shift+age*.84;mat.opacity=.37*(1-age)**1.56*MathUtils.smoothstep(age,.018,.17)
})
}
for(let k=0;k<14;k++){
let dot=gem(i,k%3?light:shine(0xff9525),0,0,0,.036),d=rand(),phase=rand()*6.28
t.tick.push(time=>{let age=(time*(1.13+d*.4)+k/14)%1,r=.037*(1-age)
dot.position.set(pos.x+.32+age*(2+d*1.6),pos.y+age*.44*sin(phase)+age**2*.53,pos.z+age*.42*cos(phase));dot.scale.set(3.35*r,r,r)})
}
}
await breathe()

const H=11.15,rx=15.4,ry=4.72
function radius(x){return ry*Math.max(0,1-(x/rx)**2)**.63}
function pt(x,a,r=0){let d=radius(x)+r;return [x,H+d*sin(a),d*cos(a)]}
const band=(x,r=0)=>Array.from({length:112},(_,k)=>pt(x,k*PI/56,r))
// Seat a relief into the fabric, following the profile along the axis and across each gore.
function emboss(parent,x,y,side,outline,mat){
 const points=[]
 const point=(u,h,depth)=>{
  const r=radius(u),a=Math.asin(h/r)
  return [u,H+h,side*((r+.084*Math.abs(sin(12*a))*r/ry)*cos(a)+depth)]
 }
 const center=point(x,y,.117)
 outline.forEach(([u,h],k)=>{
  let [l,m]=outline[(k+1)%outline.length]
  let a=point(x+u,y+h,.057),b=point(x+l,y+m,.057),c=point(x+u,y+h,-.088),d=point(x+l,y+m,-.088)
  points.push(...center,...a,...b,...a,...c,...d,...a,...d,...b)
 })
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new Float32BufferAttribute(points,3))
 geometry.computeVertexNormals()
 mesh(parent,geometry,new MeshStandardMaterial({color:mat,side:DoubleSide,roughness:.43}),0,0,0)
}
await breathe()
function roundStud(parent,mat,x,y,z,r){return mesh(parent,new SphereGeometry(r,24,16),mat,x,y,z)}

for(let j=0;j<24;j++){
let rows=[];for(let n=0;n<=76;n++){let x=rx*sin((n/76-.5)*PI);rows.push(Array.from({length:6},(_,k)=>pt(x,(j+k/5)*PI/12,.084*sin(k*PI/5)*radius(x)/ry)))}
shell(rig,rows,[0x123469,0x155579,0x0b405e,0x136684][j%4])
tube(rig,0xdaa75d,rows.map(r=>r[0]),.024)
}
for(let side of [-1,1]){
for(let [x,w,c] of [[4.8,.22,brass],[5.16,.16,CREAM],[10.45,.31,brass],[11,.19,CREAM],[13.2,1.8,red],[14.5,.9,brass],[15.11,.48,navy]]){
let rows=[];for(let k=0;k<=12;k++)rows.push(band(side*(x+w*(k/12-.5)),.118));shell(rig,rows,c);if(x<12)for(let f of [-1,1]){const edge=side*(x+f*w/2);shell(rig,[band(edge,-.035),band(edge,.118)],copper)}
}
for(let x of [4.69,5.24,10.295,11.095,12.31,14.07])tube(rig,brass,band(x*side,.135),.058,true)
for(let j of [-1,1])for(let n=0;n<3;n++){
let X=side*(6.35+n*1.35),R=n===1?.4:.23
emboss(rig,X,0,j,Array.from({length:16},(_,k)=>{let a=k*PI/8,r=R*(k%2?.28:k%4?.64:1);return [r*sin(a),r*cos(a)]}),brass)}
for(let k=0;k<12;k++){let a=PI*k/6;roundStud(rig,brass,...pt(12.81*side,a,.116),.092)}
let badge=group(rig,0,H,side*4.63);if(side<0)badge.rotation.y=PI
for(let d of [-1,1])for(let n=0;n<3;n++){
 let height=.69-.54*n
 let end=4.38-.53*n;let corners=[[1.23,height],[end,height+.24*(end-1.23)],[end-.34,height+.24*(end-1.57)-.252],[1.23,height-.276]]
 const wingRows=[];for(let k=0;k<9;k++){
  const lerp=(a,b,t)=>[d*(a[0]+(b[0]-a[0])*t),a[1]+(b[1]-a[1])*t]
  const edge=t=>[lerp(corners[0],corners[1],t),lerp(corners[3],corners[2],t)]
  let A=edge(k/9),B=edge((k+1)/9)
  
  for(let row of (k?[B]:[A,B]))wingRows.push(row.map(([x,h])=>[x,h,Math.sqrt(radius(x)**2-h*h)+.132-4.63]))
 }
 const cross=wingRows.map(([p,q])=>[p,q,[q[0],q[1],q[2]-.26],[p[0],p[1],p[2]-.26]])
 shell(badge,cross,brass)
 let [p,q,r,l]=cross.at(-1)
 {const geom=new BufferGeometry();geom.setAttribute('position',new Float32BufferAttribute([p,q,r,p,r,l].flat(),3));geom.computeVertexNormals();mesh(badge,geom,new MeshStandardMaterial({color:brass,side:DoubleSide}),0,0,0)}
}
cylinder(badge,navy,0,0,.033,1.59,.67,1.585,80).rotation.x=PI/2
hoop(badge,brass,0,0,.347,1.55,.106);hoop(badge,teal,0,0,.35,1.21,.061)
star(badge,0,0,.365,1.033);roundStud(badge,light,0,0,.455,.174)
for(let s of [-1,1]){
for(let x of [4.8,10.45]){
// Offset saddle and separate pinned stay sockets.
const tip=pt((x-.59)*side,-.86,.057)
const hub=group(cables,-tip[0]*1.86,tip[1]*1.52+.4,-tip[2]*s*1.52)
const clamp=group(hub);clamp.rotation.x=s*.703
box(clamp,navy,0,0,0,.72,.204,.91)
for(let dx of [-.29,.29]){
 box(clamp,brass,dx,-.054,0,.102,.193,.94)
 for(let dz of [-.32,.32])roundStud(clamp,copper,dx,-.168,dz,.064)
}
const eye=group(hub,0,-.707,-s*.45)
for(let dz of [-.114,.114]){
 rod(hub,brass,[0,-.054,dz],[0,-.707,dz-s*.45],.101)
}
mesh(eye,new T.TorusGeometry(.181,.048,12,40),copper,0,-.115,0)
cylinder(eye,iron,0,0,0,.081,.382,.081,24).rotation.x=PI/2
for(let dz of [-.198,.198])roundStud(eye,brass,0,0,dz,.091)
const baseX=-side*(x<6?8.23:18),sy=-s*(W+.174)
for(let d of [-1,1]){
 const xx=baseX+d*.72,yy=top(xx)
 const upper=vec(hub.position.x+d*.096,hub.position.y-.957,hub.position.z-s*.45)
 const lower=vec(xx,yy+.218,sy)
 const at=t=>upper.clone().lerp(lower,t).toArray()
 rod(cables,0xa56638,at(0),at(1),.061)
 for(let [a,b] of [[0,.047],[.932,1]]){
  rod(cables,navy,at(a),at(b),.091)
  for(let u of [a,b-.007])rod(cables,brass,at(u),at(u+.007),.105)
 }
 box(orn,navy,xx,yy-.125,sy+s*.085,.284,.62,.207)
 for(let y of [-.321,-.074])roundStud(orn,brass,xx,yy+y,sy-s*.033,.057)
 hoop(orn,brass,xx,yy+.172,sy,.124,.046)
}

}
}}
await breathe()
for(let j=0;j<4;j++){
let tail=group(rig,0,H,0);tail.rotation.x=j*PI/2
let pts=[[-10.8,2],[-13.65,5.45],[-16.65,5.9],[-15.46,2.04],[-14.66,.3]]
// Closed solid brass flange with red enamel inset on both faces.
facet(tail,brass,pts,-.145,.29)
const inset=pts.map(([x,y])=>[-14.14+(x+14.14)*.935,3.54+(y-3.54)*.929])
facet(tail,red,inset,-.176,.352)
for(let z of [-.244,.194])star(tail,-14.53,4.02,z,.91)
}
// Turned brass bezels and round opal navigation lamps.
for(let side of [-1,1]){
 if(side<0)continue;const nose=group(rig,0,H,0);nose.rotation.y=side*PI/2
 const sleeve=(mat,z,r1,r2,h)=>{let part=cylinder(nose,mat,0,0,z,r2,h,r1,96);part.rotation.x=PI/2}
 sleeve(navy,15.148,1.01,.856,.516)
 sleeve(brass,15.401,.868,.777,.16)
 sleeve(teal,15.52,.766,.674,.132)
 sleeve(brass,15.634,.68,.536,.139)
 sleeve(navy,15.718,.54,.483,.087)
 for(let [z,r,w] of [[15.322,.867,.047],[15.48,.76,.032],[15.589,.675,.037],[15.735,.492,.048]])mesh(nose,new T.TorusGeometry(r,w,12,96),brass,0,0,z)
 for(let k=0;k<12;k++)roundStud(nose,brass,.72*sin(k*PI/6),.72*cos(k*PI/6),15.531,.038)
 mesh(nose,new SphereGeometry(.454,64,32),light,0,0,15.739).scale.z=.76
 glow(rig,0xffb435,16.16*side,H,0,2.4)
}
await breathe()
// Aft pusher engine in world-sized units, beyond all four fin tips.
{
const jet=group(rig,-14.78,H,0);jet.rotation.y=PI;jet.scale.set(1/1.86,1/1.52,1/1.52)
const casework=group(jet)
function axle(parent,mat,x,r1,r2,w){cylinder(parent,mat,x,0,0,r2,w,r1,64).rotation.z=-PI/2}
axle(casework,navy,.704,1.866,1.49,1.63)
axle(casework,teal,2.105,1.513,1.29,1.49)
axle(casework,iron,3.126,1.28,.813,.809)
axle(casework,brass,3.604,.811,.684,.319)
axle(casework,iron,4.08,.519,.519,.8)
for(let [x,r] of [[.53,1.76],[1.379,1.548],[1.71,1.488],[2.824,1.303],[3.52,.796]])ring(casework,brass,x,0,0,r,.067).rotation.set(0,PI/2,0)
for(let n=0;n<16;n++){
 const rib=group(casework);rib.rotation.x=n*PI/8
 rod(rib,COPPER,[1.757,1.48,0],[2.78,1.32,0],.065)
 roundStud(rib,brass,1.796,1.515,0,.077)
 rod(rib,navy,[2.937,1.209,0],[3.438,.886,0],.086)
}
const rotor=group(jet,4.349,0,0)
for(let n=0;n<4;n++){
 paddle(rotor,n,4.76)
}
axle(rotor,brass,0,.93,.873,.716)
bake(casework)
turned(jet,navy,[[4.686,.723],[4.807,.805],[5.16,.768],[5.389,.743]])
ring(jet,copper,4.91,0,0,.792,.054).rotation.set(0,PI/2,0)
vent(group(jet,5.398,0,0),.759,true)
t.tick.push(time=>rotor.rotation.x=time*2.65)
let pos=vec(5.23,0,0)
for(let k=0;k<26;k++){
let mat=new SpriteMaterial({map:puff,depthWrite:false,transparent:true,color:0xbbcff3}),cloud=new Sprite(mat);jet.add(cloud)
let shift=rand()*6.28,offset=(k+rand())/26,rate=.46+rand()*.16
t.tick.push(time=>{
let age=(time*rate+offset)%1,bloom=age*(.66+.23*sin(shift*3)),size=.52+age*2.56
cloud.position.set(pos.x+.36+8.6*age,pos.y+age*age*1.28+sin(shift+age*4.2)*bloom,pos.z+cos(shift+age*3.4)*bloom)
cloud.scale.set(size*1.32,size,1);mat.rotation=shift+age*.84;mat.opacity=.37*(1-age)**1.56*MathUtils.smoothstep(age,.018,.17)
})
}
for(let k=0;k<14;k++){
let dot=gem(jet,k%3?light:shine(0xff9525),0,0,0,.036),d=rand(),phase=rand()*6.28
t.tick.push(time=>{let age=(time*(1.13+d*.4)+k/14)%1,r=.059*(1-age)
dot.position.set(pos.x+.32+age*(3+d*2.7),pos.y+age*.44*sin(phase)+age**2*.53,pos.z+age*.42*cos(phase));dot.scale.set(4.5*r,r,r)})
}

}
await breathe()
for(const _ of baking(orn))await breathe()
for(const _ of baking(cables))await breathe()
const patrol=group(i);t.patrol=patrol
const sentries=[]
const armory=await (await load()).loadAsync(new URL('garde.glb', location.href).href).then((g)=>g.scene)

const fleet=[
 [0x205d98,0x163872,0x3684ae,0xb5332c],
 [0x148465,0x075542,0x31a387,0x12334b],
 [0xba3040,0x7d1831,0xda5352,0x172b53],
 [0x8152b3,0x4e2a78,0xaa68bf,0x322257]]
for(let j=0;j<4;j++){
 const ship=group(patrol),body=group(ship)
 sentries.push(ship)
 const paints=new Map(),pal=fleet[j]
 for(const name of ["Brackets",j%2?"Harpoons":"Cannons","Envelope","Rigging","Cabin"]){
 const set=armory.getObjectByName(name).clone(true)
 set.traverse(o=>{if(!o.isMesh)return
 const m=o.material
 if(!paints.has(m)){
 const cp=m.clone();cp.side=DoubleSide
 const k=['Saphir','Indigo','Petrol','Emaille'].indexOf(m.name)
 if(k>=0)cp.color.setHex(pal[k])
 if(m.name==='Nachtblau')cp.color.setHex(pal[1]).multiplyScalar(.62)
 paints.set(m,cp)}
 o.material=paints.get(m)})
 ship.add(set)}
 cylinder(body,brass,-4.196,0,0,.343,.383,.418,28).rotation.z=PI/2
 roundStud(body,light,-4.438,0,0,.245)
 cylinder(body,navy,4.215,0,0,.312,.79,.434,24).rotation.z=-PI/2
 const prop=group(ship,4.635,0,0)
 for(let k=0;k<4;k++){const a=group(prop);a.rotation.x=k*PI/2;const p=roundStud(a,WOOD,0,.645,0,1);p.scale.set(.091,.653,.174);roundStud(a,brass,0,1.216,0,.106)}
 roundStud(prop,brass,0,0,0,.238)
 bake(body);bake(prop)
 t.tick.push(time=>{
   const a=time*.099+j*PI/2+.39+.051*sin(time*.27+j),rx=41+2*(j%2),rz=20+(j%2)*2
   ship.position.set(rx*cos(a),17.8-4.9*sin(a)+3.6*cos(2*a+.41)+1.4*sin(time*.42+j*2.4),rz*sin(a))
   ship.rotation.order='YXZ'
   ship.rotation.y=Math.atan2(rz*cos(a),rx*sin(a))
   ship.rotation.z=.074*sin(2*a+.4);ship.rotation.x=-.142-.047*cos(a*2)
   prop.rotation.x=time*8.6+j
 })
}
await breathe()
t.sentries=sentries
const banks=t.banks;let C=0;
function P(x,y,z,size){const s=new Sprite(banks[C%5]);s.position.set(x,y,z);s.scale.set(2.85*size,2.38*size,1);s.renderOrder=++C;t.cloudLayer.add(s)}
// The bow points down the local X axis. All cloud lanes flow aft.
const lanes=[],quiet=matchMedia('(prefers-reduced-motion: reduce)')
let wind=0
function stream(count,span,velocity,altitude,depth,radius,tint,alpha,stretch){
 for(let j=0;j<count;j++){
  const phase=(j+.8*rand())/count
  const size=radius*(.68+rand()*.63)
  const h=altitude[0]+rand()*altitude[1],z=depth[0]+rand()*depth[1]
  P(0,h,z,size)
  const p=t.cloudLayer.children.at(-1)
  p.material=p.material.clone()
  p.material.color.setHex(tint)
  p.scale.x*=stretch
  p.scale.y*=.79+rand()*.3
  lanes.push({p,h,phase,span,velocity,alpha:alpha*(.78+.22*rand())})
 }
}
await breathe()
stream(15,264,1.48,[-11,28],[-99,36],13,0x939cd9,.44,1.69)
stream(10,236,1.68,[-9,19],[70,32],12,0x8992d3,.44,1.5)
stream(20,178,2.95,[-12,14],[-49,29],8.3,0x796fbe,.83,1.16)
stream(28,154,4.35,[-21,12],[-21,47],7.2,0x7565b4,.91,1.04)
stream(9,148,5.4,[-7,6],[9,17],4.7,0x9483d2,.73,1.35)
stream(7,144,6.1,[.5,6],[19,12],1.85,0xb0a7e4,.39,2.43)
t.tick.push((time,dt)=>{
 wind+=dt*(quiet.matches ? .12:1)
 for(const {p,h,phase,span,velocity,alpha} of lanes){
  const u=(phase+wind*velocity/span)%1
  p.position.x=(u-.5)*span
  p.position.y=h+.34*sin(wind*.21+phase*39)
  p.material.opacity=alpha*MathUtils.smoothstep(Math.min(u,1-u),0,.14)
 }
})
await breathe()

t.tick.push(time=>rotors.forEach(p=>p.rotation.x=time*3))
t.berths=berths;t.top=top
};

// The tender below the ship: one little boat with the card piles and a wide tray for the die. Its middle is the middle of
// the tray; the piles lie 6.15 to the left of it (see `piles` and `tray` in game.js). The floor of the tray is at 0.069.
window.wkTender = async ({ T, breathe, baking, bake, group, mesh, box, gem, cylinder, ring, rod, glow, shine, canvasMap, WOOD, COPPER, t, root }) => {
const { BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, MeshBasicMaterial, PlaneGeometry, TubeGeometry, CatmullRomCurve3, Vector3, DoubleSide } = T, PI = Math.PI, { sin, cos } = Math;
const navy=0x122549,teal=0x08747e,brass=0xffbc53,oak=[0x9b4726,0xb6602b,0xa65127,0xca7841,0x9e4e25],light=shine(0xffdf8c);
const A=-9.1,B=5.05,HALF=2.62,still=group(root),top=-.03;
// half the width at x: round at the stern, a pointed bow on the left
const width=x=>{const a=(x-A)/3.6,b=(B-x)/1.5;return HALF*Math.min(1,a<1?Math.sqrt(1-(1-Math.max(0,a))**2.1):1,b<1?Math.sqrt(1-(1-Math.max(0,b))**3):1)};
const xs=Array.from({length:61},(_,n)=>{const u=n/60;return A+(B-A)*(.5-.5*cos(PI*u))});
const outline=(k,y,cut)=>[...xs.map(x=>[x,width(x)]),...[...xs].reverse().map(x=>[x,-width(x)])].map(([x,z])=>new Vector3((x-(A+B)/2)*cut+(A+B)/2,y,z*k));
// the hull, one band of planks below the other, each a little narrower
const bands=[[1.03,.1,1.008],[1.035,-.34,1.008],[1,-.72,.995],[.86,-1.08,.965],[.58,-1.38,.9],[.1,-1.52,.8]],skins=[navy,0x17407a,teal,0x6b2f1c,0x52210f];
for(let j=0;j<bands.length-1;j++){
const a=outline(...bands[j]),b=outline(...bands[j+1]),p=[];
a.forEach((v,n)=>{const w=a[(n+1)%a.length],c=b[n],d=b[(n+1)%a.length];for(const q of [v,w,c,w,d,c])p.push(q.x,q.y,q.z)});
const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.computeVertexNormals();
mesh(still,g,new MeshStandardMaterial({color:skins[j],side:DoubleSide,roughness:.7}),0,0,0);
}
await breathe();
const loop=(k,y,cut,col,r)=>mesh(still,new TubeGeometry(new CatmullRomCurve3(outline(k,y,cut).filter((_,n)=>n%3===0),true),150,r,6,true),col,0,0,0);
loop(1.03,.13,1.008,brass,.075);loop(1.045,-.34,1.01,brass,.045);loop(1.01,-.72,.997,COPPER,.05);
// the deck: planks along the boat, each as long as the boat is wide enough for it
const rows=15,step=2*HALF/rows;
for(let n=0;n<rows;n++){
const z=-HALF+step*(n+.5),edge=Math.abs(z)+step*.35,in_=xs.filter(x=>width(x)>edge),x0=in_[0]+.03,x1=in_.at(-1)-.03;
let x=x0,k=0;while(x<x1-.05){const l=Math.min(x1-x,(k?3.1:1.3+(n*1.37)%2)),c=oak[(n*3+k*2)%5];box(still,c,x+l/2,top-.05,z,l-.025,.1,step-.022);x+=l;k++}
}
await breathe();
// the tray for the die: a wooden frame with brass corners around dark blue felt with a compass star
const X=3.1,Z=1.72,rim=.17;
mesh(still,new PlaneGeometry(2*X,2*Z),new MeshBasicMaterial({map:canvasMap((c,s)=>{
const g=c.createRadialGradient(s/2,s/2,s*.05,s/2,s/2,s*.7);g.addColorStop(0,'#24528f');g.addColorStop(1,'#10254f');c.fillStyle=g;c.fillRect(0,0,s,s);
c.save();c.translate(s/2,s/2);c.scale(Z/X,1);c.strokeStyle='#ffcb70';c.fillStyle='#ffcb70';c.globalAlpha=.5;c.lineWidth=s*.006;
for(const r of [.37,.34])c.beginPath(),c.arc(0,0,s*r,0,7),c.stroke();
for(let j=0;j<32;j++){c.save();c.rotate(j*PI/16);c.fillRect(-s*.003,-s*.34,s*.006,s*(j%4?.018:.035));c.restore()}
for(let j=0;j<8;j++){const r=s*(j%2?.17:.29);c.save();c.rotate(j*PI/4);c.globalAlpha=.42;c.beginPath();c.moveTo(0,-r);c.lineTo(s*.04,-s*.05);c.lineTo(0,0);c.fill();c.globalAlpha=.2;c.beginPath();c.moveTo(0,-r);c.lineTo(-s*.04,-s*.05);c.lineTo(0,0);c.fill();c.restore()}
c.restore();c.globalAlpha=.55;c.strokeStyle='#ffcb70';c.lineWidth=s*.005;c.strokeRect(s*.022,s*.035,s*.956,s*.93);
},1024)}),0,.066,0).rotation.x=-PI/2;
for(const s of [-1,1]){
box(still,WOOD,0,.13,s*(Z+rim/2),2*X+2*rim,.36,rim);box(still,WOOD,s*(X+rim/2),.13,0,rim,.36,2*Z);
box(still,brass,0,.325,s*(Z+rim/2),2*X+2*rim-.3,.03,.07);box(still,brass,s*(X+rim/2),.325,0,.07,.03,2*Z-.1);
for(const q of [-1,1]){box(still,brass,s*(X+rim/2),.14,q*(Z+rim/2),rim+.09,.42,rim+.09);gem(still,light,s*(X+rim/2),.41,q*(Z+rim/2),.085)}
}
// where the cards lie: a teal cloth held by a brass edge
const C=-6.15;
box(still,0xd99a3e,C,-.022,0,3.62,.05,2.5);box(still,teal,C,-.015,0,3.5,.05,2.38);
for(const s of [-1,1]){box(still,brass,C,.016,s*1.13,3.3,.012,.03);box(still,brass,C+s*1.63,.016,0,.03,.012,2.26)}
// lamps at the bow and along the far side, a rail between them
const post=(x,z,h)=>{cylinder(still,navy,x,h/2,z,.07,h);for(const y of [.06,h-.05])cylinder(still,brass,x,y,z,.1,.08);gem(still,light,x,h+.1,z,.13);glow(root,0xffc868,x,h+.1,z,1.1)};
const far=[-7.3,-5.2,-3.4].map(x=>[x,-width(x)+.14]);far.forEach(([x,z])=>post(x,z,.82));
for(let n=1;n<far.length;n++)for(const y of [.4,.7])rod(still,y>.5?brass:COPPER,[far[n-1][0],y,far[n-1][1]],[far[n][0],y,far[n][1]],.035);
post(-8.75,0,.62);
await breathe();
// four turning rotors on outriggers carry it
for(const [x,s] of [[-7,1],[-7,-1],[3.9,1],[3.9,-1]]){
const z=s*(width(x)+1.02),pod=group(still,x,-.42,z);
for(const d of [-.28,.28])rod(still,COPPER,[x+d,-.3,s*(width(x)-.05)],[x+d*.5,-.42,z-s*.75],.06);
ring(pod,navy,0,0,0,.84,.1);ring(pod,brass,0,.09,0,.84,.035);cylinder(pod,navy,0,-.05,0,.15,.3,.1);
const turn=group(root,x,-.34,z);
for(let j=0;j<4;j++){const b=group(turn);b.rotation.y=j*PI/2;box(b,0x9c2f32,.4,0,0,.62,.03,.17).rotation.x=.35}
gem(turn,brass,0,.05,0,.13);bake(turn);
t.tick.push(time=>{turn.rotation.y=time*9*(s>0?1:-1)});
}
for(const _ of baking(still))await breathe();
};
