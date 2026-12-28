/** Hit, airborne roll, splashdown, then a short overshoot at the berth. `deep`, `far`: how far down and away it goes. */
export function submerge(t: number, deep = 1.04, far = 1.02) {
  const smooth = (x:number) => (x=Math.max(0,Math.min(1,x)), x*x*(3-2*x));
  const home = t >= .57;
  if (home) {
    const u=smooth((t-.64)/.30);
    const bob=u===1?0:Math.sin(Math.PI*u);
    return {home,drop:deep*(1-u)-.33*bob,tilt:-.39*(1-u)+.16*bob,drift:0};
  }
  const arc=Math.min(1,Math.max(0,t/.32));
  const sink=smooth((t-.31)/.16);
  return {home,drop:deep*sink-3.8*arc*(1-arc),tilt:1.64*arc+.47*sink,drift:far*(1-(1-arc)**2)};
}
