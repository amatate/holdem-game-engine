import { describe, expect, it } from 'vitest';
import { counting } from '../../src/night/counting.js';
import { practice } from '../../src/night/lesson.js';
import { accepts, newBook, type Table } from '../../src/night/model.js';
import { sit } from '../../src/night/table.js';

type Match=Parameters<typeof sit>[3];
const kai:Match={title:'叫早赌约',people:['kai'],limit:4};
const mo:Match={title:'莫叔的筷子筒',people:['mo'],limit:1,lesson:1,fair:true};
const south:Match={title:'南桥 · 靠门的椅子',people:['su','kai'],limit:8,cash:true};
async function at(game:Match,seed:string,path:string){
 const g=sit(newBook(),seed,new Map(),game);
 let s=await g.next();
 for(const key of path.split(' ')){
  if(s.done||!accepts(s.value,key))throw Error('不能执行 '+key);
  s=await g.next(key);
 }
 if(s.done||s.value.kind!=='table')throw Error('没有牌局');
 return s.value;
}

function quiz(t:Table){
 const before=structuredClone(t);
 const q=counting(t)!;
 expect(q).toBeTruthy();
 expect(counting(t)).toEqual(q);
 expect(t).toEqual(before);
 expect(q.options).toHaveLength(3);
 expect(new Set(q.options).size).toBe(3);
 expect(q.options).toContain(q.answer);
 expect(q.options.every(n=>Number.isSafeInteger(n)&&n>=0)).toBe(true);
 expect([q.title,q.prompt,q.explanation].join('')).not.toMatch(/[<>]|undefined|NaN|建议|应该|胜率/);
 return q;
}

describe('莫叔让你先算算',()=>{
 it('换三筒练不同的问题，答题不代替打牌，结算后不再出题',async()=>{
  const g=practice(newBook(),'mo-morning',new Map(),true);
  const step=async(key?:string)=>{
   const s=key===undefined?await g.next():await g.next(key);
   if(s.done||s.value.kind!=='table')throw Error('没有教学');
   return s.value;
  };
  const first=quiz(await step());
  expect(first.prompt).toContain('加到 4 分');
  expect(first.answer).toBe(3);
  expect(first.options).toContain(4);
  expect(counting(await step('fold'))).toBeNull();
  const second=quiz(await step('retry'));
  expect(second.prompt).toContain('跟到 2 分');
  expect(second.answer).toBe(1);
  await step('fold');
  const third=quiz(await step('retry'));
  expect(third.prompt).toContain('再添 3 分');
  expect(third.answer).toBe(4);
  expect(third.options).toContain(3);
 });
 it('只取本轮已下的钱。加到 96 要再添 80，不能扣掉上一轮的 4',async()=>{
  const t=await at(kai,'round9-min-024','raise:4 raise:16');
  expect(t.view.seats[0]).toMatchObject({committedHand:20,committedStreet:16});
  const q=quiz(t);
  expect(q.answer).toBe(80);
  expect(q.prompt).toContain('加到 96 分');
  expect(q.explanation).toContain('全下');
 });
 it('大盲已投 2，对面加到 6，最小再加到 10 只需掏 8',async()=>{
  const t=await at(kai,'round9-pot-019','raise:6 raise:12 next');
  const q=quiz(t);
  expect(q.prompt).toContain('加到 10 分');
  expect(q.options).toEqual([4,8,10]);
  expect(q.answer).toBe(8);
 });
 it.each([
  ['spot-46','call','过牌',0],
  ['spot-46','call check','下 2 分',96],
  ['spot-83','call call','跟到 4 分',92],
 ])('换轮后按当前余分出题 %s %s',async(seed,path,text,answer)=>{
  const q=quiz(await at(mo,seed,path));
  expect(q.prompt).toContain(text);
  expect(q.answer).toBe(answer);
 });
 it('只读投入和合法金额，不能看手牌、公共牌、暗手或行动回放',async()=>{
  const t=await at(mo,'spot-83','call call');
  const expected=quiz(t);
  const blocked={get(){throw Error('与算分无关')}};
  for(const name of ['abilities','frames','log','beat'])Object.defineProperty(t,name,blocked);
  for(const name of ['board','holeCards','log'])Object.defineProperty(t.view,name,blocked);
  for(const seat of t.view.seats)Object.defineProperty(seat,'cards',blocked);
  expect(counting(t)).toEqual(expected);
 });
});

describe('全下要看跟到哪里',()=>{
 it('正好跟完，剩下零分也能作答',async()=>{
  const q=quiz(await at(kai,'round9-min-041','raise:4'));
  expect(q.prompt).toContain('跟到 96 分');
  expect(q.answer).toBe(0);
 });
 it('单挑跟不到，对方下到 15，已投 6 再补 6 仍差 3',async()=>{
  const q=quiz(await at(kai,'round9-pot-019','raise:6 raise:12 next raise:18 call raise:52 next raise:6'));
  expect(q.answer).toBe(3);
  expect(q.explanation).toContain('跟到 12 分');
 });
 it('三人桌只解释跟不到的差额，不推测退还或分池',async()=>{
  const q=quiz(await at(south,'seat-4','raise:180 next check raise:5 call call allIn next'));
  expect(q.answer).toBe(5);
  expect(q.explanation).toContain('跟到 12 分');
  expect(q.explanation).not.toMatch(/退还|退回|边池/);
 });
 it('不足额加注全下时只多出两分，不假设还能加到十',async()=>{
  const t=await at(kai,'seat-2','raise:70 next raise:71 next raise:72 call next');
  expect(t.legal?.allIn?.mode).toBe('shortRaise');
  const q=quiz(t);
  expect(q.answer).toBe(2);
  expect(q.explanation).toContain('合起来是 8 分');
 });
 it('翻牌只剩一分，过牌仍然免费',async()=>{
  const t=await at(kai,'697953e4-dd33-409a-8a2a-870588d4cadf','raise:99');
  expect(t.legal?.allIn?.mode).toBe('shortBet');
  const q=quiz(t);
  expect(q.answer).toBe(0);
  expect(q.options).toEqual([0,1,2]);
  expect(q.explanation).toContain('全下');
 });
});
