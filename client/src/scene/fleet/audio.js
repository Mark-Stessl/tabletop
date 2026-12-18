import hit from './sfx/Treffer.mp3?inline'
import miss from './sfx/Wasser.mp3?inline'
import sink from './sfx/Untergang.mp3?inline'
import turn from './sfx/Sonar.mp3?inline'
import win from './sfx/Heimathafen.mp3?inline'

const clips={hit,miss,sink,turn,win}
const active=new Map()
let context,master,enabled=false,epoch=0
const buffers={}

export function silence(){
  epoch++
  for(const [node,gain] of active){
    const now=context.currentTime
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(0,now,.009)
    node.stop(now+.05)
  }
  active.clear()
}

export function enableSound(on){
  enabled=on
  silence()
  if(!on)return
  try{
    if(!context){
      context=new AudioContext()
      master=context.createGain()
      master.gain.value=.55
      master.connect(context.destination)
      for(const [key,url] of Object.entries(clips)){
        const bytes=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0))
        buffers[key]=context.decodeAudioData(bytes.buffer).catch(()=>null)
      }
    }
    context.resume().catch(()=>{})
    cue('turn')
  }catch{enabled=false}
}

export async function cue(key,delay=0){
  if(!enabled)return
  const token=epoch,when=context.currentTime+delay
  const buffer=await buffers[key]
  if(!buffer||token!==epoch)return
  const node=context.createBufferSource()
  node.buffer=buffer
  if(key==='hit'||key==='miss')node.playbackRate.value=.957+Math.random()*.086
  const volume=context.createGain()
  const start=Math.max(context.currentTime,when)
  const end=start+buffer.duration/node.playbackRate.value
  const level=key==='win'?.68:1
  volume.gain.setValueAtTime(0,start)
  volume.gain.linearRampToValueAtTime(level,start+(key==='win'?.12:.012))
  volume.gain.setValueAtTime(level,end-.24)
  volume.gain.linearRampToValueAtTime(0,end)
  node.connect(volume).connect(master)
  node.onended=()=>{active.delete(node);node.disconnect();volume.disconnect()}
  active.set(node,volume.gain)
  node.start(start)
}
