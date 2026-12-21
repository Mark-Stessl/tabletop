import {effects,rate,score} from './score.js'

export function soundscape(){
  let ctx,fx,track,player,won=false
  const clips=effects(),buffers=new Map()
  const controls=['effects','music','room'].map(id=>document.getElementById(id))
  function buffer(name){
    if(!buffers.has(name)){
      const data=clips[name]??score(name==='victory')
      const b=ctx.createBuffer(1,data.length,rate)
      b.copyToChannel(data,0)
      buffers.set(name,b)
    }
    return buffers.get(name)
  }
  function play(name,bus,level,speed=1,delay=0){
    const src=ctx.createBufferSource(),gain=ctx.createGain()
    src.buffer=buffer(name);src.loop=name==='theme'
    src.playbackRate.value=speed;gain.gain.value=level
    src.connect(gain).connect(bus)
    src.start(ctx.currentTime+delay)
    return src
  }
  function changeTrack(){
    if(!ctx)return
    if(player)player.stop()
    player=play(won?'victory':'theme',track,won?.84:.68)
  }
  function update(){
    if(!ctx)return
    for(const [i,node] of [fx,track,room].entries()){
      node.gain.cancelScheduledValues(ctx.currentTime)
      node.gain.setTargetAtTime(+controls[i].value/100,ctx.currentTime,.028)
    }
  }
  let room,stride=0
  function unlock(){
    if(!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      const master=ctx.createDynamicsCompressor()
      master.threshold.value=-9;master.ratio.value=5
      master.connect(ctx.destination)
      ;[fx,track,room]=controls.map(()=>{const g=ctx.createGain();g.gain.value=0;g.connect(master);return g})
      ambience(ctx,room)
      update()
      changeTrack()
    }
    if(ctx.state==='suspended'&&!document.hidden)ctx.resume().catch(()=>{})
  }
  for(const control of controls)control.oninput=()=>{unlock();update()}
  document.addEventListener('pointerdown',unlock,{once:true})
  document.addEventListener('keydown',unlock,{once:true})
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return
    if(document.hidden)ctx.suspend()
    else unlock()
  })
  // Prepare the longer score outside the input handler.
  const prepare=()=>{if(!buffers.has('theme'))clips.theme=score()}
  if(window.requestIdleCallback)window.requestIdleCallback(prepare)
  else setTimeout(prepare,250)
  return {
    result(victory){
      if(victory===won)return
      won=victory;changeTrack()
    },
    cue(name,house=0,delay=0){
      if(!ctx)return
      if(name==='step'){
        const i=stride++%4
        play(i%2?'stepR':'stepL',fx,i%2?.33:.38,[1,.95,1.04,.98][i],delay)
        return
      }
      const levels={swing:.56,clash:.77,charge:.53,break:.86,fall:.4,land:.77,tap:.29,growl:.54}
      const pitch=name==='growl'?[.97,1.04,.91,1][house]:1
      play(name,fx,levels[name],pitch,delay)
      if(name==='clash'||name==='break'||name==='land'){
        play(name,fx,.079,pitch*.98,delay+.077)
        track.gain.cancelScheduledValues(ctx.currentTime)
        track.gain.setTargetAtTime(+controls[1].value/215,ctx.currentTime,.025)
        track.gain.setTargetAtTime(+controls[1].value/100,ctx.currentTime+.36,.28)
      }
    }
  }
}

function ambience(audio,bus){
  const rate=audio.sampleRate,buffer=audio.createBuffer(1,rate*23,rate)
  const samples=buffer.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1
  function layer(freq,q,vol){
    const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
    src.buffer=buffer;src.loop=true
    filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q
    gain.gain.value=vol
    src.connect(filter).connect(gain).connect(bus)
    src.start()
    return gain.gain
  }
  const wind=layer(235,1.8,.038)
  const lfo=audio.createOscillator(),depth=audio.createGain()
  lfo.frequency.value=.091;depth.gain.value=.021
  lfo.connect(depth).connect(wind);lfo.start()
  layer(104,.6,.078)
  const sparks=layer(1340,.72,.0001)
  const crackle=()=>{
    if(audio.state==='running'&&!document.hidden){
      const t=audio.currentTime
      sparks.setValueAtTime(.0001,t)
      sparks.linearRampToValueAtTime(.013+Math.random()*.049,t+.003)
      sparks.exponentialRampToValueAtTime(.0001,t+.04+Math.random()*.11)
    }
    setTimeout(crackle,85+Math.random()**3*1600)
  }
  crackle()
}
