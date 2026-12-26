import {open,type Save} from './session.js';
let session:Awaited<ReturnType<typeof open>>|undefined;
let count=0;
let busy=false;
self.onmessage=async ({data}:{data:{save?:Save;count:number;key?:string}})=>{
 if(busy)return;
 busy=true;
 try{
  if(data.save){
   session=await open(data.save);count=data.save.keys.length;
  }else if(session&&typeof data.key==='string'&&data.count===count){
   await session.step(data.key);count++;
  }else throw Error('进度不同步');
  self.postMessage({shot:session.snapshot(),count});
 }catch{
  session=undefined;self.postMessage({error:true});
 }finally{busy=false}
};
