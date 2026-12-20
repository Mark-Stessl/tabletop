// Filtered air and sparse, short wood pops. Only start after an explicit click.
export function ambience(button){
  let audio
  return async ()=>{
    if(!audio){
      audio=new AudioContext()
      const rate=audio.sampleRate,buffer=audio.createBuffer(1,rate*23,rate)
      const samples=buffer.getChannelData(0)
      for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1
      function layer(freq,q,vol){
        const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
        src.buffer=buffer;src.loop=true
        filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q
        gain.gain.value=vol
        src.connect(filter).connect(gain).connect(audio.destination)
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
    const enabled=button.getAttribute('aria-pressed')!=='true'
    if(enabled)await audio.resume()
    else await audio.suspend()
    button.setAttribute('aria-pressed',String(enabled))
    button.textContent=enabled?'Ton an':'Ton aus'
  }
}
