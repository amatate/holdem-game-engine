import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { newBook, accepts, type Place, type Table, type Who } from '../../src/night/model.js';
import { sit, type Memory } from '../../src/night/table.js';
import { conversation, reaction, tell, type Cue } from '../../src/night/voices.js';

const tables:[string,Who[],number,Place][]=[
 ['叫早赌约',['kai'],4,'room'],
 ['帘子后面的牌',['shen'],5,'tailor'],
 ['化妆间',['zhu'],3,'side-room'],
 ['周四三人桌',['lin','shen'],6,'tailor'],
 ['南桥 · 靠门的椅子',['su','kai'],8,'bridge'],
 ['周四的包房',['su','lin'],7,'side-room'],
];
const empty={hands:0,actions:0,raises:0,calls:0,folds:0,aggressiveHands:0};
function choose(t:Table,mode:string){
 const talk=t.choices.filter(([id])=>id.startsWith('talk:'));
 const ask=talk.find(([id])=>id==='talk:kai'||id==='talk:shen'||id==='talk:su')??talk[0];
 if(ask)return ask[0];
 if(t.result)return accepts(t,'next')?'next':'leave';
 if(mode==='raise'&&t.legal?.raiseTo)return 'raise:'+t.legal.raiseTo.min;
 return [mode,'check','call'].find(k=>accepts(t,k))!;
}

describe('桌边对白与重逢',()=>{
 it('旧版三条固定输入仍可走完六桌，重逢不复读，结算不再问是否跟注',async()=>{
  // Recorded from 16c57bc before rewriting dialogue. Do not include new speech,
  // but do include every command id, legal amount, visible card and playback frame.
  const digest=createHash('sha256');
  let commands=0;
  for(const mode of ['call','fold','raise']){
   const b={...newBook(),powers:true,gifts:2},memo:Memory=new Map();
   const lines=new Set<string>();
   for(const [title,people,limit,place] of tables){
    b.place=place;
    const table=sit(b,'smoke',memo,{title,people,limit,cash:place==='bridge'});
    let step=await table.next();
    let overage=0;
    while(!step.done){
     const p=step.value;
     if(p.kind!=='table')throw Error('table expected');
     const key=choose(p,mode);
     expect(accepts(p,key)).toBe(true);
     // The released view counted only matchable chips. Reconstruct that
     // presentation bug here to keep the original golden digest untouched.
     // Separately require chip conservation for every corrected frame.
     const v=p.view,stake=(people.length+1)*(p.cash?300:100);
     const cap=v.seats[0]!.committedHand+(p.legal?.call?.pay??0);
     const legacy=p.result?0:v.seats.reduce((sum,s)=>sum+Math.min(s.committedHand,cap),0);
     expect(v.seats.reduce((sum,s)=>sum+s.stack,v.potTotal)).toBe(stake);
     const prior=p.frames.map(f=>{
      expect(f.view.seats.reduce((sum,s)=>sum+s.stack,f.view.potTotal)).toBe(stake);
      return {...f,view:{...f.view,potTotal:f.view.potTotal-overage}};
     });
     overage=v.potTotal-legacy;
     digest.update(JSON.stringify([key,{...v,potTotal:legacy},p.legal,prior,p.choices.map(([k])=>k),p.result,p.abilities,b.cash]));
     if(p.result)expect(p.beat).toBeNull();
     if(p.beat){
      expect(lines.has(p.beat.words),p.beat.words).toBe(false);
      lines.add(p.beat.words);
     }
     if(++commands>407)throw Error('command sequence diverged');
     step=await table.next(key);
    }
   }
   expect(lines.size).toBeGreaterThanOrEqual(50);
  }
  expect(commands).toBe(407);
  expect(digest.digest('hex')).toBe('e850c54821261a2e5f18d4d78225812e145dfe37126a733ba223eb9e8e100900');
 },25000);

 it('阿凯换座后回忆我之前的弃牌，苏蔓不会继承，重逢也不重问闹钟',async()=>{
  const memo:Memory=new Map(),b=newBook();
  const intro=sit(b,'round-0',memo,{title:'叫早赌约',people:['kai'],limit:2});
  await intro.next();
  for(const k of ['talk:kai','fold','next','fold','leave'])await intro.next(k);
  b.place='bridge';
  const south=sit(b,'round-0',memo,{title:'南桥 · 靠门的椅子',people:['su','kai'],limit:2,cash:true});
  const first=await south.next();
  if(first.done||first.value.kind!=='table')throw Error('no opening');
  expect(first.value.beat?.who).toBe('kai');
  expect(first.value.beat?.words).toContain('扔');
  expect(memo.get('su')!.mem.evidence(0,1).hands).toBe(0);
  expect(memo.get('kai')!.mem.evidence(0,1).folds).toBe(2);
  expect(first.value.choices.find(([k])=>k==='talk:kai')?.[1]).toContain('名片');
  expect(memo.get('su')!.spoken.size).toBe(0);
 });

 it('只有亲眼见过的高牌施压才可提起，主动发言只用一次',()=>{
  const cue:Cue={w:'lin',place:'tailor',seen:new Set(),first:true,prior:empty,history:empty,
   acted:undefined,heroRaised:false,raisedTwice:false,bareHighCard:false};
  expect(reaction(cue)?.words).not.toContain('高牌');
  cue.bareHighCard=true;
  expect(reaction(cue)?.words).toContain('高牌');
  expect(reaction(cue)?.words).not.toContain('高牌');
 });

 it('赢输提示引用上一手净额，猜疑优先；台词只在回答后换题',()=>{
  const seen=new Set<string>();
  const ask=(net:number,level=0)=>conversation('shen','tailor',['shen'],seen,level,{hand:1,net,bigBlind:2});
  const q=ask(-41);
  expect(q[0]).toContain('亏了 41');
  expect(ask(-41)).toEqual(q);
  expect(ask(23)[0]).toContain('赢了 23');
  expect(ask(23,2)[0]).not.toContain('23');
  seen.add(q[1]);
  expect(ask(-41)[0]).not.toContain('41');
 });

 it('同人三次起疑动作递进，满三格才锁定',()=>{
  for(const w of ['kai','shen','lin','mo','zhu','su'] as const){
   const beats=[1,2,3].map(n=>tell(w,'peek',n));
   expect(new Set(beats.map(b=>b.words.split('。')[1])).size).toBe(3);
   expect(beats.map(b=>b.words.includes('封锁'))).toEqual([false,false,true]);
  }
 });
});
