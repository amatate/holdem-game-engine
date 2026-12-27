import { accepts, type Book, type Stage } from './model.js';
import { sit, type Memory } from './table.js';

// A new practice hand has its own deal, no shared chips, and a fixed maximum.
// Preserve the very first shuffle and the "leave" input for existing replays.
export async function* practice(b:Book,seed:string,memo:Memory,repeat:boolean):Stage{
 for(let round=1;round<=3;round++){
  const title='莫叔的筷子筒'+(round===1?'':' · 第'+round+'次');
  const game=sit(b,seed,memo,{title,people:['mo'],limit:1,fair:true,lesson:round});
  let step=await game.next();
  while(!step.done){
   const page=step.value;
   if(page.kind!=='table')throw Error('教学未入座');
   const canRetry=!!page.result&&repeat&&round<3;
   const screen=canRetry?{...page,choices:[['retry','再练一手'] as const,...page.choices]}:page;
   const key=yield screen;
   if(!accepts(screen,key))throw Error('这一步还没打完');
   if(key==='retry'){
    await game.next('leave');
    break;
   }
   step=await game.next(key);
   if(step.done)return 'leave';
  }
 }
 return 'leave';
}
