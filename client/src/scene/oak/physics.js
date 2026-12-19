import R from '@dimforge/rapier3d-compat'
import {choices} from './rules.js'

export const ready=R.init()
export const dt=1/90
const shaftRadius=.078

const yaw=a=>({x:0,y:Math.sin(a/2),z:0,w:Math.cos(a/2)})
const length2=v=>v.x*v.x+v.y*v.y+v.z*v.z
const C=R.ColliderDesc,B=R.RigidBodyDesc

// The simulation is local to the oak. Orbiting never tilts gravity.
export function simulation(game){
  const world=new R.World({x:0,y:-16,z:0})
  world.timestep=dt
  world.numSolverIterations=6
  world.maxCcdSubsteps=3
  const floor=world.createCollider(C.cylinder(.1,2.4).setTranslation(0,.44,0))
  // Smooth inner face of the hollow trunk. No horizontal ledges that
  // could trap a piece after the last branch is gone.
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    world.createCollider(C.cuboid(.28,5,.06)
      .setTranslation(1.957*Math.sin(a),5,1.957*Math.cos(a))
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
  const actors=game.pets.map(p=>{
    const r=game.rods[p.rod],a=r.angle,d=p.side*1.35
    const body=world.createRigidBody(B.dynamic()
      .setTranslation(d*Math.cos(a)+r.offset*Math.sin(a),r.y+.016,-d*Math.sin(a)+r.offset*Math.cos(a))
      .setRotation(yaw(a+p.side*Math.PI/2))
      .setLinearDamping(.46).setAngularDamping(1.85).setCcdEnabled(true))
    // Weighted belly, head, curled brush and two feet astride the shaft.
    function ball(x,y,z,radius,mass){
      world.createCollider(C.ball(radius).setTranslation(x,y,z).setMass(mass)
        .setFriction(.83).setRestitution(.036),body)
    }
    ball(0,.315,0,.25,.68)
    ball(0,.686,.04,.305,.14)
    ball(.344,.52,-.217,.164,.024)
    ball(.28,.778,-.19,.13,.012)
    for(const side of [-1,1])ball(side*.164,.109,.085,.112,.17)
    // Start at rest. The shaft or another falling toy can wake this body.
    body.sleep()
    return {body,exit:0,perch:p.rod}
  })
  let moving=null,scored=0,quiet=0,steps=0
  function begin(index,sign,color){
    const r=game.rods[index]
    if(moving||!choices(game,color).includes(r))throw Error('Ungültiger Ast')
    r.live=false
    for(const actor of actors){
      if(actor.perch===index)actor.body?.wakeUp()
    }
    const body=sticks[index]
    moving={body,sign,r,origin:body.translation(),distance:0}
    // A sliding shaft has less traction than a resting branch.
    body.collider(0).setFriction(.095)
    scored=quiet=steps=0
  }
  function step(){
    if(!moving)return true
    const {body,sign,r,origin}=moving
    steps++
    if(steps<=55){
      const u=steps/55,x=sign*5.48*u*u*(3-2*u)
      moving.distance=x
      body.setNextKinematicTranslation({x:origin.x+x*Math.cos(r.angle),y:r.y,z:origin.z-x*Math.sin(r.angle)})
    }
    world.step()
    if(steps===55)world.removeRigidBody(body)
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
      if(!b){actor.exit=Math.min(1,actor.exit+dt/.24);continue}
      if(landed.has(b.handle)){
        actor.last={position:b.translation(),rotation:b.rotation()}
        actor.body=null
        world.removeRigidBody(b)
        scored++;game.points[game.turn]++
        still=false
      }else if(!b.isSleeping()){
        actor.perch=null // Subsequent supports are tracked by Rapier contacts.
        const speed=length2(b.linvel())
        if(speed>.025||length2(b.angvel())>.24)still=false
        if(speed>.0625)falling=true
      }
    }
    quiet=still&&steps>=55?quiet+1:0
    if(quiet<19&&(steps<450||falling||!game.rods.some(r=>r.live)&&actors.some(a=>a.body)))return false
    moving=null
    return true
  }
  return {actors,begin,step,get moving(){return moving},get scored(){return scored},free:()=>world.free()}
}
