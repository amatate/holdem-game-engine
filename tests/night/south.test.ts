import { describe, expect, it } from 'vitest';
import { southTable } from '../../src/night/south.js';
import { fork, makeJournal } from '../../src/night/journal.js';
import { accepts, newBook, type Table } from '../../src/night/model.js';
import { open, type Save } from '../../src/night/session.js';
import { felt } from '../../src/night/felt.js';

// This existing route to South Bridge has no optional reply in it. The
// player sits on the button and folds before investing a single chip.
const path:Record<number,string>={
 3:'run',9:'fair',10:'deal',11:'fold',12:'leave',14:'bed',21:'old',25:'offer',30:'tie',
 33:'skip',35:'ask',43:'bride',49:'tell',52:'trick',56:'save',57:'me',60:'no',69:'lin',
 73:'watch',77:'why',83:'ride',89:'ask',92:'follow',97:'in',98:'fold',
};
const slot=():Save=>({schema:'white-shirt/2',seed:'reader11-2',label:'南桥',
 keys:Array.from({length:99},(_,i)=>path[i]??'go')});
function hand(page:unknown){
 if((page as Table)?.kind!=='table')throw Error('应仍坐在同一桌');
 return page as Table;
}

describe('南桥 · 这一手算不算',()=>{
 it.each([
  ['cash-0','还差 5 块',295],['cash-1','刚赢了 10 块',310],
 ] as const)('按 %s 的实际输赢说话，盒子里的钱只兑回一次',async(seed,remark,finalStack)=>{
  const b=Object.assign(newBook(),{night:5,place:'bridge' as const});
  const t=southTable(b,seed,new Map(),true);
  const action=async(k?:string)=>k?await t.next(k):await t.next();
  let p=hand((await action()).value);
  while(!p.result)p=hand((await action(accepts(p,'check')?'check':'call')).value);
  expect(p.result.seats[0]?.finalStack).toBe(finalStack);
  expect(felt(p,b)).toContain('data-do="box"');
  for(const k of ['box','go','go','press','go','go'])await action(k);
  expect(b.cash).toBe(300);
  expect(b.lines.join('')).toContain(remark);
  expect(b.lines.join('')).not.toContain('三千');
  const step=await action('cash-out');
  expect(step).toMatchObject({done:true,value:{net:finalStack-300,box:{cover:false,stay:false}}});
  expect(b.cash).toBe(300+finalStack);
  expect(b.games).toHaveLength(1);
 });

 it.each(['lie','press'])('%s · 打开盒子后存档、重选、离桌或接着打，第一手均只入账一次',async(reply)=>{
  const save=slot();
  const ledger=makeJournal();
  const t=await open(save,undefined,ledger.record);
  const now=t.snapshot;
  const paid=now().book.cash;
  const step=async(k:string)=>{await t.step(k);save.keys.push(k)};
  const count=()=>ledger.snapshot(now()).filter(p=>p.type==='hand'&&p.day===5).length;
  expect(count()).toBe(1);
  expect(hand(now().page).result?.seats[0]).toMatchObject({net:0,invested:0,finalStack:300});
  await step('box');await step('go');
  expect(now().page).toMatchObject({kind:'scene',cut:{art:'tray'}});
  expect(now().book.lines.at(-1)).toContain('一分没下');
  await step('go');await step(reply);
  await expect(t.step('next')).rejects.toThrow();
  await step('go');await step('go');
  expect(now().book.cash).toBe(paid);
  expect(now().page.choices.find(([k])=>k==='cash-out')?.[1]).toContain('300');
  expect((await open(save)).snapshot()).toEqual(now());
  const forkAt=ledger.snapshot(now()).find(p=>p.type==='choice'&&p.day===5&&save.keys[p.at]===reply)!;
  const alt=await open(fork(save,forkAt));
  expect(accepts(alt.snapshot().page,reply==='lie'?'press':'lie')).toBe(true);
  expect(alt.snapshot().book.cash).toBe(paid);
  const base=await open(slot());
  await base.step('next');
  const second=await open(save);
  await second.step('deal-on');
  const secondHand=hand(second.snapshot().page);
  const echo=reply==='lie'?'两只脚':'贴着纸';
  expect(secondHand.beat?.words).toContain(echo);
  expect(secondHand.log.at(-1)).toContain(echo);
  expect(felt(secondHand,second.snapshot().book)).toContain('kai-shame.webp');
  expect(secondHand).toEqual({...base.snapshot().page,beat:secondHand.beat,log:secondHand.log});
  expect(secondHand.view.handNumber).toBe(2);
  expect(second.snapshot().book.cash).toBe(paid);
  await step('cash-out');
  expect(now().book.cash).toBe(paid+300);
  for(let i=0;i<12&&!accepts(now().page,'show');i++)await step('go');
  expect(accepts(now().page,'show')).toBe(true);
  expect(now().book.lines.slice(-4).join('')).toContain(reply==='lie'?'你还“对”':'少打一把');
  expect(count()).toBe(1);
  expect((await open(save)).snapshot()).toEqual(now());
 });

 it('旧版或有人已出局时不拦住原有结算',async()=>{
  const legacy=await open({...slot(),schema:'white-shirt/1'});
  expect(accepts(legacy.snapshot().page,'box')).toBe(false);
  const t=southTable(newBook(),'cash-1',new Map(),true);
  await t.next();
  const result=hand((await t.next('allIn')).value);
  expect(result.result?.seats.some(r=>r.finalStack===0)).toBe(true);
  expect(accepts(result,'box')).toBe(false);
  expect(accepts(result,'leave')).toBe(true);
 });
});
