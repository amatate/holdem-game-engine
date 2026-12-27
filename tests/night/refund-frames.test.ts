import { describe, expect, it } from 'vitest';
import { newBook, type Page, type Table } from '../../src/night/model.js';
import { open } from '../../src/night/session.js';
import { sit } from '../../src/night/table.js';

function checked(page:Page):Table{
 if(page.kind!=='table')throw Error('Expected a table');
 const total=(page.people.length+1)*(page.cash?300:100);
 for(const v of [...page.frames.map(f=>f.view),page.view]){
  expect(v.potTotal).toBeGreaterThanOrEqual(0);
  expect(v.seats.reduce((sum,s)=>sum+s.stack,v.potTotal)).toBe(total);
 }
 const v=page.view;
 expect(v.potTotal).toBe(page.result?0:v.seats.reduce((sum,s)=>sum+s.committedHand,0));
 return page;
}
const payments=(t:Table)=>t.frames.filter(f=>f.amount).map(f=>[f.effect,f.amount,f.view.potTotal]);
const opening='go go go run go go go go go fair ';
const bets='raise:6 raise:12 next raise:18 call raise:52 next raise:6';

describe('白衬衫 · 底池按桌面实投逐帧守恒',()=>{
 it.each([
  {seed:'round9-pot-019',path:'deal '+bets,pot:21,pay:6,to:12,refund:3,award:24},
  {seed:'round9-loop-092',path:'learn go go go call call call call retry call call call call retry call check check check leave call check check call next check check',
   pot:107,pay:93,to:93,refund:10,award:190},
 ])('短码面对超额下注，等退筹时才扣除差额 $seed',async({seed,path,pot,pay,to,refund,award})=>{
  const run=await open({schema:'white-shirt/2',seed,label:'退筹',keys:(opening+path).split(' ')});
  const before=checked(run.snapshot().page);
  expect(before.frames.at(-1)!.view.potTotal).toBe(pot);
  expect(before.view.potTotal).toBe(pot);
  expect(before.legal).toMatchObject({call:{pay,to,isAllIn:true},raiseTo:null,allIn:{mode:'call',to}});
  await run.step('call');
  const end=checked(run.snapshot().page);
  expect(payments(end)).toEqual([['call',pay,pot+pay],['uncalledBetReturned',refund,award],['potAwarded',award,0]]);
  expect(end.result!.seats[1]).toMatchObject({returned:refund,potWon:award,finalStack:200});
 });

 it('同轮搭话、暗手不重扣，随后弃牌按真实投入退回未跟部分',async()=>{
  const run=await open({schema:'white-shirt/2',seed:'round9-pot-019',label:'退筹',
   keys:('go go go run go go go go go power deal deal '+bets).split(' ')});
  const original=checked(run.snapshot().page);
  for(const key of ['talk:kai','peek:1']){
   await run.step(key);
   const same=checked(run.snapshot().page);
   expect(same.frames).toEqual([]);
   expect(same.view.potTotal).toBe(21);
   expect(same.legal).toEqual(original.legal);
  }
  await run.step('fold');
  const end=checked(run.snapshot().page);
  expect(payments(end)).toEqual([['uncalledBetReturned',9,12],['potAwarded',12,0]]);
  expect(end.result!.seats[0]!.finalStack).toBe(6);
 });

 it('三人桌保留盲注和弃牌者已投筹码，另外两人的边池也留到派彩',async()=>{
  const game=sit(newBook(),'round9-week-021',new Map(),{title:'周四三人桌',people:['lin','shen'],limit:6});
  async function step(key?:string){
   const next=await (key===undefined?game.next():game.next(key));
   if(next.done)throw Error('unexpected end');
   return checked(next.value);
  }
  const start=await step();
  expect(start.view.potTotal).toBe(3);
  expect(start.view.seats.map(s=>s.committedHand)).toEqual([0,1,2]);
  await step('call');
  await step('check');
  const folded=await step('check');
  expect(folded.view.seats[2]).toMatchObject({status:'folded',committedHand:2});
  expect(folded.view.potTotal).toBe(11);
  for(const key of 'call next check check check check next call call check call check check next call'.split(' '))await step(key);
  const before=await step('call');
  expect(before.view.seats.map(s=>s.committedHand)).toEqual([15,49,96]);
  expect(before.view.potTotal).toBe(160);
  expect(before.legal?.call).toEqual({pay:70,to:83,isAllIn:true});
  const end=await step('call');
  expect(payments(end)).toEqual([['call',70,230],['call',47,277],['potAwarded',255,22],['potAwarded',22,0]]);
  expect(end.result!.pots.map(p=>[p.amount,p.eligibleSeatIndexes])).toEqual([[255,[0,1,2]],[22,[1,2]]]);
 });
});
