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
// Short broad-band contact drives the resonances. Each strike has a
// separate excitation for the initial collision and the material response.
function burst(out,time,length,rand,bands,amplitude,attack=.001){
  const bank=bands.map(([hz,width,weight])=>[mode(hz,width),weight])
  const a=wave(length*5,t=>{
    const x=rand()
    let v=0
    for(const [filter,w] of bank)v+=filter(x)*w
    return v*(1-exp(-t/attack))*exp(-t/length)
  })
  mix(out,normalize(a,1),time,amplitude)
}
function steel(){
  const rand=noise(937),out=new Float32Array(rate*.51)
  // Leather-backed armour, blade edge, then the short scrape across the plate.
  burst(out,0,.048,rand,[[131,57,1],[274,80,1],[482,110,1.8]],.76)
  burst(out,.004,.017,rand,[[880,155,1],[2150,800,1.1],[4300,1300,.61]],.94)
  for(const [hz,amp,decay] of [[557,.31,.043],[814,.26,.061],[1083,.15,.046],
    [1923,.144,.082],[2681,.12,.064],[3432,.09,.049],[4549,.05,.033]]){
    const t0=.004+rand()*.003
    mix(out,wave(.42,t=>sin(tau*hz*t)*(1-exp(-t*1360))*exp(-t/decay)),t0,amp)
  }
  burst(out,.025,.054,rand,[[794,198,1],[1380,245,1],[2680,450,1.4]],.43,.017)
  burst(out,.062,.047,rand,[[2470,310,1],[3380,723,1.4],[4030,1000,.8]],.29,.032)
  for(const t of [.079,.112,.181])burst(out,t,.026,rand,[[386,84,.8],[862,187,1],[1651,270,.94]],.19*(1-t*3))
  return out
}
function timber(){
  const rand=noise(181),out=new Float32Array(rate*.93)
  burst(out,0,.07,rand,[[92,44,.68],[143,29,1],[245,49,1.14],[428,103,.95]],1.18)
  burst(out,.003,.026,rand,[[580,183,.76],[1270,480,1],[2450,820,.65]],.81)
  // Uneven splinter clusters travel across the grain.
  for(const [start,count,vol] of [[.024,6,.68],[.075,9,.84],[.166,5,.55],[.23,4,.32]]){
    let t=start
    for(let i=0;i<count;i++){
      const f=1380+rand()*790
      burst(out,t,.008+.005*rand(),rand,[[f*.53,165,1],[f,390,.92],[f*2.7,1400,.61]],
        vol*(.77+.22*rand())*(1-i/count*.6),.00024)
      t+=.007+.005*rand()
    }
  }
  burst(out,.047,.128,rand,[[101,52,1],[257,105,.9],[495,240,1.49],[1436,630,1.52]],.63,.045)
  for(const [t,hz,vol] of [[.143,128,.78],[.213,205,.59],[.339,147,.49],[.403,328,.27],[.544,247,.22],[.622,395,.1]]){
    burst(out,t,.044,rand,[[hz,42,1],[hz*1.78,53,.71],[hz*3.4,163,.9],[1450,650,.56]],vol)
  }
  return out
}
// A short voiced exertion with irregular vocal folds, an opening vowel,
// a falling pitch and a breath release. No sampled speech.
function grunt(){
  const rand=noise(722),out=new Float32Array(rate*.42)
  let phase=0,jitter=0,pressure=1,previous=0
  const flow=wave(.39,t=>{
    const f=94+85*exp(-((t-.074)**2)/.006)-24*t+9*sin(47*t)
    phase+=f*(1+jitter)/rate
    if(phase>=1){phase--;jitter=rand()*(.041+.26*t);pressure=.84+.16*rand()}
    const pulse=phase<.66?sin(Math.PI*(phase/.66)**1.65)**2:0
    const sample=(pulse-previous)*pressure
    previous=pulse
    return (sample+.008*rand())*(1-exp(-t*65))*exp(-Math.max(0,t-.084)*15)
  })
  const vowels=[[378,112,1076,149,2250],[648,103,1270,168,2540],[429,131,985,211,2130],[310,161,896,264,1800]]
  for(const [i,[f,b,h,w,top]] of vowels.entries()){
    const low=mode(f,b),mid=mode(h,w),high=mode(top,290)
    const at=[0,.068,.157,.266][i]
    mix(out,wave(.39,(t,j)=>{
      const x=flow[j],env=exp(-(((t-at)/(.048+i*.011))**2))
      return (low(x)+mid(x)*1.23+high(x)*.84)*env
    }),0,1)
  }
  normalize(out,1)
  burst(out,0,.027,rand,[[216,142,1],[1038,571,.62]],.23)
  burst(out,.108,.086,rand,[[449,242,1],[1126,394,1.22],[2418,860,.67]],.31,.044)
  return out
}
function barrierContact(rebound){
  const rand=noise(rebound?87:55),a=new Float32Array(rate*.32)
  // Two edges of the base meet the board a few milliseconds apart.
  const wood=[[286,54,1],[493,81,.94],[936,136,.75],[1840,390,.47],[3740,920,.22]]
  burst(a,0,rebound?.008:.013,rand,wood,1,.00025)
  burst(a,rebound?.009:.016,.009,rand,wood,rebound?.26:.48,.0004)
  // The board carries the weight of the first impact.
  burst(a,.001,rebound?.018:.036,rand,[[105,42,1],[167,56,.92],[245,88,.42]],rebound?.38:1.15,.0015)
  if(!rebound){
    burst(a,.006,.022,rand,[[352,39,1],[641,65,.66],[1170,120,.35]],.48)
    burst(a,.042,.012,rand,wood,.14)
  }
  return a
}
function footstep(seed){
  const rand=noise(seed),a=new Float32Array(rate*.17)
  // Heel on wood, softer sole contact, then a faint armour tick.
  burst(a,0,.022,rand,[[142,62,1],[224,78,.75],[389,95,.33]],1,.001)
  burst(a,0,.009,rand,[[515,125,1],[1080,330,.7],[2140,610,.42]],.74,.00035)
  burst(a,.024,.012,rand,[[308,125,1],[740,210,.56]],.32)
  burst(a,.035,.014,rand,[[2470,56,1],[3850,82,.6]],.105)
  return a
}
export function effects(){
  const steps={stepL:footstep(121),stepR:footstep(317)}
  const clips={...steps,swing:rush(.295,520,2340),charge:rush(.31,164,730),fall:rush(.37,287,1250),
    clash:steel(),break:timber(),land:barrierContact(false),tap:barrierContact(true),growl:grunt()}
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
