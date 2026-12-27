import { describe, expect, it } from 'vitest';
import { lessonDetail, prompt } from '../../src/night/coach.js';
import { question, ranks } from '../../src/night/examples.js';
import { felt } from '../../src/night/felt.js';
import { accepts, type Table } from '../../src/night/model.js';
import { open, type Save, type SaveSchema } from '../../src/night/session.js';

const start=async(schema:SaveSchema='white-shirt/2')=>{
 const save:Save={seed:'mo-morning',schema,label:'筷子筒',keys:'go go go run go go go go go fair learn go go go'.split(' ')};
 const run=await open(save);
 function page(){
  const p=run.snapshot().page;
  if(p.kind!=='table')throw Error('本来应该在桌上');
  return p;
 }
 async function act(key:string){
   await run.step(key);save.keys.push(key);
   return page();
 }
 return {save,run,page,act};
};
describe('莫叔带着打',()=>{
 it('练习可弃、可全下，换筒重新发，叫早第一手始终相同',async()=>{
  const {save,run,page,act}=await start();
  const first=page();
  expect(first.beat?.words).toContain('一分小盲');
  expect(accepts(first,'retry')).toBe(false);
  const fold=await act('fold');
  expect(accepts(fold,'retry')).toBe(true);
  expect(felt(fold,run.snapshot().book)).toContain('再练一手');
  const second=await act('retry');
  expect(second).toMatchObject({lesson:2,result:null,abilities:null});
  expect(second.view.holeCards).not.toEqual(first.view.holeCards);
  expect(second.view.seats[0]?.stack).toBe(99);
  const pushed=await act('allIn');
  expect(accepts(pushed,'retry')).toBe(true);
  const third=await act('retry');
  expect(third.view.seats[0]?.stack).toBe(99);
  expect(third.lesson).toBe(3);
  expect((await open(save)).snapshot()).toEqual(run.snapshot());
  const last=await act('fold');
  expect(accepts(last,'retry')).toBe(false);
  const wager=await act('leave');
  expect(run.snapshot().book).toMatchObject({used:0,cash:600,watched:{}});
  expect(wager.people).toEqual(['kai']);
  const direct=await open({...save,keys:[...save.keys.slice(0,10),'deal']});
  expect(wager).toEqual(direct.snapshot().page);
 });
 it('在真实翻牌前、翻牌、转牌、河牌逐轮解释价格和牌型，允许中间搭话',async()=>{
  const {run,page,act}=await start();
  let t:Table=page();
  expect(lessonDetail(t)).toContain('跟注再补 1');
  expect(lessonDetail(t)).toContain('最少到 4，你还要放 3');
  const chat=await act('talk:mo');
  expect(chat.beat?.words).not.toEqual(t.beat?.words);
  t=chat;
  const seen=new Set();
  for(let n=0;n<25&&!t.result;n++){
   seen.add(t.view.street);
   expect(felt(t,run.snapshot().book)).toContain('看牌型');
   expect(t.abilities).toBeNull();
   const detail=lessonDetail(t);
   if(t.view.street!=='preflop'){
    expect(detail).toContain('目前是');
    expect(detail).toContain('底牌');
   }
   expect(detail).not.toContain('undefined');
   expect(t.view.seats[1]?.cards).toBeNull();
   t=await act(t.legal!.check?'check':'call');
  }
  expect(Array.from(seen)).toEqual(['preflop','flop','turn','river']);
  expect(t.result?.seats[0]?.bestFive).toHaveLength(5);
 });
 it('旧档练一手即结束，新档全下要讲清真实代价',async()=>{
  const {act}=await start('white-shirt/1');
  expect(accepts(await act('fold'),'retry')).toBe(false);
  expect((await act('leave')).people).toEqual(['kai']);
  expect(prompt({street:'river',price:34,allIn:true,invested:5,round:1})).toContain('剩下的 34');
 });
 it('图解由真实评牌器判定，含高踢脚、公共牌平分、葫芦',()=>{
  const list=ranks();
  expect(list.match(/rank-example/g)).toHaveLength(9);
  expect(list).toContain('同花顺');
  expect(question(0)).toContain('底池谁拿');
  expect(question(0)).not.toContain('第一张踢脚牌');
  expect(question(0,'mo')).toContain('猜对了。　莫叔赢了');
  expect(question(0,'split')).toContain('第一张踢脚牌');
  expect(question(1,'split')).toContain('猜对了。　平分');
  expect(question(2,'mine')).toContain('猜对了。　你赢了');
  expect(question(2,'mine')).toContain('葫芦大过两对');
 });
});
