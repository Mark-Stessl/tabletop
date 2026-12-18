import track from './sfx/Tiefenwache.mp3?url'

// Decode once on demand. A looping buffer avoids gaps between iterations.
let ctx, source, volume, buffer, wanted=false, ended=false, generation=0

function fadeOut(){
  generation++
  if(!source)return
  const now=ctx.currentTime
  volume.gain.cancelScheduledValues(now)
  volume.gain.setTargetAtTime(0,now,.18)
  source.stop(now+1.15)
  source=null
}

async function play(){
  if(!wanted||ended||source)return
  const id=++generation
  try{
    ctx??=new AudioContext()
    await ctx.resume()
    buffer??=fetch(track).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
    const score=await buffer
    if(id!==generation)return
    source=ctx.createBufferSource()
    source.buffer=score
    source.loop=true
    volume=ctx.createGain()
    volume.gain.value=0
    volume.gain.setTargetAtTime(.135,ctx.currentTime,.45)
    source.connect(volume).connect(ctx.destination)
    source.start()
  }catch{
    buffer=null
    if(id===generation){
      wanted=false
      source=null
      updateButton()
      button.title='Musik konnte nicht geladen werden'
    }
  }
}

export function endMusic(){
  ended=true
  fadeOut()
  updateButton()
}

export function resetMusic(){
  ended=false
  updateButton()
  play()
}

export function duckMusic(){
  if(!source)return
  const now=ctx.currentTime
  volume.gain.cancelScheduledValues(now)
  volume.gain.setTargetAtTime(.062,now,.045)
  volume.gain.setTargetAtTime(.135,now+.65,.32)
}

let button
function updateButton(){
  button.disabled=ended
  button.setAttribute('aria-pressed',String(wanted&&!ended))
  button.title=ended?'Musik pausiert bis zur nächsten Runde':wanted?'Musik ausschalten':'Musik einschalten'
  button.setAttribute('aria-label',button.title)
  button.classList.toggle('text-teal-300',wanted&&!ended)
}

export function bindMusic(control){
  button=control
  button.onclick=()=>{
    wanted=!wanted
    updateButton()
    if(wanted)play()
    else fadeOut()
  }
  updateButton()
}
