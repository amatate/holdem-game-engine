import { describe, expect, it } from 'vitest';
import { felt } from '../../src/night/felt.js';
import { accepts, newBook, type Book, type Table, type Who } from '../../src/night/model.js';
import { sit } from '../../src/night/table.js';

function fixture(people:Who[],book:Partial<Book>={},seed='smoke',fair=false){
 const b={...newBook(),powers:true,...book};
 const g=sit(b,seed,new Map(),{title:'练习',limit:8,people,fair});
 async function step(key?:string):Promise<Table>{
  const next=await (key===undefined?g.next():g.next(key));
  if(next.done||next.value.kind!=='table')throw Error('expected a live table');
  return next.value;
 }
 return {step,b};
}
const art=(html:string)=>html.match(/<span class="ft-art [^>]*><img [^>]*>/g)??[];
const poses=(html:string)=>art(html).map(a=>a.match(/ft-pose-([a-z]+)/)?.[1]);

describe('白衬衫 · 牌桌表情',()=>{
 it.each(['kai','mo','lin','su'] as const)('%s 观察时不张嘴，开口用第二格，结算才向赢家切第三格',async who=>{
  const {step,b}=fixture([who]);
  const open=await step();
  expect(open.beat?.move).toBe(true);
  expect(art(felt(open,b))[0]).toContain('ft-strip ft-pose-gesture');
  const chat=await step('talk:'+who);
  expect(art(felt(chat,b))[0]).toContain('ft-strip ft-pose-talk');
  const settled=await step('fold');
  expect(settled.result!.seats[1]!.net).toBeGreaterThan(0);
  expect(settled.frames.map(f=>f.effect)).toEqual(['fold','uncalledBetReturned','potAwarded']);
  for(const frame of settled.frames){
   const isolated=felt(settled,b,frame);
   expect(poses(isolated)).toEqual(['rest']);
   // The same public frame must render identically with no final packet,
   // even when that packet contains another line, a result or private facts.
   expect(isolated).toEqual(felt(chat,b,frame));
  }
  expect(art(felt(settled,b))[0]).toContain('ft-strip ft-pose-win');
 });

 it('换牌后阿凯保持警觉，三级封锁和随后的提醒都不笑',async()=>{
  const {step,b}=fixture(['kai']);
  await step();
  const swap=await step('swap:0');
  expect(b.watched.kai).toBe(2);
  expect(poses(felt(swap,b))).toEqual(['alert']);
  expect(art(felt(swap,b))[0]).toContain('kai-alert.webp');
  const next=await step('call');
  for(const frame of next.frames)expect(poses(felt(next,b,frame))).toEqual(['alert']);
  const blocked=await step('peek:1');
  expect(blocked.beat?.words).toContain('暗手封锁');
  expect(poses(felt(blocked,b))).toEqual(['blocked']);
  const warned=await step('talk:kai');
  expect(warned.beat?.move).toBe(false);
  expect(art(felt(warned,b))[0]).toContain('kai-alert.webp');
  expect(poses(felt(warned,b))).toEqual(['blocked']);
 });

 it('对手只为自己亲眼看到的暗手警觉，响纸掩护和纯德州不触发',async()=>{
  const {step,b}=fixture(['su','kai'],{gifts:1});
  await step();
  const seen=await step('peek:2');
  expect(poses(felt(seen,b))).toEqual(['rest','alert']);
  const covered=fixture(['su','kai'],{gifts:1});
  await covered.step();
  const hide=await covered.step('hide:peek:2');
  expect(poses(felt(hide,covered.b))).toEqual(['rest','rest']);
  expect(felt(hide,covered.b)).not.toContain('kai-alert');
  const pure=fixture(['kai'],{watched:{kai:3}},'smoke',true);
  expect(poses(felt(await pure.step(),pure.b))).toEqual(['gesture']);
 });

 it.each([['kai','kai-shame'],['shen','shen-regret'],['zhu','zhu-hurt']] as const)('%s 输牌后才有失利表情',async(who,face)=>{
  const {step,b}=fixture([who]);
  let page=await step();
  for(let i=0;i<12&&!page.result;i++)page=await step(accepts(page,'check')?'check':'call');
  expect(page.result!.seats[1]!.net).toBeLessThan(0);
  for(const frame of page.frames)expect(art(felt(page,b,frame)).join('')).not.toContain(face);
  expect(poses(felt(page,b))).toEqual(['loss']);
  expect(art(felt(page,b))[0]).toContain(face+'.webp');
 });

 it('平分零净额时不庆祝，也不提前展示第二次派彩',async()=>{
  const {step,b}=fixture(['mo'],{powers:false},'tie-6');
  let t=await step();
  for(const k of ['call','check','check','check'])t=await step(k);
  expect(t.result!.seats[1]!.net).toBe(0);
  expect(poses(felt(t,b))).toEqual(['rest']);
  for(const f of t.frames)expect(poses(felt(t,b,f))).toEqual(['rest']);
 });
});
