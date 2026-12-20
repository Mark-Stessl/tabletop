// Original chamber score and effects. Render short voices once, then mix their
// samples into the score. All times are in seconds unless marked in eighths.
export const rate=24000
const tau=2*Math.PI,sin=Math.sin,exp=Math.exp
function noise(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
}
function wave(seconds,fn){
  const a=new Float32Array(Math.round(seconds*rate))
  for(let i=0;i<a.length;i++)a[i]=fn(i/rate,i)*Math.min(1,(a.length-i)/120)
  return a
}
function mix(out,src,time,gain,wrap=false){
  const offset=Math.round(time*rate)
  for(let i=0;i<src.length;i++){
    const j=i+offset
    if(!wrap&&j>=out.length)break
    out[wrap?j%out.length:j]+=gain*src[i]
  }
}
function normalize(a,level){
  let peak=.0001
  for(const x of a)peak=Math.max(peak,Math.abs(x))
  for(let i=0;i<a.length;i++)a[i]*=level/peak
  return a
}
// Damped resonators for metal partials, hollow timber and vocal formants.
function mode(freq,bandwidth){
  const r=exp(-Math.PI*bandwidth/rate),a=2*r*Math.cos(tau*freq/rate)
  let y=0,z=0
  return input=>{
    const v=input+a*y-r*r*z
    z=y;y=v
    return v*(1-r)
  }
}
function rush(length,low,high){
  const rand=noise(high),wind=mode(low,low*.82),edge=mode(high,high*.7)
  return wave(length,t=>{
    const f=t/length,x=rand()
    return (wind(x)+edge(x)*f*1.6)*sin(Math.PI*f**1.5)**2
  })
}
function impact(metal,seed){
  const rand=noise(seed),a=new Float32Array(rate)
  const modes=metal?[[317,.11],[731,.15],[1198,.18],[1841,.094],[2731,.086],[3967,.042]]:
    [[109,.129],[177,.101],[312,.076],[514,.048],[897,.027]]
  for(const [f,d] of modes){
    const freq=f*(1+rand()*.028)
    mix(a,wave(d*5,t=>sin(tau*freq*t)*exp(-t/d)*Math.min(1,t*900)),0,Math.sqrt(100/f))
  }
  const filter=mode(metal?3100:1250,1800)
  mix(a,wave(.18,t=>filter(rand())*exp(-t*48)),0,2.1)
  mix(a,wave(.38,t=>sin(tau*(73*t+1.62*(1-exp(-t*65))))*exp(-t*18)),0,metal?.55:1.35)
  return a
}
function snarl(){
  const rand=noise(348),throat=mode(414,103),mouth=mode(1030,145),rasp=mode(1880,325)
  let phase=0
  return wave(.62,t=>{
    const u=t/.62
    phase+=(117-43*u+7*sin(32*t)+rand()*12)/rate
    const pulse=exp(-9*(phase%1))*(1+.32*sin(Math.PI*phase))
    const x=(pulse+.064*rand())*(.78+.22*sin(tau*(24*t-6*t*t)))
    return Math.tanh(2.4*(throat(x)+1.4*mouth(x)+1.22*rasp(x)))*Math.min(1,t*19)*sin(Math.PI*u)**.6
  })
}
export function effects(){
  const clips={swing:rush(.295,520,2340),charge:rush(.31,164,730),fall:rush(.37,287,1250),
    clash:impact(true,13),break:impact(false,22),land:impact(false,55),tap:impact(false,87),growl:snarl()}
  const rand=noise(33)
  for(let i=0;i<11;i++){
    const d=.022+i*.008
    mix(clips.break,wave(d*3,t=>rand()*exp(-t/d)),.018+i*.028,.58/(1+i*.36))
    mix(clips.break,impact(false,i+31),.039+i*.029,.29/(1+i*.4))
  }
  mix(clips.clash,impact(true,391),.022,.32)
  mix(clips.land,impact(false,825),.036,.32)
  for(const clip of Object.values(clips))normalize(clip,.72)
  return clips
}
const samples=new Map()
function voice(kind,n,d){
  const key=[kind,n,d].join()
  if(samples.has(key))return samples.get(key)
  const f=440*2**((n-69)/12),rand=noise(n*313)
  let sound
  if(kind==='drum'){
    const skin=mode(465,500)
    sound=wave(.5,t=>sin(tau*(82*t+.82*(1-exp(-t*79))))*exp(-t*13)+skin(rand())*exp(-t*39))
  }else if(kind==='lute'){
    // Double course with a short pick transient and faster treble decay.
    const pick=mode(1900,1860)
    sound=wave(1.63,t=>{
      let x=0
      for(let j=1;j<=9;j++){
        const a=tau*f*j*t*(1+.000036*j*j)
        x+=(sin(a)+.69*sin(a*1.004))*sin(.74*j)*exp(-t*(3.52+j*1.1))/j
      }
      return x*Math.min(1,t*370)+.31*pick(rand())*exp(-t*130)
    })
  }else{
    const pipe=kind==='pipe',horn=kind==='horn',breath=mode(f*2,400)
    const amps=pipe?[1,.24,.093,.041]:horn?[.65,1,.62,.44,.28,.21,.08]:[1,.49,.39,.2,.17,.12,.08,.05]
    let phase=0
    sound=wave(d+.16,t=>{
      phase+=tau*f*(1-.017*exp(-t*37)+.0039*sin(31*t+n)*Math.min(1,t*4))/rate
      let x=0
      for(let j=1;j<=amps.length;j++){
        x+=amps[j-1]*sin(j*phase)*(j===1?1:Math.min(1,t*(horn?18:11)))
        if(!pipe)x+=.48*amps[j-1]*sin(j*phase*1.004)
      }
      const env=Math.min(1,t/(pipe?.047:horn?.068:.14))*exp(-Math.max(0,t-d)*26)
      return (x+breath(rand())*(pipe?.72:.23))*env*(1-.12*t/d+.046*sin(t*24))
    })
  }
  samples.set(key,normalize(sound,1))
  return sound
}
// Each digit is one scale degree per eighth. Dashes sustain the previous note.
const lines=[
 '1-345-','6-543-','4-3212','3--2--','1-3456','8-765-','4-2317','1-----',
 '5-678-','9-876-','5-4323','4--3-2','3-456-','5-321-','2-3432','1-----',
 '8-9876','5-356-','4-6543','2--5--','6-878-','9-8765','4-3212','3-----',
 '1-345-','6-578-','9-8765','4--3--','6-5434','5-321-','2-3452','1-----']
const chords={d:[38,45,50,53,57],g:[43,50,55,59,62],c:[36,43,48,52,55],a:[33,40,45,48,52],f:[41,48,53,57,60]}
const progression=['dgcd','dfcd','fcgc','fgad','dfca','gfgd','dgcf','gfad'].join('')
export function score(win=false){
  const step=win?.226:.238, bars=win?['1-1555','8-765-','4-56-7','8-----']:lines
  const out=new Float32Array(Math.round(rate*(bars.length*6*step+(win?1.55:0))))
  const notes=[0,62,64,win?66:65,67,69,71,72,74,76]
  const play=(kind,n,start,len,vol)=>mix(out,voice(kind,n,len*step),start*step,vol,!win)
  bars.forEach((bar,i)=>{
    const at=i*6,root=chords[win?'ddgd'[i]:progression[i]]
    const end=win&&i===3
    for(let j=0;j<6;j++){
      if(bar[j]==='-')continue
      let len=1
      while(bar[j+len]==='-')len++
      const n=notes[+bar[j]]
      play(win?'horn':i>=16&&i<24?'bow':'pipe',n,at+j,len-.17,win?.37:.25)
      if(win||i>=24)play(win?'horn':'bow',n-12,at+j+.033,len-.08,.18)
    }
    const pattern=i%2?[0,2,3,1,4,3]:[0,1,3,2,4,1]
    for(let j=0;j<6;j++){
      if(end&&j>0)break
      play('lute',root[pattern[j]],at+j+(j%3?.038:0),1,j%3?.13:.245)
    }
    play('bow',root[0],at,5.84,.22)
    if(i>=4||win)play('bow',root[1],at+.05,5.67,.113)
    if(win||i>=4&&i<30){
      play('drum',36,at,1,.31)
      if(!end)play('drum',36,at+3,1,.17)
      if(i%4===2)play('drum',36,at+5,1,.12)
    }
    if(end)for(const n of [50,57,66,69])play('horn',n,at,6,.16)
  })
  // Short stone-room reflections wrap with the main score.
  const dry=out.slice()
  for(const [t,g] of [[.049,.135],[.079,.11],[.127,.086],[.181,.065],[.266,.051],[.384,.038]])mix(out,dry,t,g,!win)
  return normalize(out,win?.67:.59)
}
