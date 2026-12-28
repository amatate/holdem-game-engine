import { expect, it } from 'vitest';
import { paragraphs, transcript } from '../../src/night/direction.js';
import { fork, makeJournal } from '../../src/night/journal.js';
import { accepts, type Scene } from '../../src/night/model.js';
import { open, type Save, type SaveSchema } from '../../src/night/session.js';

// The same button, deals and public actions through hand four. Taking the
// fifth costs the call, but there is still time to ride straight to the show.
const four='fold next check check check check next fold next fold';
const five=four+' next check check check check';
const seven=five+' next fold next fold';
type Route={
 schema?:SaveSchema;
 promised?:boolean;
 seed?:string;
 play?:string;
 gear?:'fair'|'power'|'locked';
};

async function door({schema='white-shirt/2',promised=true,seed='probe-dec28-1',play=four,gear='fair'}:Route={}){
 const locked=gear==='locked';
 const save:Save={schema,seed,label:'周六赶场',keys:[
  'go go go run go go go go go',gear==='fair'?'fair deal':'power deal deal','fold leave go bed go',
  'go go go go go old go go go offer go go go go tie go go skip go ask go',
  'go go go go go go bride go go go go go tell go go trick go go go save me go go',promised?'yes':'no','go',
  'go go go go go go go lin go go go watch go go go why go go',
  'go go go pay go go go go ask go go follow go go go go',
  locked?'in swap:0 fold leave':'out',
  'go go go go go go show go go go go go go',locked?'owe':'no','go keep',
  'go go go go go go go hide go go promise go go go go go go go go back go go go go',
  ...(locked?['go']:[]),
  play?'duel '+play+' leave go go':'pass go',
 ].join(' ').split(' ')};
 const journal=makeJournal();
 const game=await open(save,undefined,(shot,key)=>{
  journal.record(shot,key);
  const {book,page}=shot;
  if(book.night!==6)return;
  if(accepts(page,'duel')&&page.kind==='scene'){
   expect(page.text.includes('18:42')).toBe(schema==='white-shirt/2'&&promised);
  }
  if(page.kind==='table'){
   expect(page.coverDeadline).toBe(schema==='white-shirt/2'&&promised?true:undefined);
   if(locked)expect(page.fair).toBe(true);
  }
 });
 const {page,book}=game.snapshot();
 expect(accepts(page,'showtime')).toBe(true);
 const step=async(key:string)=>{await game.step(key);save.keys.push(key)};
 return {page,book,game,save,step,journal};
}

async function finish(r:Awaited<ReturnType<typeof door>>,route:'call-ahead'|'showtime'|'wait'){
 const {book,game,step,save}=r;
 const before=structuredClone(book);
 const calls:Scene[]=[];
 await step(route);
 for(let i=0;i<40;i++){
  const {page}=game.snapshot();
  if(page.kind!=='scene')throw Error('离桌后不应另开一局');
  if(book.night===6&&page.cut?.channel==='call')calls.push(page);
  if(accepts(page,'alone')){
   expect(accepts(page,'zhu')).toBe(route==='showtime');
   break;
  }
  await step(accepts(page,'bird')?'bird':accepts(page,'report')?'report':'go');
 }
 expect(book).toMatchObject({games:before.games,debt:before.debt,used:before.used,watched:before.watched,
  gifts:before.gifts,cash:before.cash+60}); // Sunday's luggage reimbursement
 const lines=book.lines.slice(before.lines.length).join('\n');
 expect(lines.includes('七条未接来电')).toBe(route==='wait');
 expect(lines.includes('第六张票对折')).toBe(route==='call-ahead');
 for(const k of ['alone','go','after-alone','go','noodles','go'])await step(k);
 expect(accepts(game.snapshot().page,'ring')).toBe(route==='wait');
 await step('eat');
 expect(game.snapshot().page).toMatchObject({end:'趁热',choices:[['extra-seven','短篇《七》 · 去二楼发牌']]});
 expect((await open(save)).snapshot()).toEqual(game.snapshot());
 return {calls,lines};
}

it('第四手 101 分未获免租，能打给祝铃。回到离桌选择仍可走旧的失约路线',async()=>{
 const r=await door();
 expect(r.book.where).toContain('18:42');
 expect(r.book.games.at(-1)).toMatchObject({hands:4,net:1,roomWon:false});
 expect(r.page.choices.map(c=>c[0])).toEqual(['showtime','wait','call-ahead']);
 const {calls,lines}=await finish(r,'call-ahead');
 expect(calls.map(p=>paragraphs(p).map(x=>x.speaker))).toEqual([['你','祝铃'],['','祝铃']]);
 expect(calls.map(transcript).join('')).toContain('两只脚都离地');
 expect(lines).toMatch(/挪了四回缝纫机.+第六张票对折.+换一张/s);
 expect(r.book.notes.filter(line=>line.includes('提前打给祝铃'))).toEqual([expect.stringContaining('18:42')]);
 const point=r.journal.snapshot(r.game.snapshot()).find(p=>p.type==='choice'&&p.reply.includes('先打给祝铃'))!;
 const replay=await open(fork(r.save,point));
 expect(replay.snapshot().page).toEqual(r.page);
 await replay.step('wait');
 expect(replay.snapshot().book.place).toBe('tailor');
});

it('第五手 18:44 不能换人。七手领先赢得包间，18:48 仍可亲自到场',async()=>{
 const late=await door({play:five});
 expect(late.book.where).toContain('18:44');
 await expect(late.game.step('call-ahead')).rejects.toThrow('此处不能这样做');
 const full=await door({play:seven});
 expect(full.book.where).toContain('18:48');
 expect(full.book.games.at(-1)).toMatchObject({hands:7,net:2,roomWon:true});
 expect(accepts(full.page,'call-ahead')).toBe(false);
 const {lines}=await finish(full,'showtime');
 expect(lines).toContain('第一个音');
});

it('第五手未轮到你，对手都弃牌也耗去两分钟',async()=>{
 const r=await door({seed:'probe-dec28-29',play:'fold next check check check fold next fold next fold next'});
 expect(r.journal.snapshot(r.game.snapshot()).filter(p=>p.type==='hand').at(-1)).toMatchObject({
  noTurn:true,result:{handNumber:5},
 });
 expect(r.book.where).toContain('18:44');
 expect(accepts(r.page,'call-ahead')).toBe(false);
});

it.each([{promised:false},{schema:'white-shirt/1'}] as const)('无邀约或旧版没有换人承诺，拒绝伪造指令 %j',async route=>{
 const r=await door(route);
 expect(r.page.choices.map(c=>c[0])).toEqual(['showtime','wait']);
 await expect(r.game.step('call-ahead')).rejects.toThrow();
 await r.step('wait');
 expect(r.book.night).toBe(6);
});

it('跳过包间局，仍可在 18:33 通知。原来的直接离开仍有《趁热》道歉入口',async()=>{
 const r=await door({play:''});
 expect(r.book.where).toContain('18:33');
 expect(accepts(r.page,'call-ahead')).toBe(true);
 await finish(r,'wait');
});

it('摊牌赢得免租后提前打电话，会去南桥搬桌量墙',async()=>{
 const r=await door({seed:'rent-duel-8',play:'call check check check'});
 expect(r.book.games.at(-1)).toMatchObject({hands:1,net:4,roomWon:true});
 const {lines}=await finish(r,'call-ahead');
 expect(lines).toContain('把桌子抬到门口');
});

it.each(['power','locked'] as const)('使用暗手或被要求收起袖扣仍按手数判定 · %s',async gear=>{
 const r=await door({gear,play:gear==='power'?'peek:1 '+four:four});
 expect(r.book.watched.su).toBe(gear==='power'?1:2);
 expect(r.book.where).toContain('18:42');
 await finish(r,'call-ahead');
});
