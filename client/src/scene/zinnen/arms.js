export const tinctures=['#c62e2d','#2267bd','#efb21f','#087152']
export const charges=[
  // Twin-towered keep
  'M12 28h5v5h5v-5h5v13h10V28h5v5h5v-5h5v11l-3 3v15H36V47q-4-7-8 0v10H15V42l-3-3ZM26 24h4v4h4v-4h4v14H26Z',
  // Longship
  'M12 43l9 4h24l7-7-1 9-10 7H23l-9-6ZM30 23h3v22h-3ZM34 25q12 4 14 16H34ZM28 28L15 41h13ZM34 21l12 3-12 3ZM20 58l6-1 6 2 6-2 6 1-12 4Z',
  // Spread eagle
  'M32 27l-5-3 2-4 8 1 2 4-4 1 1 9 7-6 10-4-2 8-7 3 6 1-3 5-7 1 5 3-3 4-7-5 2 8 5 2-4 3-6-4-6 4-4-3 5-2 2-8-7 5-3-4 5-3-7-1-3-5 6-1-7-3-2-8 10 4 7 6Z',
  // Stag with branching antlers
  'M26 39l-10-5-4-12 5 6 1-7 3 11 5 2-3-11 5 4 2 11h4l2-11 5-4-3 11 5-2 3-11 1 7 5-6-4 12-10 5 10 1-6 6-4-1-3 13-6 1-4-14-4 1-6-6Z'
]
const outline='M4 13Q32 19 60 13V40Q60 60 32 74Q4 60 4 40Z'
export function shield(h,size='w-10'){
  return `<svg class="${size} shrink-0 drop-shadow-md" viewBox="0 0 64 78" aria-hidden="true">
  <path fill="#f3c465" stroke="#573119" d="M13 1l10 7 9-8 9 8 10-7-3 14H16Z"/>
  <path fill="${tinctures[h]}" stroke="#573119" stroke-width="6" d="${outline}"/>
  <path fill="none" stroke="#ffda87" stroke-width="3" d="${outline}"/>
  <path fill="#17101d" opacity=".21" d="M32 18l25-3v25q0 19-25 31Z"/>
  <path fill="${h===2?'#211d26':'#fff1c1'}" d="${charges[h]}"/>
  <path stroke="#b4853e" stroke-width="2" fill="none" d="M9 19v22q0 14 23 27 23-13 23-27V19"/>
  </svg>`
}
export function paintShield(ctx,h){
  ctx.scale(4,4)
  const p=new Path2D(outline)
  ctx.fillStyle=tinctures[h];ctx.fill(p)
  ctx.strokeStyle='#ffda87';ctx.lineWidth=4;ctx.stroke(p)
  ctx.fillStyle=h===2?'#211d26':'#fff1c1'
  ctx.fill(new Path2D(charges[h]))
}
