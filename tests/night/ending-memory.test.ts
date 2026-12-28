import { expect, it } from 'vitest';
import { paragraphs } from '../../src/night/direction.js';
import { accepts, type Scene } from '../../src/night/model.js';
import { open, type Save } from '../../src/night/session.js';

type Route={
 end:'kai'|'shen';
 seed?:string;
 foldMonday?:boolean;
 tuesday?:string;
 thursday?:string;
 recording?:'both'|'shen'|'lin';
};
async function finish({end,seed='probe-dec28-1',foldMonday=false,tuesday,thursday,recording='lin'}:Route){
 const save:Save={schema:'white-shirt/2',seed,label:'记得哪一手',keys:[]};
 const session=await open(save);
 const scenes:Scene[]=[];
 const path=['go','run',end==='kai'?'fair':'power','deal','bed','old','offer','tie','ask',
  'bride','tell','trick','save','me','no','lin','why','pay','follow','out','show','keep',
  'hide','promise','back','pass','wait','report',end,'seven'];
 for(let i=0;i<240;i++){
  const {page,book}=session.snapshot();
  if(page.kind==='scene'&&page.end){
   expect((await open(save)).snapshot()).toEqual(session.snapshot());
   return {session,save,book,title:page.end,scenes};
  }
  if(page.kind==='scene'&&book.night===7)scenes.push(page);
  const move=book.night===2?tuesday:thursday;
  const prefs=page.kind==='table'
   ?page.result?['leave']:book.night===1&&!foldMonday?['check','call']:[move,'fold','check']
   :accepts(page,'sit')?[move?'sit':book.night===2?'skip':'watch']:path;
  const key=accepts(page,'both')&&accepts(page,'lin')?recording:prefs.find(k=>k&&accepts(page,k));
  if(!key)throw Error('没有预期的选择 '+book.where);
  await session.step(key);save.keys.push(key);
 }
 throw Error('未抵达周日结局');
}

it.each(['both','shen','lin'] as const)('周四的拍摄约定会带到周六，没去南桥不会被说成拍到了本人 · %s',async recording=>{
 const {book}=await finish({end:'kai',recording,foldMonday:true});
 const index=book.lines.findIndex(p=>p.includes('自己的手机镜头'));
 expect(index).toBeGreaterThan(0);
 const line=book.lines[index+1]!;
 expect(line.includes('这回连手也不拍')).toBe(recording==='both');
 expect(line).not.toContain('他让你拍了');
 expect(line).toContain('苏蔓　靠窗那间没装。');
 expect(book.lines[index+2]).toContain('七手');
});

it.each([
 {seed:'probe-dec28-1',foldMonday:true,net:-1},
 {seed:'probe-dec28-1',foldMonday:false,net:2},
 {seed:'yuzhen-24',foldMonday:false,net:0},
])('周一净分 $net，只有真的听过录音才在标题里追究',async route=>{
 const {session,save,title,book}=await finish({end:'kai',...route});
 expect(book.games[0]!.net).toBe(route.net);
 expect(book.lines.some(line=>line.includes('认了录音的账'))).toBe(route.net<0);
 expect(title).toBe(route.net<0?'七点，别拿录音糊弄我':'七点，叫我名字');
 const old=await open({...save,schema:'white-shirt/1'});
 expect(old.snapshot().page).toMatchObject({end:'七点，别拿录音糊弄我',choices:[]});
 await session.step('after-kai');
 expect(book.epilogue).toBe(title);
 expect(session.snapshot().page).toMatchObject({text:expect.stringContaining('最后一通电话')});
});

it.each([
 {tuesday:'swap:0',thursday:undefined,seen:'swap',clue:'响了一声',admit:'换了自己一张牌'},
 {tuesday:'read:1',thursday:undefined,seen:'read',clue:'红光',admit:'牌有多大'},
 {tuesday:'peek:1',thursday:undefined,seen:'peek',clue:'亮点',admit:'偷看了你一张牌'},
 {tuesday:'peek:1',thursday:'read:2',seen:'read',clue:'红光',admit:'牌有多大'},
 {tuesday:'read:1',thursday:'hide:peek:2',seen:'read',clue:'红光',admit:'牌有多大'},
])('沈霁只追问最后察觉的暗手，周二 $tuesday、周四 $thursday',async route=>{
 const {book,scenes,session}=await finish({end:'shen',tuesday:route.tuesday,...(route.thursday?{thursday:route.thursday}:{})});
 expect(book.lastTell.shen).toBe(route.seen);
 expect(book.used).toBe(route.thursday?2:1);
 const question=scenes.find(p=>p.text.includes('你是不是也在拍我'))!;
 const [shen,reply]=paragraphs(question);
 expect(shen).toMatchObject({speaker:'沈霁',text:expect.stringContaining(route.clue)});
 expect(reply).toMatchObject({speaker:'你',text:expect.stringContaining(route.admit)});
 expect(reply!.text).not.toMatch(/[♠♥♦♣]/);
 expect(scenes.some(p=>p.text.includes('哪一手')&&p.text.includes('缝个兜'))).toBe(true);
 for(const k of ['after-shen','message','go','visit'])await session.step(k);
 expect(session.snapshot().page).toMatchObject({text:expect.stringContaining('卷帘门')});
 await session.step('go');
 expect(session.snapshot().page).toMatchObject({text:expect.stringContaining('小兜在左边')});
});

it('周四只用了响纸遮掩的暗手，周日不会被追问',async()=>{
 const {book,scenes}=await finish({end:'shen',thursday:'hide:peek:2'});
 expect(book).toMatchObject({used:1,gifts:1});
 expect(book.lastTell.shen).toBeUndefined();
 expect(scenes.map(p=>p.text).join('')).not.toMatch(/拍我|没拍|缝个兜/);
});
