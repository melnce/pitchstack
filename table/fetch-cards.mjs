// Downloads missing card images. Run: node fetch-cards.mjs
import fs from 'fs';import {CARDS,DECKS} from '../engine/index.js';import {execFileSync} from 'child_process';
const d=new URL('./cards/',import.meta.url).pathname;fs.mkdirSync(d,{recursive:true});let miss=[];
const want=new Set(Object.values(DECKS).flatMap(D=>[D.hero,...D.weapons,...D.equipment,...(D.arena||[]),...(D.graveyard||[]),...D.cards.map(c=>c[0])]));for(const c of Object.values(CARDS))if(c.types.includes('Token')||c.keywords.includes('Ephemeral'))want.add(c.id);
for(const c of[...want].map(i=>CARDS[i])){const f=d+c.id+'.webp';if(fs.existsSync(f))continue;if(!c.image){miss.push(c.id);continue}try{execFileSync('curl',['-sf','-m','40','-o',f,c.image])}catch{miss.push(c.id)}}
console.log('missing:',miss.join(', ')||'none');
