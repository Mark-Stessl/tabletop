// Zinnenwacht's sounds (synthesised in score.js): effects, the chamber theme and the hearth, played through the
// app's sound master so they follow mute and the volume sliders: effects on "Effekte", the theme on "Musik",
// fire and wind on "Ambiente".
import {effects,rate,score} from './score.js'
import {audioOut,getVolumes,subscribeSound} from '../../audio/sound'

export function soundscape(){
  let ctx,fx,track,room,player,won=false,stride=0,stopAmbience=()=>{},unsub=()=>{},dead=false
  const clips=effects(),buffers=new Map()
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
    if(player)try{player.stop()}catch{ /* stopped */ }
    player=play(won?'victory':'theme',track,won?.84:.68)
  }
  const level=()=>{const v=getVolumes();return [v.sfx*.9,v.music*.5,v.ambient*.9]}
  function update(){
    if(!ctx)return
    for(const [i,node] of [fx,track,room].entries()){
      node.gain.cancelScheduledValues(ctx.currentTime)
      node.gain.setTargetAtTime(level()[i],ctx.currentTime,.05)
    }
  }
  /** call once the table is on screen */
  function start(){
    if(ctx||dead)return
    const out=audioOut()
    if(!out)return
    ctx=out.ctx
    ;[fx,track,room]=[0,1,2].map(()=>{const g=ctx.createGain();g.gain.value=0;g.connect(out.out);return g})
    ambience(ctx,room,stop=>{stopAmbience=stop})
    update();changeTrack()
    unsub=subscribeSound(update)
    document.addEventListener('visibilitychange',hidden)
  }
  function hidden(){
    if(!ctx)return
    if(document.hidden)ctx.suspend().catch(()=>{});else ctx.resume().catch(()=>{})
  }
  // Prepare the longer score outside the input handler.
  const prepare=()=>{if(!dead&&!clips.theme)clips.theme=score()}
  if(window.requestIdleCallback)window.requestIdleCallback(prepare)
  else setTimeout(prepare,250)
  return {
    start,
    stop(){
      dead=true;unsub();stopAmbience()
      document.removeEventListener('visibilitychange',hidden)
      if(player)try{player.stop()}catch{ /* stopped */ }
      for(const n of [fx,track,room])try{n?.disconnect()}catch{ /* gone */ }
      ctx=null
    },
    result(victory){
      if(victory===won)return
      won=victory;changeTrack()
    },
    cue(name,house=0,delay=0){
      if(!ctx||document.hidden)return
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
        track.gain.setTargetAtTime(level()[1]/2.15,ctx.currentTime,.025)
        track.gain.setTargetAtTime(level()[1],ctx.currentTime+.36,.28)
      }
    }
  }
}

function ambience(audio,bus,done){
  const rate=audio.sampleRate,sources=[],buffer=audio.createBuffer(1,rate*23,rate)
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
  const wind=layer(235,1.8,.09)
  const lfo=audio.createOscillator(),depth=audio.createGain()
  lfo.frequency.value=.091;depth.gain.value=.021
  lfo.connect(depth).connect(wind);lfo.start();sources.push(lfo)
  layer(104,.6,.17)
  layer(58,.8,.11)
  const sparks=layer(1340,.72,.0001)
  const crackle=()=>{
    if(audio.state==='running'&&!document.hidden){
      const t=audio.currentTime
      sparks.setValueAtTime(.0001,t)
      sparks.linearRampToValueAtTime(.03+Math.random()*.1,t+.003)
      sparks.exponentialRampToValueAtTime(.0001,t+.04+Math.random()*.11)
    }
    setTimeout(crackle,85+Math.random()**3*1600)
  }
  crackle()
}
