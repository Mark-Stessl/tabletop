import * as T from 'three';

// Tileable value noise. Stretch the fibres along the cut and warp only across it.
export function timber(){
  const canvas=document.createElement('canvas'), n=1536;
  canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(n,n);
  let seed=3411;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const hash=Float32Array.from({length:262144},()=>random()-.5);
  function noise(x,y,w,h){
    const a=x*w,b=y*h,i=Math.floor(a),j=Math.floor(b);
    const u=a-i,v=b-j, p=u*u*(3-2*u),q=v*v*(3-2*v);
    const left=i&(w-1),right=(i+1)&(w-1),top=(j&(h-1))*256,bot=((j+1)&(h-1))*256;
    return (hash[top+left]*(1-p)+hash[top+right]*p)*(1-q)+(hash[bot+left]*(1-p)+hash[bot+right]*p)*q;
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i/n,y=j/n;
    const curve=y+.043*noise(x,y,4,8)+.006*noise(x,y,8,32)+.0015*noise(x,y,16,128);
    const cut=curve*382+noise(x,curve,4,32)*7;
    const pore=Math.pow(.5+.5*Math.sin(cut),7);
    const v=43*noise(x,curve,4,16)+27*noise(x,curve,8,64)+24*noise(x,curve,16,256)
      +20*noise(x,curve,32,1024)+13*(random()-.5)-pore*13;
    pixels.data.set([158+v,85+v*.78,43+v*.52,255],4*(j*n+i));
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return new T.MeshStandardMaterial({map,roughness:.43,bumpMap:map,bumpScale:.012});
}
