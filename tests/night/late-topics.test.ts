import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {open,type Save} from '../../src/night/session.js';
import {accepts,type Who} from '../../src/night/model.js';
import {makeJournal} from '../../src/night/journal.js';
import {memoriesOf} from '../../src/night/notebook.js';
import {felt} from '../../src/night/felt.js';
import {lateQuestion} from '../../src/night/voices.js';

async function chapter(schema:Save['schema'],engage:boolean,seed:string){
 const save:Save={schema,seed,label:'没问完的事',keys:[]};
 const journal=makeJournal();
 const game=await open(save,undefined,journal.record);
 const heard=new Set<Who>();
 let offered=0;
 const answers=/先生，婚……哎，别挂|你刚说了个“婚”字/;
 for(let i=0;i<430;i++){
  const {book:b,page:p}=game.snapshot();
  if(p.kind==='scene'&&b.night===6&&accepts(p,'duel')){
   const pages=journal.snapshot(game.snapshot());
   const text=b.lines.join('\n');
   expect(answers.test(text)).toBe(heard.has('kai'));
   expect(text.includes('今儿骂人不用扭头')).toBe(heard.has('shen'));
   expect(text.includes('第三回我就该直说找你')).toBe(heard.has('su'));
   for(const who of heard){
    const pair=lateQuestion(who,'river',new Set())!;
    expect(memoriesOf(who,pages).some(e=>e.quote===pair[1])).toBe(true);
   }
   if(engage){
    const copy=makeJournal();
    const same=await open(save,undefined,copy.record);
    expect(same.snapshot()).toEqual(game.snapshot());
    expect(copy.snapshot(same.snapshot())).toEqual(pages);
   }
   return {heard:[...heard],offered,keys:save.keys.filter(k=>!k.endsWith(':late')),cash:b.cash,games:b.games};
  }
  const options=p.choices.map(c=>c[0]);
  const extra=options.find(k=>k.endsWith(':late'));
  if(extra){
   if(p.kind!=='table')throw Error('expected a table');
   offered++;
   const who=extra.split(':')[1] as Who;
   expect(schema).toBe('white-shirt/2');
   expect(heard.has(who)).toBe(false);
   expect(p.view.seats[p.people.indexOf(who)+1]!.status).toBe('active');
   expect(p.view.street==='river'||(p.view.street==='turn'&&who!=='lin'&&who!=='shen')).toBe(true);
   expect(options).toContain('talk:'+who);
   expect(felt(p,b)).toContain('ft-new-topic');
   if(engage){
    heard.add(who);
    const old=structuredClone(p);
    await game.step(extra);save.keys.push(extra);
    const {page:q}=game.snapshot();
    if(q.kind!=='table')throw Error('left the table');
    expect(q.view).toEqual(old.view);
    expect(q.legal).toEqual(old.legal);
    expect(q.abilities).toEqual(old.abilities);
    expect(q.frames).toHaveLength(0);
    expect(q.beat).toMatchObject({who,words:lateQuestion(who,'river',new Set())![1]});
    expect(q.choices.some(([k])=>k.startsWith('talk:'))).toBe(false);
    await expect(game.step(extra)).rejects.toThrow();
    continue;
   }
  }
  const prefs=p.kind==='table'?['next','leave','check','call']:
   ['fair','deal','bed','old','offer','tie','sit','ask','bride','tell','trick','test','me','no','lin','why','pay','follow','in','show','keep','hide','promise','back','go'];
  const k=prefs.find(k=>accepts(p,k))??options[0]!;
  await game.step(k);save.keys.push(k);
 }
 throw Error('没有走到周六');
}

it('这手不搭话，话题留到下次再问；问完不能重问',()=>{
 for(const w of ['kai','shen','zhu','lin','su'] as const){
  expect(lateQuestion(w,'flop',new Set())).toBeUndefined();
  const [question,reply]=lateQuestion(w,'river',new Set())!;
  expect(question.length).toBeLessThan(18);
  expect(lateQuestion(w,'river',new Set([reply]))).toBeUndefined();
 }
 expect(lateQuestion('mo','river',new Set())).toBeUndefined();
});

it('晚些再问五位客人，不改出牌与生活费。旧版不增指令',async()=>{
 const seed='after-cards-1';
 const quiet=await chapter('white-shirt/2',false,seed);
 const ask=await chapter('white-shirt/2',true,seed);
 expect(ask.heard).toEqual(['kai','shen','zhu','lin','su']);
 expect(quiet.offered).toBeGreaterThan(ask.offered);
 expect(ask).toMatchObject({keys:quiet.keys,cash:quiet.cash,games:quiet.games});
 const legacy=await chapter('white-shirt/1',false,seed);
 expect(legacy.offered).toBe(0);
},30000);

it('旧档问过名片才认得旧地址。周一换个话题，阿凯能把袖扣的疑问留到周五',async()=>{
 const old:Save=JSON.parse(readFileSync(new URL('../fixtures/white-shirt-cuff-chat.json',import.meta.url),'utf8'));
 const original=await open(old);
 const {page,book}=original.snapshot();
 expect(page).toMatchObject({text:expect.stringContaining('你问过阿凯'),choices:[['go','继续']]});
 const keys=old.keys.slice();
 keys[keys.indexOf('talk:kai')]='talk:kai:late';
 const other=await open({...old,keys});
 const branch=other.snapshot();
 expect(branch.book.games).toEqual(book.games);
 expect(branch.book.watched).toEqual(book.watched);
 expect(branch.book.wallet).toEqual(book.wallet);
 expect(branch.book.lines.join('')).not.toContain('你问过阿凯，干吗拿名片垫椅脚');
 expect(branch.page.choices.map(([id])=>id)).toEqual(['take','map']);
 await original.step('go');
 expect(original.snapshot().page).toEqual(branch.page);
},30000);
