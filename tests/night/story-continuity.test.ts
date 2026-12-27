import { expect, it } from 'vitest';
import { open, type Save } from '../../src/night/session.js';

// Exercise the released save protocol, including the optional call, the
// spectator route and the difference between the sound cue and waiting.
it.each([true,false])('七天连续，叫早方向、旁观和响纸反馈一致，履约 %s',async promised=>{
 const save:Save={schema:'white-shirt/1',label:'旧档',seed:'calendar',keys:[]};
 const session=await open(save);
 const days=new Map<number,string>();
 const choices=['fair','bed','old','skip','trick','save',promised?'yes':'no','watch','work','pay','out',promised?'keep':'cut','promise','pass','showtime','snap','report','zhu'];
 for(let i=0;i<350;i++){
   const {page,book}=session.snapshot();
   if(!days.has(book.night))days.set(book.night,book.where);
   if(page.kind==='scene'&&page.end){
     expect(page.end).toBe('第七张票');
     expect(days.size).toBe(7);
     for(const [day,where] of days)expect(where).toContain('周'+'一二三四五六日'[day-1]);
     const script=book.lines.join('\n');
     expect(script).toContain('七点你拨过去');
     expect(script).toContain('见着林岚');
     expect(script).not.toContain('跟林岚都打上了');
     expect(script).toContain(promised?'谁弹的响纸':'豆浆杯底下');
     expect(script).not.toContain('刚才那十一秒');
     expect(book.gifts).toBe(promised?1:2);
     expect(book.debt).toBe(0);
     expect((await open(save)).snapshot()).toEqual(session.snapshot());
     return;
   }
   const options=page.choices.map(([key])=>key);
   const key=page.kind==='table'?(page.result?'leave':'fold'):choices.find(c=>options.includes(c))??options[0]!;
   await session.step(key);save.keys.push(key);
 }
 throw Error('Story did not finish');
});

it.each(['周一','周五','无'])('阿凯只记得自己第一次看见袖扣的那天 · %s',async when=>{
 const save:Save={schema:'white-shirt/2',seed:'kai-room',keys:[],label:'开局'};
 const session=await open(save);
 const prefs=['power','deal','bed','fix','skip','watch','work','pay','in','take','keep','pass','wait','report','kai','hang'];
 for(let i=0;i<330;i++){
  const {page,book}=session.snapshot();
  if(page.kind==='scene'&&page.end){
   expect(book.watched.kai??0).toBe(when==='无'?0:1);
   const line=book.lines.find(s=>s.includes('那段狗叫')||s.includes('南桥那天，你手一抬')||s.includes('她问我你试了没有'));
   expect(line).toContain(when==='周一'?'那段狗叫':when==='周五'?'南桥那天，你手一抬':'她问我你试了没有');
   return;
  }
  const ids=page.choices.map(c=>c[0]);
  const peek=when==='周一'&&book.night===1?'peek:1':when==='周五'&&book.night===5?'peek:2':'';
  const key=page.kind==='scene'?prefs.find(c=>ids.includes(c))??ids[0]!:
    page.result?'leave':ids.includes(peek)?peek:ids.includes('fold')?'fold':'check';
  await session.step(key);
 }
 throw Error('未到叫早结局');
});
