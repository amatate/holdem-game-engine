import { accepts, newBook, type Page, type Shot } from './model.js';
import { chapter } from './story.js';
import { valid, type Save } from './storage.js';
export { valid, type Save, type SaveSchema } from './storage.js';

export async function open(
 save:Save,
 onProgress?:(count:number)=>void,
 beforeStep?:(shot:Shot,key:string)=>void,
){
 if(!valid(save))throw Error('格式不符');
 // Capture validated inputs before yielding to a loading or journal callback.
 const keys=save.keys.slice();
 const book=newBook(),it=chapter(book,save.seed,save.schema);
 let page:Page;let started=false;
 async function step(key?:string){
  if(started&&(key===undefined||!accepts(page,key)))throw Error('此处不能这样做');
  // This is a read-only observation of a live book; retain only the fields needed.
  if(key!==undefined)beforeStep?.({page,book},key);
  const next=key===undefined?await it.next():await it.next(key);
  if(next.done)throw Error('已结束');
  page=next.value;started=true;
 }
 await step();
 let count=0;
 for(const key of keys){
  await step(key);count++;
  if(keys.length>30&&count%20===0)onProgress?.(count);
 }
 return {step,snapshot():Shot{return {page,book}}};
}
