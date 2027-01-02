// Zinnenwacht's sounds (synthesised in score.js): effects, the chamber theme and the hearth, played through the
// app's sound master so they follow mute and the volume sliders: effects on "Effekte", the theme on "Musik",
// fire and wind on "Ambiente".
import {effects,rate,score} from './score.js'
import {hearthFire} from './fire.js'
import {audioOut,getVolumes,subscribeSound} from '../../audio/sound'

export function soundscape(){
  let ctx,fx,track,room,hearth,player,won=false,stride=0,stopAmbience=()=>{},unsub=()=>{},dead=false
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
  const level=()=>{const v=getVolumes();return [v.sfx*.9,v.music*.5,v.ambient*.9,v.ambient*.9]}
  function update(){
    if(!ctx)return
    for(const [i,node] of [fx,track,room,hearth].entries()){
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
    // the fire keeps its bright snaps: past the warm roll-off everything else goes through
    hearth=ctx.createGain();hearth.gain.value=0;hearth.connect(out.clear)
    ambience(ctx,room,hearth,stop=>{stopAmbience=stop})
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
      for(const n of [fx,track,room,hearth])try{n?.disconnect()}catch{ /* gone */ }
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

/** a little wind at the window, and the fire */
function ambience(audio,bus,hearth,done){
  const rate=audio.sampleRate,sources=[]
  const loop=(data,gain,to)=>{
    const src=audio.createBufferSource(),b=audio.createBuffer(1,data.length,rate)
    b.copyToChannel(data,0);src.buffer=b;src.loop=true
    src.connect(gain).connect(to);src.start();sources.push(src)
  }
  const wind=audio.createGain(),filter=audio.createBiquadFilter(),lfo=audio.createOscillator(),depth=audio.createGain()
  filter.type='bandpass';filter.frequency.value=235;filter.Q.value=1.8;filter.connect(wind).connect(bus)
  wind.gain.value=.022;lfo.frequency.value=.091;depth.gain.value=.014
  lfo.connect(depth).connect(wind.gain);lfo.start();sources.push(lfo)
  const hiss=new Float32Array(rate*11);for(let i=0;i<hiss.length;i++)hiss[i]=2*Math.random()-1
  const pass=audio.createGain();loop(hiss,pass,filter)
  const fire=audio.createGain();fire.gain.value=.5;loop(hearthFire(rate),fire,hearth)
  done(()=>{for(const s of sources)try{s.stop()}catch{ /* stopped */ }})
}
