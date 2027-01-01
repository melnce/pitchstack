// Connects the table to the rules engine: turns engine views into table views, paces the bot, and replays events as visible beats.
import * as E from '../engine/index.js';
import {Table,pic,warm} from './table.js';
const ME=0,OPP=1,$=s=>document.querySelector(s),wake=new Set,pace={k:1},wait=ms=>new Promise(r=>{ms*=pace.k;const f=()=>{clearTimeout(t);wake.delete(f);r()},t=setTimeout(f,ms);wake.add(f)});
// a click while things are moving jumps to the next beat
addEventListener('pointerdown',e=>{if(busy&&e.target.closest('#stage'))[...wake].forEach(f=>f())});
const KEY='fab-table-1',info=id=>E.CARDS[id]||{};
const heroes=Object.fromEntries(Object.entries(E.DECKS).map(([k,d])=>[k,{...info(d.hero||d.heroId),deckName:d.name||k,blurb:d.blurb||{rhinar:'Huge attacks, fuelled by throwing cards away at random.',dorinthea:'One sword that swings again and again and keeps getting sharper.',bravo:'Slow, crushing blows that wreck equipment and hands.',kayo:'Wild swings that get stronger the more he throws away.',azalea:'Arrows loaded into the arsenal and loosed one by one.',boltyn:'Charges his soul with light, then strikes again and again.',dash:'Gadgets and boosted attacks that burn her own deck as fuel.',fai:'Long chains of cheap, burning attacks.',blaze:'Spells that hit for damage no card can block.',briar:'Fast chains of attacks mixed with earth and lightning.'}[(d.hero||'').split('_')[0]]||''}]));
const img=c=>c&&c.cid?`cards/${c.cid}.webp`:'';
let s=null,undo=null,busy=false,log=[],run=0,decks=null,fast=false;
const table=new Table($('#stage'),{act,confirm:ids=>step({type:'set',iids:ids.map(Number)}),img,log:()=>log,card:id=>E.CARDS[id]&&hc(id),more:ids=>{let x=s;try{for(const i of ids)x=E.apply(x,'pick:'+i).state;return E.legal(x).actions.filter(a=>a.type=='pick').map(a=>String(a.iid))}catch{return[]}}});

// Each hero's homeland in Rathe, by class. Unknown classes fight in the Pits.
const land=id=>{const t=info(id).types||[],n=info(id).name||'';return t.includes('Mechanologist')?'metrix':t.includes('Draconic')||/^(Blaze|Kano|Fai|Dromai)/.test(n)?'volcor':/^(Bravo|Briar|Oldhim|Lexi)/.test(n)||t.includes('Guardian')?'aria':t.includes('Warrior')?'solana':t.includes('Brute')?'savage':'pits'};
// ---------- engine view -> table view
const kind=k=>['Attack Reaction','Defense Reaction','Instant','Weapon','Equipment','Mentor','Resource','Token'].find(t=>k.types?.includes(t))||(k.types?.includes('Attack')?'Attack':k.types?.includes('Action')?'Action':'');
function card(c,id){if(!c)return null;const o={id:String(id??c.iid),owner:(c.controller??c.owner)==ME?'me':'opp'};if(c.hidden||!c.id)return o;const k=info(c.id);
 const note=[];for(const[n,v]of Object.entries(c.counters||{}))if(v&&!['defense','power'].includes(n))note.push(`${v} ${n}`);
 return{...o,cid:c.id,name:k.name,text:k.text,typeShort:kind(k),pitch:k.pitch,cost:c.cost??k.cost,baseCost:k.cost,power:c.power,defense:c.defense,basePower:c.basePower,baseDefense:c.baseDefense,tapped:c.tapped||c.used,note:note.join(', ')}}
const hc=id=>({id:'x'+id,cid:id,...info(id),id_:id});
function side(p){return{maxLife:p.maxLife,marked:p.marked,hero:{...card(p.hero,p.heroIid),land:land(p.heroId),name:info(p.heroId).name||p.name,cid:p.heroId,text:info(p.heroId).text},life:Math.max(0,p.life),ap:p.actionPoints,resources:p.resources,deck:p.deckCount,
 hand:p.hand.map(c=>card(c)),arsenal:p.arsenal.map(c=>card(c)),pitch:p.pitch.map(c=>card(c)),grave:p.graveyard.map(c=>card(c)),banished:p.banished.map(c=>card(c)),soul:(p.soul||[]).map(c=>card(c)),
 equipment:Object.fromEntries(Object.entries(p.equipment).map(([k,c])=>[k,card(c)])),weapons:p.weapons.map(c=>card(c)),extra:p.arena.map(c=>card(c))}}
function look(st){const v=E.view(st,ME),inChain=new Set;
 const chain=v.chain.map((l,i)=>{const past=l.resolved||i<v.chain.length-1;if(!past)inChain.add(l.card.iid);
  return{attacker:l.attacker==ME?'me':'opp',attack:{...card(l.card,past&&info(l.card.id).weapon?'past'+i:l.card.iid),tapped:false,power:l.power},power:l.power,defense:l.defense,open:!past,goAgain:l.goAgain,
   defenders:l.defenders.map(c=>card(c)).filter(Boolean),hit:!!l.hit,result:past?(l.hit?`${l.damage??''} dmg`.trim():'Blocked'):''}});
 const stack=v.stack.filter(x=>!inChain.has(x.iid)||x.kind=='ability'||x.kind=='trigger').map(x=>{const k=info(x.cardId),own=x.player==ME?'me':'opp';
  return{id:x.kind=='card'||x.kind=='attack'?String(x.iid):'lid'+x.lid,owner:own,cid:x.cardId,name:k.name||x.label,text:k.text,typeShort:x.kind=='card'?kind(k):'',pitch:k.pitch,cost:k.cost,power:k.power,defense:k.defense,note:['ability','trigger'].includes(x.kind)?'Effect':''}});
 const q=v.incoming,qc=q&&!v.chain.some(l=>!l.resolved&&l.card.iid===q.iid)&&st.o?.[q.iid]?.c;if(qc){const k=info(qc);chain.push({attacker:q.attacker==ME?'me':'opp',attack:card({iid:q.iid,id:qc,controller:q.attacker,power:q.power??k.power,basePower:k.power,defense:k.defense,baseDefense:k.defense}),power:q.power??k.power??0,defense:0,open:true,defenders:[],note:'Attacking'})}
 // cards you may play from the banished zone this turn wait at the end of your hand
 const me=side(v.players[ME]);for(const c of v.players[ME].banished)if(!c.hidden&&st.o[c.iid].pl===st.turn)me.hand.push({...card(c),note:'From banished'});
 return{me,opp:side(v.players[OPP]),chain,stack,turn:v.turnPlayer==ME?'me':'opp',turnNo:v.turn,phase:v.phase,step:v.step,over:v.over,winner:v.winner,actions:[],decision:null,steps:steps(v),effects:(v.effects||[]).map(e=>({owner:e.player==ME?'me':'opp',label:e.label}))}}
function steps(v){const on=v.phase=='start'?'Start':v.phase=='end'?'End':{layer:'Attack',attack:'Attack',defend:'Block',reaction:'Reactions',damage:'Damage',resolution:'Damage'}[v.step]||'Play and attack';
 return['Attack','Block','Reactions','Damage'].map(name=>({name,on:name==on,fight:true}))}
function decide(t,d){const on=new Set,all=[t.me,t.opp];for(const p of all)for(const c of[...p.hand,...p.arsenal,...p.pitch,...p.weapons,...p.extra,...Object.values(p.equipment)])c&&on.add(c.id);
 for(const l of t.chain)if(l.open){on.add(l.attack.id);l.defenders.forEach(c=>on.add(c.id))}t.stack.forEach(c=>on.add(c.id));
 if(d.kind=='target')on.add(t.me.hero.id).add(t.opp.hero.id);
 const picks=d.actions.filter(a=>a.type=='pick'),end=d.actions.find(a=>a.type=='pass'||a.type=='done');
 const multi=picks.length>0&&!!end&&['defend','arsenal','choose'].includes(d.kind)&&picks.every(a=>a.iid!=null&&on.has(String(a.iid)));
 t.actions=d.actions.filter(a=>a!==end).map(a=>{const vis=a.iid!=null&&on.has(String(a.iid));const c=a.iid==null&&a.card!=null?cardOf(a.card)||s.o[a.card]?.c:a.iid!=null&&!vis&&String(a.iid)!=t.me.hero.id?cardOf(a.iid):null;return{id:a.id,label:a.label,card:vis?String(a.iid):null,thumb:c?`cards/${c}.webp`:null}});
 const D=t.decision={prompt:d.prompt,hint:'',multi,min:d.min||0,max:d.max??99,selected:(d.picked||[]).map(String)},L=t.chain.at(-1),foe=t.opp.hero.name.split(/[ ,]/)[0];
 if(!multi&&end)t.primary={id:end.id,label:end.type=='done'?(end.label||'Done'):end.label||'Pass'};
 const plays=t.actions.length;
 for(const a of d.actions)if(a.inst)for(const c of t.me.hand)if(c.id==String(a.iid)&&!c.note)c.note='As an instant';
 if(d.kind=='defend'){D.blocking=true;D.selectLabel='Block';D.confirm='Block';D.none='Don’t block';D.prompt=`${foe} attacks for ${L?.power??'?'}`;D.hint=plays?'Blocks come off the damage, but those cards are spent.':'You have nothing that can block this.'}
 else if(d.kind=='arsenal'&&/^Put a card/.test(d.prompt)){D.selectLabel='Store';D.confirm='Store it';D.none='Store nothing';D.prompt='Keep a card for later?';D.hint='It waits in your arsenal for a later turn, but can’t block or be pitched there.'}
 else if(d.kind=='pitch'){D.prompt=`Pay ${d.need}: pitch a card`;D.hint=`Each gives 1, 2 or 3 and goes under your deck. You have ${d.have||0}.`}
 else if(d.kind=='priority'){const react=t.step&&t.step!='resolution';
  if(react&&t.step=='reaction'){const at=L?.attacker=='me';D.prompt=at?'Strengthen your attack?':'Play a defence reaction?';D.hint=L?`The attack is at ${L.power} against ${L.defense} defence. Glowing cards can change that.`:''}
  else if(react||t.stack.length){D.prompt='Respond?';D.hint=plays?'Glowing cards can be used before this happens.':'Nothing to play here.'}
  else if(t.turn=='me'){D.prompt=t.me.ap?'Your turn':'No action points left';D.hint=!plays?'Nothing more to play. End your turn.':t.me.ap?'Play a glowing card or attack with your weapon. Cards you keep can block later.':'You can still use anything that glows, or end your turn.'}}
 else if(d.kind=='order'&&/pitched/.test(d.prompt)){D.prompt='Put your pitched cards under your deck';D.hint='The first one you click is the first you’ll draw again.'}
 else if(d.kind=='order'&&/your effects/.test(d.prompt)){D.prompt=d.picked?.length?'Which effect happens next?':'Which effect happens first?';D.hint='Several of your effects trigger together. Pick them in the order you want.'}
 else{D.selectLabel=d.kind=='arsenal'?'Store':'Chosen';if(multi){D.none='No thanks';D.confirm='Confirm'}}
 const q=/^([^?]+\?) (.+)$/.exec(D.prompt);if(q&&!D.hint){D.prompt=q[1];D.hint=q[2]}
 D.mode={defend:'block',pitch:'pitch',arsenal:'store',priority:'play'}[d.kind]||'pick';
 // cards promised to a charge or fusion stay in hand until the price is paid
 if(d.cancelable)for(const l of s.stack||[])for(const i of l.x?.res||[])for(const c of t.me.hand)if(c.id==String(i))c.note=/\bcharge/i.test(info(s.o[l.i].c).text)?'To charge':'To fuse';
 if(d.cancelable&&undo)t.actions.push({id:'cancel',label:'Take it back',card:null});
 return t}
const cardOf=iid=>{const v=E.view(s,ME);let r=null;const w=o=>{if(!o||typeof o!='object'||r)return;if(o.iid===iid&&o.id&&!o.hidden){r=o.id;return}Object.values(o).forEach(w)};w(v.players);if(!r&&E.legal(s).actions.some(a=>a.iid===iid))w(E.view(s,'all').players[ME]);if(!r){const a=E.legal(s).actions.find(a=>a.iid===iid);r=a?.cardId||null}return r};

// ---------- the bot
let worker=null,asks=0,level='smart';const waiting=new Map;
try{worker=new Worker(new URL('bot-worker.js',import.meta.url),{type:'module'});worker.onmessage=e=>{waiting.get(e.data.n)?.(e.data);waiting.delete(e.data.n)};worker.onerror=()=>{worker=null;for(const f of waiting.values())f({});waiting.clear()}}catch{worker=null}
async function think(){const st=s;let id=null;const hard=level=='smart'||/^boltyn/.test(decks?.[OPP]);if(hard&&worker){const n=++asks;const r=await new Promise(f=>{waiting.set(n,f);worker.postMessage({n,s:st,p:OPP,level:'smart',playouts:level=='smart'?24:5});setTimeout(()=>{if(waiting.delete(n)){worker=null;f({})}},5000)});id=r.id}
 return(id&&E.legal(st).actions.find(a=>a.id==id))||E.bot.choose(st,OPP,{level:hard?'smart':'basic',playouts:level=='smart'?12:5})}
// ---------- running the game
function act(id){if(id=='cancel'){s=undo;undo=null;show();return}step(id)}
async function step(a){if(busy||!s||s.over)return;const d=E.legal(s);if(d.player!=ME)return;
 const t=typeof a=='string'?d.actions.find(x=>x.id==a)?.type:a.type;if(t=='play'||t=='activate')undo=s;else if(t=='pass')undo=null;
 await go(a)}
function show(){const t=look(s);if(!s.over)decide(t,E.legal(s));table.render(t)}
async function go(a){const my=run;busy=true;
 try{for(;;){const before=look(s),r=E.apply(s,a);s=r.state;save();const ev=E.eventsFor?E.eventsFor(r.events,ME):r.events;note(ev);
   await beats(before,look(s),ev,my);if(my!=run)return;
   if(s.over){table.render(look(s));await wait(700);if(my==run)finish();return}
   const d=E.legal(s);if(d.player==ME){busy=false;show();return}
   table.render(look(s));await wait(fast?60:['pitch','defend'].includes(d.kind)?180:380);if(my!=run)return;
   a=await think();if(my!=run)return}}
 catch(e){console.error(e);busy=false;if(my==run)table.sheet('The game stopped',b=>{const p=document.createElement('p');p.textContent='The rules engine hit an error: '+e.message+'. Copy this to Claude, then start a new game.';b.append(p)})}
 finally{if(my==run)busy=false}}
// Show blocks, reactions and damage one after another, even when the engine resolves them in a single step.
async function beats(a,b,ev,my){const t=structuredClone(a);t.actions=[];t.decision=null;t.primary=null;
 const take=id=>{let c=null;for(const p of[t.me,t.opp]){for(const k of['hand','arsenal'])p[k]=p[k].filter(x=>x.id==id?(c=x,0):1);for(const e of[...Object.values(p.equipment),...p.weapons])if(e?.id==id)c=e}return c};
 const full=(iid,id,pl)=>{const old=take(String(iid));const k=info(id);return{...(old||{}),id:String(iid),owner:pl==ME?'me':'opp',cid:id,name:k.name,text:k.text,typeShort:kind(k),pitch:k.pitch,cost:k.cost,tapped:false,note:'',power:old?.power??k.power,defense:old?.defense??k.defense}};
 const P=i=>i==ME?t.me:t.opp;let n=0;
 const beat=async ms=>{if(my!=run)return;table.render(structuredClone(t));n++;await wait(fast?ms/4:ms)};
 for(const e of ev){if(my!=run)return;const L=t.chain.at(-1);
  if(e.e=='attack'){t.chain.forEach(l=>{if(l.open){l.open=false;if(info(l.attack.cid).weapon)l.attack.id='past'+t.chain.indexOf(l)}});const id=e.id,c=full(e.iid,id,e.player);t.stack=t.stack.filter(x=>x.id!=c.id);c.power=e.power??c.power;t.chain.push({attacker:e.player==ME?'me':'opp',attack:c,power:e.power??c.power??0,defense:0,defenders:[],open:true});await beat(430)}
  else if(e.e=='defend'&&L){(e.iids||[]).forEach((x,i)=>{const c=full(x,e.ids?.[i],e.player);L.defenders.push(c);L.defense+=c.defense||0});if(e.iids?.length)await beat(560)}
  else if(e.e=='defenseReaction'&&L){if(!L.defenders.some(c=>c.id==String(e.iid))){const c=full(e.iid,e.id,e.player);t.stack=t.stack.filter(x=>x.id!=c.id);L.defenders.push(c);L.defense+=c.defense||0;await beat(480)}}
  else if(e.e=='play'&&!/attack/i.test((info(e.id).types||[]).filter(x=>x=='Attack').join())){const c=full(e.iid,e.id,e.player);t.stack.push(c);await beat(460)}
  else if(e.e=='buff'&&L?.open&&String(e.iid)==L.attack.id&&e.power){L.power+=e.power;L.attack.power=L.power;await beat(220)}
  else if(e.e=='life'){P(e.player).life=e.life;await beat(420)}
  else if(e.e=='intimidate')table.float('Intimidated',...table.spot(e.player==ME?'M':'O'),'word')
  else if((e.e=='boost'||e.e=='mark')&&table.z)table.float(e.e=='boost'?'Boost':'Marked',...table.spot(e.player==ME?'M':'O'),'word')
  else if(e.e=='goAgain'&&table.z)table.float('Go again',table.z.att.x*table.z.u,(table.z.att.y-50)*table.z.u,'word');
 }}

// ---------- log
const who=p=>p==ME?'You':'They',nm=id=>info(id).name?`[[${id}|${info(id).name}]]`:'a card';
function note(ev){for(const e of ev){const w=who(e.player),t={turnStart:()=>`#Turn ${e.turn}: ${e.player==ME?'yours':'theirs'}`,play:()=>`${w} played ${nm(e.id)}${e.from=='arsenal'?' from arsenal':''}.`,activate:()=>`${w} used ${nm(e.id)}.`,pitch:()=>`${w} pitched ${nm(e.id)} for ${e.value}.`,
  defend:()=>e.ids?.length?`${w} blocked with ${e.ids.map(nm).join(', ')}.`:`${w} didn’t block.`,defenseReaction:()=>`${w} reacted with ${nm(e.id)}.`,damage:()=>`${w} took ${e.amount} damage.`,discard:()=>`${w} discarded ${nm(e.id)}${e.random?' at random':''}.`,
  fizzle:()=>`${nm(e.id)} failed: no more cards from hand may block this attack.`,
  intimidate:()=>`${w} lost a card from hand until end of turn (intimidate).`,destroy:()=>`${nm(e.id)} was destroyed.`,banish:()=>e.faceDown?'':`${w} banished ${nm(e.id)}.`,arsenal:()=>`${w} put a card in arsenal.`,boost:()=>`${w} boosted: ${nm(s.o?.[e.banished]?.c)} was banished${e.goAgain?', so the attack has go again':''}.`,mark:()=>`${e.player==ME?'You are':'They are'} marked.`,create:()=>`${w} created ${nm(e.id)}.`,soul:()=>`${w} put ${nm(e.id)} into the soul.`,prevent:()=>`${w} prevented ${e.amount} damage.`,tap:()=>`${nm(s.o?.[e.iid]?.c)} was tapped.`,look:()=>e.id?`You looked at ${nm(e.id)}.`:'',clash:()=>e.winner==null?'The clash was a tie.':`${who(e.winner)} won the clash.`,roll:()=>`${w} rolled ${e.value}.`,
  draw:()=>e.player==ME&&e.id?`You drew ${nm(e.id)}.`:'',trigger:()=>e.label?`${nm(e.id)}: ${e.label}`:''}[e.e]?.();if(t)log.push(t)}if(log.length>600)log=log.slice(-500)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(s.over?null:{s,log,decks,level}))}catch{}}
function load(){try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(!x?.s)return null;E.legal(x.s);E.view(x.s,ME);return x}catch{return null}}

// ---------- screens
function start(mine,theirs,saved){run++;busy=false;undo=null;table.els.forEach(e=>e.remove());table.els.clear();table.v=null;table.seen=null;table.look.textContent='';$('#title').hidden=true;$('#title').style.display='none';
 decks=saved?.decks||[mine,theirs];level=saved?.level||$('#level').value;log=saved?.log||[];
 if(saved)s=saved.s;else s=E.newGame({seed:Math.random()*2**31|0,decks});
 load2(decks);
 const d=E.legal(s);if(d.player==ME)show();else{table.render(look(s));const my=run;busy=true;wait(500).then(()=>my==run&&think()).then(a=>a&&my==run&&go(a))}
 if(!saved)table.banner(look(s).turn=='me'?'You go first':'Opponent goes first')}
// fetch every picture of both decks now, so no card shows up blank later
async function load2(ds){const ids=new Set;for(const k of ds){const D=E.DECKS[k];if(D)for(const id of[D.hero,...D.weapons,...D.equipment,...D.cards.map(c=>c[0])])ids.add(id)}const q=[...ids];await Promise.all([0,1,2,3,4,5].map(async()=>{for(let id;id=q.pop();)await warm(`cards/${id}.webp`)}))}
function finish(){save();const won=s.winner===ME,v=look(s);table.sheet(s.winner=='draw'?'A draw':won?'Victory':'Defeat',(b,close)=>{const p=document.createElement('p');p.textContent=`${v.me.hero.name} finished on ${v.me.life} life and ${v.opp.hero.name} on ${v.opp.life}, after ${v.turnNo} turns.`;const r=Object.assign(document.createElement('button'),{className:'go',textContent:'Play again'}),c=Object.assign(document.createElement('button'),{className:'go',textContent:'Choose heroes'});r.onclick=()=>{close();start(...decks)};c.onclick=()=>{close();title()};b.append(p,r,c)})}
try{table.still=!!localStorage.getItem(KEY+'-still');$('#stage').classList.toggle('still',table.still)}catch{}
let pick=null;
function deckInfo(k){const D=E.DECKS[k],all=D.cards.map(([id,n])=>[info(id),n]),mk=(t,c,x)=>Object.assign(document.createElement(t),{className:c,textContent:x??''}),costs=[0,1,2,3,4].map(i=>all.reduce((t,[c,n])=>t+(c.cost!=null&&(i==4?c.cost>=4:c.cost==i)?n:0),0)),top=Math.max(...costs,1);
 const cv=mk('div','curve');cv.title='How many cards at each cost';costs.forEach((n,i)=>{const b=mk('div','');const bar=mk('i','',n||'');bar.style.height=6+n/top*38+'px';b.append(bar,mk('span','',i==4?'4+':i));cv.append(b)});
 const pt=mk('div','pits');[1,2,3].forEach(p=>pt.append(mk('span','q'+p,all.reduce((t,[c,n])=>t+(c.pitch==p?n:0),0))));pt.title='Red, yellow and blue cards';
 const b=mk('button','more','See the deck');b.onclick=()=>table.sheet(D.name,x=>{const g=mk('div','cards');for(const id of[D.hero,...D.weapons,...D.equipment,...(D.arena||[]),...(D.graveyard||[]),...D.cards.flatMap(([id,n])=>Array(n).fill(id))])g.append(pic(`cards/${id}.webp`,innerWidth<600?104:160,info(id).name));x.append(g)});
 const r=mk('div','row');r.append(cv,pt);return[r,b]}
function title(){run++;busy=false;const T=$('#title');T.hidden=false;T.style.display='';const ids=Object.keys(heroes);pick??=[ids.find(i=>/dori/i.test(i))||ids[0],ids.find(i=>/rhinar/i.test(i))||ids[1]||ids[0]];
 ['#pm','#po'].forEach((q,i)=>{const el=$(q),h=heroes[pick[i]];el.querySelector('.big').replaceChildren(pic(`cards/${h.id}.webp`,Math.min(innerWidth<=820?Math.min(360,Math.max(170,innerHeight*.3)):430,innerWidth<=820?innerWidth*.64:innerHeight*.44)*.696,h.name));el.style.setProperty('--art',`url("mat-${land(h.id)}.webp")`);el.querySelector('h2').textContent=h.name;el.querySelector('p').textContent=(i?'The bot. ':'You. ')+(E.DECKS[pick[i]].format||'')+' deck. '+h.blurb;
  el.querySelector('.deck').replaceChildren(...deckInfo(pick[i]));const a=el.querySelector('.alts');a.textContent='';if(ids.length>1)for(const k of ids){const b=document.createElement('button');b.style.backgroundImage=`url("cards/${heroes[k].id}.webp")`;b.title=b.ariaLabel=`${heroes[k].name}, ${heroes[k].deckName}`;b.ariaPressed=pick[i]==k;b.onclick=()=>{pick[i]=k;title()};a.append(b)}});
 const sv=load();$('#resume').hidden=!sv;$('#resume').onclick=()=>start(0,0,sv)}
$('#start').onclick=()=>start(...pick);
// Fullscreen only where the browser lets this page have it
const FS=document.documentElement,canFS=document.fullscreenEnabled||document.webkitFullscreenEnabled,isFS=()=>document.fullscreenElement||document.webkitFullscreenElement;
const full=()=>{const p=isFS()?(document.exitFullscreen||document.webkitExitFullscreen).call(document):(FS.requestFullscreen||FS.webkitRequestFullscreen).call(FS,{navigationUI:'hide'});p?.catch?.(()=>{})};
for(const b of document.querySelectorAll('.fs')){b.hidden=!canFS;b.onclick=full}
for(const n of['fullscreenchange','webkitfullscreenchange'])document.addEventListener(n,()=>document.querySelectorAll('.fs:not(.ic)').forEach(b=>b.textContent=isFS()?'Exit fullscreen':'Fullscreen'));
addEventListener('keydown',e=>{if(e.key=='f'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&canFS)full()});
const help=()=>table.sheet('How a turn works',b=>b.append($('#help').content.cloneNode(true)));
$('#learn').onclick=$('#t-help').onclick=help;
$('#t-log').onclick=()=>table.sheet('What happened',b=>{const o=document.createElement('ol');for(const l of log)o.append(table.line(l));b.append(o);setTimeout(()=>b.scrollTop=b.scrollHeight)});
$('#t-menu').onclick=()=>table.sheet('Menu',(b,close)=>{const add=(t,f)=>{const x=Object.assign(document.createElement('button'),{className:'go',textContent:t()});x.onclick=()=>{f();x.textContent=t()};b.append(x)};
 add(()=>table.sound?'Turn sound off':'Turn sound on',()=>table.sound=!table.sound);add(()=>fast?'Use normal speed':'Speed up the bot',()=>fast=!fast);add(()=>table.still?'Turn animations on':'Turn animations off',()=>{table.still=!table.still;$('#stage').classList.toggle('still',table.still);try{localStorage.setItem(KEY+'-still',table.still?1:'')}catch{}});add(()=>'Restart this duel',()=>{close();start(...decks)});add(()=>'Leave to hero select',()=>{close();title()})});
window.fab={pace,get s(){return s},start,step,act,table,E,look,decide,setFast:x=>fast=x};
title();
