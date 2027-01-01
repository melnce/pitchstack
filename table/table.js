// Draws a game view and reports clicks. Knows no game rules: what is legal, and every prompt, comes in the view.
// View shape: see README.md beside this file.
const $=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.textContent=h;return e};
const SLOTS=['head','chest','arms','legs'],worn=s=>[...SLOTS,...['off-hand','quiver'].filter(n=>s.equipment[n])];
export const KEYWORDS={
 'Go again':'After this resolves you get your action point back, so you can take another action.',
 'Dominate':'The defender can block this with at most one card from hand.',
 'Intimidate':'The defender loses a random card from hand until the end of the turn, so it can’t block.',
 'Reprise':'A bonus if the defender blocked this attack with a card from hand.',
 'Battleworn':'After blocking, this equipment’s defence drops by 1 for the rest of the game.',
 'Blade Break':'After blocking once, this equipment is destroyed.',
 'Temper':'After blocking, this loses 1 defence, and is destroyed at 0.',
 'Combo':'A bonus if the named card was the attack just before it.',
 'Crush':'A bonus if this deals 4 or more damage to a hero.',
 'Boost':'You may banish the top card of your deck; if it is a Mechanologist card, this gets go again.',
 'Arcane Barrier':'Pay to prevent some arcane damage.',
 'Beat Chest':'You may discard a card with 6 or more power as an extra cost for a bonus.',
 'Crank':'As this comes in, you may remove a steam counter from it to gain 1 action point.',
 'Mark':'Some cards are stronger against a marked hero. The mark ends the next time that hero is hit.',
 'Ephemeral':'This leaves the game instead of going to the graveyard.',
 'Amp':'Your next arcane damage this turn is that much higher.',
 'Arcane damage':'Blocking doesn’t stop it. Only effects such as Arcane Barrier do.',
 'Guardwell':'After blocking, this loses all its defence.',
 'Piercing':'Gets that much extra power if equipment blocks it.',
 'Heave':'At the end of your turn you may pay this much to put it face up in your arsenal and create that many Seismic Surges.',
 'Suspense':'Comes in with 2 counters and loses one at the start of each of your turns. At 0 it is destroyed.',
 'Charge':'Put a card from your hand into your hero’s soul.',
 'Reload':'You may put a card from your hand face down into your empty arsenal.',
 'Opt':'Look at that many cards on top of your deck and put each on the top or bottom.',
 'Clash':'Both heroes reveal their top card. Higher power wins.',
 'Fusion':'Reveal a card of that kind from your hand for a bonus.',
 'Meld':'Play one half, or both halves together.',
 'Spellvoid':'Destroy this to prevent that much arcane damage.',
 'Overpower':'The defender can block this with at most one action card.'};
export class Table{
 constructor(root,{act,confirm,img,more}){this.more=more;
  this.act=act;this.confirm=confirm;this.img=img;this.els=new Map;this.sel=new Set;this.sound=true;
  this.st=root;root.id='stage';
  this.lands=['landM','landO'].map(c=>{const e=$('div','land '+c);root.append(e);return e});root.append($('div','ground'));
  this.fur=$('div');this.layer=$('div');root.append(this.fur,this.layer);
  const mk=(id,t='div')=>{const e=$(t);e.id=id;root.append(e);return e};
  this.clash=mk('clash');this.coach=mk('coach');this.coach.setAttribute('aria-live','polite');this.steps=mk('steps');this.bars=mk('bars');this.main=mk('main','button');this.turnEl=mk('turn');this.insp=mk('insp');this.insp.hidden=true;
  this.main.onclick=()=>{const v=this.v;if(!v)return;if(v.decision?.multi)this.confirm([...this.sel]);else if(v.primary)this.act(v.primary.id)};
  addEventListener('resize',()=>this.v&&this.render(this.v,true));
  addEventListener('pointerdown',e=>{if(!e.target.closest('.card,.hero'))this.hide()});
  addEventListener('keydown',e=>{if(e.code==='Space'&&!e.target.closest('button')&&!this.main.disabled){e.preventDefault();this.main.click()}});
 }
 geo(){const W=this.st.clientWidth,H=this.st.clientHeight,tall=W<H*1.15,u=tall?Math.min(W/400,H/740):Math.min(W/1280,H/720);this.st.style.setProperty('--u',u+'px');this.st.classList.toggle('tall',tall);return{W,H,u,tall}}
 // Where each zone sits. Your fighter stands on the left, theirs on the right; f() mirrors a position measured from the fighter's own edge.
 zones(){const{W,H,u,tall}=this.geo(),edge=tall?Math.max(0,(W-400*u)/2):Math.max(0,(W-1500*u)/2),z={W,H,u,tall,cx:W/2};
  for(const k of['M','O']){const f=x=>k=='M'?edge+x*u:W-edge-x*u,d=k=='M'?1:-1;
   z[k]=tall?{f,d,hero:[f(62),f(0),122*u,54*u,150*u],eq:(i,n)=>[f((n>4?20:24)+i*(n>4?40:45)),226*u],es:.27*u,weapon:[f(24),275*u],arsenal:[f(70),275*u],extra:[f(20),326*u],xs:.2*u,xstep:27*u,cs:.27*u,step:14*u,pitch:[f(132),(k=='M'?H-201*u:275*u)],ps:.2*u,
     piles:[f(100),251*u],pw:34*u,ph:29*u,pts:[f(4),H-190*u],bar:[f(0),8*u,184*u,34*u]}
    :{f,d,hero:[f(131),f(0),262*u,70*u,372*u],eq:(i,n)=>{const y=n>4?108+i*71:118+i*84;return[f(261-(y-70)*.137),y*u]},es:.43*u,weapon:[f(58),492*u],arsenal:[f(136),492*u],extra:[f(214),492*u],xs:.43*u,xstep:30*u,cs:.43*u,step:24*u,pitch:[f(292),(k=='M'?452:452)*u+(H-720*u)*.5],ps:.3*u,
     piles:[f(50),566*u+(H-720*u)*.5],pw:72*u,ph:44*u,pts:[f(18),H-88*u],bar:[f(20),14*u,536*u,46*u]}}
  if(!tall){const dy=(H-720*u)*.5;for(const k of['M','O']){const q=z[k],e=q.eq;q.hero[3]+=dy*.6;q.eq=(i,n)=>[e(i,n)[0],e(i,n)[1]+dy*.6];for(const n of['weapon','arsenal','extra'])q[n][1]+=dy}}
  const cy=tall?H-366*u:278*u+(H-720*u)*.42;
  Object.assign(z,tall?{cy,hand:{x:z.cx,y:H-84*u,s:.74*u,w:384*u},oh:{x:z.O.f(132),y:341*u,s:.17*u,w:76*u},att:[84*u,.68*u],dfd:[82*u,.6*u,30*u],past:[z.cx,cy-104*u,.2*u,40*u],chain:[edge,cy-15*u,400*u,30*u],coach:[z.cx,H-222*u,390*u],main:[z.M.f(318),H-190*u]}
   :{cy,hand:{x:z.cx-20*u,y:H-95*u,s:.8*u,w:590*u},oh:{x:z.O.f(132),y:H-52*u,s:.36*u,w:210*u},att:[152*u,.92*u],dfd:[146*u,.78*u,52*u],past:[z.cx,cy-142*u,.3*u,64*u],chain:[z.M.f(300),cy-30*u,z.O.f(300)-z.M.f(300),60*u],coach:[z.cx,H-196*u,620*u],main:[z.O.f(306),H-88*u]});
  return z}
 place(v){const z=this.zones(),P=new Map,put=(c,x,y,s,o={})=>P.set(c.id,{c,x,y,s,r:0,z:10,cls:'',...o});
  for(const[k,s]of[['M',v.me],['O',v.opp]]){const q=z[k];
   worn(s).forEach((n,i,l)=>{const c=s.equipment[n];if(c)put(c,...q.eq(i,l.length),q.es,{cls:'small eq'})});
   for(const[n,l]of[['weapon',s.weapons],['arsenal',s.arsenal],['extra',s.extra||[]]])l.forEach((c,i)=>put(c,q[n][0]+q.d*i*(n=='extra'?Math.min(q.xstep,90*z.u/Math.max(1,l.length-1)):q.step),q[n][1],n=='extra'?q.xs:q.cs,{cls:'small',z:12+i}));
   s.pitch.forEach((c,i)=>put(c,q.pitch[0]+q.d*i*(z.tall?11:20)*z.u,q.pitch[1],q.ps,{cls:'small pitched',z:20+i}))}
  const h=z.hand,n=v.me.hand.length,st=Math.min(150*h.s*1.03,(h.w-150*h.s)/Math.max(1,n-1));
  v.me.hand.forEach((c,i)=>{const t=i-(n-1)/2;put(c,h.x+t*st,h.y+t*t*z.u,h.s,{r:t*1.8,z:200+i,cls:'inhand'})});
  const o=z.oh,m=v.opp.hand.length;v.opp.hand.forEach((c,i)=>{const t=i-(m-1)/2;put(c,o.x+t*Math.min(150*o.s*.8,o.w/m),o.y+t*t*z.u,o.s,{r:t*4,z:5+i})});
  const L=v.chain,past=L.filter((k,i)=>!(i==L.length-1&&k.open!==false)),now=L.at(-1);
  past.forEach((k,i)=>put(k.attack,z.past[0]+(i-(past.length-1)/2)*Math.min(z.past[3],420*z.u/past.length),z.past[1],z.past[2],{cls:'small eq past',z:30+i,badge:k.result}));
  if(now&&now.open!==false){const d=now.attacker=='me'?-1:1;put(now.attack,z.cx+d*z.att[0],z.cy,z.att[1],{z:100,cls:'attacking'});now.defenders.forEach((c,j)=>put(c,z.cx-d*(z.dfd[0]+j*z.dfd[2]),z.cy+(j%2?9:0)*z.u,z.dfd[1],{z:90-j,cls:'guarding'}))}
  v.stack.forEach((c,i)=>{const busy=now&&now.open!==false;put(c,z.cx+(busy?0:(c.owner=='me'?-1:1)*40*z.u)+i*40*z.u,z.cy,z.att[1]*(busy?.85:1.05),{z:150+i})});
  this.z=z;this.P=P;return z}
 render(v,still){const old=this.v,z=(this.v=v,this.place(v));
  if(!still)this.sel=new Set(v.decision?.selected||[]);
  this.acts=new Map;this.free=[];for(const a of v.actions){if(a.card){if(!this.acts.has(a.card))this.acts.set(a.card,[]);this.acts.get(a.card).push(a)}else if(a.id!==v.primary?.id)this.free.push(a)}
  // some attacks limit which cards can block together, so ask again after every pick
  if(v.decision?.blocking&&this.sel.size){const ok=new Set(this.more([...this.sel]));let cut=0;for(const k of[...this.acts.keys()])if(!this.sel.has(k)&&!ok.has(k)){this.acts.delete(k);cut=1}v.decision.limit=cut?'This attack limits which cards can block together. Put a card back to choose another.':''}else if(v.decision)v.decision.limit='';
  this.furniture(v,z);
  const gone=new Map(this.els);
  for(const[id,p]of this.P){gone.delete(id);let e=this.els.get(id),fresh=!e;if(fresh){e=this.make(id);const mine=p.c.owner=='me';e.style.transform=mine?`translate(${z.M.piles[0]}px,${z.M.piles[1]}px) scale(${z.u*.3})`:`translate(${z.oh.x}px,${z.oh.y}px) scale(${z.oh.s})`;this.layer.append(e);e.offsetWidth}
   this.paint(e,p,fresh)}
  for(const[id,e]of gone){const mine=e.c.owner=='me';this.els.delete(id);const g=z[mine?'M':'O'];e.style.transform=`translate(${g.piles[0]+g.d*g.pw}px,${g.piles[1]}px) scale(${z.u*.2})`;e.style.opacity=0;e.style.pointerEvents='none';setTimeout(()=>e.remove(),420)}
  this.prompt(v,z);
  if(old&&!still)this.fx(old,v,z)}
 make(id){const e=$('div','card');e.tabIndex=-1;const f=$('div','face'),b=$('div','back');e.append(f,b);this.els.set(id,e);
  let pt='mouse',hold;let d=null,dragged=false;
  e.onpointerdown=x=>{pt=x.pointerType;dragged=false;if(pt!='mouse')hold=setTimeout(()=>{hold=0;d=null;this.show(e.c,e)},380);if(x.button==0&&this.acts.has(id)&&e.p.cls.includes('inhand'))d={x:x.clientX,y:x.clientY,p:x.pointerId}};
  // drag a hand card up onto the table to play or pick it
  e.onpointermove=x=>{if(!d)return;const dx=x.clientX-d.x,dy=x.clientY-d.y;if(!dragged&&Math.hypot(dx,dy)<12)return;if(!dragged){dragged=true;clearTimeout(hold);this.hide();e.setPointerCapture(d.p);e.classList.add('drag')}e.style.transform=`translate(${e.p.x+dx}px,${e.p.y+dy}px) scale(${e.p.s*1.08})`;e.style.zIndex=650};
  const drop=x=>{clearTimeout(hold);if(d&&dragged){e.classList.remove('drag');const far=x.type=='pointerup'&&x.clientY<d.y-90*this.z.u;e.hover=0;this.move(e);if(far&&this.acts.has(id))this.tap(id,e)}d=null};
  e.onpointerup=drop;e.onpointercancel=drop;
  e.onpointerenter=x=>{if(x.pointerType=='mouse'){this.show(e.c,e);if(e.p?.cls.includes('inhand')){e.hover=1;this.move(e)}}};
  e.onpointerleave=x=>{if(x.pointerType=='mouse'){this.hide();e.hover=0;this.move(e)}};
  e.onclick=()=>{if(dragged){dragged=false;return}if(pt!='mouse'&&hold===0){hold=null;return}if(!this.acts.has(id)){if(pt!='mouse')this.show(e.c,e);return}this.hide();this.tap(id,e)};
  e.onkeydown=x=>{if(x.key=='Enter')e.click()};return e}
 tap(id,e){const a=this.acts.get(id);
   if(this.v.decision?.multi){const max=this.v.decision.max??99;if(this.sel.has(id))this.sel.delete(id);else{if(this.sel.size>=max){if(max!=1)return;this.sel.clear()}this.sel.add(id)}this.play('tick');this.render(this.v,true)}
   else if(a.length==1)this.act(a[0].id);else this.menu(a,e)}
 move(e){const p=e.p;if(!p)return;const z=this.z,up=e.hover||this.sel.has(p.c.id)&&p.cls.includes('inhand');const s=e.hover?p.s*1.13:p.s;
  e.style.transform=`translate(${p.x}px,${up?Math.min(p.y-26*z.u,z.H-104.5*s-4):p.y}px) rotate(${up?0:p.r}deg) scale(${s})`;e.style.zIndex=e.hover?400:p.z}
 paint(e,p,fresh){const c=p.c,f=e.firstChild;e.c=c;e.p=p;
  const sig=JSON.stringify([c.name,c.pitch,c.cost,c.power,c.defense,c.basePower,c.baseDefense,c.baseCost]);
  if(e.sig!==sig){e.sig=sig;f.textContent='';if(c.name){const a=$('div','art');const u=this.img(c);if(u)a.style.backgroundImage=`url("${u}")`;f.append(a);
   const pl=$('div','plate'+(c.name.length>21?' long':''));pl.append($('span','',c.name),$('small','',c.typeShort||''));f.append(pl);
   if(c.pitch){const g=$('b','gem pip');for(let i=0;i<c.pitch;i++)g.append($('i'));f.append(g)}
   const gem=(k,n,b)=>{if(n!=null)f.append($('b','gem '+k+(b!=null&&n>b?' up':b!=null&&n<b?' dn':''),n))};
   gem('cost',c.cost,c.baseCost);gem('pow',c.power,c.basePower);gem('def',c.defense,c.baseDefense)}}
  const can=this.acts.has(c.id),sel=this.sel.has(c.id);
  e.className='card '+p.cls+(c.pitch?' p'+c.pitch:'')+(c.name?'':' down')+(can?' can':'')+(sel?' sel':'')+(c.tapped?' tap':'')+(!can&&p.cls.includes('inhand')&&this.v.actions.length?' dim':'')+(fresh&&p.cls.includes('attacking')?' slam':'');
  e.tabIndex=can?0:-1;e.setAttribute('role',can?'button':'img');e.setAttribute('aria-label',c.name||'Face-down card');
  e.querySelector('.badge')?.remove();const mode=this.v.decision?.mode,bt=p.badge||(sel?this.v.decision.selectLabel:can&&mode=='pitch'?'+'+c.pitch:'')||c.note;if(bt)e.append($('div','badge',bt));
  this.move(e)}
 furniture(v,z){const F=this.fur,u=z.u;F.textContent='';const at=(e,x,y,w,h)=>{e.style.left=x+'px';e.style.top=y+'px';if(w){e.style.width=w+'px';e.style.height=h+'px'}F.append(e);return e};
  this.st.dataset.mode=v.decision?.mode||'wait';
  const L=v.chain.at(-1),open=L&&L.open!==false;let df=open?L.defense||0:0;if(open&&v.decision?.blocking)for(const id of this.sel)df+=this.P.get(id)?.c.defense||0;const net=open?Math.max(0,L.power-df):0;
  const ch=at($('div','chain'+(open?' taut':'')),...z.chain);ch.style.backgroundSize=`auto ${z.chain[3]}px`;
  this.bars.textContent='';
  for(const[i,[k,s]]of[['M',v.me],['O',v.opp]].entries()){const q=z[k],me=k=='M',turn=v.turn==(me?'me':'opp');
   const land=`url("land-${s.hero.land}.svg")`;if(this.lands[i].dataset.l!==land){this.lands[i].dataset.l=land;this.lands[i].style.backgroundImage=land}
   // the fighter
   const[hx,,hw,hy,hh]=q.hero,he=at($('div','hero '+k+(turn?' active':'')),hx-hw/2,hy,hw,hh),pic=$('div','pic'),iu=this.img(s.hero);if(iu)pic.style.backgroundImage=`url("${iu}")`;he.append(pic);if(s.hero.tapped)he.classList.add('tapped');const fxl=$('div','fxl');for(const e of (v.effects||[]).filter(e=>e.owner==(me?'me':'opp')).slice(-4))fxl.append($('span','',e.label));if(s.hero.note)fxl.append($('span','',s.hero.note));if(s.marked)fxl.append($('span','marked','Marked'));if(s.hero.tapped)fxl.append($('span','','Tapped'));he.append(fxl);
   he.onpointerenter=e=>{if(e.pointerType=='mouse')this.show(s.hero,he)};he.onpointerleave=()=>this.hide();he.onclick=()=>this.show(s.hero,he);
   const ha=this.acts.get(s.hero.id);if(ha){he.classList.add('use');he.onclick=()=>ha.length==1?this.act(ha[0].id):this.menu(ha,he)}
   this['hero'+k]=he;
   // life: one cut of the bar for every point, and a warning on what the open attack would take
   const[bx,by,bw,bh]=q.bar,b=$('div','bar '+k+(turn?' active':'')+(s.life<=5?' low':'')),seg=$('div','seg'),top=Math.max(s.maxLife||20,s.life),hurt=open&&(L.attacker=='me')!==me?net:0;
   b.style.cssText=`left:${me?bx:bx-bw}px;top:${by}px;width:${bw}px;height:${bh}px`;for(let n=1;n<=top;n++)seg.append($('i',n>s.life?'gone':n>s.life-hurt?'risk':''));
   b.append($('b','',s.life),seg,$('span','',s.hero.name));b.setAttribute('aria-label',`${s.hero.name}: ${s.life} life`);this.bars.append(b);
   // what the fighter wears and holds
   const es=150*q.es,cw=150*q.cs,cH=209*q.cs;
   SLOTS.forEach((n,i)=>{if(!s.equipment[n]){const[x,y]=q.eq(i,worn(s).length);at($('div','slot ring',['Head','Chest','Arms','Legs'][i]),x-es/2,y-es/2,es,es)}});
   if(!s.weapons.length||s.weapons.every(c=>open&&c.id==L.attack.id))at($('div','slot','Weapon'),q.weapon[0]-cw/2,q.weapon[1]-cH/2,cw,cH);
   if(!s.arsenal.length)at($('div','slot','Arsenal'),q.arsenal[0]-cw/2,q.arsenal[1]-cH/2,cw,cH);
   const pt=$('div','pts '+k),chip=(c,n,t)=>{const a=$('span',c);a.append($('i','',n),document.createTextNode(t));pt.append(a)};
   if(turn)chip('ap',s.ap,z.tall?'act.':s.ap==1?'action point':'action points');if(s.resources||me&&v.decision?.mode=='pitch')chip('res',s.resources,z.tall?'res.':s.resources==1?'resource':'resources');
   F.append(pt);pt.style.top=(me?q.pts[1]:z.tall?q.hero[3]+6*u:q.pts[1]-40*u)+'px';pt.style[me?'left':'right']=(me?q.pts[0]:z.W-q.pts[0])+'px';
   const piles=[['Deck',s.deck,null],['Grave',s.grave.length,s.grave]];if(s.banished.length)piles.push(['Banished',s.banished.length,s.banished]);if(s.soul?.length)piles.push(['Soul',s.soul.length,s.soul]);
   piles.forEach(([n,c,l],i)=>{const b=$('button','pile');b.append($('b','',c),$('span','',z.tall&&n=='Banished'?'Ban.':n));if(l)b.onclick=()=>this.pile(`${me?'Your':'Their'} ${({Grave:'graveyard',Soul:'soul'})[n]||'banished cards'}`,l);else b.disabled=true;
    const x=z.tall?q.f(100+i*(piles.length>3?29:36)):q.piles[0]+q.d*i*(q.pw+5*u);at(b,x-q.pw/2,(z.tall?306*u:q.piles[1])-q.ph/2,q.pw,q.ph)});
  }
  const C=this.clash;C.textContent='';if(open){const mine=L.attacker=='me',n=[$('b','',L.power),$('b','d',df)];if(!mine)n.reverse();const r=$('div');r.append(...n);C.append(r,$('em',net?'':'safe',L.note||(net?`${net} damage to ${mine?'them':'you'}`:'Fully blocked')));C.style.left=z.cx+'px';C.style.top=z.cy+'px'}
  const S=this.steps;S.textContent='';S.hidden=!open||z.tall;if(open){S.style.left=z.cx+'px';S.style.top=(z.tall?z.cy:z.cy+104*u)+'px';for(const s of(v.steps||[]).filter(s=>s.fight))S.append($('span',s.on?'on':'',s.name))}
  const M=this.main;M.style.left=z.main[0]+'px';M.style.top=z.main[1]+'px';
  const mu=v.decision?.multi;M.disabled=mu?this.sel.size<(v.decision.min||0):!v.primary;M.firstChild?.remove();M.append($('span','',mu?(this.sel.size?v.decision.confirm||'Confirm':v.decision.none||'Confirm'):v.primary?.label||(v.over?'Game over':v.decision?'Choose a card':'Their move')))}
 prompt(v,z){const c=this.coach;c.textContent='';const d=v.decision;c.hidden=!d;if(!d)return;c.append($('strong','',d.prompt));if(d.limit||d.hint)c.append($('span','',d.limit||d.hint));
  if(this.free.length){const o=$('div','opts');for(const a of this.free){const b=$('button','',a.label);if(a.thumb){const i=$('img');i.src=a.thumb;i.alt='';b.prepend(i);b.className='th'}b.onclick=()=>this.act(a.id);o.append(b)}c.append(o)}
  c.style.left=z.coach[0]+'px';c.style.top=z.coach[1]+'px';c.style.maxWidth=z.coach[2]+'px';c.style.width='max-content'}
 menu(a,e){const c=this.coach;c.hidden=false;c.textContent='';c.append($('strong','',e.c?.name||'Choose'));const o=$('div','opts');for(const x of a){const b=$('button','',x.label);b.onclick=()=>this.act(x.id);o.append(b)}const b=$('button','','Back');b.onclick=()=>this.render(this.v,true);o.append(b);c.append(o)}
 show(c,e){const I=this.insp;if(!c?.name)return;I.textContent='';const u=this.img(c);if(u){const i=$('img');i.src=u;i.alt=c.name;I.append(i)}
  const box=$('div'),t=(c.text||'');if(!u)box.append($('p','',c.name+'. '+t));for(const k in KEYWORDS)if(new RegExp('\\b'+k+'d?\\b','i').test(t)){const p=$('p');p.append($('b','',k+': '),KEYWORDS[k]);box.append(p)}
  if(c.baseCost!=null&&c.cost!==c.baseCost)box.append($('p','',`Costs ${c.cost} now. Base cost ${c.baseCost}.`));if(c.basePower!=null&&c.power!==c.basePower)box.append($('p','',`Power ${c.power} now. Base power ${c.basePower}.`));if(c.baseDefense!=null&&c.defense!==c.baseDefense)box.append($('p','',`Defence ${c.defense} now. Base defence ${c.baseDefense}.`));if(box.firstChild)I.append(box);I.hidden=false;
  // stay at the side, clear of the card being read and of the middle of the board
  const r=e.getBoundingClientRect(),{W,H,tall}=this.z,w=I.offsetWidth,left=tall?r.left+r.width/2>W/2:r.left>w+20;I.style.left=(left?8:W-w-8)+'px';const y=()=>I.style.top=Math.max(6,Math.min(H-I.offsetHeight-6,tall?(r.top>H/2?r.top-I.offsetHeight-10:r.bottom+10):(H-I.offsetHeight)/2))+'px';y();const im=I.querySelector('img');if(im)im.onload=y}
 hide(){this.insp.hidden=true}
 sheet(title,fill){const s=$('div','sheet'),b=$('div','box');b.append($('h2','',title));fill(b,()=>s.remove());const g=$('button','go','Close');g.onclick=()=>s.remove();b.append(g);s.onclick=e=>{if(e.target==s)s.remove()};s.append(b);document.body.append(s);b.querySelector('button').focus({preventScroll:true});return s}
 pile(t,l){this.sheet(t,b=>{if(!l.length)b.append($('p','','Empty for now.'));const g=$('div','cards');for(const c of[...l].reverse()){const u=this.img(c);if(u){const i=$('img');i.src=u;i.alt=c.name;g.append(i)}else g.append($('p','',c.name||'Face-down card'))}b.append(g)})}
 float(t,x,y,c='',size=0){const f=$('div','float '+c,t);if(size)f.style.fontSize=size+'px';f.style.left=x+'px';f.style.top=y+'px';this.st.append(f);setTimeout(()=>f.remove(),1250)}
 banner(t){this.turnEl.textContent='';this.turnEl.append($('span','',t));setTimeout(()=>this.turnEl.textContent='',1300)}
 fx(a,b,z){for(const[k,s]of[['M','me'],['O','opp']]){const d=b[s].life-a[s].life,[hx,,hw,hy,hh]=z[k].hero,x=hx,y=hy+hh/2;if(!d)continue;
   this.float(d>0?'+'+d:d,x,y,d>0?'heal':'',d<0?Math.min(128,50-d*8):0);if(d>0){this.play('heal');continue}
   if(!this.still){const c=$('div','cut'+(d<=-5?' deep':''));c.style.cssText=`left:${hx-hw*.62}px;top:${hy+hh*.1}px;width:${hw*1.24}px;height:${hh*.8}px;--k:${k=='M'?-1:1}`;this.st.append(c);setTimeout(()=>c.remove(),520);
    this.st.classList.remove('shake','big');this.st.offsetWidth;this.st.classList.add('shake');this.st.classList.toggle('big',d<=-5);this['hero'+k].classList.add('hurt');
    const at=b.chain.length&&this.els.get(this.hitter);if(at){const p=at.p;at.style.transform=`translate(${p.x+(x-p.x)*.55}px,${p.y}px) scale(${p.s*1.12})`;setTimeout(()=>this.move(at),190)}}
   this.play('hit')}
  this.hitter=b.chain.at(-1)?.open!==false?b.chain.at(-1)?.attack.id:null;const n=b.chain.length,la=a.chain.at(-1),lb=b.chain.at(-1);
  if(n>a.chain.length)this.play('attack');else if(lb&&la&&lb.defenders.length>la.defenders.length)this.play('block');else if(b.stack.length>a.stack.length)this.play('card');
  else if(b.me.pitch.length+b.opp.pitch.length>a.me.pitch.length+a.opp.pitch.length)this.play('pitch');
  if(b.turnNo!==a.turnNo)this.banner(b.turn=='me'?'Your turn':'Opponent’s turn')}
 play(k){if(!this.sound)return;try{const A=this.ac??=new AudioContext;if(A.state=='suspended')A.resume();const t=A.currentTime,tone=(f,g,d,ty='sine',to,at=0)=>{const o=A.createOscillator(),v=A.createGain();o.type=ty;o.frequency.setValueAtTime(f,t+at);if(to)o.frequency.exponentialRampToValueAtTime(to,t+at+d);v.gain.setValueAtTime(g,t+at);v.gain.exponentialRampToValueAtTime(.001,t+at+d);o.connect(v).connect(A.destination);o.start(t+at);o.stop(t+at+d)};
   const noise=(g,d,f)=>{const b=A.createBuffer(1,A.sampleRate*d,A.sampleRate),c=b.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=(Math.random()*2-1)*(1-i/c.length)**2;const s=A.createBufferSource(),q=A.createBiquadFilter(),v=A.createGain();s.buffer=b;q.type='bandpass';q.frequency.value=f;v.gain.value=g;s.connect(q).connect(v).connect(A.destination);s.start()};
   ({tick:()=>tone(900,.05,.06,'triangle'),card:()=>noise(.35,.16,2200),pitch:()=>{tone(660,.06,.25);tone(990,.05,.3,'sine',0,.06)},attack:()=>{noise(.6,.22,1400);tone(180,.18,.22,'sawtooth',60)},block:()=>{tone(1250,.07,.25,'square',900);noise(.4,.12,3200)},hit:()=>{tone(140,.45,.35,'sine',38);noise(.7,.25,500)},heal:()=>{tone(520,.08,.3);tone(780,.08,.4,'sine',0,.12)}})[k]()}catch{}}
}
