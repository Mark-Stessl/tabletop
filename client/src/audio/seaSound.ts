/** Damped timber modes adapted from Zinnenwacht's barrier contact. */
const rate=24000;
type Band=[number,number,number];
const cache=new WeakMap<AudioContext, Map<boolean,AudioBuffer>>();
function render(splash:boolean){
  let seed=splash?937:55;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  const out=new Float32Array(Math.round(rate*(splash?.8:.36)));
  function burst(at:number,decay:number,attack:number,level:number,bands:Band[]){
    const bank=bands.map(([hz,width,weight])=>{
      const r=Math.exp(-Math.PI*width/rate),a=2*r*Math.cos(2*Math.PI*hz/rate);
      let y=0,z=0;
      return (x:number)=>{
        const v=x+a*y-r*r*z;z=y;y=v;
        return v*(1-r)*weight;
      };
    });
    const offset=Math.round(at*rate);
    const part=new Float32Array(Math.min(out.length-offset,Math.ceil(decay*6*rate)));
    let peak=.0001;
    for(let i=0;i<part.length;i++){
      const t=i/rate,x=rand();
      let v=0;
      for(const filter of bank)v+=filter(x);
      part[i]=v*(1-Math.exp(-t/attack))*Math.exp(-t/decay)*Math.min(1,(part.length-i)/240);
      peak=Math.max(peak,Math.abs(part[i]));
    }
    for(let i=0;i<part.length;i++)out[i+offset]+=level*part[i]/peak;
  }
  if(!splash){
    const wood:Band[]=[[264,54,1],[468,80,.92],[895,146,.63],[1680,380,.33],[3180,800,.095]];
    burst(0,.018,.0018,.84,wood);
    burst(.016,.012,.0015,.33,wood);
    burst(.001,.043,.003,1.22,[[105,42,1],[167,56,.92],[245,88,.42]]);
    burst(.007,.032,.002,.48,[[352,39,1],[641,65,.66],[1170,120,.32]]);
    burst(.054,.021,.005,.14,wood);
    burst(.069,.055,.011,.13,[[190,85,1],[421,116,.55],[780,240,.3]]);
  }else{
    // Low water displacement, then spreading foam and scattered small air pockets.
    burst(0,.078,.009,.94,[[92,58,.65],[178,102,1],[352,173,.67],[560,280,.29]]);
    burst(.014,.11,.022,.68,[[390,252,.63],[723,430,1],[1410,690,.84],[2770,1100,.29]]);
    burst(.088,.13,.048,.38,[[514,280,.8],[1000,460,1],[2070,950,.48]]);
    for(let i=0;i<27;i++){
      const f=540+1520*(rand()+1)/2;
      burst(.04+i*.014+.006*rand(),.009+.004*rand(),.002,.155*(1-i/31),[[f,f*.092,1],[f*1.52,f*.22,.28]]);
    }
  }
  let peak=.0001;
  for(const x of out)peak=Math.max(peak,Math.abs(x));
  for(let i=0;i<out.length;i++)out[i]*=(splash?.43:.73)/peak;
  return out;
}
export function seaSound(ctx: AudioContext,target: AudioNode,at:number,splash:boolean){
  let pair=cache.get(ctx);
  if(!pair){pair=new Map();cache.set(ctx,pair)}
  let buffer=pair.get(splash);
  if(!buffer){
    const data=render(splash);
    buffer=ctx.createBuffer(1,data.length,rate);
    buffer.getChannelData(0).set(data);
    pair.set(splash,buffer);
  }
  const src=ctx.createBufferSource();
  src.buffer=buffer;src.connect(target);src.start(at);
}
