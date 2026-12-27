import { describe, expect, it } from 'vitest';
import { accepts, newBook, type Book, type Table, type Who } from '../../src/night/model.js';
import { felt } from '../../src/night/felt.js';
import { sit, type Memory } from '../../src/night/table.js';

function fixture(people:Who[]=['kai'], options:Partial<Parameters<typeof sit>[3]>={}, book:Partial<Book>={}, memory:Memory=new Map()) {
  const b={...newBook(),powers:true,...book};
  const game=sit(b,'smoke',memory,{title:'练习',limit:8,people,...options});
  async function step(key?:string):Promise<Table>{
    const response=await (key===undefined?game.next():game.next(key));
    if(response.done||response.value.kind!=='table') throw Error('expected table');
    return response.value;
  }
  return {b,game,step,memory};
}
function choose(t:Table,...keys:string[]){
  const key=keys.find(k=>accepts(t,k));
  if(!key)throw Error('no matching turn for '+JSON.stringify(t.choices));
  return key;
}
const keepsPlaying=(t:Table)=>choose(t,'check','call','next');

describe('白衬衫 · 实际牌桌',()=>{
  it('偷看、响纸读牌和换牌依次生效；私有信息不写进牌谱，下一手清空',async()=>{
    const {b,step}=fixture(['kai'],{},{gifts:1});
    const first=await step();
    expect(first.view.holeCards).toHaveLength(2);
    const peek=await step(choose(first,'peek:1'));
    expect(peek.abilities?.knowledge).toMatchObject([{type:'peek',targetSeatIndex:1}]);
    expect(peek.view.seats[1]?.cards).toBeNull();
    expect(peek.view.log).toEqual(first.view.log);
    expect(peek.abilities?.usedThisDecision).toBe(true);
    expect(accepts(peek,'read:1')).toBe(false);
    expect(b.watched).toEqual({kai:1});
    const follow=await step(keepsPlaying(peek));
    const read=await step(choose(follow,'hide:read:1'));
    expect(read.abilities?.knowledge[1]).toMatchObject({type:'read',street:follow.view.street});
    expect(b.gifts).toBe(0);
    expect(b.watched).toEqual({kai:1});
    const again=await step(keepsPlaying(read));
    const swapped=await step(choose(again,'swap:0'));
    expect(swapped.view.holeCards[0]).not.toEqual(first.view.holeCards[0]);
    expect(swapped.view.holeCards[1]).toEqual(first.view.holeCards[1]);
    expect(swapped.abilities?.charges).toEqual({peek:0,read:0,swap:0});
    expect(b.used).toBe(3);
    expect(b.watched).toEqual({kai:3});
    let t=swapped;
    for(let i=0;i<16&&!t.result;i++)t=await step(keepsPlaying(t));
    expect(t.result?.seats[0]?.holeCards).toEqual(swapped.view.holeCards);
    t=await step(choose(t,'next'));
    expect(t.abilities?.knowledge).toEqual([]);
    expect(t.abilities?.charges).toEqual({peek:0,read:0,swap:0});
    expect(b.cash).toBe(600);
  });
  it('玩家搭话不扣筹码、不多发牌、不推进对手决策；同手只能搭话一次',async()=>{
    const left=fixture(),right=fixture();
    const initial=await left.step(),other=await right.step();
    const spoken=await left.step(choose(initial,'talk:kai'));
    expect(spoken.beat).toMatchObject({who:'kai',move:false});
    expect(spoken.log.length).toBeGreaterThan(1);
    expect(accepts(spoken,'talk:kai')).toBe(false);
    expect(spoken.view).toEqual(other.view);
    expect(spoken.frames).toEqual([]);
    const action=keepsPlaying(spoken);
    const next=await left.step(action),control=await right.step(action);
    expect(next.view).toEqual(control.view);
    expect(next.frames).toEqual(control.frames);
  });
  it.each([{fair:true,powers:true},{fair:false,powers:false}])('纯德州和约定摘袖扣的桌都禁用暗手 %o',async({fair,powers})=>{
    const {step,b}=fixture(['shen'],{fair},{powers,gifts:1});
    const t=await step();
    expect(t.abilities).toBeNull();
    expect(felt(t,b)).not.toContain('ft-watch');
    if(fair&&powers)expect(felt(t,b)).toContain('纯德州');
    expect(accepts(t,'hide:swap:0')).toBe(false);
    expect(accepts(t,'peek:1')).toBe(false);
    await expect(step('hide:swap:0')).rejects.toThrow();
    expect([b.used,b.gifts,b.watched]).toEqual([0,1,{}]);
  });
  it('掩护只记在自己身上，不把声响当成对手指认',async()=>{
    const {step,b}=fixture(['su','kai'],{cash:true},{gifts:2});
    const start=await step();
    const covered=await step(choose(start,'hide:swap:0'));
    expect(covered.beat?.aside).toBe(true);
    expect(covered.log.at(-1)).toMatch(/^掩护 · /);
    expect(b.watched).toEqual({});
    const html=felt(covered,b);
    expect(html).toContain('<strong>掩护</strong>');
    expect(html).not.toContain('ft-lit-seat');
  });
  it('起疑到三格封锁剩余技能，不能伪造响纸命令',async()=>{
    const {step,b}=fixture(['kai'],{},{watched:{kai:2},gifts:1});
    const first=await step();
    const used=await step(choose(first,'peek:1'));
    const after=await step(keepsPlaying(used));
    expect(b.watched.kai).toBe(3);
    expect(accepts(after,'hide:swap:0')).toBe(false);
    await expect(step('hide:swap:0')).rejects.toThrow();
    expect([b.used,b.gifts]).toEqual([1,1]);
  });
  it('南桥扣一次带入，离桌返还余筹。记账不把欠条兑成现金',async()=>{
    const {step,b,game}=fixture(['su','kai'],{cash:true},{cash:565,debt:2850});
    const start=await step();
    expect(b.cash).toBe(265);
    expect(start.view.seats).toHaveLength(3);
    const after=await step(choose(start,'fold'));
    const hero=after.result!.seats[0]!;
    expect(after.result!.seats.reduce((a,c)=>a+c.finalStack,0)).toBe(900);
    const done=await game.next('leave');
    expect(done).toEqual({done:true,value:hero.net});
    expect(b.cash).toBe(565+hero.net);
    expect(b.debt).toBe(2850);
    expect(b.games).toMatchObject([{net:hero.net,cash:true,hands:1}]);
  });
  it('同桌复遇能迁移已目睹的公开行为，初次见面者不共享',async()=>{
    const {game,step,memory}=fixture();
    const t=await step();
    await step(choose(t,'fold'));
    await game.next('leave');
    const second=fixture(['lin','kai'],{title:'重逢'}, {},memory);
    await second.step();
    expect(memory.get('kai')?.seat).toBe(2);
    expect(memory.get('kai')?.mem.evidence(0,1).folds).toBe(1);
    expect(memory.get('lin')?.mem.evidence(0,1).folds).toBe(0);
  });
  it('同一条输入能精确复播，八手都有桌边动作，闲聊不复读',async()=>{
    const run=async()=>{
      const {step}=fixture(['mo']);
      const trace:unknown[]=[],questions=new Set<string>(),beats=new Set<number>();
      let t=await step();
      for(let i=0;i<160;i++){
        trace.push([t.view.handNumber,t.view.holeCards,t.view.log,t.beat,t.result]);
        if(t.beat)beats.add(t.view.handNumber);
        if(t.result&&!accepts(t,'next'))break;
        const question=t.choices.find(([k])=>k.startsWith('talk:'));
        if(question){questions.add(question[1]);t=await step(question[0]);}
        else t=await step(keepsPlaying(t));
      }
      expect(t.view.handNumber).toBe(8);
      expect(beats.size).toBe(8);
      expect(questions.size).toBeGreaterThanOrEqual(4);
      return trace;
    };
    expect(await run()).toEqual(await run());
  },12000);
});

describe('白衬衫 · 公开帧隔离',()=>{
 it('平分底池先付玩家再付莫叔，第二次派彩不提前显示',async()=>{
  const g=sit(newBook(),'tie-6',new Map(),{title:'练习',people:['mo'],limit:1});
  let step=await g.next();
  for(const key of ['call','check','check','check'])step=await g.next(key);
  if(step.done||step.value.kind!=='table')throw Error('expected showdown');
  const t=step.value;
  expect(t.result?.pots[0]).toMatchObject({winnerSeatIndexes:[0,1],awards:[2,2]});
  const pay=t.frames.filter(f=>f.effect==='potAwarded');
  expect(pay.map(f=>[f.active,f.amount,f.view.potTotal,f.label])).toEqual([
   [0,2,2,'你 · 获得 2'],[1,2,0,'莫叔 · 获得 2']
  ]);
  expect(pay[0]!.view.seats[1]!.stack).toBe(98);
  expect(pay[1]!.view.seats[1]!.stack).toBe(100);
 });
 it('三人桌只有被观察者起疑，偷看到的弃牌不进入帧或结算，未跟注部分单独退回',async()=>{
  const {step,b}=fixture(['su','kai']);
  const first=await step();
  const used=await step(choose(first,'peek:2'));
  expect(b.watched).toEqual({kai:1});
  expect(used.abilities?.knowledge[0]).toMatchObject({type:'peek',targetSeatIndex:2});
  const settled=await step(choose(used,'allIn'));
  expect(settled.result?.seats.slice(1).map(s=>s.holeCards)).toEqual([null,null]);
  expect(settled.abilities).toBeNull();
  for(const frame of settled.frames){
    expect(frame.view.seats.slice(1).map(s=>s.cards)).toEqual([null,null]);
    expect(frame.view.potTotal+frame.view.seats.reduce((n,s)=>n+s.stack,0)).toBe(300);
  }
  expect(settled.frames.slice(-2).map(f=>[f.effect,f.amount,f.active])).toEqual([['uncalledBetReturned',98,0],['potAwarded',5,0]]);
  expect(settled.result?.seats[0]).toMatchObject({returned:98,potWon:5,net:3});
 });
});
