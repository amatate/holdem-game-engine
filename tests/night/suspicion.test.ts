import { describe, expect, it } from 'vitest';
import { accepts, newBook, type Book, type Table } from '../../src/night/model.js';
import { riskNotice } from '../../src/night/suspicion.js';
import { sit } from '../../src/night/table.js';

function south(seed:string,initial:Partial<Book>={},fair=false){
 const book:Book={...newBook(),powers:true,gifts:2,place:'bridge',...initial};
 const game=sit(book,seed,new Map(),{title:'南桥 · 靠门的椅子',people:['su','kai'],limit:8,cash:true,fair});
 async function step(key?:string):Promise<Table>{
  const turn=await (key===undefined?game.next():game.next(key));
  if(turn.done||turn.value.kind!=='table')throw Error('expected table');
  return turn.value;
 }
 return {book,step};
}

describe('袖扣的预告和真正看见动作的人',()=>{
 it('偷看、掩护和换牌不代替下注。掩护读牌不改阿凯上一次看见的动作',async()=>{
  const {book,step}=south('audit-0');
  const start=await step();
  const before=structuredClone(book);
  expect(riskNotice(start,book,'peek:2')).toBe('阿凯 0→1');
  expect(riskNotice(start,book,'swap:1')).toBe('苏蔓 0→2');
  expect(riskNotice(start,book,'raise:10')).toBe('');
  expect(book).toEqual(before);

  const peek=await step('peek:2');
  expect(peek.view).toEqual(start.view);
  expect(peek.beat?.who).toBe('kai');
  expect(book.lastTell).toEqual({kai:'peek'});
  expect(riskNotice(peek,book,'read:2')).toBe('');

  const raised=await step('raise:10');
  expect(raised.view.seats[0]).toMatchObject({committedStreet:10,stack:290});
  expect(raised.view.seats[1]?.status).toBe('folded');
  expect(accepts(raised,'talk:su')).toBe(true);
  expect(riskNotice(raised,book,'read:1')).toBe('');
  expect(riskNotice(raised,book,'read:2')).toBe('阿凯 1→2');
  expect(riskNotice(raised,book,'hide:read:2')).toBe('响纸掩护 · 不起疑');
  const covered=await step('hide:read:2');
  expect(covered.beat?.aside).toBe(true);
  expect(covered.view).toEqual(raised.view);
  expect(book).toMatchObject({cash:300,gifts:1,used:2});
  expect(book.watched).toEqual({kai:1});
  expect(book.lastTell).toEqual({kai:'peek'});

  const called=await step('call');
  expect(called.view.seats[0]!.stack).toBe(290-covered.legal!.call!.pay);
  // The folded first opponent can still notice a swap on the next street.
  expect(called.view.street).toBe('flop');
  expect(riskNotice(called,book,'swap:1')).toBe('苏蔓 0→2');
  const swapped=await step('swap:1');
  expect(swapped.view.holeCards[1]).not.toEqual(called.view.holeCards[1]);
  expect(swapped.view.potTotal).toBe(called.view.potTotal);
  expect(swapped.beat?.who).toBe('su');
  expect(book.watched).toEqual({kai:1,su:2});
  expect(book.lastTell).toEqual({kai:'peek',su:'swap'});
 });

 it.each([1,2])('换牌前已有 %i 格，换牌只升至三格，弃牌的见证人仍能封锁',async level=>{
  const {book,step}=south('audit-0',{watched:{su:level},lastTell:{su:'read'}});
  await step();
  const raised=await step('raise:10');
  expect(riskNotice(raised,book,'swap:0')).toBe('苏蔓 '+level+'→3 · 封锁');
  const sealed=await step('swap:0');
  expect(book.lastTell).toEqual({su:'swap'});
  expect(book.watched).toEqual({su:3});
  expect(sealed.beat?.words).toContain('封锁');
  const next=await step('call');
  expect(next.view.seats[1]?.status).toBe('folded');
  expect(next.abilities?.charges.peek).toBe(1);
  expect(next.abilities?.availableCommands).toEqual([]);
  expect(riskNotice(next,book,'hide:peek:2')).toBe('');
  const snapshot=structuredClone(book);
  await expect(step('hide:peek:2')).rejects.toThrow();
  expect(book).toEqual(snapshot);
 });

 it('首座出局才解除封锁，旁观换牌的人改为仍在桌上的阿凯',async()=>{
  const {book,step}=south('audit-174',{watched:{su:3},lastTell:{su:'swap'}});
  const locked=await step();
  expect(locked.abilities?.availableCommands).toEqual([]);
  const settled=await step('allIn');
  expect(settled.result?.seats.find(s=>s.seatIndex===1)?.finalStack).toBe(0);
  const next=await step('next');
  expect(next.view.seats[1]?.status).toBe('eliminated');
  expect(accepts(next,'talk:su')).toBe(false);
  expect(riskNotice(next,book,'peek:1')).toBe('');
  expect(riskNotice(next,book,'swap:0')).toBe('阿凯 0→2');
  const used=await step('swap:0');
  expect(used.beat?.who).toBe('kai');
  expect(book.watched).toEqual({su:3,kai:2});
  expect(book.lastTell).toEqual({su:'swap',kai:'swap'});
 });

 it('另一人淘汰不能解除仍在座的阿凯施加的封锁',async()=>{
  const {book,step}=south('audit-174',{watched:{kai:2},lastTell:{kai:'swap'}});
  const start=await step();
  expect(riskNotice(start,book,'peek:2')).toBe('阿凯 2→3 · 封锁');
  await step('peek:2');
  expect(book.lastTell).toEqual({kai:'peek'});
  await step('allIn');
  const next=await step('next');
  expect(next.view.seats[1]?.status).toBe('eliminated');
  expect(accepts(next,'talk:kai')).toBe(true);
  expect(next.abilities?.charges.swap).toBe(1);
  expect(next.abilities?.availableCommands).toEqual([]);
  expect(riskNotice(next,book,'hide:swap:1')).toBe('');
 });

 it('掩护换牌不留下痕迹，下一次裸用读牌才写入目击记录',async()=>{
  const {book,step}=south('audit-0',{gifts:1});
  const t=await step();
  expect(riskNotice(t,book,'hide:swap:0')).toBe('响纸掩护 · 不起疑');
  await step('hide:swap:0');
  expect(book.gifts).toBe(0);
  expect(book.lastTell).toEqual({});
  const raised=await step('raise:10');
  expect(riskNotice(raised,book,'hide:read:2')).toBe('');
  const read=await step('read:2');
  expect(read.beat?.words).toContain('红光');
  expect(book.lastTell).toEqual({kai:'read'});
  expect(book.watched).toEqual({kai:1});
 });

 it('摘下袖扣的公平桌不会给出使用风险，也不能用响纸绕过',async()=>{
  const {book,step}=south('audit-0',{watched:{su:2},lastTell:{su:'peek'}},true);
  const t=await step(),before=structuredClone(book);
  expect(riskNotice(t,book,'swap:0')).toBe('');
  expect(riskNotice(t,book,'hide:read:2')).toBe('');
  await expect(step('hide:read:2')).rejects.toThrow();
  expect(book).toEqual(before);
 });
});
