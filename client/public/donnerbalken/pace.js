/* frame pacing and camera glides */
const speed20={}
window.gap20=busy=>!busy&&(document.querySelector('#modal:modal,.peek21')||document.getElementById('door18'))?31:3.5
window.fit20=(el,h,w)=>{if(el.dataset.h!==h||!el.style.height){el.dataset.h=h;el.style.height=h}if(el.dataset.w!==w||!el.style.width){el.dataset.w=w;el.style.width=w}}
{let mode='play',from=null,last=null
window.gliding20=()=>!!from
window.glide20=(cam,next,t)=>{
 if(next!==mode){mode=next;if(last&&!matchMedia('(prefers-reduced-motion:reduce)').matches)from={p:last.p.clone(),q:last.q.clone(),f:last.f,t}}
 if(from){const u=Math.min(1,(t-from.t)/800),k=u<.5?4*u*u*u:1-Math.pow(2-2*u,3)/2
  cam.position.lerpVectors(from.p,cam.position,k);cam.quaternion.slerpQuaternions(from.q,cam.quaternion.clone(),k);cam.fov=from.f+(cam.fov-from.f)*k
  if(u===1)from=null}
 if(last){last.p.copy(cam.position);last.q.copy(cam.quaternion);last.f=cam.fov}else last={p:cam.position.clone(),q:cam.quaternion.clone(),f:cam.fov}
}}
