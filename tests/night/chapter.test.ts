import { describe,expect,it } from 'vitest';
import { accepts, type Page } from '../../src/night/model.js';
import { open, valid, type Save } from '../../src/night/session.js';

const fresh=(seed:string):Save=>({schema:'white-shirt/1',seed,label:'试走',keys:[]});

type Ending='seven'|'hang'|'shen'|'zhu'|'alone';
async function journey(destination:Ending) {
 const long=destination==='seven',spectator=destination==='alone';
 const save=fresh('seven-mornings-'+destination),session=await open(save);
 const days=new Set<number>(),moments:Page[]=[];
 const prefs=long?['power','learn','eat','buy','old','sit','trick','test','yes','ride','in','take','keep','promise','duel','showtime','bird','report','seven']
    :spectator?['fair','bed','new','veto','skip','watch','save','trick','pay','out','cut','hint','face','pass','wait','quiet']
    :['fair','bed','fix','skip','watch','shift','no','in','owe','keep','hint','face','kai','pass','showtime','report','hang'];
 for(let i=0;i<700;i++) {
  const {page,book}=session.snapshot();
  days.add(book.night);
  if(page.kind==='scene'&&page.end){
   expect(days.size).toBe(7);
   expect(page.choices).toEqual([]);
   expect(valid(save)).toBe(true);
   const frozen=structuredClone(session.snapshot());
   const rehydrated=await open(structuredClone(save));
   expect(rehydrated.snapshot()).toEqual(frozen);
   await expect(session.step('go')).rejects.toThrow();
   return {book,end:page.end,moments,save};
  }
  if(book.night===5&&page.kind==='scene'&&accepts(page,'terms')&&spectator){
   expect(book.cash).toBe(260);
   expect(accepts(page,'in')).toBe(false);
  }
  let key:string|undefined;
  if(page.kind==='table'){
   if(!book.powers||page.people[0]==='mo')expect(page.abilities).toBeNull();
   if(page.result){
    key=long&&accepts(page,'next')?'next':'leave';
   }else{
    if(long&&!moments.length&&accepts(page,'talk:kai'))key='talk:kai';
    if(!key&&long)key=['swap:0','peek:1','read:1'].find(k=>accepts(page,k));
    if(!key)key=(long?['check','call']:['fold','check']).find(k=>accepts(page,k));
   }
   if(long&&key==='talk:kai')moments.push(structuredClone(page));
   if(long&&page.abilities?.knowledge.length&&moments.length===1){
    const resumed=await open(structuredClone(save));
    expect(resumed.snapshot()).toEqual(session.snapshot());
    moments.push(structuredClone(page));
   }
  }else{
   if(book.night===7&&accepts(page,'alone')){
    expect(accepts(page,'kai')).toBe(!spectator);
    expect(accepts(page,'zhu')).toBe(!spectator);
    key=['seven','hang'].includes(destination)?'kai':destination;
   }else key=prefs.find(k=>accepts(page,k))??page.choices[0]?.[0];
  }
  if(!key||!accepts(page,key))throw Error('no route at '+book.where+' / '+JSON.stringify(page.choices));
  await session.step(key);
  save.keys.push(key);
  expect(book.cash).toBeGreaterThanOrEqual(0);
 }
 throw Error('chapter did not close');
}
describe('白衬衫 · 七天可达、结局及冷启动复原',()=>{
 it('暗手线打完全部场地、做到腕扣被看见，南桥以外的牌局不改生活费',async()=>{
  const {book,end,moments,save}=await journey('seven');
  expect(moments).toHaveLength(2);
  expect(book.games).toHaveLength(7);
  expect(book.games.filter(g=>g.cash)).toHaveLength(1);
  expect(book.debt).toBe(2850);
  expect(book.cash).toBe(600-8-25+150+book.games.find(g=>g.cash)!.net);
  expect(book.used).toBeGreaterThan(1);
  expect(book.watched.shen).toBeGreaterThanOrEqual(2);
  expect(end).toBe('七点，别拿录音糊弄我');
  expect(save.keys).toContain('bird');
 },25000);
 it('纯德州可跳过南桥和多人局。财力不足无带入，失约且断联不强邀',async()=>{
  const {book,end}=await journey('alone');
  expect(book.games).toHaveLength(1);
  expect(book.cash).toBe(260);
  expect(book.debt).toBe(0);
  expect(book.used).toBe(0);
  expect(book.watched).toEqual({});
  expect(end).toBe('睡到自然醒');
 });
 it.each([['hang','各付各的'],['shen','新乐裁缝铺'],['zhu','第七张票']] as const)('普通线承接 %s 的终局',async(destination,title)=>{
  const {book,end}=await journey(destination);
  expect(book.debt).toBe(3000);
  expect(book.used).toBe(0);
  expect(book.cash).toBe(600-10+90+book.games.find(g=>g.cash)!.net);
  expect(end).toBe(title);
 });
 it('在非牌桌页注入能力或者虚假留座指令，不会推进存档',async()=>{
  const input=fresh('replay');
  for(const k of ['hidden','peek:1','leave','next','raise:8','hide:swap:1']){
   await expect(open({...input,keys:[k]})).rejects.toThrow();
  }
 });
});

describe('白衬衫 · 网页 Worker 通信边界',()=>{
 it('逐步恢复暗手、搭话、下注，重复计数和伪造存档不跳过选择',async()=>{
  // Run the same module the browser bundles. Clone both directions as postMessage does.
  const {vi}=await import('vitest');
  type Request={save?:Save;key?:string;count?:number};
  type Reply={shot?:ReturnType<Awaited<ReturnType<typeof open>>['snapshot']>;count?:number;error?:boolean};
  const messages:Reply[]=[];
  const port={postMessage:(msg:Reply)=>messages.push(structuredClone(msg)),
    onmessage:async(_e:{data:Request})=>{throw Error('worker missing')}};
  vi.stubGlobal('self',port);
  try{
   await import('../../src/night/worker.js');
   async function send(request:Request){
    await port.onmessage({data:structuredClone(request)});
    expect(messages).toHaveLength(1);
    return messages.pop()!;
   }
   const save=fresh('message-boundary');
   let response=await send({save});
   const advance=async(key:string)=>{
    response=await send({key,count:save.keys.length});
    save.keys.push(key);
    expect(response.count).toBe(save.keys.length);
   };
   for(let i=0;i<32&&response.shot?.page.kind==='scene';i++)await advance(response.shot.page.choices[0]![0]);
   const table=response.shot!.page;
   if(table.kind!=='table'||!table.legal?.raiseTo)throw Error('expected first heads-up decision');
   await advance('talk:kai');
   await advance('peek:1');
   expect(await send({save})).toEqual(response);
   const before=save.keys.length;
   const raise='raise:'+table.legal.raiseTo.min;
   await advance(raise);
   expect(await send({key:raise,count:before})).toEqual({error:true});
   expect(await send({save})).toEqual(response);
   expect(await send({save:{...save,keys:['next']}})).toEqual({error:true});
   expect(await send({save})).toEqual(response);
  }finally{vi.unstubAllGlobals()}
 });
 it('所有选项的字母、数字、冒号、短横线都能保存，跨座位命令和最大加注不被误拒',()=>{
  const save=fresh('9b5975cb-20fa-41fd-bffd-419a8632fa27');
  const keys=['fold','check','call','allIn','raise:900','next','leave','go',
    ...['kai','lin','mo','su','shen','zhu'].map(w=>'talk:'+w),
    ...['','hide:'].flatMap(prefix=>['peek:1','peek:2','read:1','read:2','swap:0','swap:1'].map(k=>prefix+k))];
  expect(valid({...save,keys})).toBe(true);
  expect(valid({...save,keys:['<button>']})).toBe(false);
  expect(valid({...save,keys:['go',null]})).toBe(false);
  expect(valid({...save,keys:Array(5001).fill('go')})).toBe(false);
 });
});
