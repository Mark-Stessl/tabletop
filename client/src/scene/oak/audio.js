import {waltz} from './waltz.js'
export const rate=44100
const tau=2*Math.PI

// Excite a damped wood or leaf resonance with a whole train of contacts.
function resonate(input,out,hz,seconds,gain){
  const r=Math.exp(-1/(rate*seconds)),w=tau*hz/rate
  const a=2*r*Math.cos(w),b=r*r,k=gain*Math.sin(w)
  let y=0,z=0
  for(let i=0;i<input.length;i++){
    const v=k*input[i]+a*y-b*z
    out[i]+=v;z=y;y=v
  }
}

export function sample(name,variant=0){
  let seed=8127+variant*713
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const n=Math.ceil(rate*({pull:1.04,stick:.24,fur:.24,drop:.32,seat:.28,tap:.2,win:3.44}[name]))
  const out=new Float32Array(n),force=new Float32Array(n)
  function grain(dst,time,duration,volume,cut,flap=false){
    const start=Math.floor(time*rate),length=Math.min(n-start,Math.ceil(duration*rate))
    let low=0,base=0
    for(let i=0;i<length;i++){
      low+=cut*(2*rand()-1-low)
      base+=cut*.19*(low-base)
      const u=i/length
      dst[start+i]+=volume*(low-base)*(flap?Math.sin(Math.PI*u):Math.min(1,18*u)*(1-u)**4)
    }
  }
  if(name==='pull'){
    // Rounded pressure changes instead of sharp bark clicks or pitched oscillators.
    for(const [start,len,weight] of [[0,.21,.56],[.09,.32,.72],[.27,.31,.8],[.44,.27,.54],[.56,.19,.36]]){
      grain(force,start,len,weight,.04,true)
      for(let j=0;j<12;j++)grain(force,start+rand()*len*.7,.045+rand()*.05,.22,.07,true)
    }
    for(const [f,v] of [[156,.18],[312,.24],[525,.12]])
      resonate(force,out,f*(.91+.18*rand()),.0021,v)
    let a=0,b=0,c=0
    for(let i=0;i<n;i++){
      a+=.095*(out[i]-a);b+=.095*(a-b);c+=.095*(b-c)
      out[i]=Math.tanh(c*1.6)
    }
  }else if(name==='win'){
    fanfare(out,grain)
  }else if(name==='tap'){
    const pitch=2.45*(.93+.14*rand())
    grain(force,0,.009,1,.53)
    for(const [f,v] of [[114,.47],[193,.38],[384,.19],[823,.08]])
      resonate(force,out,pitch*f,Math.min(.022,3.8/f),v)
  }else{
    // Compress, settle and brush past the surface. No sustained pitched tail.
    const wood=name==='stick',floor=name==='drop'
    const padded=!wood&&!floor
    const stretch=.85+.3*rand()
    const width=(wood?.037:floor?.056:.071)*stretch
    grain(force,0,width,1,padded?.034:.076,true)
    const settle=.016+rand()*.035
    grain(force,settle,width*1.35,.17+.25*rand(),.036,true)
    for(let i=0;i<7;i++){
      grain(out,.006+rand()*.078,.023+.065*rand(),.048+.073*rand(),.059,true)
    }
    if(wood)grain(out,settle,.11,.14,.042,true)
    // Broad, heavily damped bands for the flex of the twig and the softer body.
    const body=wood?205:floor?138:162
    resonate(force,out,body/stretch,.0024,.21)
    resonate(force,out,body*1.86/stretch,.0013,wood?.18:.08)
    let low=0,mid=0,base=0
    const cut=padded?.078:wood?.132:.102
    for(let i=0;i<n;i++){
      low+=cut*(out[i]-low)
      mid+=cut*(low-mid)
      base+=.012*(mid-base)
      out[i]=Math.tanh(2.6*(mid-base))
    }
  }
  // Diffuse early reflections, then match the active level across variations.
  const stereo=[out.slice(),out.slice()]
  for(const channel of stereo){
    for(let i=0;i<18;i++){
      const delay=Math.round(rate*(.009+.004*i+rand()*.004))
      const gain=(rand()>.5?1:-1)*.067*Math.exp(-i/10)
      for(let j=delay;j<n;j++)channel[j]+=out[j-delay]*gain
    }
  }
  let peak=0,power=0
  for(const ch of stereo)for(const v of ch){peak=Math.max(peak,Math.abs(v));power+=v*v}
  const rms={tap:.014,drop:.014,seat:.008,pull:.014,stick:.010,fur:.0065,win:.066}[name]
  const gain=Math.min(.52/peak,rms/Math.sqrt(power/(2*n)))
  for(const ch of stereo)for(let i=0;i<n;i++)ch[i]*=gain*Math.min(1,(n-i)/1100)
  return stereo
}

// Original two-bar woodland victory cue: short horn calls, bass, piccolo and snare.
function fanfare(out,grain){
  const beat=.32
  function note(pos,key,length,level,voice){
    const hz=440*2**((key-69)/12),start=Math.round(pos*beat*rate)
    const hold=beat*length,release=voice==='bass'?.07:.125
    const end=Math.min(out.length-start,Math.round((hold+release*3)*rate))
    let phase=0
    for(let j=0;j<end;j++){
      const t=j/rate
      const env=Math.min(1,t/.014)*Math.exp(-Math.max(0,t-hold)/release*2.7)
      phase+=tau*hz/rate*(1-.025*Math.exp(-t*99)+.003*Math.sin(34*t))
      const fundamental=Math.sin(phase)
      let y
      if(voice==='horn')y=Math.sin(phase+.54*env*fundamental)+.26*Math.sin(phase*2)+.16*Math.sin(phase*3)
      else if(voice==='flute')y=fundamental+.14*Math.sin(phase*2)
      else y=(fundamental+.42*Math.sin(phase*2)+.23*Math.sin(phase*3))*Math.exp(-4*t)
      out[start+j]+=level*y*env
    }
  }
  for(const [pos,key,len] of [[0,74,.27],[.5,78,.28],[1,81,.66],[2,79,.32],[2.5,78,.3],[3,76,.58],[4,73,.28],[4.5,76,.28],[5,81,.35],[5.5,85,.28],[6,86,1.42]]){
    note(pos,key,len,.6,'horn')
    note(pos+.026,key-12,len,.42,'horn')
  }
  for(const [pos,key] of [[0,38],[1,45],[2,43],[3,47],[4,45],[5,33],[6,38]]){
    note(pos,key,pos===6?1.6:.57,.89,'bass')
    grain(out,pos*beat,.084,.37,.075)
  }
  for(const [pos,key] of [[1.4,86],[1.7,88],[3.38,88],[3.72,91],[6.25,78],[6.5,81],[6.75,86],[7,90],[7.25,93]])
    note(pos,key,.18,.23,'flute')
  for(const key of [57,62,66,69])note(6,key,1.27,.26,'horn')
  for(const p of [1,3,4.75,5,5.25,5.5,5.75,6])grain(out,p*beat,.125,.64,.65)
  grain(out,6*beat,.61,.29,.88)
}

export function soundboard(button,icon){
  let ctx,bus,muted=false,lastStick=-1,lastDrop=-1,variation=0
  const cache=new Map()
  let music,duckUntil=0
  function balance(){
    if(!music)return
    const now=ctx.currentTime,gain=music.gain
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(document.hidden||now<duckUntil?0:.09,now,.13)
    if(!document.hidden&&now<duckUntil)gain.setTargetAtTime(.09,duckUntil,.45)
  }
  document.addEventListener('visibilitychange',balance)
  async function startMusic(){
    const {channels,rate}=await waltz()
    const source=ctx.createBufferSource()
    source.buffer=ctx.createBuffer(2,channels[0].length,rate)
    channels.forEach((ch,i)=>source.buffer.copyToChannel(ch,i))
    source.loop=true
    music=ctx.createGain();music.gain.value=0
    source.connect(music);music.connect(bus);source.start()
    balance()
  }
  function unlock(){
    if(!ctx){
      ctx=new AudioContext()
      bus=ctx.createGain();bus.connect(ctx.destination)
      startMusic().catch(()=>{})
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function activate(e){
    if(muted||button.contains(e.target)||!window.AudioContext)return
    try{unlock()}catch{}
  }
  document.addEventListener('click',activate,{once:true,capture:true})
  try{muted=localStorage.getItem('oak-muted')==='1'}catch{}
  function update(){
    button.innerHTML=icon(muted?'silent':'sound')
    button.title=muted?'Ton einschalten':'Ton ausschalten'
    button.setAttribute('aria-label',button.title)
    button.setAttribute('aria-pressed',String(!muted))
  }
  let contactIndex=0
  function play(name,speed=5){
    const contact=name==='stick'||name==='fur'
    if(muted||!window.AudioContext||document.hidden)return
    if(contact&&!ctx&&navigator.userActivation&&!navigator.userActivation.hasBeenActive)return
    try{
      unlock()
      if(name==='win'){duckUntil=ctx.currentTime+3.1;balance()}
      if(contact){
        if(ctx.state!=='running'||ctx.currentTime-lastStick<.105)return
        lastStick=ctx.currentTime
      }
      if(name==='drop'){
        if(ctx.currentTime-lastDrop<.085)return
        lastDrop=ctx.currentTime
      }
      const key=name==='win'?0:contact?contactIndex++%13:variation++%5
      const id=name+key
      if(!cache.has(id)){
        const pcm=sample(name,key),buffer=ctx.createBuffer(2,pcm[0].length,rate)
        pcm.forEach((channel,i)=>buffer.copyToChannel(channel,i))
        cache.set(id,buffer)
      }
      const source=ctx.createBufferSource()
      source.buffer=cache.get(id)
      if(contact){
        const impact=ctx.createGain()
        impact.gain.value=Math.min(1,.32+speed*.095)
        source.connect(impact);impact.connect(bus)
      }else source.connect(bus)
      source.start()
    }catch{ /* Continue silently if audio is unavailable. */ }
  }
  button.onclick=()=>{
    muted=!muted
    if(bus)bus.gain.setTargetAtTime(muted?0:1,ctx.currentTime,.009)
    try{localStorage.setItem('oak-muted',muted?'1':'0')}catch{}
    update()
    if(!muted)play('tap')
  }
  update()
  return play
}
