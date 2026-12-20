// Eichhörnchenalarm's own sounds (synthesised in audio.js) and the Eichelwalzer (waltz.js), played through the app's
// sound master so they follow mute and the volume sliders: effects on "Effekte", the waltz on "Musik".
import {sample,rate} from './audio.js'
import {waltz} from './waltz.js'
import {audioOut,getVolumes,subscribeSound} from '../../audio/sound'

const cache=new Map()
let lastStick=-1,lastDrop=-1,variation=0,contactIndex=0

/** name: pull | stick | fur | drop | seat | tap | win; speed only matters for the contacts */
export function ecPlay(name,speed=5){
  const out=audioOut()
  if(!out||document.hidden)return
  const {ctx}=out
  try{
    const contact=name==='stick'||name==='fur'
    if(ctx.state!=='running')return
    if(contact){if(ctx.currentTime-lastStick<.105)return;lastStick=ctx.currentTime}
    if(name==='drop'){if(ctx.currentTime-lastDrop<.085)return;lastDrop=ctx.currentTime}
    const key=name==='win'?0:contact?contactIndex++%13:variation++%5
    const id=name+key
    if(!cache.has(id)){
      const pcm=sample(name,key),buffer=ctx.createBuffer(2,pcm[0].length,rate)
      pcm.forEach((channel,i)=>buffer.copyToChannel(channel,i))
      cache.set(id,buffer)
    }
    const source=ctx.createBufferSource(),level=ctx.createGain()
    source.buffer=cache.get(id)
    level.gain.value=getVolumes().sfx*2.6*(contact?Math.min(1,.32+speed*.095):1)
    source.connect(level);level.connect(out.out)
    source.start()
    if(name==='win')duck(3.1)
  }catch{ /* never let a sound break the game */ }
}

let duckUntil=0,setDuck=()=>{}
function duck(seconds){const out=audioOut();if(!out)return;duckUntil=out.ctx.currentTime+seconds;setDuck()}

let waltzBuffer
/** the loop under the game; returns a function that fades it out */
export function startEcMusic(){
  const out=audioOut()
  if(!out)return ()=>{}
  const {ctx}=out
  let stopped=false,gain,source
  waltzBuffer??=waltz().then(({channels,rate})=>{
    const b=ctx.createBuffer(2,channels[0].length,rate)
    channels.forEach((ch,i)=>b.copyToChannel(ch,i))
    return b
  })
  waltzBuffer.then(buffer=>{
    if(stopped)return
    gain=ctx.createGain();gain.gain.value=0
    source=ctx.createBufferSource();source.buffer=buffer;source.loop=true
    source.connect(gain);gain.connect(out.out);source.start()
    const level=()=>{
      const now=ctx.currentTime,v=(now<duckUntil||document.hidden?0:.32)*getVolumes().music
      gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(v,now,.4)
      if(now<duckUntil)gain.gain.setTargetAtTime(.32*getVolumes().music,duckUntil,.6)
    }
    setDuck=level;level()
    const unsub=subscribeSound(level)
    document.addEventListener('visibilitychange',level)
    stop=()=>{unsub();document.removeEventListener('visibilitychange',level)}
  }).catch(()=>{})
  let stop=()=>{}
  return ()=>{
    stopped=true;setDuck=()=>{};stop()
    if(gain){const now=ctx.currentTime;gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.25);setTimeout(()=>{try{source.stop();gain.disconnect()}catch{ /* gone */ }},1200)}
  }
}
