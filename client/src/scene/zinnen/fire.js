// A log fire, 17 seconds that join at the ends: wood that snaps and pops, over a soft flutter of flames.
export function hearthFire(rate,seconds=17){
  const n=Math.round(rate*seconds),out=new Float32Array(n),{random:r,exp,sin,PI}=Math
  // one snap: a burst of noise through one resonance, gone within a few milliseconds
  const snap=(at,amp,hz,ms)=>{
    const len=Math.round(rate*ms*.006),k=exp(-PI*hz*.55/rate),a=2*k*Math.cos(2*PI*hz/rate)
    let y=0,z=0
    for(let i=0;i<len;i++){
      const v=(2*r()-1)*exp(-i/(rate*ms*.001))*(1-k)+a*y-k*k*z
      z=y;y=v
      out[(at+i)%n]+=v*amp*2.2
    }
  }
  const at=t=>Math.round(t*rate)
  // mostly tiny ones, now and then a loud one, in little groups
  for(let t=0;t<seconds;t+=-Math.log(1-r())*.21){
    const strong=r()**4
    for(let j=0,u=t;j<1+r()*4*(1-strong);j++,u+=.008+r()*.05)snap(at(u),.09+.62*strong*(j?.4:1)+r()*.07,1300+r()*3600,1+r()*2.6)
  }
  // a log gives way: a dull knock with splinters after it
  for(let t=1.5+r()*2;t<seconds-1;t+=2.6+r()*3.4){
    const s=at(t),f=120+r()*70,amp=.16+r()*.14
    for(let i=0;i<rate*.11;i++)out[(s+i)%n]+=amp*sin(2*PI*f*i/rate*(1-.0000025*i))*exp(-i/(rate*.02))*Math.min(1,i/40)
    snap(s,.75,2100+r()*900,3.2)
    for(let j=0,u=t+.03;j<3+r()*4;j++,u+=.015+r()*.07)snap(at(u),.12+r()*.2,2200+r()*3000,1+r()*2)
  }
  // the flames themselves: deep and uneven, never a steady hiss
  let low=0,lower=0,flick=0
  const fade=rate*.5
  for(let i=0;i<n;i++){
    low+=((2*r()-1)-low)*.022;lower+=(low-lower)*.022;flick+=((2*r()-1)-flick)*.0006
    out[i]+=lower*(.55+flick*28)*Math.min(1,i/fade,(n-i)/fade)
  }
  let peak=0
  for(const v of out)peak=Math.max(peak,Math.abs(v))
  for(let i=0;i<n;i++)out[i]/=peak
  return out
}
