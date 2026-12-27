import { expect, it } from 'vitest';
import { afterZhu } from '../../src/night/after-zhu.js';
import { blocking, paragraphs, transcript } from '../../src/night/direction.js';
import { accepts, newBook, type Book, type Page, type Scene, type Table } from '../../src/night/model.js';
import { decodeSave, encodeSave, type Save } from '../../src/night/storage.js';
import { sit, type Memory } from '../../src/night/table.js';

type Options=Partial<Parameters<typeof afterZhu>[3]>&{
 seed?:string; book?:Partial<Book>; memo?:Memory;
};
function begin({seed='encore-0',book={},memo=new Map(),cue='bird',accomplice='cover'}:Options){
 const b:Book={...newBook(),night:7,epilogue:'第七张票',cash:41,debt:300,gifts:1,notes:['上周的账'],...structuredClone(book)};
 return {b,run:afterZhu(b,seed,memo,{cue,accomplice})};
}
async function play(path:string[],options:Options={}){
 const save:Save={schema:'white-shirt/2',seed:options.seed??'encore-0',label:'再来一个',keys:[]};
 const {b,run}=begin(options);
 const pages:Page[]=[],scenes:Scene[]=[],tables:Table[]=[];
 let step=await run.next(),at=0;
 while(!step.done&&pages.length<80){
  const page=step.value;
  pages.push(page);
  if(page.kind==='scene'){
   scenes.push(page);
   const rows=paragraphs(page);
   expect(page.cut?.focus).toBeTruthy();
   expect(rows.length).toBeLessThanOrEqual(3);
   if(page.cut?.parts)expect(page.cut.parts).toHaveLength(rows.length);
   for(const row of rows)expect(row.who).toBe(row.speaker==='祝铃'?'zhu':'');
   if(page.end){
    expect(page.end).toBe('再来一个');
    expect(page.choices).toEqual([]);
    expect(at).toBe(path.length);
    expect(b).toMatchObject({cash:41,debt:300,night:7,goal:'番外完',epilogue:'第七张票'});
    expect(b.notes[0]).toBe('上周的账');
    expect(b.lines).toEqual(scenes.map(transcript));
    expect((await run.next('go')).done).toBe(true);
    return {b,save,pages,scenes,tables,end:page,text:b.lines.join('\n')};
   }
  }else{
   tables.push(page);
   expect(page).toMatchObject({cash:false,title:'再来一个',limit:2,people:['zhu'],view:{smallBlind:1,bigBlind:2}});
  }
  const key=page.kind==='scene'&&accepts(page,'go')?'go':path[at++];
  if(!key||!accepts(page,key))throw Error('无效指令 '+key+' / '+JSON.stringify(page.choices));
  save.keys.push(key);
  step=await run.next(key);
 }
 throw Error('未正常谢幕');
}

it.each([
 {cue:'front',accomplice:'trade',stage:'我妈上礼拜给你派的活儿',meal:'上次是鸡腿'},
 {cue:'snap',accomplice:'tell',stage:'他说他爸回来了',meal:'新娘她妈在门外哭'},
 {cue:'bird',accomplice:'cover',stage:'十一秒',meal:'戒指确实找到了'},
] as const)('周三 $accomplice 和周六 $cue 只说亲历，试听不生成牌局',async({cue,accomplice,stage,meal})=>{
 const r=await play(['listen','no'],{cue,accomplice});
 expect(r.text).toContain(stage);
 expect(r.text).toContain(meal);
 expect(r.text.match(/上次是鸡腿|新娘她妈在门外哭|戒指确实找到了/g)).toHaveLength(1);
 expect(r.text.match(/我妈上礼拜给你派的活儿|他说他爸回来了|十一秒|线钱我给了/g)).toHaveLength(1);
 expect(r.text).not.toMatch(/师傅拎着钥匙|一把就|再洗一遍|出师了|指缝/);
 expect(r.tables).toEqual([]);
 expect(r.b.games).toEqual([]);
 expect(r.b.notes).toEqual(['上周的账']);
 expect(r.end.text).toContain('毛豆');
});

it('放早后可以认错，也可以只理线。提前离开不强行试听或录音',async()=>{
 const told=await play(['own','out'],{cue:'count'});
 expect(told.text).toContain('礼拜六是我按早了');
 expect(told.text).toContain('试音那句是我瞎说的');
 expect(told.text).not.toMatch(/停车券|红灯亮了/);
 const helped=await play(['step','listen','no'],{cue:'count'});
 expect(helped.text).toContain('又把踏板往自己这边挪');
 expect(helped.text).not.toMatch(/礼拜六是我按早了|试音那句是我瞎说的/);
 for(const r of [told,helped]){
  expect(r.b.where).toContain('下周二');
  expect(r.end.text).toContain('她自己跑了半个场');
  expect(r.scenes.some(p=>p.cut?.channel)).toBe(false);
 }
});

it.each([
 {permission:'plant',line:'鲈鱼',later:true},
 {permission:'named',line:'没来那位',later:true},
 {permission:'live',line:'开始呼吸',later:false},
 {permission:'no',line:'毛豆',later:false}
])('四种许可各自收尾，$permission 只在授权后录一遍',async({permission,line,later})=>{
 const r=await play(['own','listen',permission],{cue:'count'});
 const ask=r.scenes.findIndex(p=>accepts(p,'plant'));
 expect(ask).toBeGreaterThan(0);
 expect(r.scenes.slice(0,ask+1).every(p=>!p.cut?.channel&&!p.text.includes('红灯亮了'))).toBe(true);
 expect(r.text.match(/礼拜六是我按早了/g)).toHaveLength(1);
 expect(r.text.includes('红灯亮了')).toBe(later);
 expect(r.text.includes('请一位今晚没能来')).toBe(permission==='named');
 expect(r.text.includes('拔下录音机的电池')).toBe(permission==='live');
 expect(r.scenes.flatMap(p=>p.cut?.channel?[p.cut.channel]:[])).toEqual(later?['voice','message']:[]);
 expect(r.b.where).toContain(later?'下周三':'下周二');
 expect(r.end.text).toContain(line);
 if(later)expect(blocking(r.end).contact).toBe('祝铃');
});

const first=['call','call','call','check'];
const next=['next','check','check','call','check','check','call'];
it.each([
 {seed:'encore-0',actions:first,nets:[8],ring:'你按下去',remark:'再洗一遍'},
 {seed:'encore-0',actions:[...first,...next],nets:[8,-8],ring:'两根手指一起',remark:'我要的是再发两张牌'},
 {seed:'encore-1',actions:['call','call','call','call'],nets:[0],ring:'两根手指一起',remark:'再洗一遍'},
 {seed:'encore-2',actions:['allIn'],nets:[100],ring:'你按下去',remark:'这段排漏了'},
 {seed:'encore-0',actions:['fold'],nets:[-1],ring:'往那枚筹码上一拍',remark:'再洗一遍'},
])('$seed · 实际净分 $nets 决定谁按铃，首手出局与主动停手分开',async({seed,actions,nets,ring,remark})=>{
 const r=await play(['plain',...actions,'leave','no'],{seed});
 const settled=r.tables.filter(p=>!!p.result);
 expect(settled.map(p=>p.result!.seats[0]!.net)).toEqual(nets);
 expect(accepts(settled[0]!,'next')).toBe(!actions.includes('allIn'));
 expect(r.b.games).toEqual([{title:'再来一个',cash:false,hands:nets.length,net:nets.reduce((a,n)=>a+n,0)}]);
 expect(r.text).toContain(ring);
 expect(r.text).toContain(remark);
 expect(r.text.match(/再洗一遍|我要的是再发两张牌|这段排漏了/g)).toHaveLength(1);
 expect(r.text).not.toMatch(/红灯亮了|下周三/);
 expect(r.end.text).toContain('毛豆');
});

it('全章纯德州、当场放弃暗手、被盯满三格都不会开启能力，伪造指令也无法入桌',async()=>{
 for(const book of [{powers:false},{powers:true},{powers:true,watched:{zhu:3}}]){
  const r=await play(['plain','fold','leave','no'],{book});
  const allowed=book.powers&&!book.watched;
  const gate=r.scenes.find(p=>accepts(p,'plain'))!;
  expect(accepts(gate,'cuff')).toBe(allowed);
  expect(r.tables.every(p=>p.fair&&p.abilities===null&&!accepts(p,'peek:1'))).toBe(true);
  expect(r.b.used).toBe(0);
  expect(r.b.gifts).toBe(1);
  if(allowed)continue;
  const {run}=begin({book});
  let s=await run.next();
  while(!s.done&&accepts(s.value,'go'))s=await run.next('go');
  await expect(run.next('cuff')).rejects.toThrow('不能这样做');
 }
});

it.each([
 {key:'peek:1',seen:'镜面一闪',level:1},
 {key:'read:1',seen:'指缝里刚才',level:1},
 {key:'swap:0',seen:'袖口刚才',level:2},
])('只复述公开痕迹 $key ，不复述暗手结果',async({key,seen,level})=>{
 const r=await play(['cuff',key,'fold','leave','no'],{book:{powers:true}});
 expect(r.text).toContain(seen);
 expect(r.b.watched.zhu).toBe(level);
 expect(r.b.used).toBe(1);
 expect(r.tables[1]!.beat).toMatchObject({move:true,who:'zhu'});
 expect(r.text.match(/镜面一闪|指缝里刚才|袖口刚才/g)).toHaveLength(1);
});

it('上一桌的痕迹、这桌掩护的动作与桌上没有用过的能力彼此隔开',async()=>{
 const book:Partial<Book>={powers:true,watched:{zhu:2},lastTell:{zhu:'swap'},used:1};
 const hidden=await play(['cuff','hide:read:1','fold','leave','no'],{book});
 expect(hidden.b).toMatchObject({gifts:0,used:2,lastTell:{zhu:'swap'},watched:{zhu:2}});
 expect(hidden.text).toContain('那点碎纸');
 expect(hidden.tables[1]!.beat?.aside).toBe(true);
 const none=await play(['cuff','fold','leave','no'],{book});
 expect(none.b.used).toBe(1);
 expect(none.text).not.toContain('碎纸');
 for(const r of [hidden,none])expect(r.text).not.toMatch(/镜面一闪|指缝里刚才|袖口刚才/);
});

it('只有真的开口问过最后一排才会接她妈妈的话。问句没点、疑心换题，均不算问过',async()=>{
 const asked=await play(['plain','talk:zhu','fold','leave','live']);
 expect(asked.tables[1]!.beat?.words).toContain('送外卖');
 expect(asked.text).toContain('以前就站这儿');
 const silent=await play(['plain','fold','leave','live']);
 expect(silent.text).not.toContain('以前就站这儿');
 const wary=await play(['cuff','swap:0','talk:zhu','fold','leave','live'],{book:{powers:true}});
 expect(wary.tables[2]!.beat?.words).toContain('后台学的');
 expect(wary.text).not.toContain('以前就站这儿');
});

it('真的在化妆间加过注才有这句重逢。实局的公开记忆和牌桌交谈继续累计',async()=>{
 const memo:Memory=new Map();
 const old=sit(newBook(),'backstage',memo,{title:'化妆间',people:['zhu'],limit:3});
 await old.next();
 let step=await old.next('raise:6');
 while(!step.done&&step.value.kind==='table'&&!step.value.result)step=await old.next(step.value.legal?.check?'check':'fold');
 expect((await old.next('leave')).done).toBe(true);
 const r=await play(['plain','talk:zhu','fold','leave','live'],{memo});
 expect(r.tables[0]!.beat).toMatchObject({who:'zhu',recalls:true});
 expect(r.tables[0]!.beat?.words).toContain('化妆间你一加');
 expect(memo.get('zhu')!.mem.evidence(0,2).hands).toBe(2);
 expect(memo.get('zhu')!.spoken.has(r.tables[1]!.beat!.words)).toBe(true);
 const alone=await play(['plain','fold','leave','no']);
 expect(alone.tables[0]!.beat?.recalls).not.toBe(true);
});

it('一次遮掩、两次目击与三级封锁按实际牌局回放，恢复存档可以在红灯亮前改口',async()=>{
 const options:Options={book:{powers:true},cue:'snap',accomplice:'trade'};
 const r=await play(['cuff','peek:1','call','hide:read:1','call','swap:0','call','check','leave','plant'],options);
 expect(r.b).toMatchObject({used:3,gifts:0,watched:{zhu:3},lastTell:{zhu:'swap'}});
 expect(r.text).toContain('袖口刚才');
 expect(r.text).not.toMatch(/镜面一闪|指缝里刚才/);
 expect(r.tables.find(p=>p.beat?.words.includes('暗手封锁'))?.abilities?.availableCommands).toEqual([]);
 const save=decodeSave(encodeSave(r.save))!;
 const {run,b}=begin({...options,seed:save.seed});
 let replay=await run.next();
 for(const [i,key] of save.keys.entries()){
  expect(replay.value).toEqual(r.pages[i]);
  if(key==='plant'){
   replay=await run.next('no');
   break;
  }
  replay=await run.next(key);
 }
 while(!replay.done&&accepts(replay.value,'go'))replay=await run.next('go');
 expect(replay.value).toMatchObject({end:'再来一个',choices:[]});
 expect(b.lines.join('\n')).not.toContain('红灯亮了');
 expect(b.games).toEqual(r.b.games);
 expect(b.gifts).toBe(r.b.gifts);
});
