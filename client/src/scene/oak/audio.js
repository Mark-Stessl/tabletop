export const rate=44100
// Short resonances for wooden pieces, filtered friction for bark and leaves.
export function sample(name){
  const duration={roll:.57,pull:.78,drop:.36,seat:.31,catch:.47,win:2.55,tap:.18}[name]
  const data=new Float32Array(Math.ceil(duration*rate))
  let seed=87
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
  function tone(at,hz,level,decay,attack=.001){
    const start=Math.round(at*rate),end=Math.min(data.length-start,Math.ceil(decay*8*rate))
    for(let i=0;i<end;i++){
      const t=i/rate
      data[start+i]+=level*Math.sin(2*Math.PI*hz*t)*(1-Math.exp(-t/attack))*Math.exp(-t/decay)
    }
  }
  function brush(at,len,level,cut){
    let low=0,base=0
    const n=Math.floor(len*rate),start=Math.floor(at*rate)
    for(let i=0;i<n;i++){
      low+=cut*(noise()-low)
      base+=cut*.3*(low-base)
      data[start+i]+=level*(low-base)*Math.sin(Math.PI*i/n)**1.4
    }
  }
  function knock(at,f,v,d=.032){
    tone(at,f,v,d)
    tone(at,f*1.72,v*.53,d*.66)
    tone(at,f*3.86,v*.26,d*.32)
    tone(at,154,v*.33,.039)
    brush(at,.014,v*1.6,.59)
  }
  if(name==='roll'){
    ;[0,.092,.17,.231,.284,.326,.361,.39].forEach((t,i)=>knock(t,[520,687,463,724,541,637,480,598][i],.46-i*.048,.023))
  }else if(name==='pull'){
    knock(0,320,.24)
    brush(.016,.54,.39,.17)
    for(let i=0;i<46;i++){
      const u=i/46
      brush(.03+u*.48,.023+.035*Math.abs(noise()),.21*Math.sin(Math.PI*u),.38)
      tone(.03+u*.48,360+175*noise(),.048,.013)
    }
    knock(.54,458,.23)
    brush(.49,.23,.095,.64)
  }else if(name==='drop'){
    knock(0,217,.46,.042);knock(.091,295,.14,.026);brush(.01,.17,.27,.15)
  }else if(name==='seat'){
    knock(0,185,.24);brush(0,.14,.21,.093);knock(.065,297,.1)
  }else if(name==='catch'){
    brush(0,.19,.18,.47);brush(.08,.27,.13,.34);knock(.047,622,.15)
  }else if(name==='tap'){
    knock(0,573,.19,.018)
  }else if(name==='win'){
    // Plucked strings over a short bass cadence.
    function pluck(t,f,v,d){
      for(let h=1;h<=6;h++)tone(t,f*h,v/(h*h),d/Math.sqrt(h),.004)
      brush(t,.024,.09,.38)
    }
    ;[392,494,587,784,659,587,494,784].forEach((f,i)=>pluck([0,.15,.3,.49,.79,.94,1.09,1.3][i],f,.28,i===7?.21:.12))
    ;[196,165,147,196].forEach((f,i)=>pluck([0,.49,.94,1.3][i],f,.23,.18))
    pluck(1.33,294,.15,.19);pluck(1.36,494,.12,.17)
  }
  for(let i=0;i<data.length;i++)data[i]*=.42*Math.min(1,(data.length-i)/500)
  return data
}

export function soundboard(button,icon){
  let ctx,bus,muted=false,lastDrop=-1,variation=0
  const cache=new Map()
  try{muted=localStorage.getItem('oak-muted')==='1'}catch{}
  function update(){
    button.innerHTML=icon(muted?'silent':'sound')
    button.title=muted?'Ton einschalten':'Ton ausschalten'
    button.setAttribute('aria-label',button.title)
    button.setAttribute('aria-pressed',String(!muted))
  }
  function play(name){
    if(muted||!window.AudioContext||document.hidden)return
    try{
      if(!ctx){
        ctx=new AudioContext()
        bus=ctx.createGain();bus.connect(ctx.destination)
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{})
      if(name==='drop'){
        if(ctx.currentTime-lastDrop<.085)return
        lastDrop=ctx.currentTime
      }
      if(!cache.has(name)){
        const pcm=sample(name),buffer=ctx.createBuffer(1,pcm.length,rate)
        buffer.copyToChannel(pcm,0)
        cache.set(name,buffer)
      }
      const source=ctx.createBufferSource()
      source.buffer=cache.get(name)
      if(name!=='win')source.playbackRate.value=[1,.966,1.042,.985,1.018][variation++%5]
      source.connect(bus);source.start()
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
