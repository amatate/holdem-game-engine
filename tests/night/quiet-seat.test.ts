import { describe, expect, it } from 'vitest';
import { felt } from '../../src/night/felt.js';
import { accepts, newBook, type Table } from '../../src/night/model.js';
import { sit, type Memory } from '../../src/night/table.js';
import { quietGesture } from '../../src/night/voices.js';

const coin='林岚用小指拦住滚向桌缝的硬币。';
const play=(t:Table)=>t.result?accepts(t,'next')?'next':'leave':accepts(t,'check')?'check':'call';

async function tailor(seed:string){
 const b=newBook(),memory:Memory=new Map();
 b.place='tailor';
 // Carry the same witnessed hands and previously spoken lines as a chapter.
 const warm=sit(b,seed,memory,{title:'帘子后面的牌',people:['shen'],limit:5});
 let p=await warm.next();
 while(!p.done){
  if(p.value.kind!=='table')throw Error('expected a table');
  p=await warm.next(play(p.value));
 }
 const trio=sit(b,seed,memory,{title:'周四三人桌',people:['lin','shen'],limit:6});
 const step=async(key?:string):Promise<Table>=>{
  const page=await (key===undefined?trio.next():trio.next(key));
  if(page.done||page.value.kind!=='table')throw Error('expected a table');
  return page.value;
 };
 return {b,step};
}

describe('桌边安静的一拍',()=>{
 it('沈霁叙旧后，林岚只在免费过牌的空档拦一次硬币，不能盖住下注和结算',async()=>{
  const {b,step}=await tailor('rhythm-34');
  let t=await step(),seen=0;
  expect(t.beat).toMatchObject({who:'shen',recalls:true});
  for(let n=0;n<45;n++){
   if(t.beat?.words===coin){
    seen++;
    expect(t.beat).toEqual({who:'lin',words:coin,move:true});
    expect([t.view.handNumber,t.view.street]).toEqual([2,'flop']);
    expect(t.legal?.check).toBeTruthy();
    expect(t.view.seats.every(s=>s.status==='active')).toBe(true);
    expect(t.log).toHaveLength(2);
    expect(felt(t,b)).toContain(coin);
    for(const frame of t.frames)expect(felt(t,b,frame)).not.toContain(coin);
   }
   if(t.result)expect(t.beat).toBeNull();
   if(t.view.handNumber===2&&t.view.street==='turn'&&!t.result){
    expect(t.legal?.call?.pay).toBe(3);
    expect(felt(t,b)).toContain('沈霁 · 下注 3');
   }
   if(play(t)==='leave')break;
   t=await step(play(t));
  }
  expect(seen).toBe(1);
  expect(t.result?.handNumber).toBe(4);
  expect(t.result?.seats[0]?.finalStack).toBe(0);
 },20000);

 it('玩家先搭话时不插入手势，下一手仍能出现；话题和牌局不因手势而前进',async()=>{
  const {step}=await tailor('rhythm-34');
  let t=await step();
  while(t.view.handNumber===1)t=await step(play(t));
  t=await step('talk:lin');
  expect(t.beat).toMatchObject({who:'lin',move:false});
  while(t.view.handNumber===2){
   expect(t.beat?.words).not.toBe(coin);
   t=await step(play(t));
  }
  const question=t.choices.find(([id])=>id==='talk:lin');
  t=await step('call');
  expect(t.view.street).toBe('flop');
  expect(t.beat?.words).toBe(coin);
  expect(question).toBeDefined();
  expect(t.choices.find(([id])=>id==='talk:lin')).toEqual(question);
  const view=t.view;
  t=await step('talk:lin');
  expect(t.view).toEqual(view);
  expect(t.beat).toMatchObject({who:'lin',move:false});
 },20000);

 it('出价的人先说话，已经弃牌的人不接第二个动作',async()=>{
  const {step}=await tailor('rhythm-0');
  let t=await step();
  t=await step('call');
  expect(t.frames.slice(-2).map(f=>f.effect)).toEqual(['bet','fold']);
  expect(t.beat).toMatchObject({who:'lin',words:'这个价。'});
  while(t.view.handNumber<3)t=await step(play(t));
  expect(t.view.seats[2]?.status).toBe('folded');
  t=await step('call');
  expect(t.legal?.check).toBeTruthy();
  expect(t.beat).toBeNull();
 },20000);

 it('地点和同桌同时吻合才用场景道具',()=>{
  expect(quietGesture('bridge','su','kai')).toMatchObject({who:'su',move:true,words:expect.stringContaining('登记本')});
  expect(quietGesture('side-room','su','lin')?.words).toContain('林岚');
  expect(quietGesture('side-room','lin','su')?.words).toContain('笔');
  expect(quietGesture('side-room','su','kai')).toBeNull();
  expect(quietGesture('tailor','lin','zhu')).toBeNull();
  expect(quietGesture('room','lin','shen')).toBeNull();
 });
});
