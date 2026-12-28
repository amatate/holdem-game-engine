import { describe, expect, it } from 'vitest';
import { lessonDetail, prompt } from '../../src/night/coach.js';
import { counting } from '../../src/night/counting.js';
import { felt } from '../../src/night/felt.js';
import { open, type Save } from '../../src/night/session.js';

const intro='go go go run go go go go go fair learn go go go';
async function lesson(seed:string,actions=''){
 const save:Save={schema:'white-shirt/2',seed,label:'三筒',keys:(intro+' '+actions).trim().split(' ')};
 const game=await open(save);
 function table(){
  const {page}=game.snapshot();
  if(page.kind!=='table')throw Error('expected the practice table');
  return page;
 }
 async function step(key:string){
  await game.step(key);
  save.keys.push(key);
  return table();
 }
 return {game,save,table,step};
}

describe('莫叔的三筒筹码',()=>{
 it('第一手讲明白，第二手让人算，第三手有代价再开口',()=>{
  const say=(round:number,street:'flop'|'turn'|'river',price=0)=>
    prompt({round,street,price,invested:0,allIn:false});
  expect(say(1,'flop')).toContain('看牌型');
  expect(say(1,'turn')).toContain('六张里挑五张');
  expect(say(1,'river')).toContain('亮底');
  expect(say(2,'flop')).toContain('几分');
  expect(say(2,'turn')).toContain('汤');
  const charged:string[]=[];
  for(const street of ['flop','turn','river'] as const){
   expect(say(3,street)).toBe('');
   for(const round of [1,2,3]){
    const words=say(round,street,4);
    expect(words).toContain(' 4 分');
    charged.push(words);
   }
  }
  expect(new Set(charged).size).toBe(9);
 });

 it('要跟到底时每轮都说明剩余筹码，不能说成这轮总投入',()=>{
  for(const round of [1,2,3]){
   const words=prompt({round,street:'river',price:17,invested:40,allIn:true});
   expect(words).toContain(' 17 分');
   expect(words).toMatch(/全下|都押上/);
   expect(words).not.toMatch(/40|57|过牌|建议|胜率/);
  }
 });

 it('遇到再加注只报本轮已放和实际差额',async()=>{
  const {table}=await lesson('rhythm-26','talk:mo raise:4 raise:8');
  const t=table();
  expect(t.view.street).toBe('flop');
  expect(t.view.seats[0]?.committedStreet).toBe(8);
  expect(t.legal?.call).toMatchObject({pay:12,to:20});
  expect(t.beat?.words).toContain('先放的 8 分');
  expect(t.beat?.words).toContain('再添 12 分');
  expect(lessonDetail(t)).toContain('跟注再补 12');
 });

 it('静默时牌桌、算一算和主动搭话仍在，读档后保留相同的公开记录',async()=>{
  const {step,table,game,save}=await lesson('rhythm-0','call call check call retry call call call call retry');
  const start=table();
  expect(start.lesson).toBe(3);
  expect(start.beat?.words).toContain('点「加注」');
  const flop=await step('call');
  expect(flop.legal?.check).toBeTruthy();
  expect(flop.beat).toBeNull();
  expect(flop.log).toEqual(start.log);
  const html=felt(flop,game.snapshot().book);
  expect(html).toContain('轮到你');
  expect(html).not.toContain('「」');
  for(const label of ['看牌型','算一算','搭话'])expect(html).toContain(label);
  expect(counting(flop)?.answer).toBe(0);
  expect(lessonDetail(flop)).toContain('这轮怎么算');
  const resume=(await open(save)).snapshot().page;
  if(resume.kind!=='table')throw Error('expected practice after load');
  expect(resume.beat).toBeNull();
  expect(resume.log).toEqual(flop.log);
  const reply=await step('talk:mo');
  expect(reply.beat).toMatchObject({who:'mo',move:false});
  expect(reply.beat?.words).toBeTruthy();
  expect(reply.legal).toEqual(flop.legal);
  const turn=await step('check');
  expect(turn.legal?.call?.pay).toBe(2);
  expect(turn.beat?.words).toContain(' 2 分');
  const river=await step('call');
  expect(river.legal?.call?.pay).toBe(4);
  expect(river.beat?.words).toContain(' 4 分');
  expect((await step('call')).beat).toBeNull();
  expect(game.snapshot().book).toMatchObject({cash:600,used:0,watched:{}});
 });
});
