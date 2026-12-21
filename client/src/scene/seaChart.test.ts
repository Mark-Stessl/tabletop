import {describe,it,expect} from 'vitest';
import {boardColors} from '@tabletop/shared';
import {harborPoint,hopPath,seaLayout} from './layout';
import {submerge} from './submerge';
describe('Flutwacht',()=>{
  for(const size of [4,6] as const)it('routes all fleets on '+size+' harbours',()=>{
    const colors=boardColors(size), n=size*10;
    const points=Array.from({length:n},(_,i)=>harborPoint('red',i,0,size));
    colors.forEach((color,seat)=>{
      for(let i=0;i<n;i++){
        const [x,z]=harborPoint(color,i,0,size);
        const [a,b]=points[(i+seat*10)%n];
        expect(Math.hypot(x-a,z-b)).toBeLessThan(1e-6);
      }
      for(let i=0;i<4;i++)points.push(harborPoint(color,-1,i,size),harborPoint(color,n+i,0,size));
      const path=hopPath(color,0,n-2,n+3,size);
      expect(path).toHaveLength(5);
      for(let i=1;i<path.length;i++){
        const [x,,z]=path[i], [a,,b]=path[i-1];
        expect(Math.hypot(x,z)).toBeLessThan(Math.hypot(a,b));
      }
    });
    let gap=Infinity;
    points.forEach(([x,z],i)=>points.slice(i+1).forEach(([a,b])=>{gap=Math.min(gap,Math.hypot(x-a,z-b))}));
    expect(gap).toBeGreaterThan(.53);
  });
  for(const size of [4,6] as const)it('keeps the shore and docks clear of both rails on '+size+' harbours',()=>{
    const {radius,port,shore}=seaLayout(size);
    expect(port-shore).toBeGreaterThan(radius+.45);
    for(const color of boardColors(size)){
      for(let j=0;j<4;j++){
        const r=Math.hypot(...harborPoint(color,size*10+j,0,size));
        expect(Math.hypot(r+.30,.32)).toBeLessThan(radius-.47);
        expect(r-.30).toBeGreaterThan(1.18);
        expect(Math.hypot(...harborPoint(color,-1,j,size))-.31).toBeGreaterThan(radius+.45);
      }
    }
  });
  it('switches berth only when submerged',()=>{
    expect(submerge(0).drop).toBe(0);
    expect(submerge(.49).drop).toBeGreaterThan(.82);
    expect(submerge(.56).home).toBe(false);
    expect(submerge(.58).home).toBe(true);
    expect(submerge(.58).drop).toBeGreaterThan(.9);
    expect(submerge(.16).drop).toBeLessThan(-.8);
    expect(submerge(.32).drift).toBeGreaterThan(.95);
    expect(submerge(1).drift).toBe(0);
    expect(submerge(1).drop).toBe(0);
  });
});
