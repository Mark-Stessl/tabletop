// The oak of a room: the shared layout (same seed, same tree on every table) with the bookkeeping physics needs.
import {eichhoernchen} from '@tabletop/shared'
export function fromSeed(count,seed){
  const l=eichhoernchen.layout(count,seed)
  return {rods:l.rods.map(r=>({...r,live:true})),pets:l.pets,levels:l.levels,extra:l.extra,turn:0,points:Array(count).fill(0)}
}
