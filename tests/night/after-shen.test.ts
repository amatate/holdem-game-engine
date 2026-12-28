import { expect, it } from 'vitest';
import { afterShen } from '../../src/night/after-shen.js';
import { accepts, newBook, type Page, type Table } from '../../src/night/model.js';
import { encodeSave, decodeSave, type Save } from '../../src/night/storage.js';
import { sit, type Memory } from '../../src/night/table.js';

const context={won:false,favor:false,training:null,show:true};
type History=Parameters<typeof afterShen>[3];
function begin(seed:string,history:History=context,wary=0,memo:Memory=new Map()){
 const book=newBook();
 Object.assign(book,{night:7,epilogue:'新乐裁缝铺',powers:true,used:4,gifts:1,cash:42,debt:300,watched:{shen:wary}});
 return {book,it:afterShen(book,seed,memo,history)};
}
async function play(path:string[],number=0,history:History=context,wary=0,memo?:Memory){
 const save:Save={schema:'white-shirt/2',seed:'sleeve-proof-'+number,label:'番外',keys:[]};
 const {book,it}=begin(save.seed,history,wary,memo);
 const pages:Page[]=[],tables:Table[]=[];
 let step=await it.next();
 const keys=path.slice();
 while(!step.done&&pages.length<80){
  const p=step.value;
  pages.push(p);
  if(p.kind==='scene'&&p.end){
   expect(p.end).toBe('你把左手带来');
   expect(p.choices).toEqual([]);
   expect(keys).toEqual([]);
   expect(book).toMatchObject({night:7,goal:'番外完',cash:42,debt:300,powers:true,used:4,gifts:1,watched:{shen:wary}});
   expect(book.where).toContain('下周二');
   expect((await it.next('go')).done).toBe(true);
   return {book,pages,tables,save,text:book.lines.join('\n'),end:p.text};
  }
  if(p.kind==='table'){
   expect(p).toMatchObject({cash:false,limit:3,abilities:null,people:['shen'],view:{smallBlind:1,bigBlind:2}});
   tables.push(p);
  }
  const key=p.kind==='scene'&&p.choices[0]?.[0]==='go'?'go':keys.shift();
  if(!key||!accepts(p,key))throw Error('未到选择 '+key+'，当前为 '+JSON.stringify(p.choices));
  save.keys.push(key);
  step=await it.next(key);
 }
 throw Error('没有谢幕');
}
const game=(pick:string,...actions:string[])=>['ring','visit','deal',pick,...actions,'leave','again'];

it.each([
 {path:['bus'],line:'半块表'},
 {path:['ring','rest'],line:'什么毯子'},
 {path:['message','rest'],line:'半块表'},
 {path:['message','visit','fit'],line:'第五回'},
])('可以不接、不去或只试衣服 $line',async({path,line})=>{
 const route=await play(path);
 expect(route.end).toContain(line);
 expect(route.book.games).toEqual([]);
 expect(route.book.notes).toEqual([]);
});

it('袖扣、试衣和周六的选择只按这次经历回应',async()=>{
 const skipped=await play(game('blank','fold'));
 expect(skipped.text).toContain('立正的尺寸');
 expect(skipped.text).toContain('靠门这把');
 expect(skipped.text).not.toMatch(/玻璃|搬了桌子/);
 const trained=await play(game('blank','fold'),0,{...context,training:0,show:false});
 expect(trained.text).toContain('收一针');
 expect(trained.text).toContain('汽水');
 const helped=await play(game('blank','fold'),0,{...context,won:true,favor:true,show:false},2);
 expect(helped.text).toContain('十条裤腿');
 expect(helped.text).toContain('小兜');
 expect(helped.text).toContain('又隔着布数了一遍');
 expect(helped.text).toContain('咱俩量的那面墙');
 expect(helped.text).not.toContain('汽水');
 const south=await play(game('blank','fold'),0,{...context,won:true});
 expect(south.text).toContain('周四南桥');
 expect(south.text).not.toContain('咱俩量');
});

it.each([
 {number:0,pick:'pick-call',actions:['raise:6','check','check','check'],reply:'沈霁补了 4 分',pot:'你收池 12 分',net:6},
 {number:2,pick:'pick-fold',actions:['raise:6'],reply:'沈霁弃牌',pot:'退回你 4 分。你收池 4 分',net:2},
 {number:3,pick:'pick-raise',actions:['raise:6','call','check','check','check'],reply:'沈霁加到 12',pot:'你收池 24 分',net:12},
 {number:4,pick:'pick-call',actions:['raise:6','check','check','check'],reply:'沈霁补了 4 分',pot:'沈霁收池 12 分',net:-6},
])('纸票只对照公开动作，按实际收池和退款复述 $number',async({number,pick,actions,reply,pot,net})=>{
 const route=await play(game(pick,...actions),number);
 expect(route.text).toContain(reply);
 expect(route.text).toContain(pot);
 expect(route.text).toContain('那么好猜');
 expect(route.end).toContain('你自己');
 expect(route.book.games).toEqual([{title:'袖长五十八',hands:1,cash:false,net}]);
 expect(route.tables.at(-1)?.result?.seats[0]?.net).toBe(net);
 if(pick==='pick-fold')expect(route.tables.at(-1)?.result?.seats[1]?.holeCards).toBeNull();
});

it('猜错、猜中和留白的牌桌完全一致。留白时她没翻票',async()=>{
 const path=['talk:shen','raise:6','check','check','check'];
 const right=await play(game('pick-call',...path));
 const wrong=await play(game('pick-fold',...path));
 const blank=await play(game('blank',...path));
 expect(wrong.tables).toEqual(right.tables);
 expect(blank.tables).toEqual(right.tables);
 expect(wrong.text).toContain('我也猜错了');
 expect(blank.text).toContain('她没翻');
 expect(blank.text).not.toMatch(/猜错|那么好猜/);
});

it.each([
 {number:0,actions:['fold']},
 {number:0,actions:['call','check','check','check']},
 {number:3,actions:['allIn']},
 {number:0,actions:['raise:100']},
 {number:0,actions:['raise:99']},
])('整桌没有三种合法应对，绝不判对错 $actions',async({number,actions})=>{
 const r=await play(game('pick-fold',...actions),number);
 expect(r.text).toContain('西裤熨烫');
 expect(r.text).toContain('三样都能选才算');
 expect(r.text).not.toMatch(/猜错|那么好猜/);
 expect(r.book.notes).toHaveLength(1);
});

it('跨手、跨街和多次出价时只拿第一次有效反应对票',async()=>{
 const post=await play(game('pick-fold','call','raise:4'),0);
 expect(post.text).toContain('翻牌，你下注 4，沈霁弃牌');
 const twice=await play(game('pick-raise','raise:6','raise:18','check','check','check'),3);
 expect(twice.text).toContain('你加到 6，沈霁加到 12');
 expect(twice.text).toContain('你收池 36 分');
 const second=await play(game('pick-call','fold','next','raise:6','check','check','check'),1);
 expect(second.text).toContain('第 2 手 · 翻牌前，你加到 6，沈霁补了 4 分');
 expect(second.book.games[0]).toMatchObject({hands:2,net:5});
});

it('她在上一桌见过的动作可带过来，写纸票不会夺走这段记忆',async()=>{
 const memo:Memory=new Map();
 const old=sit(newBook(),'last-week',memo,{title:'帘子后面的牌',people:['shen'],limit:5});
 await old.next();
 let step=await old.next('raise:6');
 while(!step.done&&step.value.kind==='table'&&!step.value.result){
  step=await old.next(step.value.legal?.check?'check':'fold');
 }
 const oldScore=await old.next('leave');
 if(!oldScore.done)throw Error('未结算旧桌');
 const r=await play(game('pick-call','fold'),0,{...context,training:oldScore.value},0,memo);
 expect(r.tables[0]?.beat?.words).toContain('上回你一加');
});

it.each(['hand','home'])('只用种子与指令重演每一步，包含聊天、换手、翻票和道别 %s',async door=>{
 const route=await play(['message','visit','deal','pick-raise','talk:shen','raise:6','check','check','check','next','fold','leave',door]);
 const save=decodeSave(encodeSave(route.save))!;
 const {book,it}=begin(save.seed);
 let replay=await it.next();
 for(const [i,key] of save.keys.entries()){
  expect(replay.value).toEqual(route.pages[i]);
  replay=await it.next(key);
 }
 expect(replay.value).toEqual(route.pages.at(-1));
 expect(book).toEqual(route.book);
 expect(route.end).toContain(door==='hand'?'右手':'又落屋里了');
});

it('打满三手仍在复述第一手，首手净分与整桌分开记录',async()=>{
 const route=await play(game('pick-call',
  'talk:shen','raise:6','check','check','check','next',
  'talk:shen','call','check','call','check','check','next',
  'talk:shen','raise:6','check','check','call'));
 expect(route.tables.at(-1)?.choices.map(([k])=>k)).toEqual(['leave']);
 expect(route.book.games[0]).toMatchObject({hands:3,net:2});
 expect(route.text).toContain('第 1 手 · 翻牌前，你加到 6，沈霁补了 4 分。你收池 12 分，你这手 +6。');
});

it('来电、文字与到店分镜互斥，未接电话不能留下裁缝铺的票和改好的袖长',async()=>{
 const bus=await play(['bus']);
 expect(bus.pages).toMatchObject([{cut:{channel:'voice',hold:'shen'}},{cut:{focus:'street'}}]);
 const ring=await play(['ring','rest']);
 expect(ring.pages.slice(1,-1).every(p=>p.kind==='scene'&&p.cut?.channel==='call')).toBe(true);
 const message=await play(['message','visit','fit']);
 expect(message.pages.slice(1,3).every(p=>p.kind==='scene'&&p.cut?.channel==='message')).toBe(true);
 expect(message.pages.slice(3).every(p=>p.kind==='scene'&&!p.cut?.channel)).toBe(true);
 for(const route of [bus,ring,message])expect(route.pages.every(p=>p.kind==='scene'&&p.cut?.focus&&!p.cut.prop)).toBe(true);
});

it('猜错时保留实际写下的记号，等她认错才露面，再切电扇和改好的衣袖',async()=>{
 const route=await play(game('pick-fold','raise:6','check','check','check'));
 const scenes=route.pages.filter(p=>p.kind==='scene');
 expect(scenes.every(p=>p.cut?.focus&&(!p.cut.prop||!(p.cut.hold??p.face)))).toBe(true);
 const preview=scenes.find(p=>accepts(p,'pick-call'));
 expect(preview?.cut?.prop).toBe('ticket');
 expect(preview?.cut?.mark).toBeUndefined();
 const results=scenes.slice(-6);
 expect(results[0]!.text).toContain('沈霁补了 4 分');
 expect(results.slice(0,2).map(p=>p.cut?.mark)).toEqual(['fold','fold']);
 expect(results[2]).toMatchObject({speaker:'',face:'',cut:{hold:'shen-regret',pose:'close'}});
 expect(results[2]!.text).toContain('我也猜错了');
 expect(results[3]?.cut?.focus).toBe('fan');
 expect(results[4]?.cut?.prop).toBe('sleeve');
 expect(scenes.some(p=>p.face==='shen-smile'||p.cut?.hold==='shen-smile')).toBe(false);
});

it('只有出现有效回应才亮出记号；没写的纸不翻，没等到她选才读西裤那面',async()=>{
 const right=await play(game('pick-raise','raise:6','call','check','check','check'),3);
 const seen=right.pages.filter(p=>p.kind==='scene');
 expect(seen.filter(p=>p.cut?.mark).map(p=>p.cut!.mark)).toEqual(['raise','raise']);
 expect(seen.find(p=>p.face==='shen-smile')!.text).toContain('换了只手');
 const blank=await play(game('blank','raise:6','check','check','check'));
 const after=blank.pages.slice(blank.pages.lastIndexOf(blank.tables.at(-1)!)+1);
 expect(after.every(p=>p.kind==='scene'&&!p.cut?.prop?.startsWith('ticket')&&!p.cut?.mark)).toBe(true);
 const quiet=await play(game('pick-call','fold'));
 const sheet=quiet.pages.filter(p=>p.kind==='scene');
 expect(sheet.some(p=>p.cut?.mark)).toBe(false);
 expect(sheet.find(p=>p.cut?.prop==='ticket-back')!.text).toContain('西裤熨烫');
});
