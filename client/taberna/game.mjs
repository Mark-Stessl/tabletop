// Guest tuples: name, dish, ingredient cost, payment, reputation, colour, emblem
export const guests=[
 ['Gladiator','Brot & Oliven',1,4,2,'#9e3725','helm'],
 ['Senator','Wein & Käse',4,3,5,'#543451','laurel'],
 ['Händlerin','Feigen & Brot',0,4,1,'#156058','jug'],
 ['Musiker','Wein & Feigen',2,3,3,'#275570','lyre'],
 ['Centurio','Oliven & Käse',2,5,2,'#9e3725','helm'],
 ['Kaiserin','Festmahl',7,2,8,'#543451','laurel'],
 ['Winzerin','Käse & Brot',1,3,2,'#156058','jug'],
 ['Dichter','Feigen & Käse',3,2,4,'#275570','lyre']
]
export const cards=[
 ['Doppelschicht','3 Münzen für einen weiteren Gast. Morgen nur 1 Service.',3],
 ['Patronat','Nächster Gast bringt doppelten Grundruf, zahlt aber nichts.',0],
 ['Vorschuss','Sofort 7 Münzen. Morgen 5 zurückzahlen. Fehlbetrag kostet Ruf.',0],
 ['Bestechung','Die führende Rivalin oder der führende Rivale verliert 6 Ruf.',5],
 ['Hauswein','Für jeden noch servierten Gast +2 Ruf.',2],
 ['Schwarzmarkt','Nächstes Gericht gratis, dafür −2 Ruf beim Servieren.',0],
 ['Wette','+7 Ruf für den Auftrag, sonst −4 Ruf.',0],
 ['Bankett','Ein Zusatzservice heute. Verliere sofort 3 Ruf.',0],
 ['Kassenschlager','Nächster Gast zahlt dreifach. Kein Ruf für dieses Gericht.',0],
 ['Ehrengast','Nächster Gast gibt +6 Ruf. Danach schließt die Küche.',1],
 ['Spione','Heute gehen alle übrigen Gäste leer aus. +3 Ruf pro übrigem Gast für dich.',2],
 ['Gilde','+1 Ruf je Gericht ab morgen bis zum Spielende.',5]
]
export const tasks=[
 ['Serviere zuerst dem Gladiator, dann dem Senator.',s=>s[0]===0&&s[1]===1],
 ['Serviere der Kaiserin zuletzt.',s=>s.at(-1)===5],
 ['Schließe mit mindestens 8 Münzen und zwei Gästen.',(s,g)=>g.cash>=8&&s.length>=2],
 ['Serviere zwei Gerichte mit Käse.',s=>s.filter(i=>guests[i][1].includes('Käse')).length>=2],
 ['Serviere zuerst das teuerste Gericht des Abends.',(s,g)=>s.length&&guests[s[0]][2]===Math.max(...g.row.map(i=>guests[i][2]))],
 ['Serviere mindestens zwei Gästen ohne Wein.',s=>s.filter(i=>!guests[i][1].includes('Wein')).length>=2],
 ['Serviere dem Dichter und der Kaiserin.',s=>s.includes(7)&&s.includes(5)]
]
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function initial(){
 const deck=mix([3,4,5,6,7,8,9,10,11])
 const plan=[[0,1,2],[3,5,4],[1,6,2],[7,4,3],[5,0,6],[2,4,1],[7,5,0]]
 const hands=[[0,1,2],deck.slice(0,3),deck.slice(3,6),deck.slice(6)]
 for(let i=4;i<7;i++)hands.push(mix(i===6?[1,3,4,5,6,7,8,9,10]:cards.map((_,j)=>j)).slice(0,3))
 return {plan,hands,row:plan[0],night:0,cash:5,rep:0,bots:[0,0],served:[],moves:2,bonus:0,card:null,log:'Wähle einen Gast. Jeder Klick auf „Servieren“ verbraucht 1 Service.'}
}
export const fulfilled=g=>!!tasks[g.night][1](g.served.map(i=>g.row[i]),g)
export function offer(g,i){
 const [name,,price,payment,base]=guests[g.row[i]]
 const c=g.card
 const cost=c===5?0:price
 const pay=c===1?0:c===8?payment*3:payment
 const gain=c===8?0:base+g.bonus+({1:base,4:2,5:-2,9:6}[c]||0)
 return {name,cost,pay,gain}
}
export function settle(g){
 const spare=g.row.filter((_,i)=>!g.served.includes(i))
 const extra=g.card===10?0:spare.reduce((n,id)=>n+guests[id][4],0)
 const bots=[11+g.night%2+extra,13+g.night%3+(g.card===10?0:spare.length)]
 const score=(fulfilled(g)?4:0)+(g.played===6?(fulfilled(g)?7:-4):0)+(g.card===10?3*spare.length:0)-(g.card===2?Math.max(0,5-g.cash):0)
 return {score,bots}
}
export function action(g,type,i){
 if(g.night>=7)return g
 const s={...g}
 if(type==='serve'){
  if(!g.moves||g.served.includes(i)||g.row[i]===undefined)return g
  const {name,cost,pay,gain}=offer(g,i)
  if(cost>g.cash)return g
  s.cash+=pay-cost;s.rep+=gain;s.served=[...g.served,i]
  s.moves=g.card===9?0:g.moves-1
  if([1,5,8,9].includes(g.card))s.card=null
  s.log=name+' bedient. '+signed(pay-cost)+' Münzen · '+signed(gain)+' Ruf. '+(s.moves?'Noch '+s.moves+' Service.':''+(s.played==null&&s.hands[g.night].some(k=>[0,7].includes(k)&&cards[k][2]<=s.cash)?'Abrechnen oder Zusatzservice nutzen.':'Bereit zur Abrechnung.')+'')
 }else if(type==='special'){
  if(g.played!=null||!g.hands[g.night].includes(i)||g.cash<cards[i][2]||(!g.moves&&[1,4,5,8,9].includes(i)))return g
  s.cash-=cards[i][2];s.card=s.played=i
  if(i===0||i===7)s.moves++
  if(i===7)s.rep-=3
  if(i===2)s.cash+=7
  if(i===3){s.bots=[...g.bots];s.bots[Number(g.bots[1]>g.bots[0])]-=6}
  s.log=cards[i][0]+' gespielt. '+cards[i][1]
 }else if(type==='end'){
  const {bots,score}=settle(g)
  s.bots=g.bots.map((v,k)=>v+bots[k]);s.rep+=score
  if(g.card===2)s.cash=Math.max(0,g.cash-5)
  if(g.card===11)s.bonus++
  s.moves=g.card===0?1:2
  s.night++;s.served=[];s.played=s.card=null
  if(s.night<7)s.row=s.plan[s.night]
  s.log='Abrechnung: '+signed(score)+' Ruf für dich · Aurelia +'+bots[0]+' · Cassius +'+bots[1]+(s.moves===1?' · Erschöpft! Heute nur 1 Service.':'')
 }else return g
 return s
}
export const signed=n=>n>0?'+'+n:String(n)
