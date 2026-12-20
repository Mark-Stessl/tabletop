// Eichelwalzer, 94 bpm. The final notes wrap into the first bar.
const R=24000,T=2*Math.PI
const G=[43,55,59,62,69],C=[36,55,60,64,71],D=[38,54,57,62,69],Em=[40,55,59,64,67],Am=[45,57,60,64,71],Bm=[35,54,59,62,69]
const theme=[
 [[0,71,.8],[1,74,.4],[1.5,76,.4],[2,74,.67]],[[0,69,1.35],[1.5,66,.42],[2,69,.65]],[[0,71,.65],[1,67,.4],[1.5,71,.4],[2,76,.76]],[[0,74,.43],[.5,72,1.15]],
 [[.5,69,.38],[1,72,.72],[2,76,.63]],[[0,78,.4],[.5,76,.4],[1,74,1.36]],[[0,72,.7],[1,71,.36],[1.5,67,.36],[2,64,.6]],[[0,66,.78],[1,69,1.14]]]
const bridge=[
 [[0,67,.6],[1,72,.6],[2,76,.8]],[[0,74,1.3],[1.5,71,.45],[2,67,.8]],
 [[.5,69,.36],[1,72,.68],[2,71,.68]],[[0,69,1.62]],
 [[0,67,.8],[1,71,.46],[1.5,74,.44],[2,76,.75]],[[0,79,1.4],[2,76,.7]],
 [[0,72,.74],[1,69,.74],[2,64,.66]],[[0,66,1.33],[2,69,.6]]
]
const chords=[G,D,Em,C,Am,Bm,C,D,C,G,Am,D,Em,C,Am,D]
export async function waltz(){
 const beat=60/94,N=Math.round(R*beat*96)
 const L=new Float32Array(N),Dch=new Float32Array(N)
 let seed=217
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function play(kind,time,key,d,v,pan){
  let j=Math.floor((time*beat+.009*rand())*R),hz=440*2**((key-69)/12),p=0,air=0
  let [rise,tail,decay]=({wood:[.003,.14,5],harp:[.003,.29,2.1],reed:[.055,.15,.25],keys:[.007,.39,1.3],bass:[.012,.15,2.7]})[kind]
  v*=.9+.12*rand()
  for(let i=0;i<R*(beat*d+tail);i++){
   const t=i/R,idx=(i+j)%N,e=v*Math.min(1,t/rise)*Math.exp(-t*decay)*Math.max(0,1-Math.max(0,t-beat*d)/tail)**2
   p+=T*hz/R*(1+(kind==='reed'?.0038:.0008)*Math.sin(31*t)*Math.min(1,t*5))
   const a=Math.sin(p)
   let x
   switch(kind){
    case 'harp':x=a+.43*Math.sin(p*2.002)*Math.exp(-3*t)+.21*Math.sin(p*3.007)*Math.exp(-5*t)+.14*Math.sin(p*5.01)*Math.exp(-13*t);break
    case 'wood':x=a+.45*Math.sin(p*3.98)*Math.exp(-14*t)+.14*Math.sin(p*8.74)*Math.exp(-28*t);break
    case 'reed':air+=.26*(rand()*2-1-air);x=a+.14*Math.sin(p*2)+.18*Math.sin(p*3)+air*.15;break
    case 'keys':x=Math.sin(p+.72*Math.exp(-4*t)*Math.sin(2.001*p))+.21*Math.sin(p*1.002);break
    case 'bass':x=a+.49*Math.sin(p*2)+.13*Math.sin(p*3);break
   }
   L[idx]+=x*e*(1-pan);Dch[idx]+=x*e*(1+pan)
  }
 }

 for(let i=0;i<32;i++){
   // Yield between bars to keep interaction responsive during synthesis.
   await new Promise(resolve=>setTimeout(resolve,0))
   const t=i*3,[root,...c]=chords[i%16]
   const phrase=i%16<8?theme:bridge
   const line=i===31?[[0,69,.45],[.5,66,.42],[1,67,1.42]]:phrase[i%8]
   const keys=i>=8&&i<16||i>=24&&i<28
   for(const [b,key,len] of line)play(keys?'keys':'reed',t+b,key,len,keys?.285:.33,.06)
   play('bass',t,root,.8,.42,0)
   const arp=i<16?[0,1,2,3,2,1]:[0,2,1,3,1,2]
   arp.forEach((k,j)=>play('harp',t+j*.5,c[k],.84,j===0?.23:.155,-.33))
   for(const j of [1,2])play('wood',t+j,c[j],.22,.13,.42)
   if(i%2&&i<24)play('harp',t+2.5,c[3]+12,.35,.095,.46)
   if(i>=16&&i<24)play('keys',t+1.5,c[2],.85,.115,.39)
 }
 // Cross-channel reflections with circular delay at the loop boundary.
 for(const [delay,gain] of [[.031,.083],[.054,-.057],[.098,.041],[.151,.029],[.224,-.024]]){
   const lag=Math.round(delay*R)
   for(let i=0;i<N;i++){
     const j=(N+i-lag)%N
     L[i]+=Dch[j]*gain;Dch[i]+=L[j]*gain
   }
   await new Promise(resolve=>setTimeout(resolve,0))
 }
 return {channels:[L,Dch],rate:R}
}
