import { edition } from './edition.js';
import { open, type Save } from './session.js';
import { makeJournal } from './journal.js';
import { readingIndex } from './reading.js';

function reply(payload:object){
 self.postMessage(edition?{version:edition,...payload}:payload);
}
let session:Awaited<ReturnType<typeof open>>|undefined;
let count=0;
let busy=false;
let journal=makeJournal();
let index=readingIndex();
self.onmessage=async ({data}:{data:{version?:string;save?:Save;count:number;key?:string;progress?:boolean;rollback?:Save}})=>{
 if(busy)return;
 busy=true;
 try{
  let rollbackFailed=false;
  if(data.save){
   if(data.version!==edition)throw Error('游戏版本不同');
   // Never displace the last backup with a well-formed but unplayable log.
   // The trial session gets no journal callbacks and never becomes active.
   if(data.rollback){
    try{await open(data.rollback)}catch{rollbackFailed=true}
   }
   journal=makeJournal();
   index=readingIndex();
   const progress=data.progress?(n:number)=>reply({progress:n}):undefined;
   session=await open(data.save,progress,(shot,key)=>{
    journal.record(shot,key);
    index.record(shot,key);
   });
   count=data.save.keys.length;
  }else if(session&&typeof data.key==='string'&&data.count===count){
   await session.step(data.key);count++;
  }else throw Error('进度不同步');
  const shot=session.snapshot();
  reply({shot,count,pages:journal.snapshot(shot),marks:index.snapshot(shot),...(rollbackFailed?{rollbackFailed}:{})});
 }catch{
  session=undefined;reply({error:true});
 }finally{busy=false}
};
