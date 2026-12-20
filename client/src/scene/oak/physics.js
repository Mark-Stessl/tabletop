import R from '@dimforge/rapier3d-compat'
import {choices} from './rules.js'
export const ready=R.init()
export const dt=1/90
export const size=.84
const shaftRadius=.078
const yaw=a=>({x:0,y:Math.sin(a/2),z:0,w:Math.cos(a/2)})
const length2=v=>v.x*v.x+v.y*v.y+v.z*v.z
const C=R.ColliderDesc,B=R.RigidBodyDesc
// The simulation is local to the oak. Orbiting never tilts gravity.
export function simulation(game,onStick){
  const world=new R.World({x:0,y:-16,z:0})
  world.timestep=dt
  world.numSolverIterations=6
  world.maxCcdSubsteps=3
  const floor=world.createCollider(C.cylinder(.1,2.4).setTranslation(0,.44,0))
  // Smooth inner face of the hollow trunk. No horizontal ledges that
  // could trap a piece after the last branch is gone.
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    world.createCollider(C.cuboid(.28,7+game.extra/2,.06)
      .setTranslation(1.957*Math.sin(a),7+game.extra/2,1.957*Math.cos(a))
      .setRotation(yaw(a)).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min))
  }
  const sticks=game.rods.map(r=>{
    const body=world.createRigidBody(B.kinematicPositionBased()
      .setTranslation(r.offset*Math.sin(r.angle),r.y,r.offset*Math.cos(r.angle))
      .setRotation(yaw(r.angle)))
    const shaft=C.capsule(3.04,shaftRadius).setRotation({x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2})
    world.createCollider(shaft.setFriction(.87),body)
    return body
  })
  function drop(p){
    const body=world.createRigidBody(B.dynamic()
      .setTranslation(p.x,11.38+game.extra,p.z)
      .setRotation(yaw(p.yaw))
      .setLinvel(-p.x*.22,-1.7,-p.z*.22)
      .setAngvel({x:p.spin,y:p.spin*.6,z:-p.spin*.7})
      .setLinearDamping(.46).setAngularDamping(1.85).setCcdEnabled(true))
    // Weighted belly, head, curled brush and two feet astride the shaft.
    function ball(x,y,z,radius,mass){
      world.createCollider(C.ball(radius*size).setTranslation(x*size,y*size,z*size).setMass(mass)
        .setFriction(.83).setRestitution(.036),body)
    }
    ball(0,.315,0,.25,.68)
    ball(0,.686,.04,.305,.14)
    ball(.344,.52,-.217,.164,.024)
    ball(.28,.778,-.19,.13,.012)
    for(const side of [-1,1])ball(side*.164,.109,.085,.112,.17)
    return body
  }
  const actors=game.pets.map(lane=>({lane,body:null}))
  let filling=true,rethrows=0,lastRetry=-100
  let moving=null,scored=0,quiet=0,steps=0
  function begin(index,sign,color){
    const r=game.rods[index]
    if(filling||moving||!choices(game,color).includes(r))throw Error('Ungültiger Ast')
    r.live=false
    const body=sticks[index]
    moving={body,sign,r,origin:body.translation(),distance:0}
    // A sliding shaft has less traction than a resting branch.
    body.collider(0).setFriction(.095)
    scored=quiet=steps=0
  }
  function step(){
    if(!moving&&!filling)return true
    steps++
    if(filling){
      for(const actor of actors){
        if(!actor.body&&steps>=actor.lane.release){
          if(actor.last){rethrows++;lastRetry=steps}
          actor.body=drop(actor.lane)
          actor.last=null
        }
      }
    }else if(steps<=55){
      const {body,sign,r,origin}=moving
      const u=steps/55,x=sign*5.48*u*u*(3-2*u)
      moving.distance=x
      body.setNextKinematicTranslation({x:origin.x+x*Math.cos(r.angle),y:r.y,z:origin.z-x*Math.sin(r.angle)})
    }
    // Only check fast downward motion. Ignore resting contacts and glancing slides.
    if(onStick)for(const actor of actors){
      const b=actor.body
      actor.speed=b&&!b.isSleeping()? -b.linvel().y:0
    }
    world.step()
    if(onStick)for(const actor of actors){
      const b=actor.body
      if(actor.speed<1.6||actor.speed+b.linvel().y<.65)continue
      let hit=false,soft=false
      for(let i=0;i<b.numColliders()&&!hit;i++){
        const part=b.collider(i)
        world.contactPairsWith(part,other=>{
          if(other===floor&&!filling)return
          world.contactPair(part,other,m=>{
            if(m.numSolverContacts()>0){
              hit=true
              soft=!other.parent()?.isKinematic()
            }
          })
        })
      }
      if(hit)onStick(actor.speed,soft)
    }
    if(!filling&&steps===55)world.removeRigidBody(moving.body)
    const landed=new Set()
    world.contactPairsWith(floor,collider=>{
      const b=collider.parent()
      if(b)world.contactPair(floor,collider,manifold=>{
        if(manifold.numSolverContacts()>0)landed.add(b.handle)
      })
    })
    let still=true,falling=false
    for(const actor of actors){
      const b=actor.body
      if(!b&&filling){still=false;continue}
      if(!b)continue
      if(landed.has(b.handle)){
        actor.last={position:b.translation(),rotation:b.rotation()}
        actor.body=null
        world.removeRigidBody(b)
        if(filling){
          // Keep the landed piece visible briefly before throwing it back.
          const {yaw,spin}=actor.lane
          actor.lane={x:1.32*Math.sin(yaw),z:1.32*Math.cos(yaw),yaw:yaw+2.4,spin:-spin,release:steps+42}
        }else{
          actor.owner=game.turn
          actor.slot=game.points[game.turn]++
          scored++
        }
        still=false
      }else if(!b.isSleeping()){
        const speed=length2(b.linvel())
        if(speed>.025||length2(b.angvel())>.24)still=false
        if(speed>.0625)falling=true
      }
    }
    if(filling){
      // Wait for resting contact islands, including stacks of several toys.
      if(actors.some(a=>!a.body?.isSleeping())&&(steps<1600||falling||actors.some(a=>!a.body)))return false
      for(const actor of actors)actor.body.sleep()
      filling=false
      return true
    }
    quiet=still&&steps>=55?quiet+1:0
    if(quiet<19&&(steps<450||falling||!game.rods.some(r=>r.live)&&actors.some(a=>a.body)))return false
    moving=null
    return true
  }
  return {actors,begin,step,get rethrows(){return rethrows},get released(){return steps>game.levels*37&&steps-lastRetry>60},get filling(){return filling},get moving(){return moving},get scored(){return scored},free:()=>world.free()}
}
