import { describe, expect, it } from 'vitest';
import { felt } from '../../src/night/felt.js';
import { atThisPoint } from '../../src/night/showdown.js';
import { open } from '../../src/night/session.js';
import { sit } from '../../src/night/table.js';
import { newBook } from '../../src/night/model.js';
import { allInText, betSizes, callLimit, raisePrice, uncalledFloor } from '../../src/night/wager.js';

async function table(seed:string,moves=''){
 const run=await open({schema:'white-shirt/2',label:'约好叫早',seed,
  keys:('go go go run go go go go go fair deal '+moves).trim().split(' ')});
 const {book,page:t}=run.snapshot();
 if(t.kind!=='table')throw Error('expected a live table');
 return {t,html:felt(t,book),run};
}

describe('按真实还需投入的数额下注',()=>{
 it('小盲开局避免两个加到 4，玩家离开教学也能看牌型',async()=>{
  const {t,html}=await table('round9-min-024');
  expect(betSizes(t)).toEqual([{name:'最小',to:4},{name:'满池',to:6},{name:'全下',to:100}]);
  expect(allInText(t,'raise:100')).toContain('本轮已下 1，再投 99，加到 100');
  expect(html).toContain('叫早局');
  expect(html).toContain('看牌型');
  expect(html).toContain('data-ui="raise"');
 });
 it('对方在翻牌全下，标出这一轮的 96，前面那轮的 4 不算在内',async()=>{
  const {t,html}=await table('round9-min-041','raise:4');
  expect(t.view.seats[1]?.committedHand).toBe(100);
  expect(html).toContain('全下到 96');
  expect(allInText(t,'call')).toContain('再投 96，跟到 96');
  expect(atThisPoint(t)).toContain('目前最佳五张');
 });
 it('只剩全下这一种加注时不要空滑块',async()=>{
  const {t,html}=await table('round9-min-024','raise:4 raise:16');
  expect(betSizes(t)).toEqual([{name:'全下',to:96}]);
  expect(html).toContain('全下 80');
  expect(html).not.toContain('data-ui="raise"');
  expect(allInText(t,'allIn')).toContain('再投 80，加到 96');
  expect(callLimit(t)).toBe('');
 });
 it('单挑跟不到 15，事前说明实际投入和退回，核对结算',async()=>{
  const {t,html,run}=await table('round9-pot-019','raise:6 raise:12 next raise:18 call raise:52 next raise:6');
  expect(betSizes(t)).toHaveLength(0);
  expect(html).toContain('全下到 12');
  expect(callLimit(t)).toContain('补 6 只能到 12。多出的 3 退还对方。你可争 24。');
  expect(atThisPoint(t)).toContain(callLimit(t));
  expect(allInText(t,'call')).toContain(callLimit(t));
  await run.step('call');
  const {page}=run.snapshot();
  if(page.kind!=='table')throw Error('expected result');
  expect(page.result!.seats[1]!.returned).toBe(3);
  expect(page.result!.pots.map(p=>p.amount)).toEqual([24]);
 });
 it('还有人能跟时，边池可能改变，不能提前许诺退回',async()=>{
  const {t}=await table('round9-pot-019','raise:6 raise:12 next raise:18 call raise:52 next raise:6');
  const choice=callLimit({...t,view:{...t.view,seats:[...t.view.seats,{...t.view.seats[0]!,seatIndex:2,stack:200}]}});
  expect(choice).toContain('超过你投入的部分，你不能争');
  expect(choice).not.toContain('退还');
 });
 it('第四手大筹码推到 184，指出至少退回 168 并核实跟注后的结算',async()=>{
  const {t,run}=await table('seat-65','raise:12 call check check check next raise:15 call check check check next raise:11 call allIn next');
  expect(t.view.handNumber).toBe(4);
  expect(t.legal!.raiseTo!.max).toBe(184);
  expect(uncalledFloor(t,16)).toBe(0);
  expect(raisePrice(t,16)).not.toContain('退回');
  expect(raisePrice(t,17)).toContain('至少退回 1，');
  expect(raisePrice(t,184)).toContain('再投 182　·　暂余 0。至少退回 168，本手最多输 16。');
  expect(allInText(t,'raise:184')).toContain('至少退回 168，本手最多输 16。');
  await run.step('raise:184');
  const {page}=run.snapshot();
  if(page.kind!=='table')throw Error('expected result');
  expect(page.result!.seats[0]).toMatchObject({returned:168,net:-16});
  expect(page.result!.pots[0]!.amount).toBe(32);
 });
 it('前轮已投入不漏算，已弃玩家只计池里的钱，全下玩家不能再补',async()=>{
  const {t}=await table('round9-min-041','raise:4');
  const [h,op]=t.view.seats;
  const other={...op!,seatIndex:2,committedHand:14,committedStreet:10,stack:160};
  const next=(status:typeof other.status)=>({...t,view:{...t.view,seats:[
   h!,{...op!,status:'active' as const,committedStreet:5,committedHand:9,stack:3},
   {...other,status,stack:status==='all-in'?0:other.stack}]}});
  expect(uncalledFloor(next('active'),96)).toBe(0);
  expect(uncalledFloor(next('folded'),96)).toBe(86);
  expect(raisePrice(next('all-in'),96)).toContain('本手最多输 14');
 });
 it('三人桌已有一人弃牌，短码跟到底仍计入弃牌留下的筹码',async()=>{
  const game=sit(newBook(),'seat-1',new Map(),{title:'南桥 · 靠门的椅子',people:['su','kai'],limit:8,cash:true});
  let next=await game.next();
  for(const key of 'raise:210 next raise:214 next raise:224 call next raise:26'.split(' '))next=await game.next(key);
  if(next.done||next.value.kind!=='table')throw Error('expected a live table');
  const t=next.value;
  expect(t.view.seats[1]).toMatchObject({status:'folded',committedHand:2});
  expect(callLimit(t)).toContain('补 12 只能到 38。多出的 42 退还对方。你可争 78。');
  expect(allInText(t,'call')).toContain(callLimit(t));
  const end=await game.next('call');
  if(end.done||end.value.kind!=='table')throw Error('expected result');
  expect(end.value.result!.seats[2]!.returned).toBe(42);
  expect(end.value.result!.pots.map(p=>p.amount)).toEqual([78]);
 });
});
