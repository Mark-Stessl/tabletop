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
  const n=Math.ceil(rate*({pull:1.04,stick:.24,drop:.54,seat:.43,tap:.2,win:3.44}[name]))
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
  function leaves(at,duration,level,count){
    const veins=new Float32Array(n)
    for(let j=0;j<count;j++){
      const u=rand(),t=at+u*duration
      const v=level*Math.sin(Math.PI*u)**1.5*(.15+rand()**3)
      // Each leaf grazes its neighbour, folds, then springs back.
      grain(out,t,.026+rand()*.082,v*.21,.09+rand()*.31,true)
      grain(veins,t,.003+rand()*.015,v,.33+rand()*.54)
      grain(out,t+.009+rand()*.028,.009+rand()*.032,v*.32,.71)
    }
    for(const f of [920,1720,2850,4190,6780])resonate(veins,out,f*(.91+.18*rand()),.00045,.055)
  }
  if(name==='pull'){
    // Slip accelerates under load and stops abruptly as the tip clears the trunk.
    for(const [at,len,strength] of [[.004,.095,.52],[.103,.14,.67],[.255,.27,.54],[.524,.067,.78]]){
      let t=at
      while(t<at+len){
        const u=(t-at)/len
        const gap=(.002+.014*(1-u)**2)*(.55+.94*rand())
        grain(force,t,.002+rand()*.005,strength*(.4+rand()),.8)
        grain(out,t,.023,strength*.16,.21)
        t+=gap
      }
    }
    for(const t of [.075,.219,.51,.574])grain(force,t+rand()*.012,.004,1.3,.57)
    for(const [f,d,v] of [[139,.017,.19],[331,.009,.29],[573,.006,.22],[1130,.003,.13],[2050,.002,.084]])
      resonate(force,out,f*(.94+.12*rand()),d,v)
    leaves(.06,.42,.16,56);leaves(.46,.43,.21,77)
  }else if(name==='stick'){
    // A soft double contact, followed by the shaft flexing back.
    grain(force,0,.006,1,.46)
    grain(force,.021+.015*rand(),.007,.4,.36)
    const pitch=.88+.24*rand()
    for(const [hz,d,v] of [[225,.027,.29],[506,.016,.41],[971,.009,.21],[1790,.004,.12]])
      resonate(force,out,hz*pitch,d,v)
    grain(out,.009,.089,.16,.17,true)
  }else if(name==='win'){
    fanfare(out,grain)
  }else{
    const soft=name==='seat',small=name==='tap'
    const pitch=(small?2.45:soft?1.18:1)*(.93+.14*rand())
    grain(force,0,soft?.024:.009,1,soft?.16:.53)
    if(!small){
      grain(force,.062+rand()*.024,.012,.27,.3)
      grain(out,.025,.19,.33,.13,true)
      grain(out,.105,.15,.14,.28,true)
    }
    for(const [f,v] of [[114,.47],[193,.38],[384,.19],[823,.08]])
      resonate(force,out,pitch*f,Math.min(.022,3.8/f)*(soft?.56:1),v)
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
  const rms={tap:.014,drop:.029,seat:.017,pull:.022,stick:.014,win:.066}[name]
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
  try{muted=localStorage.getItem('oak-muted')==='1'}catch{}
  function update(){
    button.innerHTML=icon(muted?'silent':'sound')
    button.title=muted?'Ton einschalten':'Ton ausschalten'
    button.setAttribute('aria-label',button.title)
    button.setAttribute('aria-pressed',String(!muted))
  }
  function play(name,speed=5){
    if(muted||!window.AudioContext||document.hidden)return
    if(name==='stick'&&!ctx&&navigator.userActivation&&!navigator.userActivation.hasBeenActive)return
    try{
      if(!ctx){
        ctx=new AudioContext()
        bus=ctx.createGain();bus.connect(ctx.destination)
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{})
      if(name==='stick'){
        if(ctx.state!=='running'||ctx.currentTime-lastStick<.105)return
        lastStick=ctx.currentTime
      }
      if(name==='drop'){
        if(ctx.currentTime-lastDrop<.085)return
        lastDrop=ctx.currentTime
      }
      const key=name==='win'?0:variation++%5
      const id=name+key
      if(!cache.has(id)){
        const pcm=sample(name,key),buffer=ctx.createBuffer(2,pcm[0].length,rate)
        pcm.forEach((channel,i)=>buffer.copyToChannel(channel,i))
        cache.set(id,buffer)
      }
      const source=ctx.createBufferSource()
      source.buffer=cache.get(id)
      if(name==='stick'){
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
