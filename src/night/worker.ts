import { edition } from './edition.js';
import { open, type Save } from './session.js';
import { makeJournal } from './journal.js';

function reply(payload:object){
 self.postMessage(edition?{version:edition,...payload}:payload);
}
let session:Awaited<ReturnType<typeof open>>|undefined;
let count=0;
let busy=false;
let journal=makeJournal();
self.onmessage=async ({data}:{data:{version?:string;save?:Save;count:number;key?:string;progress?:boolean}})=>{
 if(busy)return;
 busy=true;
 try{
  if(data.save){
   if(data.version!==edition)throw Error('游戏版本不同');
   journal=makeJournal();
   const progress=data.progress?(n:number)=>reply({progress:n}):undefined;
   session=await open(data.save,progress,journal.record);count=data.save.keys.length;
  }else if(session&&typeof data.key==='string'&&data.count===count){
   await session.step(data.key);count++;
  }else throw Error('进度不同步');
  const shot=session.snapshot();
  reply({shot,count,pages:journal.snapshot(shot)});
 }catch{
  session=undefined;reply({error:true});
 }finally{busy=false}
};
