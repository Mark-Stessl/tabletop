import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as T from 'three';
import type {SceneAnimator} from './animator';
import {KNOCK_MS} from './capture/knock';
import {OVERBOARD} from './harbour/plan';
import {mnHarbour} from './mnMap';

type Point={x:number;y:number;z:number};
type Event={time:number;origin:Point;dir:Point;home:Point};
const droplet=new T.OctahedronGeometry(1);
const crest=new T.RingGeometry(.89,1,48);
const matrix=new T.Object3D();

/** The two impact bursts and the smaller harbour ripple share one particle batch. */
export function Spray({sample}:{sample:()=>Event|undefined}){
  const spray=useRef<T.InstancedMesh>(null);
  const ring=useRef<T.Mesh<T.RingGeometry,T.MeshBasicMaterial>>(null);
  useFrame(()=>{
    const event=sample(),s=spray.current!,r=ring.current!;
    s.visible=r.visible=false;
    if(!event||event.time<0||event.time>1)return;
    const {time,dir,origin,home}=event;
    const berth=time>=.75,water=time>=.31;
    const p=berth?home:origin;
    const t=(time-(berth?.75:water?.31:0))/(berth?.24:water?.34:.27);
    if(t>1)return;
    const sea=water&&!berth,town=sea&&mnHarbour();
    const d=sea?(town?OVERBOARD.far:1.02):0,y=p.y-(town?OVERBOARD.down:0);
    const x=p.x+d*dir.x,z=p.z+d*dir.z;
    s.visible=r.visible=true;
    r.position.set(x,y+.043,z);
    r.scale.setScalar(.12+(berth?.62:1.04)*Math.sqrt(t));
    r.material.opacity=.95*(1-t);
    for(let i=0;i<32;i++){
      const a=i*2.39996,u=(i*17%31)/31;
      const radius=(.16+t*(.57+u))*(berth?.46:1);
      const h=4*t*(1-t)*(water?1.24:.74)*(.24+u)*(berth?.52:1);
      matrix.position.set(x+Math.cos(a)*radius,y+.1+h,z+Math.sin(a)*radius);
      matrix.rotation.set(t*8,a,t*5);
      const k=(.036+.052*u)*(1-t*t);
      matrix.scale.set(k,k*(water?1.75:2.6),k);
      matrix.updateMatrix();s.setMatrixAt(i,matrix.matrix);
    }
    s.instanceMatrix.needsUpdate=true;
    (s.material as T.MeshBasicMaterial).color.set(water?'#aaf5ff':'#ffce54');
  });
  return <>
    <instancedMesh ref={spray} args={[droplet,undefined,32]} frustumCulled={false} visible={false} raycast={()=>{}}>
      <meshBasicMaterial toneMapped={false}/>
    </instancedMesh>
    <mesh ref={ring} geometry={crest} rotation={[-Math.PI/2,0,0]} visible={false} raycast={()=>{}}>
      <meshBasicMaterial color="#d4ffff" transparent depthWrite={false} toneMapped={false}/>
    </mesh>
  </>;
}

export function SeaImpact({animator,pieceKey}:{animator:SceneAnimator;pieceKey:string}){
  return <Spray sample={()=>{
    const tw=animator.tweens.get(pieceKey);
    if(tw?.kind!=='knock'||!tw.knock||tw.knock.simple)return;
    return {time:(animator.time-tw.start)/KNOCK_MS,origin:tw.knock.from,dir:tw.knock.dir,home:tw.knock.home};
  }}/>;
}
