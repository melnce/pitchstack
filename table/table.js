// Draws a game view and reports clicks. Knows no game rules: what is legal, and every prompt, comes in the view.
// View shape: see README.md beside this file.
const $=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.textContent=h;return e};
const SLOTS=['head','chest','arms','legs'],SIDE=['off-hand','quiver'],AR=.696;
// ---------- sharp card pictures
// The browser's own shrinking blurs small text, so each picture is resampled once to the exact number of screen pixels it covers.
const DPR=()=>window.devicePixelRatio||1,snap=v=>Math.round(v*DPR())/DPR(),files=new Map,bits=new Map;
const load=u=>{let p=files.get(u);if(!p){p=fetch(u).then(r=>r.ok?r.blob():Promise.reject(r.status)).catch(e=>{files.delete(u);throw e});files.set(u,p)}return p};
const shrink=async(u,w,h)=>{const b=await load(u);try{return await createImageBitmap(b,{resizeWidth:w,resizeHeight:h,resizeQuality:'high'})}catch{return createImageBitmap(b)}};
const bitmap=(u,w,h)=>{const k=u+'|'+w+'|'+h;let p=bits.get(k);if(p)bits.delete(k);else{p=shrink(u,w,h);p.catch(()=>bits.delete(k));if(bits.size>500)bits.delete(bits.keys().next().value)}bits.set(k,p);return p};
// Draw picture u on canvas c, which is w by h CSS pixels. Until the new size is ready the old drawing stays, stretched.
export function draw(c,u,w,h=w/AR){const W=Math.max(1,Math.round(w*DPR())),H=Math.max(1,Math.round(h*DPR())),k=u+'|'+W+'|'+H;if(c.want===k)return;if(c.u!==u){c.width=c.height=0;c.u=u}c.want=k;
 bitmap(u,W,H).then(b=>{if(c.want!==k)return;c.width=W;c.height=H;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(b,0,0,W,H)}).catch(()=>{if(c.want===k)c.want=null})}
export const pic=(u,w,alt='')=>{const c=document.createElement('canvas');c.className='pic';w=snap(w);c.style.width=w+'px';c.style.height=snap(w/AR)+'px';c.setAttribute('role','img');c.setAttribute('aria-label',alt);draw(c,u,w,snap(w/AR));return c};
export const warm=u=>load(u).catch(()=>{});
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
// Card rules text uses {p} power, {d} defence, {r} resource, {h} life. Draw them as the small coloured marks printed on the cards.
const MARK={p:['mp','power'],d:['md','defence'],r:['mr','resource'],h:['mh','life'],i:['mh','intellect'],t:['mt','tap'],u:['mt','untap']};
export const rules=(box,t)=>{for(const line of(t||'').split('\n')){const p=$('p');line.split(/(\{[a-z]\}|\*\*[^*]+\*\*)/i).forEach(x=>{const m=/^\{(.)\}$/.exec(x);if(m){const k=MARK[m[1].toLowerCase()];if(k){const i=$('i','mk '+k[0]);i.setAttribute('role','img');i.ariaLabel=k[1];if(k[0]=='mt'){i.className='';i.textContent=k[1]}p.append(i)}}else if(x.startsWith('**'))p.append($('b','',x.slice(2,-2)));else p.append(x)});box.append(p)}};
export class Table{
 constructor(root,{act,confirm,img,more,log,card}){Object.assign(this,{act,confirm,img,more,log,card});
  this.els=new Map;this.sel=new Set;this.sound=true;this.st=root;root.id='stage';
  const mk=(id,t='div')=>{const e=$(t);e.id=id;root.append(e);return e};
  this.mats={O:mk('matO'),M:mk('matM')};this.band=mk('band');this.fur=mk('fur');this.layer=mk('layer');this.over=mk('over');
  this.clash=mk('clash');this.coach=mk('coach');this.coach.setAttribute('aria-live','polite');this.main=mk('main','button');this.turnEl=mk('turn');this.rail=mk('rail');this.insp=mk('insp');this.insp.hidden=true;
  this.look=$('div','look');this.logEl=$('ol','log');this.logEl.setAttribute('aria-label','What happened');this.rail.append(this.look,this.logEl);root.append(document.querySelector('.tools'));
  this.main.onclick=()=>{const v=this.v;if(!v)return;if(v.decision?.multi)this.confirm([...this.sel]);else if(v.primary)this.act(v.primary.id)};
  addEventListener('resize',()=>this.v&&this.render(this.v,true));
  addEventListener('pointerdown',e=>{if(!e.target.closest('.card'))this.hide()});
  addEventListener('keydown',e=>{if(document.querySelector('.sheet')||!this.v||e.ctrlKey||e.metaKey||e.altKey)return;if(e.code==='Space'&&!e.target.closest('button,select')&&!this.main.disabled){e.preventDefault();this.main.click()}
   else if(/^[1-9]$/.test(e.key)){const c=this.v.me.hand[e.key-1];if(c&&this.acts?.has(c.id))this.tap(c.id,this.els.get(c.id))}else if(e.key=='Escape'){const u=this.free?.find(a=>a.id=='cancel');if(u)this.act('cancel')}});
 }
 // The whole layout, in units of u. Wide: two mats with the chain between, and a card reader on the right if there is room. Tall: the same, stacked tighter.
 zones(){const W=this.st.clientWidth,H=this.st.clientHeight,tall=W<H*1.08,rail=!tall&&W/H>1.55;
  let u=tall?Math.min(W/400,H/740):Math.min(W/(rail?1278:1040),H/720);const R=rail?Math.min(W-1040*u,Math.max(238*u,W*.2)):0;
  const T=(W-R)/u,h=H/u,c=T/2,z={W,H,u,tall,rail,R,T,h,c};this.st.style.setProperty('--u',u+'px');this.st.classList.toggle('tall',tall);this.st.classList.toggle('railed',rail);
  const block=(x0,y0,ch,g)=>{const w=ch*AR;return i=>({x:x0+w/2+(i%2)*(w+g),y:y0+ch/2+(i>>1)*(ch+g),h:ch})},B=(ch,g)=>2*ch*AR+g;
  if(!tall){const s=h-720,O=172+s*.22,M=290+s*.4,bandH=h-O-M;
   Object.assign(z,{O:{y:0,h:O},M:{y:h-M,h:M},band:{y:O,h:bandH}});
   {const ch=(O-20)/2,g=6,b=B(ch,g),y=40+(O-46)/2,k=O-50;z.O.p={eq:block(8,7,ch,g),pile:block(T-b-8,7,ch,g),weapon:[c-64,y,k],hero:[c+38,y,k],info:[c+38+k*AR/2+8,y-k/2,86,k],side:[c+232,y,k],arsenal:[T-b-24-k*AR/2,y,k],perm:[b+22,c-64-k*AR/2-14,y,k],hand:{x:c,y:-6,h:84,w:360,peek:1}}}
   {const ch=(M-22)/2,g=6,b=B(ch,g),k=M*.375,y=z.M.y+8+k/2,hh=M-k-24,Y=z.M.y;z.M.p={eq:block(8,Y+8,ch,g),pile:block(T-b-8,Y+8,ch,g),weapon:[c-54,y,k],hero:[c+44,y,k],info:[c+44+k*AR/2+8,y-k/2,86,k],side:[c+232,y,k],arsenal:[b+30+hh*.46*AR,Y+M-10-hh*.46,hh*.9],perm:[b+22,c-54-k*AR/2-14,y,k],hand:{x:(b+30+hh*.95*AR+T-b-16)/2+6,y:Y+M-6-hh/2,h:hh,w:T-2*b-50-hh*.95*AR}}}
   const P=34,ah=Math.min(bandH-P-16,290),y=O+7+ah/2+(bandH-P-14-ah)/2,aw=ah*AR;z.att={x:c-aw-20,y,h:ah};z.clash={x:c+22,y};z.dfd={x:c+68+aw*.45,y,h:ah*.88,to:T-188};z.past={x:16,y:y+4,h:Math.min(ah*.56,120),to:c-aw*1.5-34};z.prompt={x:c,y:h-M-P/2-3,w:T-40};z.main={x:T-92,y:y+14,w:164,h:70};z.tools={x:T-92,y:O+22}}
  else{const s=h-740,O=150+s*.2,M=318+s*.42,P=54,bandH=h-O-M;Object.assign(z,{O:{y:0,h:O},M:{y:h-M,h:M},band:{y:O,h:bandH}});
   const side=(Y,mh,back)=>{const ch=(mh-16)/2,g=4,b=B(ch,g),top=Y+(back||6),ih=mh-(back||0)-10,k=Math.min(ih*.58,(T-2*b-30)/4.1/AR),q=ih-k-6,y=top+k/2,w=k*AR+4,x0=c-1.5*w-4;return{eq:block(5,Y+5,ch,g),pile:block(T-b-5,Y+5,ch,g),weapon:[x0,y,k],hero:[x0+w,y,k],info:[x0+w*1.5+1,top,w+6,k],arsenal:[x0+3*w+8,y,k],side:[c+(T/2-b-12)-q*AR/2,top+k+6+q/2,q],perm:[b+10,T-b-16-q*AR,top+k+6+q/2,q]}};
   z.O.p={...side(0,O,22),hand:{x:c,y:-6,h:54,w:150,peek:1}};const mh=M*.46;z.M.p={...side(h-M,mh),hand:{x:c,y:h-(M-mh)/2-2,h:M-mh-10,w:T-14}};
   const ah=bandH-P-52,y=O+46+ah/2,aw=ah*AR;z.att={x:c-aw*.5-56,y,h:ah};z.clash={x:c,y};z.dfd={x:c+56+aw*.43,y,h:ah*.86,to:T-6};z.past={x:8,y:O+24,h:40,to:T-130};z.prompt={x:(T-142)/2+4,y:h-M-P/2-2,w:T-154};z.main={x:T-74,y:h-M-P/2-2,w:136,h:46};z.tools={x:T-62,y:O+22}}
  return z}
 place(v){const z=this.zones(),P=new Map,put=(c,x,y,h,o={})=>P.set(c.id,{c,x:x*z.u,y:y*z.u,w:snap(h*AR*z.u),r:0,z:10,cls:'',...o});
  const fan=(l,x0,x1,y,h,o)=>{const w=h*AR,st=l.length>1?Math.min(w+5,(x1-x0-w)/(l.length-1)):0;l.forEach((c,i)=>put(c,x0+w/2+i*st,y,h,{z:12+i,...o}))};
  for(const[k,s]of[['O',v.opp],['M',v.me]]){const q=z[k].p,me=k=='M';
   [['grave',0,'Graveyard'],['banished',1,'Banished']].forEach(([n,i])=>{const p=q.pile(i);s[n].slice(-2).forEach((c,j)=>put(c,p.x,p.y,p.h,{z:3+j,pile:[n,k],cls:'piled'}))});
   SLOTS.forEach((n,i)=>{const p=q.eq(i);if(s.equipment[n])put(s.equipment[n],p.x,p.y,p.h)});
   SIDE.filter(n=>s.equipment[n]).forEach((n,i)=>put(s.equipment[n],q.side[0]+i*18,q.side[1],q.side[2],{z:10+i}));
   s.weapons.forEach((c,i)=>put(c,q.weapon[0]-i*30,q.weapon[1],q.weapon[2],{z:14-i}));
   put(s.hero,...q.hero,{z:20,cls:'hero'});
   fan(s.arena||s.extra||[],q.perm[0],q.perm[1],q.perm[2],q.perm[3]);
   s.arsenal.forEach((c,i)=>put(c,q.arsenal[0]+i*14,q.arsenal[1],q.arsenal[2],{z:12+i}));
   const p=q.pile(2),n=s.pitch.length,dy=.26*p.h/Math.max(1,n-1);s.pitch.forEach((c,i)=>put(c,p.x,p.y+(i-(n-1)/2)*dy*(n>1?1:0),p.h*(n>1?.74:.96),{z:20+i,cls:'pitched'}))}
  const H=z.M.p.hand,n=v.me.hand.length,w=H.h*AR,st=Math.min(w+7,(H.w-w)/Math.max(1,n-1));v.me.hand.forEach((c,i)=>put(c,H.x+(i-(n-1)/2)*st,H.y,H.h,{z:200+i,cls:'inhand',key:i+1}));
  const o=z.O.p.hand,m=v.opp.hand.length,ow=o.h*AR;v.opp.hand.forEach((c,i)=>{const t=i-(m-1)/2;put(c,o.x+t*Math.min(ow+4,(o.w-ow)/Math.max(1,m-1)),o.y-Math.abs(t)*1.5,o.h,{r:180-t*2,z:5+i})});
  // the combat chain: closed links wait on the left with the cards that blocked them tucked under, the open link stands in the middle
  const L=v.chain,now=L.at(-1)?.open!==false?L.at(-1):null,past=L.filter(k=>k!==now),pw=z.past.h*AR,ps=Math.min(pw*1.42,(z.past.to-z.past.x-pw)/Math.max(1,past.length-1));
  past.forEach((k,i)=>{const x=z.past.x+pw/2+i*ps;k.defenders.forEach((c,j)=>P.has(c.id)&&!z.tall||put(c,x+pw*.2*(j+1),z.past.y-5*(j+1),z.past.h*.92,{z:29+i*6-j,cls:'past'}));put(k.attack,x,z.past.y+3,z.past.h,{cls:'past',z:30+i*6,badge:z.tall?(k.hit?'−'+parseInt(k.result||0):'0'):k.result,hit:k.hit})});z.links=past.map((k,i)=>z.past.x+pw/2+i*ps);
  if(now){const d=now.defenders,w=z.dfd.h*AR,st=Math.min(w*.62,(z.dfd.to-z.dfd.x-w/2)/Math.max(1,d.length-1));put(now.attack,z.att.x,z.att.y,z.att.h,{z:100,cls:'attacking'});d.forEach((c,j)=>put(c,z.dfd.x+j*st,z.dfd.y+(j%2?5:0),z.dfd.h,{z:90-j,cls:'guarding'}))}
  const S=v.stack.length,wide=v.decision?.mode=='pick'?z.att.h*AR+8:0,sg=now?Math.min(wide||26,(z.dfd.to-z.dfd.x-z.att.h*AR/2)/Math.max(1,S-1)):wide?Math.min(wide,(z.T-20-z.att.h*AR-(z.tall?0:190))/Math.max(1,S-1)):44; // spread the waiting cards when one of them may have to be chosen
  v.stack.forEach((c,i)=>put(c,now?z.dfd.x+i*sg:z.c-(z.tall?0:60)+(i-(S-1)/2)*sg,z.att.y-(now?4:0),z.att.h*(now?.94:1),{z:150+i,cls:'stacked'}));
  this.z=z;this.P=P;return z}
 render(v,still){const old=this.v,z=(this.v=v,this.place(v));
  if(!still)this.sel=new Set(v.decision?.selected||[]);
  this.acts=new Map;this.free=[];for(const a of v.actions){if(a.card){if(!this.acts.has(a.card))this.acts.set(a.card,[]);this.acts.get(a.card).push(a)}else if(a.id!==v.primary?.id)this.free.push(a)}
  // some attacks limit which cards can block together, so ask again after every pick
  if(v.decision?.blocking&&this.sel.size){const ok=new Set(this.more([...this.sel]));let cut=0;for(const k of[...this.acts.keys()])if(!this.sel.has(k)&&!ok.has(k)){this.acts.delete(k);cut=1}v.decision.limit=cut?'This attack limits which cards can block together.':''}else if(v.decision)v.decision.limit='';
  this.furniture(v,z);
  const gone=new Map(this.els);let late=0;
  for(const[id,p]of this.P){gone.delete(id);let e=this.els.get(id),fresh=!e;if(fresh){e=this.make(id);const k=p.c.owner=='me'?'M':'O',d=z[k].p.pile(3);
    // new cards come off the deck; tokens and copies appear where they lie
    const made=!old||p.pile||p.cls.includes('hero')||/past|stacked|attacking/.test(p.cls)||v[k=='M'?'me':'opp'].extra.some(c=>c.id==id);e.cur=made?{x:p.x,y:p.y,w:p.w*(old?.6:1),r:p.r}:{x:d.x*z.u,y:d.y*z.u,w:d.h*AR*z.u,r:0};if(!made)p.wait=45*late++;this.layer.append(e)}
   this.paint(e,p,fresh,still)}
  for(const[id,e]of gone){this.els.delete(id);const d=z[e.c.owner=='me'?'M':'O'].p.pile(!e.c.name||e.p.cls.includes('pitched')?3:0);e.style.pointerEvents='none';this.fly(e,{x:d.x*z.u,y:d.y*z.u,w:d.h*AR*z.u,r:0});const a=e.animate([{opacity:1},{opacity:1,offset:.6},{opacity:0}],{duration:this.still?1:230,fill:'forwards'});a.onfinish=()=>e.remove()}
  this.prompt(v,z);
  const top=v.stack.at(-1)||(v.chain.at(-1)?.open!==false&&v.chain.at(-1)?.attack);if(top&&top.name&&top.id!==this.seen)this.read(top);this.seen=top?.id;
  if(z.rail)this.writeLog();
  if(old&&!still)this.fx(old,v,z)}
 make(id){const e=$('div','card');e.append($('div','face'),$('div','back'));e.pic=$('canvas','pic');this.els.set(id,e);
  let pt='mouse',hold;let d=null,dragged=false;
  e.onpointerdown=x=>{pt=x.pointerType;dragged=false;if(pt!='mouse')hold=setTimeout(()=>{hold=0;d=null;this.show(e.c,e)},320);if(x.button==0&&this.acts.has(id)&&(e.p.cls=='inhand'||pt=='mouse'))d={x:x.clientX,y:x.clientY,p:x.pointerId}};
  // drag a card up onto the table to play or pick it
  e.onpointermove=x=>{if(!d)return;const dx=x.clientX-d.x,dy=x.clientY-d.y;if(!dragged&&Math.hypot(dx,dy)<12)return;if(!dragged){dragged=true;clearTimeout(hold);this.hide();e.setPointerCapture(d.p);e.anim?.cancel()}this.set(e,{x:e.p.x+dx,y:e.p.y+dy,w:e.p.w,r:0});e.style.zIndex=650};
  const drop=x=>{clearTimeout(hold);if(d&&dragged){const far=x.type=='pointerup'&&(x.clientY<d.y-70*this.z.u||Math.hypot(x.clientX-d.x,x.clientY-d.y)>150*this.z.u);e.hover=0;this.move(e);if(far&&this.acts.has(id))this.tap(id,e)}d=null};
  e.onpointerup=drop;e.onpointercancel=drop;
  e.onpointerenter=x=>{if(x.pointerType=='mouse'&&!x.buttons){this.show(e.c,e);if(e.p?.cls=='inhand'){e.hover=1;this.move(e,90)}}};
  e.onpointerleave=x=>{if(x.pointerType=='mouse'&&!dragged){this.hide();if(e.hover){e.hover=0;this.move(e,110)}}};
  e.onclick=()=>{if(dragged){dragged=false;return}if(pt!='mouse'&&hold===0){hold=null;return}if(this.acts.has(id)){this.hide();this.tap(id,e)}else if(e.p.pile){this.hide();this.openPile(...e.p.pile)}else if(pt!='mouse')this.show(e.c,e)};
  e.onkeydown=x=>{if(x.key=='Enter')e.click()};return e}
 openPile(n,k){const s=this.v[k=='M'?'me':'opp'];this.pile(`${k=='M'?'Your':'Their'} ${{grave:'graveyard',soul:'soul',banished:'banished cards'}[n]}`,s[n])}
 tap(id,e){const a=this.acts.get(id);
   if(this.v.decision?.multi){const max=this.v.decision.max??99;if(this.sel.has(id))this.sel.delete(id);else{if(this.sel.size>=max){if(max!=1)return;this.sel.clear()}this.sel.add(id)}this.play('tick');this.render(this.v,true)}
   else if(a.length==1){this.play('tick');this.act(a[0].id)}else this.menu(a,e)}
 // Cards have their real size, so they stay sharp; moving and resizing is one transform animation from wherever the card is right now.
 set(e,t){const h=snap(t.w/AR);t.x=snap(t.x-t.w/2)+t.w/2;t.y=snap(t.y-h/2)+h/2;e.cur=t;if(e.w!==t.w){e.w=t.w;e.style.setProperty('--w',t.w+'px');e.style.height=h+'px'}if(e.u)draw(e.pic,e.u,t.w,h);e.style.transform=`translate(${t.x-t.w/2}px,${t.y-h/2}px) rotate(${t.r}deg)`}
 fly(e,t,ms,wait=0){const f=e.cur;let from=f;if(!f)return this.set(e,t);if(e.anim?.playState=='running'){const m=new DOMMatrix(getComputedStyle(e).transform),k=Math.hypot(m.a,m.b);from={x:m.e+e.w/2,y:m.f+snap(e.w/AR)/2,w:e.w*k,r:Math.atan2(m.b,m.a)*180/Math.PI}}
  const far=Math.hypot(from.x-t.x,from.y-t.y);if(this.still||far<1&&Math.abs(from.w-t.w)<1&&Math.abs(from.r-t.r)<.5){e.anim?.cancel();return this.set(e,t)}
  e.anim?.cancel();this.set(e,t);const h=snap(t.w/AR),T=(x,y,r,s)=>`translate(${x-t.w/2}px,${y-h/2}px) rotate(${r}deg) scale(${s})`;
  e.anim=e.animate([{transform:T(from.x,from.y,from.r,from.w/t.w)},{transform:T(t.x,t.y,t.r,1)}],{duration:ms||Math.min(260,150+far*.16),delay:wait,fill:'backwards',easing:'cubic-bezier(.2,.8,.25,1)'})}
 move(e,ms,wait){const p=e.p;if(!p)return;const z=this.z,hand=p.cls=='inhand',picked=this.sel.has(p.c.id)&&hand,t={x:p.x,y:p.y,w:p.w,r:p.r};
  if(e.hover){t.w=snap(p.w*1.3);t.y=Math.min(p.y-16*z.u,z.H-t.w/AR/2-4)}else if(picked)t.y-=22*z.u;if(e.c.tapped&&!hand&&!p.cls)t.r=7;
  e.style.zIndex=e.hover?400:p.z;this.fly(e,t,ms,wait)}
 paint(e,p,fresh,still){const c=p.c,f=e.firstChild;e.c=c;e.p=p;
  const sig=[c.cid,c.name,c.cost,c.power,c.defense].join();
  if(e.sig!==sig){const first=e.sig===undefined,was=e.sig;e.sig=sig;f.textContent='';e.u='';if(c.name){const u=this.img(c);e.u=u;if(u){f.append(e.pic);if(e.w)draw(e.pic,u,e.w,snap(e.w/AR))}else f.append($('span','noart',c.name));
   const gem=(k,n,b)=>{if(n!=null)f.append($('b','gem '+k+(b!=null&&n>b?' up':b!=null&&n<b?' dn':''),n))};
   if(!p.cls.includes('hero')){gem('cost',c.cost,c.baseCost);gem('pow',c.power,c.basePower);gem('def',c.defense,c.baseDefense)}}
   if(!first&&!was.startsWith(',')&&!still&&!this.still)f.querySelectorAll('.up,.dn').forEach(g=>g.animate([{scale:1.7},{scale:1}],240));}
  const can=this.acts.has(c.id),sel=this.sel.has(c.id);
  e.className='card '+p.cls+(c.pitch?' p'+c.pitch:'')+(c.name?'':' down')+(can?' can':'')+(sel?' sel':'')+(c.tapped&&p.cls!='inhand'?' tap':'')+(!can&&p.cls=='inhand'&&this.v.actions.length?' dim':'');
  e.tabIndex=can?0:-1;e.setAttribute('role',can?'button':'img');e.setAttribute('aria-label',c.name||'Face-down card');
  e.querySelector('.badge')?.remove();const mode=this.v.decision?.mode,bt=p.badge||(sel?this.v.decision.selectLabel:can&&mode=='pitch'&&c.pitch&&p.cls=='inhand'?'+'+c.pitch:'')||(p.pile?'':c.note);if(bt)e.append($('div','badge'+(p.badge?p.hit?' hit':' held':''),bt));
  this.move(e,0,p.wait)}
 at(e,x,y,w,h,to=this.fur){const u=this.z.u;e.style.cssText+=`left:${x*u}px;top:${y*u}px;`+(w?`width:${w*u}px;height:${h*u}px;`:'');to.append(e);return e}
 furniture(v,z){const u=z.u;this.fur.textContent='';this.over.textContent='';
  this.st.dataset.mode=v.decision?.mode||'wait';
  const box=(e,x,y,w,h)=>{e.style.left=x*u+'px';e.style.top=y*u+'px';e.style.width=w*u+'px';e.style.height=h*u+'px'};
  const L=v.chain.at(-1),open=L&&L.open!==false;let df=open?L.defense||0:0;if(open&&v.decision?.blocking)for(const id of this.sel)df+=this.P.get(id)?.c.defense||0;const net=open?Math.max(0,L.power-df):0;
  box(this.band,0,z.band.y,z.T,z.band.h);this.band.className=open||v.chain.length?'live':'';this.rail.hidden=!z.rail;this.rail.style.width=z.R+'px';
  const ch=$('div','chain');const cy=(z.tall&&!open?z.past.y:z.att.y);this.at(ch,0,cy-15,z.T,30);ch.style.backgroundSize=`auto ${30*u}px`;
  for(const[k,s]of[['O',v.opp],['M',v.me]]){const q=z[k].p,me=k=='M',turn=v.turn==(me?'me':'opp'),mat=this.mats[k];
   box(mat,0,z[k].y,z.T,z[k].h);mat.className='mat'+(turn?' active':'');const art=`url("mat-${s.hero.land}.webp")`;if(mat.dataset.l!==art){mat.dataset.l=art;mat.style.setProperty('--art',art)}
   // the zones printed on the mat
   const slot=(x,y,h,t)=>this.at($('div','slot',t),x-h*AR/2,y-h/2,h*AR,h).style.fontSize=Math.max(9,Math.min(12,h*AR/5.6)*u)+'px';
   SLOTS.forEach((n,i)=>{const p=q.eq(i);if(!s.equipment[n])slot(p.x,p.y,p.h,['Head','Chest','Arms','Legs'][i])});
   slot(...q.weapon,'Weapon');slot(...q.arsenal,'Arsenal');['Graveyard',z.tall?'Banish':'Banished','Pitch'].forEach((t,i)=>{const p=q.pile(i);slot(p.x,p.y,p.h,z.tall&&t=='Graveyard'?'Grave':t)});
   const dk=q.pile(3);if(s.deck){const d=this.at($('div','deck'),dk.x-dk.h*AR/2,dk.y-dk.h/2,dk.h*AR,dk.h);d.style.setProperty('--n',Math.min(6,Math.ceil(s.deck/6))+'px')}else slot(dk.x,dk.y,dk.h,'Deck');
   // counts lie on top of the piles
   const count=(p,n,t)=>{if(n)this.at($('b','count',n),p.x,p.y,0,0,this.over).title=`${n} ${t}`};count(q.pile(3),s.deck,'cards in deck');count(q.pile(0),s.grave.length,'cards in graveyard');count(q.pile(1),s.banished.length,'banished cards');
   if(s.resources||me&&v.decision?.mode=='pitch'){const p=q.pile(2);this.at($('b','count res',s.resources),p.x,p.y+(s.pitch.length?p.h*.36:0),0,0,this.over).title='Resources to spend'}
   if(!me&&!z.tall&&s.hand.length)this.at($('b','count hands',s.hand.length),q.hand.x+q.hand.w/2+14,16,0,0,this.over).title='Cards in hand';
   if(s.arsenal.length)this.at($('span','tag','Arsenal'),q.arsenal[0],q.arsenal[1]+q.arsenal[2]/2-2,0,0,this.over);
   // life and points, beside the hero like the counters players put there
   const[ix,iy,iw,ih]=q.info,I=this.at($('div','info'+(s.life<=5?' low':'')),ix,iy,iw,ih,this.over),hurt=open&&(L.attacker=='me')!==me?Math.min(net,99):0,lf=$('div','life'+(hurt?' risk':''));
   lf.append($('b','',s.life));if(hurt)lf.append($('span','','−'+hurt));lf.setAttribute('aria-label',`${s.hero.name}: ${s.life} life`);I.append(lf);this['life'+k]=lf;
   if(turn){const a=$('div','ap'+(s.ap?'':' none'));a.append($('b','',s.ap),z.tall?'AP':s.ap==1?' action point':' action points');I.append(a)}
   if(s.soul?.length){const b=$('button','soul',`Soul ${s.soul.length}`);b.onclick=()=>this.openPile('soul',k);I.append(b)}
   const fx=$('div','fxl');for(const e of(v.effects||[]).filter(e=>e.owner==(me?'me':'opp')).slice(-3))fx.append($('span','',e.label));if(s.hero.note)fx.append($('span','',s.hero.note));if(s.marked)fx.append($('span','marked','Marked'));
   if(fx.firstChild){const[a,b,y,h]=q.perm;this.at(fx,a,y-h/2,Math.max(b-a,60),h,this.over)}}
  const C=this.clash;C.textContent='';if(open){const mine=L.attacker=='me',r=$('div');r.append($('b','a',L.power),$('b','d',df));const on=(v.steps||[]).find(s=>s.on&&s.fight);if(on)C.append($('small','',on.name));C.append(r,$('em',net?'':'safe',L.note||(net?`${net} damage ${mine?'to them':'to you'}`:'Fully blocked')));if(L.goAgain)C.append($('small','ga','Go again'));C.style.left=z.clash.x*u+'px';C.style.top=z.clash.y*u+'px';C.className=mine?'mine':'theirs'}
  const M=this.main;box(M,z.main.x-z.main.w/2,z.main.y-z.main.h/2,z.main.w,z.main.h);
  const tl=document.querySelector('.tools');tl.style.cssText=z.rail?`right:0;bottom:0;width:${z.R}px`:`left:${z.T*u-5}px;top:${z.tools.y*u}px;transform:translate(-100%,-50%)`;tl.classList.toggle('inrail',z.rail);
  const mu=v.decision?.multi;M.disabled=mu?this.sel.size<(v.decision.min||0):!v.primary;M.textContent=mu?(this.sel.size?v.decision.confirm||'Confirm':v.decision.none||'Confirm'):v.primary?.label||(v.over?'Game over':v.decision?'Choose a card':'Their move')}
 prompt(v,z){const c=this.coach;c.textContent='';const d=v.decision;c.hidden=!d;if(!d)return;const u=z.u,t=$('div','say');t.append($('strong','',d.prompt));if(d.limit||d.hint)t.append($('span','',d.limit||d.hint));c.append(t);
  const big=this.free.some(a=>a.thumb)||this.free.length>3;c.className=big?'big':'';
  if(this.free.length){const o=$('div','opts');for(const a of this.free){const b=$('button','',a.label);if(a.thumb)b.className='th',b.thumb=a.thumb;if(a.id=='cancel')b.classList.add('undo');b.onclick=()=>this.act(a.id);o.append(b)}c.append(o)}
  c.style.left=z.prompt.x*u+'px';c.style.top=(z.prompt.y+(z.tall?27:17))*u+'px';c.style.maxWidth=(big?z.T-16:z.prompt.w)*u+'px';if(big){c.style.left=z.c*u+'px';c.style.top=(z.tall?(z.main.y-z.main.h/2-8)*u:z.H/2)+'px';const n=this.free.length;const room=z.tall?((z.main.y-z.main.h/2-8)*u-95)/Math.ceil(n/4)-34:1e4,tw=snap(Math.max(56,Math.min(170*u,room*AR,(z.T*u-60)/Math.min(n,z.tall?4:7)-8)));c.style.setProperty('--tw',tw+'px');c.querySelectorAll('.th').forEach(b=>b.prepend(pic(b.thumb,tw)))}}
 menu(a,e){const c=this.coach;c.hidden=false;c.textContent='';const t=$('div','say');t.append($('strong','',e.c?.name||'Choose'));const o=$('div','opts');for(const x of a){const b=$('button','',x.label);b.onclick=()=>this.act(x.id);o.append(b)}const b=$('button','undo','Back');b.onclick=()=>this.render(this.v,true);o.append(b);c.append(t,o)}
 words(c,box){const t=c.text||'';rules(box,t);for(const k in KEYWORDS)if(new RegExp('\\b'+k+'d?\\b','i').test(t)){const p=$('p','kw');p.append($('b','',k+': '),KEYWORDS[k]);box.append(p)}
  const now=[];if(c.baseCost!=null&&c.cost!==c.baseCost)now.push(`costs ${c.cost} (printed ${c.baseCost})`);if(c.basePower!=null&&c.power!==c.basePower)now.push(`power ${c.power} (printed ${c.basePower})`);if(c.baseDefense!=null&&c.defense!==c.baseDefense)now.push(`defence ${c.defense} (printed ${c.baseDefense})`);if(now.length)box.prepend($('p','now','Right now: '+now.join(', ')+'.'))}
 // the card reader on the right keeps the last card you looked at
 read(c){if(!c?.name||!this.z?.rail)return;const k=this.look;k.textContent='';const u=this.img(c);if(u)k.append(pic(u,this.z.R-18,c.name));const b=$('div','txt');this.words(c,b);k.append(b)}
 show(c,e){if(!c?.name)return;if(this.z.rail)return this.read(c);const I=this.insp;I.textContent='';const u=this.img(c);if(u)I.append(pic(u,Math.min(345,this.z.W*.62,(this.z.H-20)*AR),c.name));
  const box=$('div','txt');this.words(c,box);if(box.firstChild&&(!this.z.tall||box.querySelector('.kw,.now')))I.append(box);I.hidden=false;
  const r=e.getBoundingClientRect(),{W,H,tall}=this.z,w=I.offsetWidth,left=tall?r.left+r.width/2>W/2:r.left>w+20;I.style.left=(left?8:W-w-8)+'px';I.style.top=Math.max(6,Math.min(H-I.offsetHeight-6,tall?(r.top>H/2?r.top-I.offsetHeight-10:r.bottom+10):(H-I.offsetHeight)/2))+'px'}
 hide(){this.insp.hidden=true}
 // log lines name cards as [[id|name]]; pointing at one shows the card
 line(l,tag='li'){const li=$(tag),t=l[0]=='#'?(li.className='t',l.slice(1)):l;t.split(/(\[\[[^\]]+\]\])/).forEach(x=>{const m=/^\[\[(.*?)\|(.*)\]\]$/.exec(x);if(!m)return li.append(x);const c=this.card(m[1]),s=$('b',c?.pitch?'n'+c.pitch:'',m[2]);s.onpointerenter=s.onclick=()=>c&&this.z?.rail&&this.read(c);li.append(s)});return li}
 writeLog(){const l=this.log(),E=this.logEl;if(E.src!==l||E.n>l.length){E.src=l;E.n=Math.max(0,l.length-80);E.textContent=''}if(E.n==l.length)return;for(;E.n<l.length;E.n++)E.append(this.line(l[E.n]));E.scrollTop=E.scrollHeight}
 sheet(title,fill){const s=$('div','sheet'),b=$('div','box');b.append($('h2','',title));fill(b,()=>s.remove());const g=$('button','go','Close');g.onclick=()=>s.remove();b.append(g);s.onclick=e=>{if(e.target==s)s.remove()};s.append(b);document.body.append(s);b.querySelector('button').focus({preventScroll:true});return s}
 pile(t,l){this.sheet(t,b=>{if(!l.length)b.append($('p','','Empty for now.'));const g=$('div','cards');for(const c of[...l].reverse()){const u=this.img(c);if(u)g.append(pic(u,innerWidth<600?104:160,c.name));else g.append($('div','bk'))}b.append(g)})}
 float(t,x,y,c='',size=0){const f=$('div','float '+c,t);if(size)f.style.fontSize=size+'px';f.style.left=x+'px';f.style.top=y+'px';this.st.append(f);setTimeout(()=>f.remove(),950)}
 // where words about a player appear
 spot(k){const q=this.z[k].p,u=this.z.u;return[q.hero[0]*u,q.hero[1]*u]}
 banner(t){this.turnEl.textContent='';this.turnEl.append($('span','',t));clearTimeout(this.bt);this.bt=setTimeout(()=>this.turnEl.textContent='',950)}
 fx(a,b,z){const u=z.u;for(const[k,s]of[['M','me'],['O','opp']]){const d=b[s].life-a[s].life,[x,y]=this.spot(k),q=z[k].p.info;if(!d)continue;
   this.float(d>0?'+'+d:'−'+-d,(q[0]+q[2]/2)*u,y,d>0?'heal':'',(d<0?Math.min(120,54-d*6):48)*Math.max(.7,u));if(d>0){this.play('heal');continue}
   if(!this.still){const h=this.els.get(b[s].hero.id),far=Math.min(14,4-d);h?.firstChild.animate([{filter:'brightness(2.4) saturate(0)'},{filter:'sepia(1) saturate(6) hue-rotate(-50deg)',offset:.4},{filter:'none'}],380);
    if(d<=-4)this.st.animate([{transform:'none'},{transform:`translate(${far}px,${-far/2}px)`},{transform:`translate(${-far/2}px,${far/2}px)`},{transform:'none'}],220);
    const at=this.hitter&&this.els.get(this.hitter);if(at&&b.chain.length){const p=at.cur,T=(x,y,s)=>`translate(${x-p.w/2}px,${y-snap(p.w/AR)/2}px) scale(${s})`;at.animate([{transform:T(p.x,p.y,1)},{transform:T(p.x+(x-p.x)*.5,p.y+(y-p.y)*.5,1.08),offset:.35,easing:'ease-out'},{transform:T(p.x,p.y,1)}],{duration:280,easing:'cubic-bezier(.5,0,.8,.4)'})}}
   this.play('hit')}
  this.hitter=b.chain.at(-1)?.open!==false?b.chain.at(-1)?.attack.id:null;const n=b.chain.length,la=a.chain.at(-1),lb=b.chain.at(-1);
  if(n>a.chain.length)this.play('attack');else if(lb&&la&&lb.defenders.length>la.defenders.length)this.play('block');else if(b.stack.length>a.stack.length)this.play('card');
  else if(b.me.pitch.length+b.opp.pitch.length>a.me.pitch.length+a.opp.pitch.length)this.play('pitch');
  if(b.turnNo!==a.turnNo)this.banner(b.turn=='me'?'Your turn':'Opponent’s turn')}
 play(k){if(!this.sound)return;try{const A=this.ac??=new AudioContext;if(A.state=='suspended')A.resume();const t=A.currentTime,tone=(f,g,d,ty='sine',to,at=0)=>{const o=A.createOscillator(),v=A.createGain();o.type=ty;o.frequency.setValueAtTime(f,t+at);if(to)o.frequency.exponentialRampToValueAtTime(to,t+at+d);v.gain.setValueAtTime(g,t+at);v.gain.exponentialRampToValueAtTime(.001,t+at+d);o.connect(v).connect(A.destination);o.start(t+at);o.stop(t+at+d)};
   const noise=(g,d,f)=>{const b=A.createBuffer(1,A.sampleRate*d,A.sampleRate),c=b.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=(Math.random()*2-1)*(1-i/c.length)**2;const s=A.createBufferSource(),q=A.createBiquadFilter(),v=A.createGain();s.buffer=b;q.type='bandpass';q.frequency.value=f;v.gain.value=g;s.connect(q).connect(v).connect(A.destination);s.start()};
   ({tick:()=>tone(900,.05,.06,'triangle'),card:()=>noise(.35,.16,2200),pitch:()=>{tone(660,.06,.25);tone(990,.05,.3,'sine',0,.06)},attack:()=>{noise(.6,.22,1400);tone(180,.18,.22,'sawtooth',60)},block:()=>{tone(1250,.07,.25,'square',900);noise(.4,.12,3200)},hit:()=>{tone(140,.45,.35,'sine',38);noise(.7,.25,500)},heal:()=>{tone(520,.08,.3);tone(780,.08,.4,'sine',0,.12)}})[k]()}catch{}}
}
