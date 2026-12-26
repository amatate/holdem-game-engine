import { accepts, newBook, type Page, type Shot } from './model.js';
import { chapter } from './story.js';

export interface Save {schema:'white-shirt/1'; seed:string; keys:string[]; label:string}
export function valid(value:unknown):value is Save{
 if(!value||typeof value!=='object')return false;
 const v=value as Partial<Save>;
 return v.schema==='white-shirt/1'&&typeof v.seed==='string'&&/^[a-zA-Z0-9-]{1,72}$/.test(v.seed)&&
 Array.isArray(v.keys)&&v.keys.length<=5000&&Array.from(v.keys).every(k=>typeof k==='string'&&/^[a-zA-Z0-9:-]{1,42}$/.test(k))&&
 typeof v.label==='string'&&v.label.length<160;
}
export async function open(save:Save){
 if(!valid(save))throw Error('格式不符');
 const book=newBook(),it=chapter(book,save.seed);
 let page:Page;let started=false;
 async function step(key?:string){
  if(started&&(key===undefined||!accepts(page,key)))throw Error('此处不能这样做');
  const next=key===undefined?await it.next():await it.next(key);
  if(next.done)throw Error('已结束');
  page=next.value;started=true;
 }
 await step();
 for(const key of save.keys)await step(key);
 return {step,snapshot():Shot{return {page,book}}};
}
