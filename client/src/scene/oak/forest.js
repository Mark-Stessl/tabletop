import * as T from 'three'
export function forest(scene){
  const cv=document.createElement('canvas'),w=cv.width=1600,h=cv.height=1000
  const p=cv.getContext('2d')
  let seed=4391
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const bg=p.createRadialGradient(826,370,50,786,500,980)
  ;['#ffefad','#d5d982','#64985e','#184c42','#102d29'].forEach((col,i)=>bg.addColorStop(i/4,col))
  p.fillStyle=bg;p.fillRect(0,0,w,h)
  for(let i=0;i<36;i++){
    const x=r()*w,d=7+r()**3*95
    if(Math.abs(x-800)<160)continue
    p.fillStyle='rgba(12,48,38,'+(.065+d/289)+')'
    p.beginPath();p.moveTo(x,840);p.lineTo(x-d*1.41,-10);p.lineTo(x+d*.29,-10);p.lineTo(x+d*2,840);p.fill()
  }
  for(let i=0;i<940;i++){
    const x=r()*w,y=r()*(108+Math.abs(x-800)*.51)+(i%2?0:680)
    p.fillStyle=['#183e2c36','#2956383d','#abd05b29','#11453542'][i%4]
    p.beginPath();p.arc(x,y,10+r()*81,0,6.29);p.fill()
  }
  for(let i=0;i<165;i++){
    p.fillStyle='rgba(255,244,165,'+(r()*.32)+')'
    p.beginPath();p.arc(w*r(),h*r(),r()**3*32+2,0,6.29);p.fill()
  }
  const table=p.createLinearGradient(0,730,0,1020)
  ;['#e3ac63','#bf743f','#6c351d'].forEach((col,i)=>table.addColorStop(i/2,col))
  p.fillStyle=table;p.fillRect(0,753,w,247)
  for(let i=0;i<1100;i++){
    p.fillStyle=i%2?'#44211517':'#ffd1921c'
    p.fillRect(w*r(),753+247*r(),r()*410,1+r()*3)
  }
  for(const y of [754,813,909]){p.fillStyle='#452a1e77';p.fillRect(0,y,w,5)}
  const out=document.createElement('canvas');out.width=w;out.height=h
  const ctx=out.getContext('2d');ctx.filter='blur(8px)';ctx.drawImage(cv,-15,-15,w+30,h+30)
  scene.background=new T.CanvasTexture(out);scene.background.colorSpace=T.SRGBColorSpace
  const shadow=document.createElement('canvas');shadow.width=shadow.height=256
  const q=shadow.getContext('2d'),gradient=q.createRadialGradient(128,128,0,128,128,128)
  gradient.addColorStop(0,'#2d1108fb');gradient.addColorStop(.64,'#2d1108ba');gradient.addColorStop(1,'#29170e00')
  q.fillStyle=gradient;q.fillRect(0,0,256,256)
  const o=new T.Mesh(new T.PlaneGeometry(10.3,10.3),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}))
  o.position.y=-.21;o.rotation.x=-Math.PI/2;scene.add(o)
}
