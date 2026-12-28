import { beforeAll, describe, expect, it } from 'vitest';
import { newBook, type Book, type Shot, type Table, type Who } from '../../src/night/model.js';
import { nextMeeting, riskNotice, trickHint } from '../../src/night/suspicion.js';
import { sit } from '../../src/night/table.js';

type Turn=Shot & {page:Table};
let start:Turn,peek:Turn,raised:Turn,covered:Turn,flop:Turn,last:Turn,following:Turn;
beforeAll(async()=>{
 const book:Book={...newBook(),night:5,place:'bridge',powers:true,gifts:2};
 const game=sit(book,'audit-0',new Map(),{title:'南桥 · 靠门的椅子',people:['su','kai'],limit:8,cash:true});
 async function turn(key?:string):Promise<Turn>{
  const result=await (key===undefined?game.next():game.next(key));
  if(result.done||result.value.kind!=='table')throw Error('expected table');
  return {page:result.value,book:structuredClone(book)};
 }
 start=await turn();
 peek=await turn('peek:2');
 raised=await turn('raise:10');
 covered=await turn('hide:read:2');
 flop=await turn('call');
 last=await turn('swap:1');
 following=await turn('call');
});

describe('暗手按钮和面板使用同一状态',()=>{
 it('再加注后还是翻牌前，但已是新的一次行动',()=>{
  expect(trickHint(start.page,start.book).state).toBe('ready');
  expect(trickHint(peek.page,peek.book).state).toBe('used');
  expect(raised.page.view.street).toBe('preflop');
  expect(trickHint(raised.page,raised.book).state).toBe('ready');
  expect(trickHint(covered.page,covered.book).state).toBe('used');
  expect(covered.book.gifts).toBe(1);
  expect(covered.book.watched).toEqual({kai:1});
  expect(covered.page.abilities?.knowledge).toMatchObject([
   {type:'peek',targetSeatIndex:2,card:{code:'Qs'}},
   {type:'read',targetSeatIndex:2,street:'preflop',band:'medium'}
  ]);
  expect(covered.page.view).toEqual(raised.page.view);
 });
 it('用掉最后一次立刻显示耗尽，不能让玩家再等一轮',()=>{
  expect(trickHint(flop.page,flop.book).state).toBe('ready');
  expect(last.page.abilities).toMatchObject({usedThisDecision:true,charges:{peek:0,read:0,swap:0}});
  const hint=trickHint(last.page,last.book);
  expect(hint).toMatchObject({state:'spent',label:'暗手耗尽'});
  expect(hint.description).not.toContain('再试');
  expect(trickHint(following.page,following.book)).toEqual(hint);
 });
 it('弃牌的人仍能封锁，出局后若无目标也不冒称耗尽',()=>{
  const {page,book}=covered;
  const wary={...book,watched:{su:3}};
  expect(page.view.seats[1]?.status).toBe('folded');
  expect(trickHint(page,wary)).toMatchObject({state:'blocked',description:expect.stringContaining('苏蔓')});
  const gone=structuredClone(page);
  gone.view.seats[1]!.status='eliminated';
  expect(trickHint(gone,wary).state).toBe('used');
  const noTarget={...gone,abilities:{...gone.abilities!,usedThisDecision:false,charges:{peek:1,read:0,swap:0} as const}};
  expect(trickHint(noTarget,wary).state).toBe('unavailable');
  expect(trickHint({...page,abilities:null},wary).state).toBe('unavailable');
 });
});

describe('提前提示下次见面可能要摘袖扣',()=>{
 it('弃牌的苏蔓看到换牌也会收紧下一桌，掩护、非暗手和已触发的限制除外',()=>{
  const {page,book}=raised;
  expect(riskNotice(page,book,'swap:1')).toBe('苏蔓 0→2');
  expect(nextMeeting(page,book,'swap:1')).toBe(true);
  expect(nextMeeting(page,book,'hide:swap:1')).toBe(false);
  expect(nextMeeting(page,book,'read:1')).toBe(false);
  expect(nextMeeting(page,book,'call')).toBe(false);
  expect(nextMeeting(page,{...book,watched:{su:2}},'swap:1')).toBe(false);
  expect(nextMeeting(page,{...book,watched:{lin:2}},'swap:1')).toBe(false);
 });
 it.each<[number,Who[],boolean]>([
  [1,['kai'],false],[2,['shen'],true],[3,['zhu'],false],[4,['lin','shen'],true],
  [5,['su','kai'],true],[6,['su','lin'],false],[7,['zhu'],false]
 ])('第 %i 天仅在首次跨过会改变下次牌桌规则的门槛时提示',(night,people,warn)=>{
  const page={...start.page,people};
  const book={...start.book,night};
  const noticed={...book,watched:{[people[0]!]:1}};
  expect(nextMeeting(page,book,'peek:1')).toBe(false);
  expect(nextMeeting(page,noticed,'read:1')).toBe(warn);
  expect(nextMeeting(page,noticed,'swap:0')).toBe(warn);
  expect(nextMeeting(page,noticed,'hide:read:1')).toBe(false);
  if(people.length>1)expect(nextMeeting(page,{...book,watched:{[people[1]!]:1}},'read:2')).toBe(false);
 });
});
