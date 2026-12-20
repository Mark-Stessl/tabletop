import {nodes,setup,moves,open,land,goal} from './rules.js'
import {world} from './world.js'
import './style.css'

const $=id=>document.getElementById(id)
const names=['Rotfels','Seeburg','Goldhain','Tannwacht']
const hues=['#bd372e','#2262a8','#d08a17','#137359']
const shield=(h,size='w-9')=>`<svg class="${size} shrink-0 drop-shadow-md" viewBox="0 0 42 48" aria-hidden="true">
<path fill="${hues[h]}" stroke="#f8d891" stroke-width="2" d="M2 3Q21 8 40 3V23Q40 36 21 46Q2 36 2 23Z"/>
<path fill="#fff2ca" d="${['M10 28V14h5v5h4v-5h4v5h4v-5h5v17h-9v-6h-4v6h-9Z','M21 11 31 25H11ZM8 27h26l-6 6H14Z','M21 10l3 9 10 1-8 6 3 10-8-6-8 6 3-10-8-6 10-1Z','M21 10l9 12h-4l6 8h-9v5h-4v-5h-9l6-8h-4Z'][h]}"/></svg>`
const button='min-h-11 px-4 max-[400px]:px-2 rounded-lg border border-[#d6b57466] bg-[#19262a] hover:bg-[#324144] cursor-pointer text-sm font-bold disabled:opacity-50'
const action=button+' bg-linear-to-b from-[#ffdf91] to-[#d4943c] text-[#37210e] border-[#ffe3a2] shadow-[inset_0_-3px_0_#97602a] active:translate-y-0.5'
$('game').innerHTML=`
<canvas id="board" class="fixed inset-0 size-full touch-none" aria-label="Spielbrett. Ziehen zum Drehen, vergrößert zum Verschieben."></canvas>
<header class="fixed inset-x-0 top-0 flex justify-between items-center px-3 sm:px-7 py-3 bg-linear-to-b from-[#0a1014fa] to-[#111719e8] border-b border-[#a88349]">
<div class="flex items-center gap-3"><svg class="hidden sm:block w-10" viewBox="0 0 40 48" fill="#eac17a"><path d="M2 3h7v7h7V3h8v7h7V3h7v13l-4 4v16L20 46 6 36V20l-4-4Z"/><path fill="#292421" d="M15 39V26a5 5 0 0 1 10 0v13l-5 4Z"/></svg>
<div><h1 class="font-serif max-[400px]:text-sm text-lg sm:text-2xl tracking-[.12em] font-bold text-amber-100">ZINNENWACHT</h1><p class="hidden sm:block text-[10px] tracking-[.29em] text-[#dfb974] uppercase">Das Rennen zur Feste</p></div></div>
<div class="hidden lg:flex items-center gap-5" id="houses"></div>
<div class="flex gap-2"><button class="${button} max-sm:px-2" id="rules">Chronik</button><button class="${button} max-sm:px-2" id="new">Neues Spiel</button></div></header>
<div id="tools" class="fixed right-3 bottom-24 flex flex-col gap-1"><button class="${button}" aria-label="Näher" id="plus">+</button><button class="${button}" aria-label="Weiter" id="minus">−</button><button class="${button}" aria-label="Ansicht zurücksetzen" id="home">⌂</button></div>
<footer class="fixed bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-[#101e22f7] border-2 border-[#cc9f59] shadow-xl rounded-2xl px-3 py-2 max-sm:w-[96vw] sm:gap-5">
<div id="coat"></div><div aria-live="polite" class="grow sm:min-w-60"><div id="turn" class="font-serif font-bold text-lg text-[#ffdb92]"></div><div id="hint" class="text-xs sm:text-sm"></div></div>
<button id="die" class="${action} flex items-center gap-2"><span class="text-3xl" id="face">⚄</span><span id="label">Würfeln</span></button></footer>
<dialog id="panel" class="m-auto rounded-2xl border-2 border-[#bd914d] bg-[#172329] p-6 text-[#f9ebce] shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm w-[460px] max-w-[94vw] max-h-[90vh]">
<div class="flex items-center justify-between mb-4"><h2 class="text-2xl font-serif font-bold text-[#ffdf9a]" id="heading"></h2><button class="${button}" id="close" aria-label="Schließen">×</button></div>
<section id="book" class="space-y-3 text-sm leading-relaxed">
<p><b>Der Ruf der Feste.</b> Bringt einen Ritter mit genauem Wurf auf das goldene Feld am Burgtor. Das jüngste Mitglied der Runde führt Haus Rotfels und beginnt.</p>
<p><b>Auf dem Königsweg.</b> Wählt nach dem Wurf einen eigenen Ritter. Vom Hof aus zählt der erste dunkle Stein vor dem Wappen als Schritt eins. Ihr dürft abbiegen und in alle Richtungen ziehen. Nutzt alle Augen und betretet im selben Zug keinen Stein zweimal.</p>
<p><b>Begegnungen.</b> Über Ritter dürft ihr hinwegziehen. Ein eigener Ritter besetzt das Feld für euch. Landet ihr bei einem fremden Ritter, kehrt er an seinen Hof zurück.</p>
<p><b>Barrikaden.</b> Kein Ritter kann sie überspringen. Erreicht ihr eine genau, setzt sie auf einen freien Stein oberhalb der untersten Wegreihe. Das Burgtor bleibt frei.</p>
<p><b>Wachwechsel.</b> Auch nach einer Sechs wechselt das Haus. Gibt es keinen Weg, gebt den Zug weiter.</p>
<p><b>Eilritt.</b> Vier Ritter je Hof und sechs Sperren. Blaue Steine gewähren einem Ritter Schutz. Auf den ockerfarbenen Dorfsteinen geschlagene Ritter sammeln sich auf der grünen Waldlichtung. Dort dürfen mehrere stehen. Schutzsteine und Lichtung bleiben frei von Sperren.</p>
<p class="text-[#ddbc80]">Zieht am Brett, um es zu drehen. Mit + und − zoomt ihr. Vergrößert könnt ihr den Ausschnitt verschieben.</p></section>
<section id="settings"><label for="count">Häuser am Tisch</label><select class="w-full my-3 p-3 rounded-lg bg-[#283b40]" id="count"><option>2</option><option>3</option><option selected>4</option></select>
<label for="variant">Spielart</label><select class="w-full my-3 p-3 rounded-lg bg-[#283b40]" id="variant"><option value="long">Königsweg · 5 Ritter, 11 Sperren</option><option value="fast">Eilritt · 4 Ritter, 6 Sperren</option></select>
<button class="${action} w-full mt-3" id="start">Runde beginnen</button></section></dialog>`
let g,roll,selected,relocate,busy,allowed,selectable
const board=world($('board'),pick)
const current=()=>g.houses[g.turn]
function refresh(msg){
  allowed=new Map();selectable=[]
  if(relocate)nodes.forEach((_,i)=>{if(open(g,i))allowed.set(i,[])})
  else if(roll&&!busy&&g.winner===null){
    selectable=g.men.filter(m=>m.h===current()&&moves(g,m,roll).size)
    if(!selected&&selectable.length&&selectable.every(m=>m.at===selectable[0].at))selected=selectable[0]
    if(selected)allowed=moves(g,selected,roll)
  }
  const done=g.winner!==null,pass=roll&&!selectable.length&&!relocate&&!busy
  $('houses').innerHTML=g.houses.map(h=>`<div class="flex gap-2 items-center text-sm font-serif ${h===current()?'text-amber-200':'opacity-65'}">${shield(h,'w-7')}${names[h]}</div>`).join('')
  $('coat').innerHTML=shield(current())
  $('turn').textContent=names[current()]+(done?' siegt!':' am Zug')
  $('hint').textContent=msg||(done?'Die Feste ist erobert!':relocate?'Setze die Sperre auf einen freien Stein':pass?'Kein Weg frei':selected?'Wähle ein goldenes Zielfeld':roll?'Wähle einen deiner Ritter':'Würfle für dein Haus')
  $('face').textContent=done?'♛':String.fromCodePoint(9855+(roll||5))
  $('label').textContent=done?'Noch mal':pass?'Weiter':roll?String(roll):'Würfeln'
  $('die').disabled=busy||relocate||!!roll&&!pass&&!done
  $('new').disabled=busy
  board.sync(g,allowed,selectable,selected)
}
function start(){
  g=setup(+$('count').value,$('variant').value==='fast')
  roll=0;selected=null;busy=relocate=false;board.home();refresh()
}
function next(){
  g.turn=(g.turn+1)%g.houses.length;selected=null;roll=0;relocate=false;refresh()
}
async function pick(id){
  if(id===undefined||busy||g.winner!==null)return
  if(selectable.includes(id)){selected=id;refresh();return}
  if(!allowed.has(id))return
  if(relocate){g.blocks.add(id);next();return}
  busy=true;$('new').disabled=true
  await board.walk(g,selected,allowed.get(id))
  const result=land(g,selected,id)
  selected=null;busy=false;relocate=result.relocate
  if(relocate||g.winner!==null)refresh()
  else next()
}
$('die').onclick=()=>{
  if(g.winner!==null){start();return}
  if(roll){next();return}
  roll=1+Math.floor(Math.random()*6)
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('face').animate([{transform:'rotate(-130deg)'},{transform:'rotate(0)'}],{duration:280})
  refresh()
}
function menu(rules){
  $('heading').textContent=rules?'Chronik der Zinnenwacht':'Neues Spiel'
  $('settings').hidden=rules;$('book').hidden=!rules;$('panel').showModal()
}
$('rules').onclick=()=>menu(true)
$('new').onclick=()=>menu(false)
$('start').onclick=()=>{$('panel').close();start()}
$('close').onclick=()=>$('panel').close()
$('plus').onclick=()=>board.magnify(.4)
$('minus').onclick=()=>board.magnify(-.4)
$('home').onclick=board.home
start()
