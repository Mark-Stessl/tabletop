const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const svg=(v,s,extra='')=>'<svg aria-hidden="true" viewBox="'+v+'" '+extra+'>'+s+'</svg>'
const path=(d,c='none',a='')=>'<path d="'+d+'" fill="'+c+'" '+a+'/>'
const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
const group=(x,y,s,k=1)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+s+'</g>'
const gold='#ffcb59',ink='#302031',skin='#ffba79',cream='#ffebb0'
function crest(){
return svg('0 0 64 72',path('M3 4H61V39Q60 57 32 69Q4 57 3 39Z','#b63430','stroke="#ffcd69" stroke-width="4"')+path('M32 7H57V39Q56 54 32 65Z','#872836')+path('M14 16H22V23H29V16H36V23H43V16H51V31L46 35V49H37V40Q32 33 27 40V49H19V35L14 31Z',cream))}

const people=[
['Ritter',3,8,'Im Rüsthaus 2 Glocken schneller.','#496d8a'],
['König',2,12,'Braucht nebenan freie Häuser.','#89374e'],
['Hofnarr',1,3,'Zieht sofort eine Karte.','#25756b'],
['Zecher',2,7,'Würfelt 1 bis 3 Glocken.','#a34730'],
['Händlerin',2,6,'Vorne in der Reihe +3 Gold.','#307781'],
['Söldner',2,5,'Stiehlt dem reichsten Rivalen 2 Gold.','#92402f'],
['Alchemist',1,7,'Hinterlässt volle Verschmutzung.','#645184'],
['Mönch',1,3,'Reinigt sein Haus bei Abreise.','#83613e']]
const upgrades=[['Rüsthaus','Ritter brauchen nur 1 Glocke.'],['Brunnen','Nach Abreise immer sauber.'],['Prunksitz','Jeder Gast zahlt 3 Gold extra.'],['Eilgang','Alle Gäste bleiben 1 Glocke kürzer.']]
const events=[['Einzug','Das Turnier beginnt. Alle Häuser sind sauber.'],['Lanzenstechen','Ritter und Söldner zahlen 3 Gold mehr.'],['Wolkenbruch','Alle leeren Häuser werden gereinigt.'],['Bieranstich','Zecher zahlen heute das Doppelte.'],['Marktrecht','Der erste Platz der Reihe bringt 3 Gold extra.'],['Königsbesuch','Der König zahlt 5 Gold mehr.'],['Feierabend','Jeder neue Gast bleibt 1 Glocke kürzer.'],['Letzte Glocke','Nur Gäste mit 1 Glocke zahlen noch aus!']]
const deck=[
['Dietrich','Verkürze einen Aufenthalt um 2 Glocken.', 'M14 30L36 8M18 26L26 34M13 31L20 38M31 13a8 8 0 1 1 8 8Z'],
['Holzwurm','Blockiere ein freies Haus beim Rivalen für diesen Zug.', 'M5 10L43 34L38 42L1 18ZM8 39L38 6L45 13L15 45Z'],
['Hofputz','Alle Häuser sauber. Kein Gold, keine Aktion.', 'M38 5L20 24M11 23L26 36L12 44L3 35ZM17 32L9 40'],
['Geheimgang','Ein Gast von einem beliebigen Platz, ohne Aktion.', 'M7 43V20A17 17 0 0 1 41 20V43ZM18 42V20A6 6 0 0 1 30 20V42M23 29H26'],
['Freibier','Alle 6 Plätze neu besetzen. Ein Zecher ist garantiert.', 'M6 13H33V42H6ZM34 19H44V33H34M14 19V35M24 19V35M7 10Q7 1 15 6Q26 0 32 10'],
['Siegel','Verdopple die Auszahlung eines belegten Hauses.', 'M13 29L8 45L19 40L23 45L25 31L34 45L35 39L44 40L35 25M39 18A15 15 0 1 1 9 18A15 15 0 1 1 39 18ZM17 18L22 23L31 12'],
['Bestechung','Stiehl dem reichsten Rivalen bis zu 5 Gold.', 'M12 20Q-2 42 23 43Q49 43 35 20L29 14L34 4L24 7L14 4L18 14ZM14 15H34M19 30H29M24 25V35'],
['Baumeister','Baue ein leeres Haus gratis und ohne Aktion aus.', 'M7 42L30 15M19 9L25 3L44 20L37 27L30 21L26 23L16 14Z'],
['Überstunden','Erhalte sofort eine weitere Aktion.', 'M24 3V45M3 24H45M9 9L39 39M9 39L39 9'],
['Gnadenfrist','Ein eigener Gast reist sofort ab und bezahlt.', 'M10 5H38M10 43H38M14 5Q15 19 24 24Q35 31 34 43M34 5Q33 18 24 24Q14 31 14 43M19 36H29']]
const newGuests=[
 ['Bardin',2,5,'Bei Einzug +2 Gold pro belegtem Nachbarhaus.','Je Nachbar mit Gast|+2 Gold.','Wer singt die zweite Stimme?'],
 ['Schmied',3,9,'Im ausgebauten Haus bleibt er nur eine Glocke.','Im Ausbau nur|eine Glocke.','Den Riegel biege ich wieder hin.'],
 ['Kräuterfrau',2,5,'Bei Abreise werden beide Nachbarhäuser gereinigt.','Reinigt bei Abreise|beide Nachbarn.','Salbei für die ganze Gasse.'],
 ['Bäcker',1,4,'Bei Einzug erhalten alle schon anwesenden Gäste je 1 Gold mehr Auszahlung.','Andere Gäste im Hof|zahlen je 1 mehr.','Frische Semmeln für alle!'],
 ['Diebin',2,4,'Nimmt beim Einzug jedem Rivalen bis zu 2 Gold ab.','Nimmt jedem Rivalen|bis zu 2 Gold.','Wem gehört dieser Beutel?'],
 ['Magier',2,6,'Verkürzt bei Einzug die Restzeit belegter Nachbarhäuser um 1, mindestens 1.','Nachbarn −1 Glocke,|mindestens 1.','Eure Uhr geht jetzt vor.'],
 ['Jägerin',1,3,'In Haus I oder IV zahlt sie 4 Gold zusätzlich.','Am Rand des Hofs|+4 Gold.','Von hier sehe ich den Wald.'],
 ['Zöllner',2,6,'Zahlt beim Einzug für jedes aktuell freie Haus eines Rivalen 1 Gold zusätzlich.','Je freiem Haus der|Rivalen +1 Gold.','Auch Leerstand hat seinen Preis.'],
 ['Wirtin',2,6,'Zahlt bei Einzug 2 Gold je verschmutztem oder gesperrtem Haus im eigenen Hof zusätzlich.','Je schmutzigem Haus|im Hof +2 Gold.','Wer hat hier zuletzt gewischt?'],
 ['Pilger',1,2,'Hinterlässt den Verschmutzungsgrad unverändert. Im sauberen Haus zahlt er 3 Gold mehr.','Kein neuer Schmutz.|Sauber +3 Gold.','Ich lasse nur Fußspuren zurück.']
]
const newActions=[
 ['Schlüsselbund','Öffne ein gesperrtes Haus und baue es gratis aus.','Ein gesperrtes Haus öffnen und ausbauen.','Der große Schlüssel passt immer.'],
 ['Ausgleich','Erhalte die Hälfte des Rückstands auf den Spitzenreiter, aufgerundet, höchstens 7 Gold.','Halber Rückstand als Gold, bis zu 7.','Ein bisschen gerechter geht es schon.'],
 ['Aufgebot','Jeder deiner anwesenden Gäste zahlt bei Abreise 3 Gold mehr.','Alle Gäste im Hof zahlen +3 Gold.','Für die Burg!'],
 ['Doppelbrief','Ziehe zwei Aktionskarten. Das Handlimit beträgt fünf.','Zieh zwei Aktionen. Handlimit 5.','Die zweite Nachricht ist dringender.'],
 ['Schutzbrief','Wähle ein belegtes Haus. Es ist nach dieser Abreise garantiert sauber.','Ein Haus bleibt bei Abreise sauber.','Mit königlicher Genehmigung.'],
 ['Eilbote','Erhalte zwei zusätzliche Aktionen für 3 Gold.','Zahle 3 Gold für zwei Aktionen.','Zwei Wege, ein Paar Stiefel.'],
 ['Karren','Bringe den letzten Gast ans Tor. Du brauchst zum Einlassen weiterhin eine Aktion.','Der letzte Gast kommt nach vorn.','Einmal um den Hof, bitte.'],
 ['Nachtwache','Verkürze alle laufenden Aufenthalte in deinem Hof um 1 Glocke, mindestens 1.','Alle Gäste −1 Glocke, mindestens 1.','Die Nacht wird kurz.'],
 ['Kronengeld','Erhalte sofort 3 Gold für jedes eigene ausgebaute Haus.','Je Ausbau sofort 3 Gold.','Das Siegel ist echt. Fast.'],
 ['Regenguss','Reinige alle Häuser aller Höfe. Erhalte für jedes gereinigte Haus 2 Gold.','Alle Höfe sauber. Je Reinigung 2 Gold.','Heute wäscht der Himmel.']
]
people.push(...newGuests.map(g=>g.slice(0,4)))
deck.push(...newActions.map(a=>[a[0],a[1],'M6 24H42']))
function valid15(c){
 const houses=me.h
 switch(c){
 case 10:return houses.some(s=>!s.g&&s.d===2)
 case 11:return rich(me).cash>me.cash
 case 12:return houses.some(s=>s.g)
 case 13:return hand.length<=4
 case 14:return houses.some(s=>s.g&&!s.protected15)
 case 15:return me.cash>=3
 case 16:return q.length>1
 case 17:return houses.some(s=>s.g&&s.t>1)
 case 18:return houses.some(s=>s.u)
 case 19:return all.some(p=>p.h.some(s=>s.d))
 default:return false
 }
}
function action15(c){
 if(c===10||c===14){tip=c===10?'Wähle ein gesperrtes Haus.':'Wähle das Haus für den Schutzbrief.';render();return}
 mode=null;send({type:'card',card:c})
}
const $=id=>document.getElementById(id),pick=a=>a[Math.floor(Math.random()*a.length)],money=n=>n+' <i class="coin"></i>',room=()=>({g:null,d:0,u:false,t:0}),owner=(name)=>({name,cash:5,h:Array.from({length:4},room)})
let all,me,q,round,ap,hand,played,selected,mode,log,finished,sound=true,ctx,pack,turnLog,tip
let songs14={},song14=null,celebrate14=false,musicToken=0,duck14=0
const records14={inn:'media/inn.mp3',win:'media/win.mp3'}
function blend14(){
 if(!song14||!ctx)return
 const v=song14.key==='inn'?.62:.87
 song14.vol.gain.setTargetAtTime((preview?0:1)*v*levels.music/100*(duck14?.42:1),ctx.currentTime,.105)
}
function duckMusic14(){
 clearTimeout(duck14);duck14=setTimeout(()=>{duck14=0;blend14()},1650);blend14()
}
function music14(key){
 if(!ctx)return
 const token=++musicToken
 if(song14){
 const old=song14;old.vol.gain.setTargetAtTime(0,ctx.currentTime,.105);old.src.stop(ctx.currentTime+.56);song14=null
 }
 if(!key)return
 if(!songs14[key])songs14[key]=fetch(records14[key]).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
 songs14[key].then(b=>{
 if(token!==musicToken)return
 const src=ctx.createBufferSource(),vol=ctx.createGain()
 src.buffer=b;src.loop=key==='inn'
 if(src.loop){src.loopStart=2.72;src.loopEnd=Math.min(91.86,b.duration)}
 src.connect(vol);vol.connect(master);vol.gain.value=0
 src.onended=()=>{vol.disconnect();src.disconnect();if(song14?.src===src)song14=null}
 song14={key,src,vol};blend14();src.start()
 })
}
function cheer14(sample=false){
 if(document.body.classList.contains('awards14'))return
 if(sound)initAudio()
 stopSample();celebrate14=true;music14('win')
 const scores=sample?[{name:'Du',cash:93},{name:'Hilde',cash:82},{name:'Kuno',cash:68}]:[...all].sort((a,b)=>b.cash-a.cash)
 const ranks=scores.map((p,i)=>({...p,rank:1+scores.findIndex(a=>a.cash===p.cash),name:p.label??p.name,image:window.portrait14?.(p.id)||paint([0,4,2,5][p.seat]??0)}))
 const title=scores[0].cash===scores[1].cash?'Geteilter Sieg':!sample&&scores[0]===me?'Dein Hof gewinnt!':scores[0].name+' gewinnt!'
 const status=document.createElement('section')
 status.id='prize14'
 status.innerHTML='<div class="victory14"><small>✦　'+(sample?'Vorschau · Beispielwertung':'Donnerbalken · 8 Runden')+'　✦</small><h2>'+title+'</h2>'+ranks.slice(3).map(p=>'<p class="rest14">'+p.rank+'. '+esc(p.name)+' · '+p.cash+' Gold</p>').join('')+'</div><div class="foot23"><p class="coins23" id="coins23" hidden></p>'+(sample||isHost()?'':'<span class="wait14">Der Gastgeber startet die nächste Partie.</span>')+'<div class="prizeButtons">'+(sample?btn('Zurück zum Raum','leave14()'):btn(sym18.door+'<span>Hauptmenü</span>','home23()')+btn(ico16('M3 5h18v14H3zM3 10h18M9 10v9')+'<span>Zum Brett</span>','leave14()')+(isHost()?btn(redo19+'<span>Neue Partie</span>','again()','gold'):''))+'</div></div>'
 status.setAttribute('aria-label',ranks.map(p=>p.rank+'. '+p.name+' '+p.cash+' Gold').join(', '))
 document.body.append(status);document.body.classList.add('awards14')
 coins23()
 window.honors14(ranks.slice(0,3))
}
function leave14(){
 if(!celebrate14)return
 document.body.classList.remove('awards14');$('prize14')?.remove();celebrate14=false
 window.honors14(null);music14(finished?null:'inn')
 // the table may have changed while the podium stood
 if(all)render()
}
document.addEventListener('keydown',e=>{if(celebrate14&&e.key==='Escape'){e.stopImmediatePropagation();leave14()}},true)

let bank,master,ambience,preview,exitTime=0,bed,eventsBus,epoch=0
const ranges={"bell": [0.1, 4.407], "paper": [4.607, 0.3863333333333333], "tap": [5.093333333333334, 0.42841666666666667], "in": [5.62175, 1.3455416666666666], "out": [7.067291666666667, 1.073375], "wash": [8.240666666666666, 1.33], "build": [9.670666666666667, 1.09], "c0": [10.860666666666667, 1.2307708333333334], "c1": [12.700666666666667, 1.2065416666666666], "c2": [14.540666666666667, 1.4444583333333334], "c3": [16.380666666666666, 0.9785], "c4": [18.220666666666666, 1.3636458333333332], "c5": [20.060666666666666, 1.2307708333333334], "c6": [21.900666666666666, 0.9906041666666666], "c7": [23.740666666666666, 1.0777916666666667], "c8": [25.580666666666666, 0.8924791666666667], "c9": [27.420666666666666, 1.4741458333333333], "fire": [29.260666666666665, 21.0]}
// the app keeps the volumes for all games (0 to 1); here they become the levels of this tavern
let mix18={volume:{music:1,sfx:1,ambient:.6},off:[],muted:false}
const levels={events:0,fire:0,music:0}
function take18(){
 const v=k=>mix18.muted||mix18.off.includes(k)?0:mix18.volume[k]??1
 levels.events=78*v('sfx');levels.fire=60*v('ambient');levels.music=83*v('music')
}
take18()
function balance(){
 if(!master)return;blend14()
 const ramp=(g,x)=>g.gain.setTargetAtTime(x,ctx.currentTime,.042)
 ramp(master,sound&&!document.hidden?.78:0)
 ramp(eventsBus,levels.events/100)
 ramp(bed,levels.fire*.004*(preview?0:1))
}
function initAudio(){
 if(!window.AudioContext)return
 if(!ctx){
 ctx=new AudioContext()
 const mix=ctx.createDynamicsCompressor();mix.threshold.value=-16;mix.ratio.value=3;mix.connect(ctx.destination)
 master=ctx.createGain();master.gain.value=0;master.connect(mix)
 bed=ctx.createGain();bed.connect(master);eventsBus=ctx.createGain();eventsBus.connect(master)
 const echo=ctx.createDelay();echo.delayTime.value=.044
 const wall=ctx.createBiquadFilter();wall.frequency.value=2100
 const wet=ctx.createGain();wet.gain.value=.094
 eventsBus.connect(echo);echo.connect(wall);wall.connect(wet);wet.connect(master)
 music14(celebrate14?'win':'inn');bank=fetch('media/effects.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
 bank.then(b=>{
 let [t,d]=ranges.fire
 ambience=ctx.createBufferSource();ambience.buffer=b;ambience.loop=true
 ambience.loopStart=t;ambience.loopEnd=t+d;ambience.connect(bed)
 bed.gain.value=0;ambience.start(0,t);balance()
 })
 balance()
 }
 if(ctx.state==='suspended')ctx.resume()
}
function stopSample(){
 epoch++;if(preview){const p=preview;preview=null;p.volume.gain.setTargetAtTime(0,ctx.currentTime,.008);p.stop(ctx.currentTime+.05)}balance()
}
function fx(key,vol=.65,delay=0,sample=false){
 if(!sound)return
 // Regenguss: the two scrubbing samples together were harsh
 if(key==='c19'){rain23(vol,delay);return}
 if(/^c1[0-9]$/.test(key)){
 const pair=[['c0','build'],['c6','c8'],['paper','c7'],['paper','tap'],['c5','c0'],['in','c8'],['c1','c3'],['c8','c9'],['c6','c6'],['wash','c2']][+key.slice(1)-10]
 fx(pair[0],vol*.84,delay,sample);fx(pair[1],vol*.55,delay+.32,false);return
 }
 if(!ranges[key])return; if(!sample&&/^c[0-9]$/.test(key))duckMusic14()
 initAudio();if(!bank)return
 const when=ctx.currentTime+delay,token=epoch
 bank.then(b=>{
 if(!sound||sample&&token!==epoch)return
 let node=ctx.createBufferSource(),g=ctx.createGain(),[t,d]=ranges[key]
 node.buffer=b;node.connect(g);g.connect(key==='fire'?master:eventsBus)
 const at=Math.max(when,ctx.currentTime)
 if(!sample&&key!=='bell')node.playbackRate.value=.975+Math.random()*.05
 const gain=key==='fire'?levels.fire*.004:vol
 const dur=d/node.playbackRate.value
 g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(gain,at+.005)
 if(key!=='fire'){g.gain.setValueAtTime(gain,at+dur-.039);g.gain.linearRampToValueAtTime(0,at+dur)}
 if(sample){preview=node;node.key13=key;node.volume=g;balance()}
 node.onended=()=>{if(preview===node){preview=null;balance()}node.disconnect();g.disconnect()}
 node.start(at,t,d)
 })
}
/** a soft shower: hushed noise that swells and fades, with a few drops on the roof */
function rain23(vol,delay=0){
 initAudio();if(!eventsBus)return
 const at=ctx.currentTime+delay,len=2.6,rate=ctx.sampleRate
 const buf=ctx.createBuffer(1,Math.ceil(rate*len),rate),d=buf.getChannelData(0)
 let low=0
 for(let i=0;i<d.length;i++){low=low*.55+(Math.random()*2-1)*.45;d[i]=low*.55}
 for(let n=0;n<70;n++){
  const from=Math.floor(Math.random()*(d.length-rate*.06)),hz=900+Math.random()*1400,loud=.12+Math.random()*.2
  for(let i=0;i<rate*.05;i++)d[from+i]+=Math.sin(i/rate*hz*6.283)*loud*Math.exp(-i/(rate*.008))*Math.min(1,i/90)
 }
 const src=ctx.createBufferSource(),hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),g=ctx.createGain()
 src.buffer=buf;hp.type='highpass';hp.frequency.value=300;lp.type='lowpass';lp.frequency.value=2600
 g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol*.34,at+.7);g.gain.setValueAtTime(vol*.34,at+1.3);g.gain.linearRampToValueAtTime(0,at+len)
 src.connect(hp);hp.connect(lp);lp.connect(g);g.connect(eventsBus)
 src.onended=()=>{src.disconnect();hp.disconnect();lp.disconnect();g.disconnect()}
 src.start(at)
}
function switchSound(){sound=!sound;if(sound)initAudio();else stopSample();balance();render()}
function tone(n){if(n===245)fx('paper',.62);if(n===440)bell()}
/* every bell swings with its strike and never before it; the recording opens with 0.1 s of hush */
function bell(){
 fx('bell',.43)
 window.swing8?.(100)
 const sway=[[0,0],[17,.2],[-15,.45],[9,.7],[-5,.85],[0,1]].map(([a,offset])=>({rotate:a+'deg',offset}))
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)setTimeout(()=>document.querySelectorAll('.bells16 i.now,.ringer16 svg').forEach(el=>el.animate(sway,{duration:900,easing:'ease-in-out'})),100)
}
function checkout(extra=0){
 if(!sound)return;initAudio();if(!ctx)return
 const delay=Math.max(.31+extra,exitTime-ctx.currentTime)
 if(delay<1.6+extra){fx('out',.46,delay);exitTime=ctx.currentTime+delay+.74}
}
document.addEventListener('pointerdown',()=>{if(sound)initAudio()},{capture:true})
document.addEventListener('visibilitychange',balance)
$('modal').addEventListener('close',stopSample)
function listen(key){if(!sound){sound=true;initAudio();render()}stopSample();fx(key,({bell:.43,in:.56,out:.46,tap:.42,paper:.62})[key]??.6,0,true)}
function explore(m){
 document.body.classList.toggle('explore',m!=='play')
 window.lookRoom?.(m)
}

let guestStock=[],guestUsed=[],cardUsed=[],cycles=[0,0],moves7=[]
function checkDecks(){
 popup('Zugstapel & Ablage','<p>Abgereiste Gäste aller Höfe und gespielte Aktionen kommen auf getrennte Ablagen. Beim Nachziehen aus einem leeren Stapel wird nur seine Ablage gemischt.</p>'+[guestUsed,cardUsed].map((d,k)=>'<div class="row"><b>'+(k?'Aktionen':'Gäste')+'</b> '+(k?pack:guestStock).length+' im Stapel · '+d.length+' abgelegt</div><div class="thumbs">'+d.slice().reverse().map(n=>btn(faceNode(n+18*k),'solo9('+(n+18*k)+')','thumb')).join('')+'</div><p>'+cycles[k]+'× gemischt</p>').join('')+btn('Zum Spiel','closeBox()','gold'));inkCards()
}
function stack7(k){
 let d=k?cardUsed:guestUsed
 return btn('<span class="mini7">'+(d.length?faceNode(d.at(-1)+18*k):backArt(k))+'</span><span><b>'+(k?'Aktionen':'Gäste')+'</b> · '+(k?pack:guestStock).length+' im Stapel · '+d.length+' abgelegt</span>','checkDecks()','stack7')
}
let timeouts=[]
function display7(){
 if(!faces.every(x=>x.naturalWidth))return
 const imageOf=g=>paint(g.id,g.v,g.t)
 const flightEvents=moves7.filter(e=>e.kind!=='mix')
 const hold=[0,1].map(k=>flightEvents.some(e=>e.k===k))
 window.sync7?.(me.h.map(s=>s.g?imageOf(s.g):null),[Math.min(36,guestStock.length),pack.length],[guestUsed,cardUsed].map((d,k)=>d.length?paint(d.at(-1)+18*k):null),[guestUsed.length,cardUsed.length],hold,[reverse11(0),reverse11(1)])
 if(flightEvents.length)perform8(flightEvents)
 while(moves7.length){
 const e=moves7.shift(),dest=document.querySelectorAll('.mini7')[e.k]
 if(!dest)continue
 if(e.kind==='mix'){
 timeouts.push(setTimeout(()=>{const [x,y]=window.shufflePos7(e.k)
 const origin=document.querySelectorAll('.mini7')[e.k].getBoundingClientRect()
 for(let n=0;n<6;n++){
 const el=document.createElement('div')
 el.innerHTML=backArt(e.k)
 el.style.cssText='position:fixed;z-index:18;pointer-events:none;border:2px solid #deb976;overflow:hidden;border-radius:4px;width:47px;height:68px;left:'+(origin.x-10)+'px;top:'+(origin.y-23)+'px'
 document.body.append(el)
 const dx=x-origin.x,dy=y-origin.y
 el.animate([{transform:'scale(.42)'},{transform:'translate('+(dx*.54+(n%2?42:-42))+'px,'+(dy*.57)+'px) rotate('+(n%2?20:-20)+'deg)'},{transform:'translate('+dx+'px,'+dy+'px) rotateX(55deg)',opacity:0}],{duration:668,delay:64*n,fill:'both'}).onfinish=()=>el.remove()
 }
 fx('paper',.35);flash((e.k?'Aktionskarten':'Gäste')+' neu gemischt');dest.parentElement.animate([{transform:'rotate(-4deg)'},{transform:'rotate(4deg)'},{transform:'rotate(0)'}],{duration:480})},flightEvents.length?1840:100));continue
 }
 }
}
function can(p,i,id){
 let s=p.h[i];if(s.g||s.block||s.d>=2)return false
 return p.h.every((a,j)=>Math.abs(i-j)!==1||!a.g||(id!==1&&a.g.id!==1))
}
function bid(p,i,j,roll=false){
 let id=q[j],s=p.h[i],t=people[id][1],v=people[id][2]
 if(id===3&&roll)t=1+Math.floor(Math.random()*3)
 if(id===4&&!j)v+=3
 if(p.h.length===4){
 if(id===8)v+=2*p.h.filter((a,j)=>a.g&&Math.abs(i-j)===1).length
 if(id===9&&s.u)t=1
 if(id===14&&(i===0||i===3))v+=4
 if(id===15)v+=all.filter(a=>a!==p).reduce((sum,a)=>sum+a.h.filter(h=>!h.g&&!h.block&&h.d<2).length,0)
 if(id===16)v+=2*p.h.filter(h=>h.d>0).length
 if(id===17&&!s.d)v+=3
 }
 if(round===2&&[0,5].includes(id))v+=3
 if(round===4&&id===3)v*=2
 if(round===5&&!j)v+=3
 if(round===6&&id===1)v+=5
 if(s.u&&i===2)v+=3
 if(s.u&&i===0&&id===0)t=1
 t=Math.max(1,t-Number(s.u&&i===3)-Number(round===7))
 return {id,t,v,arrival:round}
}
function rich(p){return all.filter(a=>a!==p).sort((a,b)=>b.cash-a.cash)[0]}
function valid(c){if(c>=10)return valid15(c)
 switch(c){
 case 0:case 5:case 9:return me.h.some(s=>s.g)
 case 1:return all.slice(1).some(p=>p.h.some(s=>!s.g&&!s.block&&s.d<2))
 case 2:return me.h.some(s=>s.d)
 case 3:return q.some(id=>me.h.some((s,i)=>can(me,i,id)))
 case 6:return rich(me).cash>0
 case 7:return me.h.some(s=>!s.g&&!s.u)
 default:return true}
}
function card(c){
 if(!myTurn()||finished||played||!hand.includes(c)||!valid(c))return
 if(mode===c){cancel();return}
 selected=null;mode=c;if(c>=10){action15(c);return}
 if([0,5,9,7,3].includes(c)){tip=c===3?'Wähle einen beliebigen Gast und danach ein Haus.':c===7?'Wähle ein freies Haus für den kostenlosen Ausbau.':'Wähle ein belegtes Haus.';render();return}
 if(c===1){mode=null;render();popup('Holzwurm','<p>Welcher Rivale soll ein freies Haus verlieren? Es bleibt bis nach seinem nächsten Zug zu.</p>'+all.slice(1).map((p,k)=>'<button class="gold" '+(!p.h.some(s=>!s.g&&!s.block&&s.d<2)?'disabled':'')+' onclick="block('+k+')">'+p.name+' · '+p.h.filter(s=>!s.g&&!s.block&&s.d<2).length+' frei</button>').join(''));return}
 mode=null;send({type:'card',card:c})
}
function block(k){const p=all[k+1];if(!p.h.some(s=>!s.g&&!s.block&&s.d<2))return;closeBox();send({type:'card',card:1,target:p.seat})}
function cancel(){if(!all)return;mode=selected=null;tip=turnTip();render()}
function choose(j){
 if(j===selected){selected=null;tip=turnTip();render();return}
 if(!myTurn()||!Number.isInteger(j)||j<0||j>=q.length||finished||mode!==3&&(!ap||j!==0))return
 if(mode!==3)mode=null
 if(!me.h.some((s,i)=>can(me,i,q[j]))){flash('Kein passendes Haus frei. Prüfe Nachbarn und Sauberkeit.');return}
 selected=j;tip=people[q[j]][0]+' · Wähle jetzt ein freies Haus. '+(mode===3?'Kostenlos per Geheimgang.':'Kostet 1 Aktion.');tone(245);render()
}
function active(i){
 let s=me.h[i]
 if(selected!==null)return (mode===3||selected===0&&ap>0)&&can(me,i,q[selected])
 if(mode===10)return !s.g&&s.d===2; if(mode===14)return !!s.g&&!s.protected15; if(mode===7)return !s.g&&!s.u
 if([0,5,9].includes(mode))return !!s.g
 return false
}
function house(i){
 if(selected===null&&mode===null){manage(i);return}
 if(!myTurn()||!active(i))return
 const a=selected===null?{type:'card',card:mode,house:i}:mode===3?{type:'card',card:3,house:i,j:selected}:{type:'admit',house:i}
 mode=selected=null;send(a);render()
}
function improve(i,clean){
 const s=me.h[i]
 if(!myTurn()||finished||!ap||s.g)return
 if(clean){
  const price=clean===true?2:0,needed=clean===true?1:2
  if(!s.d||me.cash<price||ap<needed)return
  send({type:'wash',house:i,hired:clean===true})
 }else{
  if(me.cash<4||s.u)return
  send({type:'build',house:i})
 }
 closeBox();fx(clean?'wash':'build')
}

const faces=[],cacheCards=new Map()
const sayings=[
['Wer hat die Schnalle hinten angebracht?','Die Lanze kann warten. Ich nicht.','Knappin! Den kleinen Schlüssel!'],
['Es sei hiermit dringend.','Der Thron ist besetzt? Von wem?','Das Volk möge draußen warten.'],
['Auf diesem Stuhl sitzt jeder gleich.','Heute ohne Zugabe!','Warum so verkniffen, Sire?'],
['Ich hatte doch nur ein Fass.','Zwei Türen? Ich nehm die mittlere.','Haltet mir den Krug. Beide.'],
['Ich zahle bar. Ihr wechselt später.','Der Preis gilt nur bis zur Glocke!','Der Markt ruft. Und noch etwas.'],
['Ein Hinterhalt. Ganz eindeutig.','Ich sichere den Rückzug.','Der Helm bleibt auf.'],
['Es sollte Gold werden.','Nur ein winziger Tropfen …','Den grünen Trank streichen wir.'],
['Auch Geduld hat ihre Grenzen.','Eine stille Minute, bitte.','Ich hinterlasse alles in Frieden.'],
['Einmal drehen. Zweimal klacken.'],['Rein zufällig morsch.'],['Frischer als der Burgbrunnen.'],['Diese Tür war schon immer da.'],['Die erste Runde zahlt der Wirt.'],['Selbst der König zahlt doppelt.'],['Ich habe nichts gesehen.'],['Fertig vor dem Mittagläuten.'],['Wer braucht schon Schlaf?'],['Der Kutscher wartet nicht.']]
const desc=['Im Rüsthaus nur eine Glocke.','Hält die Nachbarhäuser frei.','Zieh sofort eine Karte.','Bleibt 1 bis 3 Glocken.','Ganz vorn +3 Gold.','Stiehlt 2 Gold vom reichsten Rivalen.','Sperrt das Haus bei Abreise.','Putzt vor der Abreise.','Verkürze den Aufenthalt um 2 Glocken.','Blockiere ein freies Haus beim Gegner.','Putze alle Häuser kostenlos.','Hole einen beliebigen Gast ohne Aktion.','Neue Gäste. Ein Zecher ist sicher.','Verdopple eine Auszahlung.','Stiehl bis zu 5 Gold vom Reichsten.','Baue ein leeres Haus gratis aus.','Erhalte eine weitere Aktion.','Ein Gast zahlt und geht sofort.']
sayings.splice(8,0,...newGuests.map(g=>Array(3).fill(g[4])))
sayings.push(...newActions.map(a=>[a[3]]))
function reverse11(k){
 const key='reverse'+k;if(cacheCards.has(key))return cacheCards.get(key)
 const C=document.createElement('canvas');C.width=510;C.height=780;const c=C.getContext('2d')
 let seed=k?977:2113;const rnd=()=>(seed=seed*16807%2147483647)/2147483647
 const cx=255,cy=390,lead='#140a0e',TAU=Math.PI*2
 const brass=c.createLinearGradient(0,0,510,780)
 ;['#8a4b1f','#ffe08a','#a9611f','#fff3b4','#9a571d','#ffd779','#7a3f17'].forEach((v,i)=>brass.addColorStop(i/6,v))
 const ruby=[['#b3202f','#5a0c19'],['#d03a33','#771320'],['#8f1630','#48081a']],
 sapphire=[['#2861a8','#0f2b59'],['#1d7d93','#0b3445'],['#3553a0','#161f52']],
 amber=[['#ffd36a','#c57817'],['#ffbe4a','#a85a10'],['#ffe59a','#d9952a']],
 emerald=[['#2f9a6a','#0e4a37'],['#48a85a','#155333']],
 field=k?ruby:sapphire,accent=k?sapphire:ruby
 const poly=pts=>{const p=new Path2D();pts.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();return p}
 const disc=(x,y,r)=>{const p=new Path2D();p.arc(x,y,r,0,TAU);return p}
 const rect=(x,y,w,h,r)=>{const p=new Path2D();p.roundRect(x,y,w,h,r);return p}
 const at=(a,r)=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r]
 // one piece of glass: two-tone body, a bright spot where the light comes through, streaks, then the lead
 function glass(p,set,x,y,s,w=6){
  const [a,b]=set[Math.floor(rnd()*set.length)],ang=rnd()*TAU
  const g=c.createLinearGradient(x-Math.cos(ang)*s,y-Math.sin(ang)*s,x+Math.cos(ang)*s,y+Math.sin(ang)*s)
  g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fill(p)
  c.save();c.clip(p)
  const lx=x+(rnd()-.5)*s,ly=y+(rnd()-.5)*s,r=c.createRadialGradient(lx,ly,0,lx,ly,s*.9)
  r.addColorStop(0,'#fff6d055');r.addColorStop(1,'#fff6d000');c.fillStyle=r;c.fillRect(x-s*1.5,y-s*1.5,s*3,s*3)
  c.lineWidth=2;c.strokeStyle='#ffffff1c'
  for(let i=0;i<4;i++){const px=x+(rnd()-.5)*s*2,py=y+(rnd()-.5)*s*2;c.beginPath();c.moveTo(px,py);c.quadraticCurveTo(px+s*.2,py-s*.15,px+s*.5,py-s*.45);c.stroke()}
  c.restore()
  c.lineJoin='round';c.strokeStyle=lead;c.lineWidth=w;c.stroke(p)
  c.save();c.translate(-1,-1);c.strokeStyle='#ffe9c02b';c.lineWidth=1.2;c.stroke(p);c.restore()
 }
 const solid=(p,f,w=6)=>{c.fillStyle=f;c.fill(p);if(w){c.strokeStyle=lead;c.lineWidth=w;c.lineJoin='round';c.stroke(p)}}

 c.save();c.clip(rect(0,0,510,780,33));solid(rect(0,0,510,780,33),lead,0)
 solid(rect(9,9,492,762,27),brass,4);solid(rect(27,27,456,726,15),lead,0)
 // window: diamond quarries
 c.save();c.clip(rect(33,33,444,714,10))
 for(let j=-1;j<17;j++)for(let i=-1;i<8;i++){
  const x=33+i*74+(j%2?37:0),y=33+j*48
  glass(poly([[x,y-48],[x+37,y],[x,y+48],[x-37,y]]),field,x,y,52,5)
 }
 c.restore()
 // border strip of small panes
 const band=(x,y,w,h,i)=>glass(rect(x,y,w,h,2),i%2?amber:emerald,x+w/2,y+h/2,Math.max(w,h)/2,5)
 for(let i=0;i<8;i++){band(33+i*55.5,33,55.5,24,i);band(33+i*55.5,723,55.5,24,i+1)}
 for(let i=0;i<12;i++){band(33,57+i*55.5,24,55.5,i+1);band(453,57+i*55.5,24,55.5,i)}
 // rose window
 solid(disc(cx,cy,196),lead,0)
 for(let i=0;i<24;i++){
  const a=i/24*TAU,b=(i+1)/24*TAU,p=new Path2D();p.arc(cx,cy,192,a,b);p.arc(cx,cy,164,b,a,true);p.closePath()
  const [x,y]=at((a+b)/2,178);glass(p,i%2?amber:field,x,y,30,5)
 }
 for(let i=0;i<12;i++){
  const a=(i-.5)/12*TAU,m=i/12*TAU,b=(i+.5)/12*TAU,p=new Path2D()
  p.moveTo(...at(a,96));p.quadraticCurveTo(...at(a,152),...at(m,164));p.quadraticCurveTo(...at(b,152),...at(b,96));p.closePath()
  const [x,y]=at(m,132);glass(p,i%2?accent:emerald,x,y,44,7)
  solid(disc(...at(b,152),9),brass,4)
 }
 solid(disc(cx,cy,113),brass,5);solid(disc(cx,cy,100),lead,0)
 for(let i=0;i<8;i++){
  const a=i/8*TAU,b=(i+1)/8*TAU,p=new Path2D();p.moveTo(cx,cy);p.arc(cx,cy,97,a,b);p.closePath()
  const [x,y]=at((a+b)/2,60);glass(p,k?emerald:amber,x,y,60,4)
 }
 function heart(x,y,s,f,w=4){
  const p=new Path2D();p.moveTo(x,y+s*.9);p.bezierCurveTo(x-s*1.6,y-s*.1,x-s*.8,y-s*1.25,x,y-s*.38);p.bezierCurveTo(x+s*.8,y-s*1.25,x+s*1.6,y-s*.1,x,y+s*.9);p.closePath();solid(p,f,w)
 }
 function bell(x,y,s,w=5){
  c.save();c.translate(x,y);c.scale(s,s);const W=w/s
  const brass=c.createLinearGradient(-46,-44,46,52);['#fff7c4','#ffd45c','#f0ab34','#ffe288','#b9741f'].forEach((v,i)=>brass.addColorStop(i/4,v))
  solid(disc(0,-44,9),brass,W)
  const p=new Path2D('M-46 30Q-28 18 -28 -8Q-28 -38 0 -38Q28 -38 28 -8Q28 18 46 30Q50 42 36 42H-36Q-50 42 -46 30Z');solid(p,brass,W)
  c.strokeStyle='#6b360f';c.lineWidth=4/s;c.beginPath();c.moveTo(-33,28);c.quadraticCurveTo(0,35,33,28);c.stroke()
  c.strokeStyle='#fff8d0aa';c.lineWidth=5;c.beginPath();c.moveTo(-17,12);c.quadraticCurveTo(-19,-22,-4,-30);c.stroke()
  solid(disc(0,51,10),brass,W);c.restore()
 }
 if(k){
  bell(cx,cy-6,1.35,7)
  for(const s of [-1,1]){c.strokeStyle='#fff0b8';c.lineWidth=6;c.lineCap='round';for(const r of [72,86]){c.beginPath();c.arc(cx,cy-6,r,(s<0?Math.PI:0)-.34,(s<0?Math.PI:0)+.34);c.stroke()}}
 }else{
  // the little house with the heart door
  solid(rect(cx-46,cy-28,92,98,3),'#7a4520',6)
  solid(poly([[cx-66,cy-24],[cx,cy-80],[cx+66,cy-24],[cx+52,cy-14],[cx,cy-58],[cx-52,cy-14]]),'#a3242c',6)
  solid(poly([[cx-46,cy-26],[cx,cy-62],[cx+46,cy-26]]),'#8d542a',5)
  solid(rect(cx-29,cy-18,58,88,2),'#b4743a',5)
  c.strokeStyle='#6a3c19';c.lineWidth=3;for(const x of [-10,10]){c.beginPath();c.moveTo(cx+x,cy-16);c.lineTo(cx+x,cy+68);c.stroke()}
  c.save();c.shadowColor='#ffd966';c.shadowBlur=28;heart(cx,cy+12,15,'#ffdf6b',0);c.restore();heart(cx,cy+12,15,'#ffdf6b',4)
  solid(disc(cx+19,cy+38,5),brass,3);solid(rect(cx-60,cy+68,120,13,4),brass,5)
 }
 // roundels above, below and in the corners
 for(const y of [134,646]){
  solid(disc(cx,y,49),brass,5);glass(disc(cx,y,38),k?emerald:amber,cx,y,38,5)
  if(k)bell(cx,y-3,.52,4);else heart(cx,y-1,19,'#b3202f',5)
 }
 for(const [x,y] of [[99,108],[411,108],[99,672],[411,672]]){
  glass(poly([[x,y-34],[x+28,y],[x,y+34],[x-28,y]]),amber,x,y,34,6);solid(disc(x,y,9),brass,4)
 }
 const sun=c.createRadialGradient(150,170,20,cx,cy,520)
 sun.addColorStop(0,'#fff3c828');sun.addColorStop(.45,'#fff3c800');sun.addColorStop(1,'#08020845');c.fillStyle=sun;c.fillRect(33,33,444,714)
 c.restore()
 cacheCards.set(key,C);return C
}
const backArt=k=>'<img class="back16" alt="" src="'+reverse11(k).toDataURL()+'">'
function paint(n,price,time){
 return window.front19(n,n<18?price??people[n][2]:undefined,n<18?time??(n===3?'1–3':people[n][1]):undefined)
}
function faceNode(n,v,t){return '<canvas data-n="'+n+'" data-price="'+(v??'')+'" data-time="'+(t??'')+'" class="illustration" aria-label="'+(n<18?people[n][0]:deck[n-18][0])+'"></canvas>'}
function inkCards(){
 if(!faces.every(x=>x.complete&&x.naturalWidth)||faces.length!==5)return
 document.querySelectorAll('canvas[data-n]').forEach(x=>{if(x.width===510)return
 const c=paint(+x.dataset.n,x.dataset.price||undefined,x.dataset.time||undefined)
 x.width=510;x.height=780;x.getContext('2d').drawImage(c,0,0)})
}
for(let s of ['glass','red','second','extra','legacy']){
 let im=new Image();faces.push(im);im.onload=()=>{inkCards();if(all&&faces.every(x=>x.naturalWidth)){window.boardCards?.(q.map((id,j)=>paint(id,bid({h:[room()]},0,j).v,id===3?'1–3':bid({h:[room()]},0,j).t)));display7()}};im.src='media/art'+(s==='glass'?1:s==='red'?2:s==='second'?3:s==='extra'?4:5)+'.webp'
}
function handCard(n){
 const hint=!myTurn()?'Warte auf deinen Zug':played?'Schon gespielt':!valid(n)?'Kein Ziel':mode===n?'Abbrechen':'Ausspielen'
 return btn(faceNode(n+18)+'<span class="usable">'+hint+'</span>','card('+n+')','trick '+(mode===n?'sel':''),finished||played||!valid(n))
}
function gallery(n=0){
 const a=n>=18,k=a?n-18:n,v=a?deck[k]:people[k]
 const say=sayings[n]
 popup('Die Karten der Schänke','<div class="tabs15">'+btn('Neue Gäste','gallery(8)')+btn('Aktionen','gallery(18)')+btn('Neue Aktionen','gallery(28)')+'</div><div class="collection"><div class="full">'+faceNode(n)+'</div><button class="backcard '+(a?'special':'')+'" onclick="gallery('+(a?0:18)+')">'+backArt(a?1:0)+'</button></div><div class="quote">„'+say[(round-1)%say.length]+'“</div><div class="actual">'+(a?v[1]:v[3])+'</div><div class="browse">'+btn('←','gallery('+((n+37)%38)+')')+'<span>'+(a?'Aktion':'Gast')+' · '+(n+1)+' / 38</span>'+btn('→','gallery('+((n+1)%38)+')')+'</div><div class="thumbs">'+Array.from({length:38},(_,j)=>btn(faceNode(j),'gallery('+j+')','thumb')).join('')+'</div>')
 inkCards()
}
document.addEventListener('keydown',e=>{if($('modal').open&&document.querySelector('.browse')&&['ArrowLeft','ArrowRight'].includes(e.key))document.querySelectorAll('.browse button')[+(e.key==='ArrowRight')].click()})
document.addEventListener('contextmenu',e=>{const el=e.target.closest?.('.guest,.trick');if(el){e.preventDefault();solo9(+el.querySelector('canvas').dataset.n)}})
document.addEventListener('pointermove',e=>{let card=e.target.closest?.('.guest,.trick');if(!card||e.pointerType==='touch')return;let b=card.getBoundingClientRect();card.style.setProperty('--beam',Math.round((e.clientX-b.left)/b.width*160-30)+'%')})

let activeShow=null,finishAfter=false
let hold21=null
const row21=()=>hold21||q
function release21(){
 if(!hold21)return
 hold21=null
 render();if(!finished){herald16();bell()}
}
const glove=`<div class="grip"><svg viewBox="0 0 230 80" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="tan8" x2="0.3" y2="1"><stop stop-color="#df9950"/><stop offset=".4" stop-color="#985128"/><stop offset="1" stop-color="#502519"/></linearGradient><linearGradient id="metal8" x2="0" y2="1"><stop stop-color="#b9b8a3"/><stop offset=".45" stop-color="#696670"/><stop offset="1" stop-color="#342834"/></linearGradient></defs>
<g stroke="#321910" stroke-width="2.8" stroke-linejoin="round"><path fill="url(#tan8)" d="M37 67Q20 44 31 25L40 29Q39 9 54 12L71 32L153 31Q177 3 190 17Q199 29 184 58L172 78H52Z"/>
<path fill="url(#tan8)" d="M58 62Q48 48 52 33L60 13Q69 -2 82 8Q90 16 84 32L81 48L90 57Z"/>
<path fill="none" stroke="#f4ba65" stroke-width="1.5" stroke-dasharray="3 3" d="M58 45Q54 32 67 11M166 42L185 19"/>
<path fill="url(#metal8)" d="M41 60L83 47L118 54L161 44L187 56L179 76L57 78Z"/>
<path fill="#71341c" d="M44 62L184 59L181 71L49 74Z"/>
<path fill="#ffc451" d="M99 55L126 54L126 73L100 74ZM105 60V69H121V59Z" fill-rule="evenodd"/>
<path fill="url(#tan8)" d="M146 41Q153 24 164 21L186 16L191 24L185 38L171 47Z"/>
<path fill="#f3c074" d="M63 27L86 31L84 36L61 33Z"/></g></svg></div>`
function playHand(n,i){
 const step=hand.length===5?7:hand.length===4?8:10
 const position=i-(hand.length-1)/2
 return handCard(n).replace('<button','<button style="--angle:'+step*position+'deg;--dip:'+Math.abs(position)*3+'%"')
}
function perform8(batch){
 const stage=document.createElement('div')
 stage.id='scene8';stage.title='Animation überspringen'
 document.body.append(stage)
 const allAnimations=[],notes=[]
 let end=0,done=false
 const animate=(node,frames,length,delay=0)=>{
 const anim=node.animate(frames,{duration:length,delay,fill:'both',easing:'ease-in-out'})
 allAnimations.push(anim);end=Math.max(end,length+delay);return anim
 }
 function finish(){
 if(done)return
 done=true;window.landing11=false;allAnimations.forEach(a=>a.cancel());notes.forEach(clearTimeout)
 window.end9();document.querySelectorAll(".trick").forEach(b=>b.style.visibility="");stage.remove();activeShow=null;window.showDiscard8?.();release21()
 document.querySelectorAll('.mini7').forEach(el=>{el.style.opacity=1})
 if(finishAfter){finishAfter=false;result()}
 }
 stage.onclick=finish;activeShow=finish
 const action=batch.find(e=>e.k===1),depart=batch.filter(e=>e.k===0)
 window.landing11=!!(action||depart.length)
 if(action){
 let dim=document.createElement('div');dim.className='dim';stage.append(dim)
 let label=document.createElement('div');label.className='call'
 label.innerHTML='<small>'+(action.by?action.by+(action.hurt?' SPIELT GEGEN DICH':' SPIELT'):'AKTIONSKARTE GESPIELT')+'</small>'+deck[action.n][0]+(action.hurt?'<em>'+action.hurt+'</em>':'');if(action.hurt)label.className='call hurt';stage.append(label)
 let skip=document.createElement('div');skip.className='skip';skip.textContent='Klicken zum Überspringen';stage.append(skip)
 const up=action.hurt?3900:1780
 for(let el of [dim,label,skip])animate(el,[{opacity:0},{opacity:1,offset:374/up},{opacity:1,offset:1-498/up},{opacity:0}],up)
 }
 function flyCard(e,delay,idx){
 let el=document.createElement('canvas'),face=e.g?paint(e.g.id,e.g.v,e.g.t):paint(18+e.n)
 el.width=510;el.height=780;el.getContext('2d').drawImage(face,0,0)
 const size=Math.min(innerWidth*.52,innerHeight*.355,304),h=size*780/510
 el.style.width=size+'px';stage.append(el)
 let from=e.from
 const start=e.g?window.locate8('house',e.i):[from.left+from.width/2,from.top+from.height/2,from.width]
 const icon=document.querySelectorAll('.mini7')[e.k]
 const [x,y,w]=start
 const gx=Math.max(55,Math.min(innerWidth-55,x)),gy=Math.max(94,y-56)
 const targetX=e.g?gx:innerWidth*.5,targetY=e.g?gy:innerHeight*.535
 const large=e.g?Math.max(92,w*1.35):size
 const frame=(cx,cy,width,rot,tilt,offset,opacity=1)=>({transform:'translate('+(cx-size/2)+'px,'+(cy-h/2)+'px) rotate('+rot+'deg) rotateX('+tilt+'deg) scale('+width/size+')',opacity,offset})
 const lead=e.g?465:e.hurt?3570:1450,travel=e.g?625:610
 const frames=e.g?[frame(x,y,w,0,12,0,0),frame(x,y,w,0,0,.08),frame(gx,gy,large,-4,0,.69),frame(gx,gy,large,0,0,1)]:
 [frame(x,y,Math.min(w,size),-9,8,0),frame(targetX,targetY,size*1.04,2,-4,464/lead),frame(targetX,targetY,size,0,0,580/lead),frame(targetX,targetY,size,0,0,1)]
 const a=animate(el,frames,lead,delay)
 const begin=performance.now()+delay+lead
 end=Math.max(end,delay+lead+travel+85)
 let started=false
 function land(now){
 if(done)return
 if(now<begin){requestAnimationFrame(land);return}
 if(!started){started=true;a.cancel();el.style.transformOrigin='0 0';el.style.borderRadius='0'}
 const u=Math.min(1,(now-begin)/travel),s=u*u*(3-2*u),arc=Math.sin(Math.PI*s)
 const [tl,tr,bl,br]=window.pile11(e.k)
 const wt=tr[0]-tl[0],wb=br[0]-bl[0],r=wt/wb
 const mix=(a,b)=>a+(b-a)*s
 const tx=mix(targetX-large/2,tl[0]),ty=mix(targetY-large*h/size/2,tl[1])-arc*innerHeight*.09
 const D=mix(1,r)
 const bx=mix(targetX-large/2,bl[0]),by=mix(targetY+large*h/size/2,bl[1])-arc*innerHeight*.09
 const m=[mix(large,wt)/size,0,0,0,(bx*D-tx)/h,(by*D-ty)/h,0,(D-1)/h,0,0,1,0,tx,ty,0,1]
 el.style.transform='matrix3d('+m.join(',')+')'
 el.style.filter='drop-shadow(0 '+(9*(1-s))+'px '+(13*(1-s))+'px rgba(20,6,3,'+(.55*(1-s))+'))'
 if(u<1)requestAnimationFrame(land)
 else{fx('tap',.42);window.showDiscard8(e.k);requestAnimationFrame(()=>requestAnimationFrame(()=>el.remove()))}
 }
 requestAnimationFrame(land)

 }
 if(batch.some(e=>e.kind==='enter'))end=960
 if(action?.n===3){
 end=2860
 window.pauseEntry14(1740)
 notes.push(setTimeout(()=>fx('in',.53),1740))
 }
 batch.filter(e=>e.kind==='draw').forEach((e,i)=>{
 const b=document.querySelectorAll('.trick')[hand.indexOf(e.n)]
 if(!b)return
 const dest=b.getBoundingClientRect(),[x,y]=window.shufflePos7(1)
 b.style.visibility='hidden'
 let el=document.createElement('canvas');el.width=510;el.height=780;el.getContext('2d').drawImage(paint(18+e.n),0,0)
 const w=b.offsetWidth,h=w*780/510,dx=dest.left+dest.width/2,dy=dest.top+dest.height/2
 el.style.width=w+'px';stage.append(el)
 let delay=Math.max(action?2180:0,end,depart.length?1160+145*(depart.length-1):0)+65
 function f(cx,cy,s,rx,ry,r,offset,opacity=1){return {transform:'translate('+(cx-w/2)+'px,'+(cy-h/2)+'px) rotateZ('+r+'deg) rotateX('+rx+'deg) rotateY('+ry+'deg) scale('+s+')',offset,opacity}}
 const back=document.createElement('canvas');back.width=510;back.height=780;back.getContext('2d').drawImage(reverse11(1),0,0)
 back.style.cssText='position:absolute;left:0;top:0;width:'+w+'px;height:'+h+'px;border-radius:6%;overflow:hidden;box-shadow:0 6px 14px #2008'

 stage.append(back)
 animate(back,[f(x,y,.57,56,0,0,0,0),f(x,y-18,.72,35,0,5,.35),f(x+(dx-x)*.12,y-44,.85,15,-90,8,1,0)],228,delay)
 animate(el,[f(x,y,.6,63,90,0,0,0),f(x+(dx-x)*.12,y-44,.85,15,90,8,.25,0),f(x+(dx-x)*.16,y-46,.88,12,65,8,.3),f((x+dx)/2,(y+dy)/2-52,1.16,0,0,4,.54),f(dx,dy-9,1.03,0,0,parseFloat(b.style.getPropertyValue('--angle')),.89),f(dx,dy,1,0,0,parseFloat(b.style.getPropertyValue('--angle')),1)],880,delay)
 notes.push(setTimeout(()=>fx('paper',.34),delay),setTimeout(()=>{b.style.visibility='';el.remove()},delay+875))
 })
 if(action){fx('paper',.49);fx('c'+action.n,.58,.34);flyCard(action,0,0)}
 depart.forEach((e,i)=>flyCard(e,(action?1870:50)+i*145,i))
 notes.push(setTimeout(finish,end+30))
}
document.addEventListener('keydown',e=>{if(peek21&&e.key!=='Escape'&&e.key!=='Tab'&&e.key!=='Enter'&&e.key!==' '){e.stopImmediatePropagation();return}
 if(activeShow){e.preventDefault();e.stopImmediatePropagation();if(['Escape','Enter',' '].includes(e.key))activeShow()}},true)

const btn=(label,fn,cls='ghost',off=false)=>'<button class="'+cls+'" '+(off?'disabled':'')+' onclick="'+fn+'">'+label+'</button>'
function icon(i){return svg('0 0 48 48',path(deck[i][2],'none','stroke="#ffc66c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"'))}
let peek21=null
function solo9(n,j){
 if(peek21)return
 const v=j==null?null:bid({h:[room()]},0,j)
 const src=window.event?.target?.closest?.('.pick9,.trick,.guest,.card19')
 const box=document.createElement('dialog');box.className='peek21';box.setAttribute('aria-label',(n<18?people[n]:deck[n-18])[0])
 const card=turnable21(n)
 card.querySelector('.front21').innerHTML=faceNode(n,v?.v,n===3?'1–3':v?.t)
 box.append(card);box.insertAdjacentHTML('beforeend','<button class="shut21" aria-label="Schließen">'+ico16('M6 6l12 12M18 6L6 18')+'</button>')
 document.body.append(box);box.showModal();card.focus();inkCards()
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches
 const flight=()=>{const to=card.getBoundingClientRect(),a=src?.getBoundingClientRect()
  return a&&a.width?'translate('+(a.x+a.width/2-to.x-to.width/2)+'px,'+(a.y+a.height/2-to.y-to.height/2)+'px) scale('+Math.min(a.width/to.width,a.height/to.height)+')':'scale(.7)'}
 if(!calm){card.animate([{transform:flight(),opacity:src?1:0},{transform:'none',opacity:1}],{duration:460,easing:'cubic-bezier(.32,.72,0,1)'})}
 const shut=()=>{
  if(box.classList.contains('out21'))return
  box.classList.add('out21')
  const done=()=>{box.remove();peek21=null}
  if(calm)return done()
  card.classList.remove('turned')
  card.animate([{transform:'none',opacity:1},{transform:flight(),opacity:src?1:0}],{duration:300,easing:'cubic-bezier(.32,.72,0,1)',fill:'forwards'}).onfinish=done
 }
 box.querySelector('.shut21').onclick=shut
 box.addEventListener('click',e=>{if(!card.contains(e.target))shut()})
 box.addEventListener('cancel',e=>{e.preventDefault();shut()})
 box.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();shut()})
 peek21=box
}
function event10(){popup(events[round-1][0],'<p>'+events[round-1][1]+'</p>') }
function lens9(){window.close9=!window.close9;syncLens()}
function syncLens(){
 document.body.classList.toggle('close9',!!window.close9)
}
function pick9(id,j){
 const wait=finished||mode!==3&&(j!==0||!ap)
 return '<button class="pick9 '+(wait?'wait ':'')+(selected===j?'chosen':'')+'" aria-label="'+people[id][0]+' · Platz '+(j+1)+'" oncontextmenu="event.preventDefault();solo9('+id+','+j+')" onclick="'+(wait?'solo9('+id+','+j+')':'choose('+j+')')+'"><span>'+(j+1)+' · '+(wait?'Wartet':people[id][0])+'</span></button>'
}
let press10=null
document.addEventListener('pointerdown',e=>{
 const b=e.target.closest('.pick9:not(.wait)')
 if(!b||e.button!==0||activeShow)return
 press10={x:e.clientX,y:e.clientY,j:[...document.querySelectorAll('.pick9')].indexOf(b),id:e.pointerId}
})
document.addEventListener('pointermove',e=>{
 const s=press10;if(!s||s.id!==e.pointerId)return
 if(!window.drag10){
 if(Math.hypot(s.x-e.clientX,s.y-e.clientY)<9)return
 if(selected!==s.j)choose(s.j)
 if(selected!==s.j){press10=null;return}
 const el=document.createElement('canvas'),v=bid({h:[room()]},0,s.j)
 el.width=510;el.height=780;el.getContext('2d').drawImage(paint(q[s.j],v.v,q[s.j]===3?'1–3':v.t),0,0)
 el.className='drag10';el.style.width=Math.min(126,innerWidth*.19)+'px'
 document.body.append(el);window.drag10={j:s.j,el};held25(null)
 }
 const d=window.drag10
 d.el.style.left=e.clientX+'px';d.el.style.top=e.clientY+'px'
 d.i=-1
 document.querySelectorAll('.hut').forEach((b,i)=>{
 const r=b.getBoundingClientRect(),yes=b.classList.contains('ready')&&e.clientX>=r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom+20
 b.classList.toggle('over',yes);if(yes)d.i=i
 })
})
function drop10(e){
 if(!press10)return;press10=null
 const d=window.drag10;if(!d)return
 window.drag10=null;d.el.remove();document.querySelectorAll('.over').forEach(b=>b.classList.remove('over'))
 if(e.type==='pointerup'&&d.i>=0){window.dropped10=true;house(d.i);window.dropped10=false}
 guide25()
}
document.addEventListener('pointerup',drop10);document.addEventListener('pointercancel',drop10);window.addEventListener('blur',drop10)
const ico16=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>'
const book16=ico16('M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14')
const CRESTS=['<path d="M8 21V11l4 4 4-7 4 7 4-4v10Z" fill="#ffe9a8"/>','<path d="M16 8l8 9-8 9-8-9Z" fill="#dff1ff"/>','<circle cx="16" cy="12" r="4" fill="#e9ffd8"/><circle cx="11" cy="20" r="4" fill="#e9ffd8"/><circle cx="21" cy="20" r="4" fill="#e9ffd8"/>','<path d="M16 7l2.6 7h7l-5.6 4.4 2 7.1-6-4.2-6 4.2 2-7.1L6.4 14h7z" fill="#fff2cf"/>']
const crest16=i=>{const p=all[i];return '<svg class="crest" aria-hidden="true" viewBox="0 0 32 36"><path d="M3 3H29V19Q28 29 16 34Q4 29 3 19Z" fill="'+p.color+'" stroke="#ffd779" stroke-width="3"/>'+CRESTS[p.crest]+'</svg>'}
const bellIcon16='<svg aria-hidden="true" viewBox="-50 -56 100 118"><g fill="url(#brass16)" stroke="#2a130a" stroke-width="5" stroke-linejoin="round"><circle cy="-42" r="9"/><path d="M-44 30Q-28 18 -28 -6Q-28 -36 0 -36Q28 -36 28 -6Q28 18 44 30Q49 41 35 41H-35Q-49 41 -44 30Z"/><circle class="clapper" cy="49" r="10"/></g><path d="M-17 12Q-19 -20 -4 -28" fill="none" stroke="#fff8d0" stroke-width="6" stroke-linecap="round" opacity=".7"/></svg>'
document.body.insertAdjacentHTML('beforeend','<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="brass16" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a9611f"/><stop offset=".3" stop-color="#ffe58f"/><stop offset=".55" stop-color="#c8842b"/><stop offset=".75" stop-color="#fff0ac"/><stop offset="1" stop-color="#8d521d"/></linearGradient></defs></svg>')
const shown16=[]
function coins16(){
 document.querySelectorAll('[data-cash]').forEach(el=>{
  const i=+el.dataset.cash,to=all[i].cash,from=shown16[i]??to
  shown16[i]=to;if(from===to)return
  const gain=document.createElement('em');gain.className='delta16 '+(to<from?'minus':'');gain.textContent=(to>from?'+':'−')+Math.abs(to-from)
  el.parentElement.append(gain);setTimeout(()=>gain.remove(),1600)
  el.textContent=from;const t0=performance.now()
  const step=now=>{const u=Math.max(0,Math.min(1,(now-t0)/700));el.textContent=Math.round(from+(to-from)*(1-(1-u)**3));if(u<1&&el.isConnected)requestAnimationFrame(step)}
  requestAnimationFrame(step)
 })
}
function herald16(){
 document.querySelector('.herald16')?.remove()
 const d=document.createElement('div');d.className='herald16'
 d.innerHTML='<div>'+bellIcon16+'<small>Runde '+round+' von 8</small><b>'+events[round-1][0]+'</b><span>'+events[round-1][1]+'</span></div>'
 document.body.append(d);setTimeout(()=>{if(!d.isConnected)return;d.remove();if(myTurn())yourTurn23()},2700)
}
/* ---------- who begins: a die each ---------- */
const PIPS23=[[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]],REST23=[[0,0],[0,-90],[-90,0],[90,0],[0,90],[0,180]]
const die23=skin=>'<span class="die23"><span><span>'+PIPS23.map((on,f)=>'<span class="dskin f'+(f+1)+'" data-v="'+(f+1)+'"'+(skin?' data-skin="'+skin+'"':'')+'>'+on.map(c=>'<i style="grid-area:'+Math.ceil(c/3)+'/'+((c-1)%3+1)+'"></i>').join('')+'</span>').join('')+'</span></span></span>'
function dice23(list,winner){
 document.querySelector('.dice23')?.remove()
 const d=document.createElement('div'),still=matchMedia('(prefers-reduced-motion:reduce)').matches
 d.className='dice23';d.setAttribute('role','status')
 d.innerHTML='<div><b>Wer fängt an?</b><ul>'+list.map(p=>'<li style="--c:'+p.color+'">'+die23(p.skin)+'<span>'+p.name+'</span></li>').join('')+'</ul></div>'
 document.body.append(d)
 d.querySelectorAll('.die23>span>span').forEach((cube,i)=>{
  const [x,y]=REST23[list[i].v-1],end='translateY(0px) rotateX('+x+'deg) rotateY('+y+'deg) rotateZ(0deg)'
  cube.style.transform=end
  parent.solidDie?.(cube,list[i].skin,list[i].v)
  if(!still)cube.animate([{transform:'translateY(-90px) rotateX('+(x-720)+'deg) rotateY('+(y-540)+'deg) rotateZ(200deg)'},{transform:end}],{duration:1500,delay:i*110,easing:'cubic-bezier(.2,.75,.25,1)',fill:'backwards'})
  setTimeout(()=>{fx('tap',.5);parent.dieBurst?.(cube.closest('.die23'),list[i].skin)},still?0:1150+i*110)
 })
 setTimeout(()=>{
  if(!d.isConnected)return
  d.querySelectorAll('li')[winner].classList.add('win')
  d.querySelector('b').textContent=list[winner].me?'Du fängst an!':list[winner].raw+' fängt an!'
  tone(245)
 },1900)
 setTimeout(()=>d.classList.add('gone'),2850)
 setTimeout(()=>d.remove(),3100)
}
/* ---------- a plain word across the table ---------- */
function turn23(title,sub,kind=''){
 document.querySelector('.turn23')?.remove()
 const d=document.createElement('div');d.className='turn23 '+kind;d.setAttribute('role','status')
 d.innerHTML='<div><b>'+title+'</b><span>'+sub+'</span></div>'
 document.body.append(d);setTimeout(()=>d.remove(),1900)
}
const yourTurn23=()=>turn23('Du bist dran!','Zwei Aktionen und eine Karte')
function coins23(){
 const el=$('coins23');if(!el)return
 el.hidden=!window.earned23
 el.innerHTML='<i class="coin"></i><b>+'+(window.earned23||0)+'</b><span>Münzen für dich</span>'
}
function home23(){leave14();toRoom({db:'leave'})}
/* what is still worth doing before the bell */
function todo16(){
 if(finished||!myTurn())return []
 const out=[],last=round===8
 if(ap>0&&q.length){
  const pays=i=>!last||q[0]===3||bid(me,i,0).t===1
  const open=me.h.some((s,i)=>can(me,i,q[0])&&pays(i))
  const afterCleaning=ap>1&&me.cash>=2&&me.h.some((s,i)=>!s.g&&s.d===2&&pays(i))
  if(open)out.push('<b>'+people[q[0]][0]+'</b> wartet, und ein Haus ist frei.')
  else if(last&&afterCleaning)out.push('Du kannst ein Haus putzen und noch <b>'+people[q[0]][0]+'</b> einlassen.')
  if(!last){
   if(me.h.some(s=>!s.g&&s.d&&(me.cash>=2||ap>=2)))out.push('Ein Haus kannst du noch putzen.')
   if(me.cash>=4&&me.h.some(s=>!s.g&&!s.u))out.push('Ein Haus kannst du noch ausbauen.')
  }
 }
 if(!played&&hand.some(c=>valid(c)))out.push('Du kannst noch eine Aktionskarte spielen.')
 return out
}
const admit16=(v,i)=>{
 const u=me.h[i].u,t=v.id===3?(round===7&&i===3&&u?'1':round===7||i===3&&u?'1–2':'1–3'):String(v.t)
 return '<span class="admit16" title="'+v.v+' Gold nach '+t+(t==='1'?' Glocke':' Glocken')+'"><span class="sign21"><b>+'+v.v+'<i class="coin"></i></b><s></s><b>'+bellIcon16+t+'</b></span><em>Hier rein ▼</em></span>'
}
/* ---------- a guest is only picked up: say where they still have to go ---------- */
let at25=null
function guide25(){
 const step=finished||activeShow||!myTurn()?null:selected!==null?'house':mode===3?'guest':null
 let el=$('guide25')
 if(!step){el?.remove();held25(null);return}
 if(!el){el=document.createElement('div');el.id='guide25';el.setAttribute('role','status');document.body.append(el)}
 const key=step+mode+selected
 if(el.dataset.key!==key){
  el.dataset.key=key
  const count=mode===3?'<i>'+(step==='guest'?1:2)+'/2</i>':''
  el.innerHTML=step==='guest'?'<b>'+count+'Wähle einen Gast aus der Reihe</b><span>Geheimgang: Danach bringst du ihn noch ins Klo.</span>'
   :'<b>'+count+'Jetzt noch ins Klo damit!</b><span>„'+people[q[selected]][0]+'“ wartet. Klick auf ein leuchtendes Haus.</span>'
 }
 // under the round bar, over the houses; on a low window it takes the bar's place, so no sign is covered
 const bar=document.querySelector('.bar')?.getBoundingClientRect(),low=innerHeight<860&&bar
 el.style.top=(low?bar.top:(bar?.bottom??90)+6)+'px'
 el.style.minHeight=low?bar.height+'px':'';el.style.minWidth=low?bar.width+'px':''
 held25(step==='house'?selected:null)
}
/** the picked guest hangs on the pointer until a house takes them */
function held25(j){
 let el=$('held25')
 if(j===null||window.drag10){el?.remove();return}
 if(el?.dataset.j===j+':'+q[j])return
 el?.remove()
 const v=bid({h:[room()]},0,j),from=document.querySelectorAll('.pick9')[j]?.getBoundingClientRect()
 el=document.createElement('canvas');el.id='held25';el.width=510;el.height=780;el.dataset.j=j+':'+q[j]
 el.getContext('2d').drawImage(paint(q[j],v.v,q[j]===3?'1–3':v.t),0,0)
 document.body.append(el)
 carry25(at25||(from?[from.left+from.width/2,from.top+from.height*.2]:[innerWidth/2,innerHeight/2]))
}
addEventListener('resize',()=>{if($('guide25'))guide25()})
function carry25(p){const el=$('held25');if(el)el.style.translate=(p[0]+16)+'px '+(p[1]+12)+'px'}
document.addEventListener('pointermove',e=>{at25=[e.clientX,e.clientY];carry25(at25)})

/* ---------- left: one card with the rulebook and the three courts ---------- */
const pips18=p=>'<u class="houses18">'+p.h.map((s,i)=>{
 const k=s.g?'busy':s.d===2||s.block?'shut':s.d?'dirty':'free'
 const word={busy:'belegt',shut:'gesperrt',dirty:'benutzt',free:'frei'}[k]
 return '<i class="'+k+(s.u?' built':'')+'" title="Haus '+['I','II','III','IV'][i]+': '+word+(s.u?', ausgebaut':'')+'"></i>'
}).join('')+'</u>'
const court18=()=>'<div class="court18"><button class="rules16" onclick="rules()">'+book16+'<span>Regeln</span><em>›</em></button>'+
 all.map((p,i)=>btn(crest16(i)+'<span><b>'+p.name+(p.away?' <small>weg</small>':'')+'</b>'+pips18(p)+'</span><strong data-cash="'+i+'">'+p.cash+'</strong><i class="coin"></i>','inspect('+i+')','chip '+(i?'':'me')+(i===turnSeat()&&!finished?' on':''))).join('')+'</div>'

/* ---------- right: the other courts, always on the table ---------- */
const sign24=s=>s.g?people[s.g.id][0]:s.d===2||s.block?'Gesperrt':s.d?'Benutzt':'Frei'
const rivals24=()=>'<aside class="rivals'+(all.length===2?' one':'')+'">'+all.slice(1).map((p,j)=>
 '<button class="rival'+(j+1===turnSeat()&&!finished?' on':'')+'" style="--c:'+p.color+'" onclick="inspect('+(j+1)+')" aria-label="'+p.name+': Hof ansehen">'+
 '<span class="rhead">'+crest16(j+1)+'<b>'+p.name+(p.away?' <small>weg</small>':'')+'</b><strong>'+p.cash+'<i class="coin"></i></strong></span><span class="rhuts">'+
 p.h.map((s,i)=>'<span class="rhut'+(window.landing24===j+1+':'+i?' landing':'')+'"><span class="rart">'+hut19(i,s)+(s.g?'<span class="rcard">'+faceNode(s.g.id,s.g.v)+'</span><em>'+s.t+bellIcon16+'</em>':'')+'</span><small>'+sign24(s)+'</small></span>').join('')+'</span></button>').join('')+'</aside>'

/* ---------- bottom left: your turn ---------- */
const house18=ico16('M4 21V9l8-6 8 6v12M4 21h16M10 21v-6h4v6')
const cross18=ico16('M6 6l12 12M18 6L6 18')
let lastTip18=''
function turn18(choosing){
 const text=finished?'Das Turnier ist beendet.':tip,fresh=text!==lastTip18
 lastTip18=text
 const mine=!finished&&myTurn(),spent=mine&&!ap
 return '<div class="turn18'+(mine?' mine':'')+(spent?' spent':'')+'"><div class="head18"><b>'+(finished?'Schluss':mine?'Dein Zug':'<i class="dot23" style="background:'+all[turnSeat()].color+'"></i>'+all[turnSeat()].name+' ist dran')+'</b>'+(mine?'<span class="actions">'+
  many(Math.max(2,ap),i=>'<i class="'+(i<ap?'lit':'')+'"></i>')+(spent?'':'<span>'+(ap===1?'1 Aktion':ap+' Aktionen')+'</span>')+'</span>':'')+'</div>'+
  (spent&&!choosing?'<div class="spent23" role="status"><b>Keine Aktionen mehr</b><small>'+(!played&&hand.some(c=>valid(c))?'Eine Karte geht noch, dann ':'Jetzt ')+(lastOfRound()?'die Glocke läuten':'den Zug beenden')+'</small></div>':'')+
  (choosing?btn(cross18+'<span>Abbrechen</span><kbd>Esc</kbd>','cancel()','act18 stop'):btn(house18+'<span>Meine Häuser</span><em>›</em>','manage()','act18',finished))+'</div>'
}

/* ---------- top right: view, sound, leave ---------- */
const views18={
 table:{name:'Tisch',yaw:0,el:0,s:1,dz:0,icon:'M3 10h18M5 10l-1 9M19 10l1 9M8 6h8l2 4H6z'},
 top:{name:'Von oben',yaw:0,el:20,s:1.07,dz:.22,icon:'M5 5h14v14H5zM12 9v6M9 12h6'},
 side:{name:'Schräg',yaw:25,el:-3,s:1.02,dz:0,icon:'M12 3l9 5-9 5-9-5zM3 8v8l9 5V13M21 8v8l-9 5'},
}
const cam18={k:'table',yaw:0,el:0,s:1,dz:0},now18={yaw:0,el:0,s:1,dz:0,t:0}
const clamp18=(x,a,b)=>Math.max(a,Math.min(b,x))
/* called by the 3D loop after the normal table camera is set; turns that camera around its target */
const CEIL18=6.6
window.orbit18=(camera,near,ty,tz)=>{
 const t=performance.now(),dt=Math.min(.05,(t-now18.t)/1000),pull=turn?20:9,fade=Math.exp(-pull*dt)
 now18.t=t
 for(const key of ['yaw','el','s','dz']){const x=now18[key]-cam18[key],v=speed20[key]||0,m=(v+pull*x)*dt;speed20[key]=(v-pull*m)*fade;now18[key]=cam18[key]+(x+m)*fade}
 const w=1-near,p=camera.position,z=tz+now18.dz*w
 const dy=p.y-ty,dz=p.z-tz,far=Math.hypot(dy,dz)*(1+(now18.s-1)*w)
 const el=clamp18(Math.atan2(dy,dz)+now18.el*w*Math.PI/180,.45,1.2),yaw=now18.yaw*w*Math.PI/180
 /* the ceiling is low: from high angles the camera stays under it and widens its lens instead */
 const r=Math.min(far,(CEIL18-ty)/Math.sin(el))
 if(r<far)camera.fov=2*Math.atan(Math.tan(camera.fov*Math.PI/360)*far/r)*180/Math.PI
 p.set(r*Math.cos(el)*Math.sin(yaw),ty+r*Math.sin(el),z+r*Math.cos(el)*Math.cos(yaw))
 camera.lookAt(0,ty,z)
}
/* the four house buttons stay on their houses when the camera moves */
window.follow18=project=>{
 const yard=document.querySelector('.yard');if(!yard)return
 const moved=Math.abs(now18.yaw)>.15||Math.abs(now18.el)>.15||Math.abs(now18.s-1)>.003||Math.abs(now18.dz)>.01
 const huts=yard.querySelectorAll('.hut')
 if(!moved){if(yard.classList.contains('follow18')){yard.classList.remove('follow18');huts.forEach(h=>h.style.cssText='')}return}
 yard.classList.add('follow18')
 huts.forEach((h,i)=>{
  const cx=(i-1.5)*2.12,pts=[]
  for(const x of [-.86,.86])for(const y of [0,2.2])for(const z of [-.55,.45])pts.push(project(cx+x,y,z))
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),l=Math.min(...xs),t=Math.min(...ys)
  h.style.cssText='left:'+l+'px;top:'+t+'px;width:'+(Math.max(...xs)-l)+'px;height:'+(Math.max(...ys)-t)+'px'
 })
}
function setView18(k){
 const v=views18[k];if(!v)return
 cam18.k=k
 Object.assign(cam18,{yaw:v.yaw,el:v.el,s:v.s,dz:v.dz})
 window.close9=false;syncLens()
 document.body.classList.toggle('turning18',k==='table')
 panel18(open18)
}

let open18='',armed18=0
const sym18={
 view:ico16('M3 8h4l2-3h6l2 3h4v11H3zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'),
 on:ico16('M4 9h4l5-4v14l-5-4H4zM16 9q2.5 3 0 6M19 6.5q4.5 5.5 0 11'),
 off:ico16('M4 9h4l5-4v14l-5-4H4zM16.5 9.5l5 5M21.5 9.5l-5 5'),
 door:ico16('M14 4H5v16h9M10 12h10M17 8.5l3.500 3.500-3.500 3.500'),
 lens:ico16('M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L21 21M8 10.500h5M10.500 8v5'),
 room:ico16('M3 21V9l9-6 9 6v12zM9 21v-7h6v7')
}
const sliders18=[['music','Musik'],['sfx','Effekte'],['ambient','Kaminfeuer']]
const silent18=k=>mix18.muted||mix18.off.includes(k)
function panelHtml18(){
 if(open18==='view')return '<h4>Kamera</h4><div class="grid18">'+Object.entries(views18).map(([k,v],i)=>'<button class="'+(cam18.k===k?'on':'')+'" aria-pressed="'+(cam18.k===k)+'" onclick="setView18(\''+k+'\')">'+ico16(v.icon)+'<span>'+v.name+'</span><kbd>'+(i+1)+'</kbd></button>').join('')+'</div>'+
  (cam18.k==='table'?'<p>Zieh über den Raum zum Drehen, mit dem Mausrad näher oder weiter.</p>':'')+
  '<button class="row18 '+(window.close9?'on':'')+'" onclick="lens9();panel18(\'view\')">'+sym18.lens+'<span>'+(window.close9?'Wieder zum Hof':'Gästereihe vergrößern')+'</span></button>'
 if(open18==='sound')return '<h4>Ton</h4>'+
  sliders18.map(([k,l])=>{const v=Math.round((mix18.volume[k]??1)*100),off=silent18(k);return '<div class="range18'+(off?' off':'')+'" data-k="'+k+'"><button aria-pressed="'+!off+'" title="'+l+(off?' einschalten':' ausschalten')+'" onclick="mute18(\''+k+'\')">'+(off?sym18.off:sym18.on)+'<span>'+l+'</span></button><output>'+(off?'Aus':v)+'</output><input type="range" min="0" max="100" aria-label="'+l+'" value="'+v+'" style="--v:'+v+'%" oninput="slide18(\''+k+'\',this)"></div>'}).join('')
 return ''
}
/** pulling a slider lets its channel be heard again */
function slide18(k,input){
 const v=Number(input.value)/100
 mix18={muted:false,off:mix18.off.filter(x=>x!==k),volume:{...mix18.volume,[k]:v}}
 heard18();toRoom({db:'volume',channel:k,value:v})
}
function mute18(k){
 const off=!silent18(k)
 mix18={...mix18,muted:false,off:off?[...mix18.off,k]:mix18.off.filter(x=>x!==k)}
 heard18();toRoom({db:'off',channel:k,off})
}
/** the panel stays as it is, so that a slider can be pulled on */
function heard18(){
 take18();initAudio();balance();sync18()
 for(const row of document.querySelectorAll('#pop18 .range18')){
  const k=row.dataset.k,v=Math.round((mix18.volume[k]??1)*100),off=silent18(k),b=row.querySelector('button'),input=row.querySelector('input')
  row.classList.toggle('off',off);b.setAttribute('aria-pressed',!off);b.querySelector('svg').outerHTML=off?sym18.off:sym18.on
  row.querySelector('output').textContent=off?'Aus':v;input.value=v;input.style.setProperty('--v',v+'%')
 }
}
addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==location.origin||e.data?.db!=='sound')return
 mix18={volume:e.data.volume,off:e.data.off,muted:e.data.muted};take18()
 if(ctx)balance()
 if(document.getElementById('bar18'))sync18()
})
function panel18(which){
 open18=which
 const pop=$('pop18');if(!pop)return
 pop.hidden=!which;pop.dataset.kind=which;pop.innerHTML=panelHtml18()
 sync18()
}
function sync18(){
 const bar=$('bar18');if(!bar)return
 const [v,s]=bar.querySelectorAll('.icon18')
 v.setAttribute('aria-expanded',open18==='view');s.setAttribute('aria-expanded',open18==='sound')
 const on=sound&&levels.music+levels.events+levels.fire>0,icon=on?sym18.on:sym18.off
 if(s.dataset.state!==String(on)){s.dataset.state=String(on);s.innerHTML=icon}
}
function disarm18(){clearTimeout(armed18);armed18=0;$('leave18')?.classList.remove('armed')}
function leaveStep18(){
 panel18('')
 if(armed18||finished){disarm18();gone18();return}
 $('leave18').classList.add('armed');armed18=setTimeout(disarm18,4000)
}
function gone18(){
 music14(null);toRoom({db:'leave'})
}
function full18(){
 panel18('')
 const d=parent.document
 ;(d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen()).catch(()=>{})
}
function bar18(){
 document.body.classList.add('turning18')
 document.body.insertAdjacentHTML('beforeend','<nav id="bar18" aria-label="Spielmenü">'+
  '<button class="icon18" aria-label="Ansicht" title="Ansicht" onclick="panel18(open18===\'view\'?\'\':\'view\')">'+sym18.view+'</button><i></i>'+
  '<button class="icon18" aria-label="Ton" title="Ton" onclick="panel18(open18===\'sound\'?\'\':\'sound\')"></button><i></i>'+
  '<button class="icon18" aria-label="Vollbild" title="Vollbild" onclick="full18()">'+ico16('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5')+'</button><i></i>'+
  '<button id="leave18" onclick="leaveStep18()" onblur="disarm18()">'+sym18.door+'<span><b>Verlassen</b><b>Sicher?</b></span></button>'+
  '<div id="pop18" hidden></div></nav>')
 sync18()
}
document.addEventListener('pointerdown',e=>{if(open18&&!e.target.closest('#bar18'))panel18('')},true)
document.addEventListener('keydown',e=>{
 if($('modal').open||activeShow||$('door18'))return
 if(e.key==='Escape'&&(open18||armed18)){e.stopImmediatePropagation();panel18('');disarm18();return}
 const k=Object.keys(views18)[+e.key-1]
 if(k&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!document.body.classList.contains('explore'))setView18(k)
},true)

/* free camera: drag on the room, wheel to come closer; the limits keep the back of the room out of sight */
let turn=null,turned18=0
$('stage').addEventListener('pointerdown',e=>{
 if(cam18.k!=='table'||document.body.classList.contains('explore')||e.button!==0||e.target.closest('button,.yard,.pick9'))return
 turn={x:e.clientX,y:e.clientY,yaw:cam18.yaw,el:cam18.el,moved:false}
})
document.addEventListener('pointermove',e=>{
 if(!turn)return
 const dx=e.clientX-turn.x,dy=e.clientY-turn.y
 if(Math.hypot(dx,dy)>6)turn.moved=true
 if(!turn.moved)return
 cam18.yaw=clamp18(turn.yaw-dx*.14,-28,28);cam18.el=clamp18(turn.el+dy*.12,-9,24)
})
const release18=()=>{if(turn?.moved)turned18=Date.now();turn=null}
document.addEventListener('pointerup',release18);document.addEventListener('pointercancel',release18)
$('stage').addEventListener('click',e=>{if(Date.now()-turned18<250)e.stopImmediatePropagation()},true)
window.addEventListener('click',e=>{if(e.target.closest?.('#stage')&&Date.now()-turned18<250)e.stopPropagation()},true)
$('stage').addEventListener('wheel',e=>{
 if(cam18.k!=='table'||document.body.classList.contains('explore'))return
 e.preventDefault();cam18.s=clamp18(cam18.s+e.deltaY*.0005,.84,1.14)
},{passive:false})

/* ---------- the hand: which card is up is decided by the resting places, not by the moving card ---------- */
let mouse18=null,up18=-1,drop18=0
function fan18(){
 const cards=[...document.querySelectorAll('.fan .trick')]
 const show=i=>{clearTimeout(drop18);drop18=0;up18=i;cards.forEach((c,j)=>c.classList.toggle('up',j===i))}
 if(!cards.length||!mouse18||$('modal').open||window.drag10||activeShow)return show(-1)
 const {x,y}=mouse18,box=cards.map(c=>c.getBoundingClientRect())
 const mid=box.map(r=>r.left+r.width/2),top=Math.min(...box.map(r=>r.top)),h=cards[0].offsetHeight,w=cards[0].offsetWidth
 const cur=up18<cards.length?up18:-1
 let want=-1,onLifted=false
 if(cur>=0){
  const bottom=box[cur].bottom-h*.12
  onLifted=Math.abs(x-mid[cur])<=w*.88&&y<=bottom&&y>=bottom-h*1.76
 }
 if(onLifted&&y<top+h*.62)want=cur
 else if(y>=top&&x>=box[0].left&&x<=box.at(-1).right){
  want=0
  while(want<mid.length-1&&x>(mid[want]+mid[want+1])/2)want++
  if(cur>=0&&Math.abs(want-cur)===1&&Math.abs(x-(mid[want]+mid[cur])/2)<12)want=cur
 }else if(onLifted)want=cur
 if(want>=0)return show(want)
 cards.forEach((c,j)=>c.classList.toggle('up',j===up18))
 if(up18>=0&&!drop18)drop18=setTimeout(()=>{drop18=0;up18=-1;document.querySelectorAll('.fan .trick.up').forEach(c=>c.classList.remove('up'))},140)
}
document.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;mouse18={x:e.clientX,y:e.clientY};fan18()})
document.documentElement.addEventListener('pointerleave',()=>{mouse18=null;fan18()})

/* ---------- the chronicle now lives in the rulebook ---------- */
function chron18(){
 const rounds=[{round,entries:turnLog},...log].filter(r=>r.entries.length)
 return rounds.length?'<ol class="chron18">'+rounds.map(r=>'<li><i>'+r.round+'</i><div><h4>Runde '+r.round+'</h4>'+r.entries.map(x=>'<p>'+x+'</p>').join('')+'</div></li>').join('')+'</ol>'
  :'<p class="note16">Hier erscheinen nach der ersten Aktion alle Züge und Zahlungen.</p>'
}
bar18()
function render(){
if(!all)return
window.signWait8={}
 moves7.filter(e=>e.g).forEach((e,j)=>window.signWait8[e.i]=(moves7.some(v=>v.n!=null)?3100:1250)+j*145)
window.setBoard?.(me.h,row21(),me.cash,round)
let choosing=selected!==null||mode!==null
$('game').innerHTML=`<header><div class="scores">${court18()}</div></header>
<div class="land">${row21().map((id,j)=>pick9(id,j)).join('')}<div class="bar" onclick="event10()"><div class="bells16">${many(8,i=>'<i class="'+(i+1<round||finished?'done':i+1===round?'now':'')+'">'+bellIcon16+'</i>')}</div><b>Runde ${round} von 8 · ${events[round-1][0]}</b><span>${events[round-1][1]}</span></div>
<div class="yard">${me.h.map((s,i)=>{
let a=active(i),v=a&&selected!==null?bid(me,i,selected):null
let label=s.block&&!s.g?'Holzwurm':s.g?people[s.g.id][0]:s.d===2?'Gesperrt':s.u?upgrades[i][0]:'Haus '+['I','II','III','IV'][i]
let sub=s.g?s.g.v+' Gold · '+s.t+' × 🔔':s.d===2?'2/2 · Putzen':s.d?'1/2 · Noch 1 Gast':'Frei · sauber'
if(s.u&&!s.g&&s.d===2)label=upgrades[i][0]+' · Zu';if(s.u&&!s.g&&s.d<2&&!s.block)label='✦ '+upgrades[i][0]
if(s.block&&!s.g)sub='Zu bis nach deinem Zug'
if(s.u&&s.g)sub=upgrades[i][0]+' · '+s.t+' 🔔 · '+s.g.v+' G'
if(s.g)sub=(s.protected15?'✦ ':'')+(round-s.g.arrival+Number(finished))+' vorbei · '+s.t+' übrig · '+s.g.v+' G'
if(v){label='Einlassen';sub=v.v+' Gold · '+(v.id===3?(round===7&&i===3&&s.u?'1':round===7||i===3&&s.u?'1–2':'1–3'):v.t)+' × 🔔'}
else if(a&&mode===7){label=upgrades[i][0];sub='Gratis ausbauen'}
else if(a)sub=deck[mode][0]
return btn(v?admit16(v,i):'<span>'+label+'<small>'+sub+'</small></span>','house('+i+')','hut '+(!a&&!s.g&&!s.u&&!s.d&&!s.block?'idle ':'')+(a?'ready':s.d===2||s.block?'locked':s.d?'warn':''),finished||choosing&&!a)
}).join('')}</div></div>
<div class="play">${turn18(choosing)}</div>${rivals24()}
<button class="ringer16 ${!finished&&myTurn()&&(!ap||!todo16().length)?'call':''}" ${!finished&&!myTurn()?'disabled':''} onclick="${finished?'result()':'ring()'}">${bellIcon16}<span>${finished?'Ergebnis':!myTurn()?'Warten':!lastOfRound()?'Zug beenden':round===8?'Letzte Glocke':'Glocke läuten'}</span></button>
<div class="table"><div class="hand"><div><h3>Deine Hand</h3><small>${!myTurn()?'Nicht dran':played?'Gespielt':'1 pro Zug'}</small></div><section class="fan n${hand.length}">${hand.map(playHand).join('')}</section></div>
<div class="ledger7">${stack7(0)}${stack7(1)}</div><div class="foot">${selected!==null?'„'+sayings[q[selected]][(round-1)%3]+'“':mode!==null?'„'+sayings[18+mode][0]+'“':'Gäste auf dem Tisch wählen　 ✦　 Rechtsklick zum Vergrößern'}</div></div>`
if(selected!==null||mode!==null&&mode!==3||moves7.length||finished)window.close9=false
syncLens()
 inkCards();display7();worms24();guide25();coins16();sync18();fan18();after19()
if(faces.every(x=>x.naturalWidth))window.boardCards?.(row21().map(id=>{const v=bid({h:[room()]},0,Math.max(0,q.indexOf(id)));return paint(id,v.id===id?v.v:people[id][2],id===3?'1–3':v.id===id?v.t:people[id][1])}))
}
let slide22=null
function closeBox(){
 const d=$('modal')
 if(!d.open||!d.classList.contains('drawer21')||matchMedia('(prefers-reduced-motion:reduce)').matches){d.close();return}
 if(slide22)return
 d.classList.add('leaving21')
 slide22=d.animate([{translate:'0 0'},{translate:'0 105%'}],{duration:340,easing:'cubic-bezier(.32,.72,0,1)',fill:'forwards'})
 slide22.onfinish=()=>{d.style.transition='none';d.classList.remove('leaving21','drawer21');d.close();stay22();requestAnimationFrame(()=>d.style.transition='')}
}
function stay22(){slide22?.cancel();slide22=null}
function popup(title,body){let d=$('modal');if(slide22){stay22();d.classList.remove('leaving21')}d.className='';d.innerHTML='<button class="close" aria-label="Schließen" onclick="closeBox()">×</button><h2>'+title+'</h2>'+body;if(!d.open)d.showModal();d.scrollTop=0}

function book(){rules(rulePages19.length-1)}
const guestRules16=['Im ausgebauten Rüsthaus bleibt er nur 1 Glocke.','Die Häuser direkt neben ihm müssen frei sein und bleiben.','Du ziehst sofort eine Aktionskarte.','Bleibt zufällig 1, 2 oder 3 Glocken.','3 Gold mehr, wenn sie ganz vorn in der Reihe stand.','Stiehlt dem reichsten Rivalen 2 Gold.','Sein Haus ist nach der Abreise gesperrt.','Putzt sein Haus, bevor er geht.','2 Gold mehr je Nachbarhaus mit Gast.','In jedem ausgebauten Haus bleibt er nur 1 Glocke.','Putzt bei ihrer Abreise beide Nachbarhäuser.','Alle Gäste, die schon in deinem Hof sind, zahlen 1 Gold mehr.','Nimmt beim Einzug jedem Rivalen bis zu 2 Gold ab.','Nachbargäste bleiben 1 Glocke kürzer (mindestens 1).','In Haus I oder IV zahlt sie 4 Gold mehr.','1 Gold mehr je freiem Haus der Rivalen.','2 Gold mehr je schmutzigem Haus in deinem Hof.','Macht keinen Schmutz. Im sauberen Haus 3 Gold mehr.']
const cardRules16=['Ein Gast bleibt 2 Glocken kürzer. Bei 0 zahlt er sofort.','Ein freies Haus eines Rivalen bleibt bis nach dessen nächstem Zug zu.','Alle deine Häuser werden sauber.','Hol einen beliebigen Gast aus deiner Reihe, ohne Aktion.','Deine 6 Gäste werden neu ausgelegt. Ein Zecher ist sicher dabei.','Verdoppelt die Auszahlung eines belegten Hauses.','Stiehl dem reichsten Rivalen bis zu 5 Gold.','Bau ein leeres Haus gratis und ohne Aktion aus.','Du bekommst 1 Aktion dazu.','Ein Gast von dir reist sofort ab und zahlt.','Öffne ein gesperrtes Haus und bau es gratis aus.','Du bekommst den halben Rückstand auf den Reichsten, höchstens 7 Gold.','Alle deine Gäste, die gerade da sind, zahlen 3 Gold mehr.','Zieh 2 Aktionskarten (höchstens 5 auf der Hand).','Ein belegtes Haus bleibt nach der Abreise sauber.','Zahl 3 Gold und du bekommst 2 Aktionen.','Der letzte Gast der Reihe rückt nach vorn.','Alle deine Gäste bleiben 1 Glocke kürzer (mindestens 1).','3 Gold für jedes deiner ausgebauten Häuser.','Alle Häuser aller Höfe werden sauber. Du bekommst je 2 Gold.']
const roundRules16=['Das Turnier beginnt. Alle Häuser sind sauber.','Ritter und Söldner, die jetzt einziehen, zahlen 3 Gold mehr.','Alle leeren Häuser werden gereinigt.','Zecher, die jetzt einziehen, zahlen doppelt.','Der erste Gast der Reihe bringt 3 Gold extra.','Der König zahlt 5 Gold mehr.','Neue Gäste bleiben 1 Glocke kürzer.','Nur Gäste mit 1 Glocke zahlen noch. Danach ist Schluss.']
let rung16=0
function result(){cheer14(false)}
/* ---------- preview 19: the courtyard window, the rulebook, the last-bell question ---------- */
const ROM19=['I','II','III','IV'],ease19='cubic-bezier(.23,1,.32,1)'
const coin19=n=>'<b>'+n+'<i class="coin"></i></b>'
const act19=n=>'<b class="pips19">'+'<i></i>'.repeat(n)+'</b>'
const redo19=ico16('M4 12a8 8 0 1 0 3-6M4 4v5h5')
const left19=ico16('M15 5l-7 7 7 7'),right19=ico16('M9 5l7 7-7 7')
/* wood and glow for the little huts, defined once for the whole page */
document.body.insertAdjacentHTML('beforeend','<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+
 '<linearGradient id="wood19" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#b9793b"/><stop offset=".5" stop-color="#8d5526"/><stop offset="1" stop-color="#633614"/></linearGradient>'+
 '<linearGradient id="door19" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#a5682f"/><stop offset="1" stop-color="#6e3d18"/></linearGradient>'+
 '<linearGradient id="gold19" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0b0"/><stop offset=".5" stop-color="#e2a83c"/><stop offset="1" stop-color="#8a4b1f"/></linearGradient>'+
 '<radialGradient id="lamp19"><stop stop-color="#ffd978" stop-opacity=".85"/><stop offset="1" stop-color="#ffb03a" stop-opacity="0"/></radialGradient></defs></svg>')

/* what a Holzwurm leaves at a door: nailed planks, holes and the culprit (box 100 x 130) */
function boards24(){
 const ink='stroke="#1c0d07" stroke-width="3"'
 const plank=(turn,wood)=>'<g transform="rotate('+turn+' 50 66)"><rect x="-6" y="57" width="112" height="19" rx="3" fill="'+wood+'" '+ink+'/><path d="M2 63h40M58 70h38" stroke="#5a3010" stroke-width="2" stroke-linecap="round"/>'+
  '<g fill="#d7dee6" stroke="#1c0d07" stroke-width="2"><circle cx="3" cy="66.5" r="3.6"/><circle cx="97" cy="66.5" r="3.6"/></g><g fill="#1c0d07"><ellipse cx="24" cy="66" rx="3.6" ry="2.8"/><ellipse cx="78" cy="65" rx="2.6" ry="3.2"/></g></g>'
 const ring=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#f4b73c" '+ink+'/><path d="M'+(x-r*.55)+' '+(y+r*.2)+'q'+r*.55+' '+r*.55+' '+r*1.1+' 0" fill="none" stroke="#c9801f" stroke-width="2.4" stroke-linecap="round"/>'
 return plank(34,'#9a5f2b')+plank(-34,'#b4763a')+
  '<g fill="#1c0d07"><circle cx="20" cy="22" r="5"/><circle cx="83" cy="108" r="6.5"/><circle cx="16" cy="104" r="3.5"/></g>'+
  '<ellipse cx="50" cy="104" rx="19" ry="9" fill="#1c0d07"/>'+
  '<g class="bob24">'+ring(50,96,12)+ring(44,80,13)+ring(48,63,13.5)+
  '<path d="M46 26q-6-14-14-14M66 26q4-14 13-15" fill="none" stroke="#1c0d07" stroke-width="3" stroke-linecap="round"/><g fill="#e0453c" stroke="#1c0d07" stroke-width="2"><circle cx="31" cy="12" r="4"/><circle cx="80" cy="11" r="4"/></g>'+
  '<circle cx="56" cy="43" r="20" fill="#f7c24a" '+ink+'/>'+
  '<g fill="#fff" stroke="#3a2414" stroke-width="3.2"><circle cx="47" cy="39" r="8.5"/><circle cx="67" cy="39" r="8.5"/></g><path d="M55.5 39h3" stroke="#3a2414" stroke-width="3"/><g fill="#1c0d07"><circle cx="49" cy="40" r="3.4"/><circle cx="65" cy="40" r="3.4"/></g>'+
  '<path d="M48 53q9 9 18-1z" fill="#7a2018" '+ink+' stroke-linejoin="round"/><path d="M53 53.6h4v4h-4zM58 53.4h4v4h-4z" fill="#fff"/></g>'+
  '<g fill="#d9a35c"><path d="M30 118l8-4 3 7zM62 120l9-6 2 8zM48 122l5-5 4 6z"/></g>'
}
/* a worm-eaten house of mine carries the planks on the table as well; they follow the camera */
let loop24=0
function worms24(){
 me.h.forEach((s,i)=>{
  let el=$('worm24-'+i)
  if(!s.block||s.g||finished){el?.remove();return}
  if(el)return
  el=document.createElement('div');el.id='worm24-'+i;el.className='worm24';el.dataset.i=i
  el.innerHTML='<svg viewBox="0 0 100 130" aria-hidden="true">'+boards24()+'</svg>'
  // the planks slam in once the warning about the card has passed
  if(activeShow)el.querySelector('svg').style.animationDelay='3.4s'
  document.body.append(el)
 })
 if(!loop24)place24()
}
function place24(){
 const list=document.querySelectorAll('.worm24')
 loop24=list.length?requestAnimationFrame(place24):0
 if(!window.locate8)return
 list.forEach(el=>{
  const[x,y,w]=window.locate8('house',+el.dataset.i)
  el.style.width=w*1.2+'px';el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'
 })
}

/* one outhouse, drawn in the state it is in */
function hut19(i,s){
 const roof=['#a8442e','#23776a','#33579a','#93332a'][i],dirty=s.g?0:s.d,shut=dirty===2,blocked=!s.g&&s.block
 const line='stroke="#1c0d07" stroke-width="3" stroke-linejoin="round"'
 const heart='M80 119C62 108 66 94 74 96Q79 97 80 102Q81 97 86 96C94 94 98 108 80 119Z'
 let o='<svg viewBox="0 -14 160 190" aria-hidden="true">'
 o+='<ellipse cx="80" cy="167" rx="68" ry="8" fill="#000" opacity=".45"/>'
 if(!shut&&!blocked)o+='<circle class="lamp19" cx="80" cy="112" r="66" fill="url(#lamp19)"/>'
 o+='<path d="M28 72L80 30L132 72V158H28Z" fill="url(#wood19)" '+line+'/>'
 o+='<path d="M42 62V156M56 50V84M104 50V84M118 62V156" stroke="#3c1f0b" stroke-width="2" opacity=".7"/>'
 o+='<path d="M28 72h9v86h-9zM123 72h9v86h-9z" fill="#5d3216" '+line+'/>'
 o+='<rect x="20" y="156" width="120" height="11" rx="3" fill="#4c2711" '+line+'/>'
 o+='<path d="M80 6L153 67L141 81L80 30L19 81L7 67Z" fill="'+roof+'" '+line+'/>'
 o+='<path d="M80 14L147 70M80 22L141 73M80 14L13 70M80 22L19 73" stroke="#00000055" stroke-width="2" fill="none"/>'
 o+='<path d="M96 19l-7 9M112 33l-7 9M128 46l-7 9M64 19l7 9M48 33l7 9M32 46l7 9" stroke="#00000055" stroke-width="2"/>'
 o+='<path d="M80 9L144 63" stroke="#ffffff40" stroke-width="2.5" fill="none"/>'
 if(s.u)o+='<path d="M11 67L80 9L149 67" stroke="url(#gold19)" stroke-width="5" fill="none" stroke-linejoin="round"/><path d="M80 6V-12" stroke="#3a1e0c" stroke-width="3"/><path class="flag19" d="M81 -12L104 -7L81 -1Z" fill="url(#gold19)" stroke="#1c0d07" stroke-width="2"/>'
 o+='<circle cx="80" cy="7" r="5.5" fill="url(#gold19)" stroke="#1c0d07" stroke-width="2.5"/>'
 o+='<rect x="64" y="45" width="32" height="19" rx="4" fill="#25130b" stroke="url(#gold19)" stroke-width="2"/><text x="80" y="59" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="13" fill="#ffdf8a">'+ROM19[i]+'</text>'
 if(s.g){
  o+='<rect x="51" y="78" width="58" height="78" rx="5" fill="#2a1207" '+line+'/><ellipse cx="80" cy="118" rx="27" ry="40" fill="url(#lamp19)"/>'
 }else{
  o+='<rect x="51" y="78" width="58" height="78" rx="5" fill="url(#door19)" '+line+'/><path d="M66 80V154M80 80V154M94 80V154" stroke="#45220b" stroke-width="2"/>'
  o+='<path d="M51 92h22v7H51zM51 136h22v7H51z" fill="#2b2226" stroke="#0e080a" stroke-width="1.5"/>'
  o+='<path d="'+heart+'" fill="'+(shut||blocked?'#2a140a':'#ffd66b')+'" stroke="#2a1006" stroke-width="3"/>'
  o+='<circle cx="100" cy="124" r="4.5" fill="url(#gold19)" stroke="#1c0d07" stroke-width="2"/>'
 }
 if(dirty){
  o+='<g fill="#7d8a1f" stroke="#2c3006" stroke-width="1.5"><path d="M36 138q9-8 13 1t-2 13q-6 4-10-2t-1-12zM112 96q8-4 11 3t-4 9q-9 1-7-12zM101 146q11-6 14 3t-9 7q-9-1-5-10z"/><path d="M41 151v10M118 108v12" stroke="#7d8a1f" stroke-width="3.5" stroke-linecap="round"/>'
  if(shut)o+='<path d="M34 92q12-9 16 2t-7 12q-13 0-9-14zM58 141q13-7 17 4t-10 9q-13-1-7-13zM96 82q10-7 13 2t-8 8q-9 0-5-10z"/>'
  o+='</g><g class="flies19">'+[[30,60],[132,104],[108,40]].slice(0,shut?3:2).map(([x,y],k)=>'<g style="--k:'+k+'"><ellipse cx="'+(x-3)+'" cy="'+(y-3)+'" rx="3.5" ry="2.2" fill="#eef6ffb0"/><ellipse cx="'+(x+3)+'" cy="'+(y-3)+'" rx="3.5" ry="2.2" fill="#eef6ffb0"/><circle cx="'+x+'" cy="'+y+'" r="2.6" fill="#140c0a"/></g>').join('')+'</g>'
 }
 if(shut)o+='<g '+line+'><path d="M45 96l8-9 62 52-8 9z" fill="#8d5526"/><path d="M107 87l8 9-62 52-8-9z" fill="#a5682f"/></g><path d="M72 114v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#cfd6de" stroke-width="4"/><rect x="67" y="113" width="26" height="21" rx="4" fill="url(#gold19)" '+line+'/><circle cx="80" cy="122" r="3.5" fill="#3a1e0c"/>'
 if(blocked)o+='<g transform="translate(51 78) scale(.58 .6)">'+boards24()+'</g>'
 return o+'</svg>'
}

/* one house with everything that can be done to it */
function house19(p,s,i,mine,n){
 const state=s.g?'busy':s.d===2?'shut':s.block?'shut':s.d?'dirty':'free'
 const bells=t=>t+(t===1?' Glocke':' Glocken')
 const status=s.g?'<b>'+people[s.g.id][0]+'</b> · noch '+bells(s.t)+' · '+s.g.v+' Gold':s.block?'Holzwurm: bleibt zu':s.d===2?'Gesperrt, erst putzen':s.d?'Benutzt, noch 1 Gast':'Frei und sauber'
 let out='<article class="house19 '+state+(s.u?' built':'')+'" style="--i:'+n+'">'+
  '<div class="art19">'+hut19(i,s)+(s.g?'<span class="peek19">'+faceNode(s.g.id,s.g.v)+'</span><span class="left19">'+s.t+bellIcon16+'</span>':'')+'</div>'+
  '<h3>Haus '+ROM19[i]+'</h3><p class="state19">'+status+'</p>'+
  '<div class="dirt19" role="img" aria-label="Schmutz '+s.d+' von 2" title="Schmutz '+s.d+' von 2">'+[0,1].map(k=>'<i class="'+(k<s.d?'on':'')+'"></i>').join('')+'</div>'+
  '<div class="perk19"><h4>'+upgrades[i][0]+(s.u?' <em>gebaut</em>':'')+'</h4><p>'+upgrades[i][1]+'</p></div>'
 if(mine){
  out+='<div class="do19">'
  if(s.d&&!s.g)out+=[[true,'Knecht holen',2,1],[2,'Selbst putzen',0,2]].map(([kind,label,gold,acts])=>{
   const why=finished?'Schluss':!myTurn()?'Nicht dein Zug':ap<acts?'Zu wenig Aktionen':me.cash<gold?'Zu wenig Gold':''
   return btn('<span>'+label+(why?'<small>'+why+'</small>':'')+'</span><i class="cost19">'+(gold?coin19(gold):'')+act19(acts)+'</i>','improve('+i+','+kind+')','do19b clean',!!why)
  }).join('')
  if(!s.u){
   const why=finished?'Schluss':!myTurn()?'Nicht dein Zug':s.g?'Erst wenn frei':!ap?'Keine Aktion mehr':me.cash<4?'Zu wenig Gold':''
   out+=btn('<span>Ausbauen'+(why?'<small>'+why+'</small>':'')+'</span><i class="cost19">'+coin19(4)+act19(1)+'</i>','improve('+i+',false)','do19b build',!!why)
  }
  out+='</div>'
 }
 return out+'</article>'
}
/* the courtyard is a drawer at the bottom edge: gold and actions on the left stay in sight */
let shown21=''
function drawer21(key,title,body,cls){
 const d=$('modal'),was=d.open&&d.classList.contains('drawer21')
 if(was&&shown21===key&&window.event?.target?.closest?.('.act18,.chip'))return closeBox()
 if(d.open&&!was)d.close()
 stay22();d.classList.remove('leaving21')
 if(!d.open)d.show()
 popup(title,body);shown21=key
 d.className='hof19 drawer21 '+cls+(was?' still21':'');inkCards();fan18()
}
function manage(which){
 const one=which!=null
 drawer21('me'+(one?which:''),one?'Haus '+ROM19[which]:'Dein Hof','<div class="yard19">'+me.h.map((s,i)=>one&&i!==which?'':house19(me,s,i,true,one?0:i)).join('')+'</div>',one?'one19':'')
}
function inspect(k){
 if(!k)return manage()
 const p=all[k]
 drawer21('p'+k,p.name+'s Hof','<div class="yard19">'+p.h.map((s,i)=>house19(p,s,i,false,i)).join('')+'</div>','')
}
const drawerOpen21=()=>$('modal').open&&$('modal').classList.contains('drawer21')
for(const type of ['pointerdown','click'])document.addEventListener(type,e=>{
 if(!drawerOpen21()||$('modal').contains(e.target)||e.target.closest?.('.court18,.act18,#bar18'))return
 e.stopPropagation();e.preventDefault()
 if(type==='click')closeBox()
},true)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawerOpen21()){e.stopImmediatePropagation();closeBox()}},true)

/* ---------- the question before the bell ---------- */
const warnIcon19=x=>ico16(x.includes('Aktionskarte')?'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 8l2 4-2 4-2-4z':x.includes('putzen')?'M14 4l-4 9M7 13h8l2 8H5zM9 17v4M13 17v4':x.includes('ausbauen')?'M13 5l6 6-3 3-6-6zM12 11l-8 8 1 2 2-1 8-8':'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0')
const duo19=(no,yes,fn)=>'<div class="duo19">'+btn(no,'closeBox()','ghost')+btn(yes,fn,'gold')+'</div>'
function ring(){
 if(!myTurn()||finished||activeShow||Date.now()-rung16<900)return
 if(mode!==null||selected!==null)cancel()
 const open=todo16()
 if(!open.length){rung16=Date.now();send({type:'bell'});return}
 popup('Noch nicht fertig?','<ul class="open19">'+open.map((x,n)=>'<li style="--i:'+n+'">'+warnIcon19(x)+'<span>'+x+'</span></li>').join('')+'</ul>'+
  (ap&&open.some(x=>!x.includes('Aktionskarte'))?'<p class="lost19">'+act19(ap)+(ap===1?'Deine letzte Aktion verfällt':'Deine '+ap+' Aktionen verfallen')+', wenn du jetzt '+(lastOfRound()?'läutest':'aufhörst')+'.</p>':'')+
  duo19('Weiterspielen',bellIcon16+'<span>'+(lastOfRound()?'Trotzdem läuten':'Trotzdem beenden')+'</span>','closeBox();rung16=Date.now();send({type:\'bell\'})'))
 $('modal').className='ask19'
}
/* ---------- the rulebook: ribbons on the left, pages on the right ---------- */
const bell19=n=>'<span class="bells19">'+many(n,()=>bellIcon16)+'</span>'
const card19=(n,text,label)=>'<button class="card19" onclick="zoom19('+n+',this)" aria-label="'+label+' groß ansehen">'+faceNode(n)+(text?'<span>'+text+'</span>':'')+'</button>'
const rulePages19=[
['So geht’s',ico16('M5 3h11l4 4v14H5zM9 9h7M9 13h7M9 17h4'),()=>
 '<div class="hero19">'+bell19(8)+'<p>Wer nach der <b>8. Glocke</b> das meiste Gold hat, gewinnt.</p><small>Ihr startet mit je '+coin19(5)+' und drei Aktionskarten. Gezählt wird, was in der Kasse liegt.</small></div><ol class="path19">'+
 [['<span class="fan19">'+faceNode(0)+faceNode(1)+'</span>','Gast aufnehmen',act19(1)+'1 Aktion','Der <b>vorderste Gast</b> deiner Reihe wartet schon. Jeder hat seine eigene. Zieh ihn in ein freies Haus, oder klick erst auf ihn und dann auf das Haus.'],
  ['<span class="fan19">'+faceNode(21)+faceNode(25)+'</span>','Trick ausspielen','kostenlos','<b>Eine Aktionskarte</b> pro Zug ist erlaubt. Braucht sie ein Haus, leuchten die passenden auf. Bis du eins wählst, kannst du noch zurück.'],
  ['<span class="huts19">'+hut19(1,{d:1})+hut19(3,{d:0,u:true})+'</span>','Hof pflegen','Putzen &amp; Bauen','Jeder Gast hinterlässt Spuren. Schick den Knecht oder greif selbst zum Besen. Wer Gold übrig hat, baut sein <b>Häuschen</b> aus.'],
  ['<span class="clang19">'+bellIcon16+'</span>','Glocke läuten','Zugende','Am Anfang würfelt jeder, der höchste Wurf beginnt. Dann geht es abwechselnd weiter. Nach dem letzten Zug schlägt die Turmuhr. Wessen Zeit um ist, der geht und <b>bezahlt</b> dich.']]
 .map(([art,h,cost,text],i)=>'<li style="--i:'+i+'"><div class="pic19">'+art+'</div><div class="say19"><header><i class="num19">'+(i+1)+'</i><h3>'+h+'</h3><em class="tag19">'+cost+'</em></header><p>'+text+'</p></div></li>').join('')+
 '</ol><p class="note16">Wer beim letzten Glockenschlag noch sitzt, zahlt nicht mehr. Bei Gleichstand teilt ihr euch den Sieg.</p>'],
['Häuser',ico16('M4 21V9l8-6 8 6v12M4 21h16M10 21v-6h4v6'),()=>
 '<h3>Schmutz</h3><p>Nach jeder Abreise wird ein Haus eine Stufe schmutziger.</p><div class="row19 three">'+
 [[0,'Sauber','Jeder darf rein.'],[1,'Benutzt','Reicht noch für einen Gast.'],[2,'Gesperrt','Erst putzen, dann vermieten.']].map(([d,h,t])=>'<figure>'+hut19(0,{d})+'<figcaption><b>'+h+'</b>'+t+'</figcaption></figure>').join('')+
 '</div><h3>Putzen</h3><p>Nur leere Häuser, auch schon bei Stufe 1.</p><div class="pay19"><div><b>Knecht holen</b><i class="cost19">'+coin19(2)+act19(1)+'</i></div><div><b>Selbst putzen</b><i class="cost19">'+act19(2)+'</i></div></div>'+
 '<h3>Ausbauen</h3><p>Nur leere Häuser. Der Ausbau bleibt bis zum Ende und entfernt keinen Schmutz.</p><div class="pay19"><div><b>Jeder Ausbau</b><i class="cost19">'+coin19(4)+act19(1)+'</i></div></div><div class="row19 four">'+
 [['Rüsthaus','Ritter bleiben nur 1 Glocke.'],['Brunnen','Nach jeder Abreise wieder sauber.'],['Prunksitz','Jeder Gast zahlt 3 Gold mehr.'],['Eilgang','Jeder Gast bleibt 1 Glocke kürzer.']].map(([h,t],i)=>'<figure>'+hut19(i,{d:0,u:true})+'<figcaption><b>'+h+'</b>'+t+'</figcaption></figure>').join('')+'</div>'],
['Gäste',ico16('M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0'),()=>
 '<p class="note16">18 Gäste, jeder liegt zweimal im Stapel. Oben stehen Gold und Glocken. Antippen vergrößert.</p><div class="cards19">'+people.map((p,i)=>card19(i,guestRules16[i],p[0])).join('')+'</div>'],
['Aktionen',ico16('M8 3h9a1 1 0 0 1 1 1v13M5 7h9a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z'),()=>
 '<p class="note16">20 Karten, jede einmal im Stapel. Du startest mit 3, höchstens 5 auf der Hand. Sie kosten keine Aktion.</p><div class="cards19">'+deck.map((a,i)=>card19(i+18,cardRules16[i],a[0])).join('')+'</div>'],
['Runden',ico16('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2'),()=>
 '<p class="note16">Jede Runde hat ihr Ereignis. Boni gelten für Gäste, die in dieser Runde einziehen.</p><ol class="line19">'+
 events.map((e,i)=>'<li class="'+(i+1===round?'now':i+1<round?'past':'')+'" style="--i:'+i+'"><i>'+(i+1)+'</i><div><h4>'+e[0]+(i+1===round?' <span>jetzt</span>':'')+'</h4><p>'+roundRules16[i]+'</p></div></li>').join('')+'</ol>'],
['Chronik',ico16('M7 3h12v15a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-2h11v2a3 3 0 0 0 3 3M7 3v13M10 8h6M10 12h6'),()=>chron18()]]
let page19=-1
function rules(tab=0){
 const d=$('modal')
 if(!(d.open&&d.classList.contains('book19'))){
  popup('Das Regelbuch','<div class="book19w"><nav class="rail19" role="tablist"><i class="ink19"></i>'+rulePages19.map(([name,icon],i)=>'<button role="tab" data-tab="'+i+'" onclick="rules('+i+')">'+icon+'<span>'+name+'</span></button>').join('')+'</nav><section class="page16 page19" tabindex="-1"></section></div>')
  d.className='book19';page19=-1
 }
 turnPage19(tab)
}
function turnPage19(tab){
 const d=$('modal'),page=d.querySelector('.page19'),dir=page19<0?0:Math.sign(tab-page19),ink=d.querySelector('.ink19')
 d.querySelector('.zoom19')?.remove();page19=tab
 d.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',String(+b.dataset.tab===tab)))
 page.innerHTML='<div class="leaf19">'+rulePages19[tab][2]()+'</div>';page.scrollTop=0;inkCards()
 if(dir&&!matchMedia('(prefers-reduced-motion:reduce)').matches)page.firstChild.animate([{opacity:0,transform:'translateY('+dir*16+'px)'},{opacity:1,transform:'none'}],{duration:240,easing:ease19})
 const b=d.querySelector('[data-tab="'+tab+'"]')
 ink.classList.toggle('live',!!dir)
 Object.assign(ink.style,{width:b.offsetWidth+'px',height:b.offsetHeight+'px',transform:'translate('+b.offsetLeft+'px,'+b.offsetTop+'px)'})
 b.scrollIntoView({block:'nearest',inline:'nearest'})
}
/* a card lifts out of the page; the next one slides in while the last one leaves */
const still21=()=>matchMedia('(prefers-reduced-motion:reduce)').matches
function turnable21(n){
 const b=document.createElement('button');b.type='button';b.className='flip21';b.setAttribute('aria-label','Karte wenden')
 b.innerHTML='<span class="front21">'+faceNode(n)+'</span><span class="back21"><canvas width="510" height="780"></canvas></span>'
 b.querySelector('.back21 canvas').getContext('2d').drawImage(reverse11(n<18?0:1),0,0)
 b.onclick=()=>b.classList.toggle('turned')
 return b
}
// a click outside the book puts the big card away too
document.addEventListener('click',e=>{if(e.target.id==='modal')e.target.querySelector('.zoom19')?.remove()})
function zoom19(n,from,dir){
 const d=$('modal'),guest=n<18,first=guest?0:18,count=guest?18:20,host=d.querySelector('.book19w')
 let z=host.querySelector('.zoom19')
 const fresh=!z
 if(fresh){
  z=document.createElement('div');z.className='zoom19'
  z.innerHTML='<button class="arrow19" data-go="-1" aria-label="Vorige Karte">'+left19+'</button><div class="stage21"></div><button class="arrow19" data-go="1" aria-label="Nächste Karte">'+right19+'</button><button class="shut21" aria-label="Zurück zum Buch">'+ico16('M6 6l12 12M18 6L6 18')+'</button>'
  z.onclick=e=>{const go=e.target.closest('[data-go]')
   if(go){const k=+z.dataset.n,a=+k<18?0:18,c=+k<18?18:20;zoom19(a+(k-a+ +go.dataset.go+c)%c,null,+go.dataset.go)}
   else if(e.target.closest('.shut21')||!e.target.closest('figure>*'))z.remove()}
  host.append(z)
 }
 z.dataset.n=n
 const stage=z.querySelector('.stage21'),fig=document.createElement('figure')
 fig.append(turnable21(n));fig.insertAdjacentHTML('beforeend','<figcaption>'+(guest?guestRules16[n]:cardRules16[n-18])+'</figcaption>')
 stage.querySelectorAll('figure.out21').forEach(x=>x.remove())
 const old=stage.querySelector('figure')
 stage.append(fig);inkCards()
 if(still21()){old?.remove();return}
 const ease={duration:340,easing:'cubic-bezier(.32,.72,0,1)'}
 if(old){
  old.classList.add('out21')
  old.animate([{transform:'none',opacity:1},{transform:'translateX('+(-dir*46)+'%) scale(.86)',opacity:0}],{...ease,fill:'forwards'}).onfinish=()=>old.remove()
  fig.animate([{transform:'translateX('+(dir*46)+'%) scale(.86)',opacity:0},{transform:'none',opacity:1}],ease)
 }else if(from){
  const card=fig.querySelector('.flip21'),to=card.getBoundingClientRect(),a=from.querySelector('canvas').getBoundingClientRect()
  card.animate([{transform:'translate('+(a.x+a.width/2-to.x-to.width/2)+'px,'+(a.y+a.height/2-to.y-to.height/2)+'px) scale('+a.width/to.width+')'},{transform:'none'}],{duration:420,easing:ease.easing})
  z.animate([{backgroundColor:'#10060900'},{}],{duration:300})
 }
}
document.addEventListener('keydown',e=>{
 const d=$('modal');if(!d.open||!d.classList.contains('book19')||!e.key.startsWith('Arrow'))return
 const zoom=d.querySelector('.zoom19'),step=e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1,side=e.key==='ArrowLeft'||e.key==='ArrowRight'
 e.preventDefault()
 if(zoom){if(side)zoom.querySelector('[data-go="'+step+'"]').click()}
 else if(side){const c=[...d.querySelectorAll('.card19')];if(c.length)c[step>0?0:c.length-1].click()}
 else rules((page19+step+rulePages19.length)%rulePages19.length)
})
const book19el=$('modal')
/* Escape closes a lifted card first; a click beside the window closes the window */
book19el.addEventListener('cancel',e=>{const z=book19el.querySelector('.zoom19');if(z){e.preventDefault();z.remove()}})
/* ---------- small moments ---------- */
function flash(s){
 document.querySelector('.pop')?.remove()
 const d=document.createElement('div');d.className='pop';d.setAttribute('role','status');d.textContent=s;document.body.append(d)
 setTimeout(()=>{d.classList.add('gone');setTimeout(()=>d.remove(),220)},2300)
}
let seenRound19=0
function after19(){
 if(seenRound19===round)return
 seenRound19=round
 document.querySelector('.bar')?.classList.add('new19')
}

document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').open&&!finished&&(mode!=null||selected!=null)){e.preventDefault();cancel()}})
function positionRoom(){const l=document.querySelector('.land');if(!l)return;let r=l.getBoundingClientRect();if(!document.body.classList.contains('explore'))$('stage').style.cssText='top:'+(r.y+scrollY)+'px;height:'+r.height+'px';else $('stage').style.cssText=''}
new ResizeObserver(positionRoom).observe($('game'))
window.addEventListener('resize',positionRoom);positionRoom()
