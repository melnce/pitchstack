// Runs the thinking bot off the main thread so the table stays smooth.
import {bot} from '../engine/index.js';
onmessage=e=>{try{const a=bot.choose(e.data.s,e.data.p,{level:e.data.level,playouts:e.data.playouts});postMessage({n:e.data.n,id:a.id})}catch(x){postMessage({n:e.data.n,error:String(x)})}};
