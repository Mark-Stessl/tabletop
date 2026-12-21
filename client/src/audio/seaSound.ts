/** Short timber resonance followed by a separate aerated splash. No external samples. */
export function seaSound(ctx: AudioContext, target: AudioNode, at: number, splash: boolean) {
  const rate=ctx.sampleRate;
  const buffer=ctx.createBuffer(1,Math.floor(rate*(splash?.68:.34)),rate);
  const samples=buffer.getChannelData(0);
  let low=0, foam=0;
  for(let i=0;i<samples.length;i++){
    const t=i/rate;
    const white=Math.random()*2-1;
    low+=.18*(white-low);
    foam+=.47*(white-foam);
    const tau=2*Math.PI;
    const spray=(.63*low+.25*foam+.09*white)*Math.min(1,t*70)*Math.exp(-5*t);
    const surge=low*Math.exp(-12*Math.abs(t-.13));
    const crack=(1.34*foam+.33*white)*Math.exp(-61*t);
    const hull=.54*Math.sin(tau*(146*t-127*t*t))*Math.exp(-16*t)
      +.22*Math.sin(tau*347*t)*Math.exp(-27*t)+.18*Math.sin(tau*731*t)*Math.exp(-46*t);
    samples[i]=Math.tanh(splash?spray+surge:crack+hull)*Math.min(1,(samples.length-i)/240);
  }
  const src=ctx.createBufferSource();
  src.buffer=buffer;src.connect(target);src.start(at);
}
