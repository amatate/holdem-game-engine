import { describe, expect, it } from 'vitest';
import { felt } from '../../src/night/felt.js';
import { accepts, newBook, type Book, type Table } from '../../src/night/model.js';
import { sit, type Memory } from '../../src/night/table.js';
import { conversation, reaction, type Cue } from '../../src/night/voices.js';

function fixture(book:Book,config:Parameters<typeof sit>[3]){
 const game=sit(book,'feel-0',new Map(),config);
 return async(key?:string):Promise<Table>=>{
  const step=await (key===undefined?game.next():game.next(key));
  if(step.done||step.value.kind!=='table')throw Error('expected a live table');
  return step.value;
 };
}
const text=(t:Table,b:Book)=>felt(t,b).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');

describe('桌上轮到谁说话',()=>{
 it('后面的跟注或弃牌不抢走出价者，静默也显示有效出价；盲位和牌面按屏幕格式显示',async()=>{
  const b=newBook();b.place='bridge';
  const step=fixture(b,{title:'南桥 · 靠门的椅子',people:['su','kai'],limit:8,cash:true});
  let p=await step();
  expect(text(p,b)).toContain('小盲 已下 2');
  expect(text(p,b)).toContain('大盲 已下 5');
  p=await step('call');
  expect(p.frames.slice(-2).map(f=>[f.active,f.effect])).toEqual([[1,'bet'],[2,'fold']]);
  expect(p.beat?.who).toBe('su');
  const flip=p.frames.find(f=>f.effect==='communityCardsDealt')!;
  expect(flip.label).toBe('翻牌 · 7c 3h Jd');
  expect(felt(p,b,flip)).toContain('翻牌 · 7♣ 3♥ J♦');
  const paused=felt(p,b,flip,true);
  expect(paused).not.toMatch(/跟注至|加注至|已下 [25]|过牌/);
  expect(paused.match(/未下注/g)).toHaveLength(3);
  expect(felt(p,b,flip)).not.toContain(p.beat!.words);
  for(let i=0;i<30&&!(p.view.handNumber===4&&p.view.street==='flop');i++){
   p=await step(p.result?'next':accepts(p,'check')?'check':'call');
   if(p.view.handNumber===3&&p.view.street==='flop'&&!p.legal?.call)
    expect(text(p,b)).toContain('翻牌 · Q♥ 6♥ 5♣');
  }
  expect(p.frames.slice(-2).map(f=>[f.active,f.effect])).toEqual([[1,'bet'],[2,'call']]);
  expect(p.beat).toBeNull();
  expect(text(p,b)).toContain('苏蔓 · 下注 11');
  const ten=p.frames.find(f=>f.effect==='communityCardsDealt')!;
  expect(felt(p,b,ten)).toContain('翻牌 · 3♥ Q♥ 10♣');
  expect(felt(p,b,ten,true)).not.toMatch(/跟注至|加注至|下注至/);
  p=await step('call');
  expect(p.frames.slice(-2).map(f=>[f.active,f.effect])).toEqual([[1,'bet'],[2,'fold']]);
  expect(p.beat).toMatchObject({who:'su',move:true});
  expect(text(p,b)).toContain('全下到 358');
  expect(text({...p,beat:null},b)).toContain('苏蔓 · 全下到 358');
  expect(p.legal?.call?.pay).toBe(298);
  expect((await step('call')).beat).toBeNull();
 });

 it('两次常规反应后仍可看见当街全下，但不抢玩家选的搭话或暗手',async()=>{
  const b=newBook();b.place='room';b.powers=true;
  const step=fixture(b,{title:'叫早赌约',people:['kai'],limit:4});
  expect((await step()).beat?.move).toBe(true);
  expect((await step('call')).beat?.who).toBe('kai');
  expect((await step('call')).beat).toBeNull();
  const jam=await step('call');
  expect(jam.legal?.call).toMatchObject({pay:82,isAllIn:true});
  expect(jam.beat).toMatchObject({who:'kai',move:true});
  expect(jam.view.seats[1]!.cards).toBeNull();
  const answer=await step('talk:kai');
  expect(answer.beat).toMatchObject({who:'kai',move:false});
  const peek=await step('peek:1');
  expect(peek.beat?.words).toContain('镜面');
  expect(peek.view).toEqual(jam.view);
  expect(b.watched).toEqual({kai:1});
  expect((await step('call')).beat).toBeNull();
 });

 it('小冬发牌时林岚报的是本轮总价，加注和全下不能混淆',()=>{
  const prior={hands:1,actions:1,raises:0,calls:1,folds:0,aggressiveHands:0};
  const cue:Cue={w:'lin',place:'side-room',sisters:true,first:false,seen:new Set(),prior,history:prior,
   acted:undefined,heroRaised:false,raisedTwice:false,bareHighCard:false};
  const acted={type:'playerActed',kind:'raise',seatIndex:1,betTo:13,paid:11,allIn:false} as const;
  expect(reaction({...cue,acted})?.words).toContain('加到 13');
  expect(reaction({...cue,acted})).toBeNull();
  expect(reaction({...cue,acted:{...acted,kind:'bet',betTo:5,paid:5}})?.words).toContain('我下 5。小冬');
  expect(reaction({...cue,acted:{...acted,betTo:100,paid:98,allIn:true}})?.words).toContain('全下');
  expect(reaction({...cue,sisters:false,acted})?.words).not.toContain('数');
 });

 it('沈霁只给同桌的林岚倒茶；番外单挑另有话题和动作',()=>{
  const prior={hands:1,actions:1,raises:0,calls:1,folds:0,aggressiveHands:0};
  const cue:Cue={w:'shen',place:'tailor',first:true,seen:new Set(),prior,history:prior,
   acted:undefined,heroRaised:false,raisedTwice:false,bareHighCard:false};
  const live={...cue,present:['lin','shen'] as const};
  expect(reaction(live)?.recalls).toBe(true);
  expect(reaction(live)?.move).toBe(true);
  const alone={...cue,present:['shen'] as const,seen:new Set(cue.seen)};
  expect(reaction(live)?.words).toContain('给林岚添了茶');
  expect(reaction(alone)?.words).not.toContain('林岚');
  expect(reaction({...alone,fitting:true})?.words).toContain('铅笔');
  expect(conversation('shen','tailor',['shen'],new Set(),0,null,{fitting:true})[0]).toContain('胳膊');
 });

 it('南桥八手问完后，包房空了一个座位也不会重复旧话题',()=>{
  const seen=new Set<string>();
  for(let n=0;n<8;n++)seen.add(conversation('su','bridge',['su','kai'],seen,0,null)[1]);
  for(let n=0;n<7;n++){
   const present=n<2?['su','lin'] as const:['su'] as const;
   const [ask,reply]=conversation('su','side-room',['su','lin'],seen,0,null,{present});
   expect(seen.has(reply)).toBe(false);
   if(n>=2)expect(ask).not.toContain('林岚头上');
   seen.add(reply);
  }
  expect(seen.size).toBe(15);
 });

 it('南桥阿凯出局后才有的加注，苏蔓重逢时只说自己见过的事',async()=>{
  const b=newBook(),memo:Memory=new Map();
  b.place='bridge';
  const g=sit(b,'feel-28',memo,{title:'南桥 · 靠门的椅子',people:['su','kai'],limit:8,cash:true});
  let step=await g.next();
  for(const k of ('call call check check check next call call call call next '+
    'call check check check next call check check check next').split(' '))step=await g.next(k);
  if(step.done||step.value.kind!=='table')throw Error('expected hand five');
  expect(step.value.view.seats[2]!.status).toBe('eliminated');
  expect(accepts(step.value,'talk:kai')).toBe(false);
  for(const k of ['raise:10','check','check','check','leave'])await g.next(k);
  expect(memo.get('kai')!.mem.evidence(0).raises).toBe(0);
  expect(memo.get('su')!.mem.evidence(0).raises).toBe(1);
  b.place='side-room';
  const next=await sit(b,'feel-28',memo,{title:'周四的包房',people:['su','lin'],limit:7}).next();
  if(next.done||next.value.kind!=='table')throw Error('expected rematch');
  expect(next.value.beat).toMatchObject({who:'su',recalls:true});
  expect(next.value.beat?.words).toContain('往里加');
  expect(next.value.beat?.words).not.toContain('阿凯');
 });
});
