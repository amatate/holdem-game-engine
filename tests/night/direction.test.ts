import {describe,expect,it} from 'vitest';
import {blocking,channelName,paragraphs,transcript} from '../../src/night/direction.js';
import {accepts,nameOf,type Scene,type Place} from '../../src/night/model.js';
import {makeJournal} from '../../src/night/journal.js';
import {open} from '../../src/night/session.js';

type Route='backstage'|'decline'|'audience'|'missed'|'early';
type Moment={page:Scene;day:number;place:Place;at:number;key:string};
async function walk(route:Route){
 const backstage=route==='backstage',decline=route==='decline',missed=route==='missed';
 const promised=backstage||missed||route==='early';
 const show=backstage||route==='audience'||route==='early';
 const journal=makeJournal();
 const game=await open({schema:'white-shirt/2',seed:'stage-'+route,keys:[],label:'镜头'},undefined,journal.record);
 const scenes:Moment[]=[];
 const lines:string[]=[];
 const prefs=['go',missed?'power':'fair','deal',backstage?'eat':'bed','buy','fix','offer','tie',missed?'sit':'skip','ask',
  'hat','cover',promised?'trick':'shift','save','me',promised?'yes':'no','lin','watch','work','pay','help',
  backstage?'change':decline?'call':'follow',backstage?'in':'out',backstage?'show':'price',backstage?'take':'no',
  backstage||decline?'keep':'cut','hide',decline?'face':'promise',backstage?'copy':'back','pass',show?'showtime':'wait',
  'report',decline?'hang':'seven','after-kai','after-shen','bus','take','number'];
 for(let at=0;at<250;at++){
  const {book,page:p}=game.snapshot();
  if(p.kind==='table'){
   const actions=missed&&p.people[0]==='shen'?['swap:0','fold','leave']:['fold','leave'];
   const key=actions.find(k=>accepts(p,k));
   if(!key)throw Error('unexpected table '+p.title);
   await game.step(key);
   continue;
  }
  const day=book.extra==='seven'?9:book.epilogue?8:book.night;
  const key=accepts(p,'alone')?(missed?'shen':backstage||decline?'kai':'zhu'):
    route==='early'&&accepts(p,'terms')?'terms':
    route==='early'&&accepts(p,'copy')?'kai':
    day===5&&decline&&accepts(p,'trade')?'trade':
    accepts(p,'bird')&&accepts(p,'count')?(backstage?'snap':'count'):
    prefs.find(k=>accepts(p,k))??p.choices[0]?.[0]??'';
  scenes.push({page:p,day,place:book.place,at,key});

  const chunks=p.text.split('\n\n');
  const parts=p.cut?.parts;
  if(parts)expect(parts,route+' '+day+' '+at).toHaveLength(chunks.length);
  const expected=chunks.map((text,i)=>{
   const speaker=parts?parts[i]:i===0?p.speaker:'';
   return speaker?speaker+'　'+text:text;
  }).join('\n\n');
  expect(transcript(p)).toBe(expected);
  lines.push(expected);
  if(p.cut?.prop)expect(blocking(p).actor).toBe('');
  if(p.speaker.endsWith(' · 电话'))expect(blocking(p).channel).toBe('call');
  if(p.speaker.endsWith('语音'))expect(blocking(p).channel).toBe('voice');
  if(!p.face)expect(paragraphs(p).every(row=>!row.who)).toBe(true);
  if(!key){
   expect(p.end).toBe('七');
   expect(scenes.find(s=>s.key==='extra-seven')).toMatchObject({day:8,page:{end:expect.any(String)}});
   expect(scenes.find(s=>s.day===9)?.page.text).toContain('栏杆');
   expect(book.lines).toEqual(lines);
   const choices=journal.snapshot({page:p,book}).filter(entry=>entry.type==='choice');
   expect(choices.map(c=>[c.at,c.day,c.who,c.text,c.reply])).toEqual(
    scenes.filter(s=>s.key&&(s.page.choices.length>1||s.page.end)).map(s=>[
     s.at,s.day,s.page.face.split('-')[0],s.page.text,s.page.choices.find(([k])=>k===s.key)![1],
    ]));
   return {
    day:(n:number)=>scenes.filter(s=>s.day===n).map(s=>s.page),
    at:(id:string)=>scenes.find(s=>accepts(s.page,id))!,
    played:(n:number)=>scenes.filter(s=>s.day===n).map(s=>s.key),
   };
  }
  await game.step(key);
 }
 throw Error('chapter did not finish');
}

describe('镜头、署名和真实选择',()=>{
 it('对话只链接本页说话的角色，听众、道具和转发语音保留各自身份',()=>{
  const p:Scene={kind:'scene',face:'kai-shame',speaker:'阿凯 · 电话',text:'喂。\n\n在听。\n\n电话断了。',choices:[],
   cut:{channel:'call',parts:['阿凯 · 电话','你','']}};
  expect(paragraphs(p).map(r=>r.who)).toEqual(['kai','','']);
  expect(transcript(p)).toBe('阿凯 · 电话　喂。\n\n你　在听。\n\n电话断了。');
  expect(blocking(p)).toMatchObject({person:'kai',channel:'call',contact:'阿凯'});
  expect(blocking({...p,cut:{hold:'lin'}})).toMatchObject({actor:'lin',pose:'quiet'});
  expect(blocking({...p,cut:{prop:'card'}}).actor).toBe('');
  expect(blocking({...p,cut:{hold:''}}).actor).toBe('');
  expect(new Set((['call','message','voice','group'] as const).map(channelName)).size).toBe(4);
 });

 it('阿凯来电与转发语音独立，锁门后才到签字、后台、餐厅与最后一通电话',async()=>{
  const r=await walk('backstage');
  expect(blocking(r.at('run').page)).toMatchObject({person:'kai',focus:'street'});
  expect(r.day(1).some(p=>p.cut?.art==='cufflinks')).toBe(true);
  expect(r.day(3).some(p=>p.cut?.parts?.join('/')==='祝铃/你/祝铃')).toBe(true);
  const argument=r.day(4).find(p=>p.cut?.parts?.includes('沈霁')&&p.face==='lin')!;
  expect(paragraphs(argument).map(x=>x.who)).toEqual(['lin','','lin']);
  const mixed=r.day(5).find(p=>p.cut?.parts?.join('/')==='阿凯/你/')!;
  expect(paragraphs(mixed).map(x=>x.who)).toEqual(['kai','','']);
  expect(r.day(5).some(p=>p.cut?.prop==='memo')).toBe(true);
  expect(r.day(6).filter(p=>p.cut?.channel).slice(0,3).map(p=>[blocking(p).channel,blocking(p).contact]))
   .toEqual([['call','阿凯'],['voice','苏蔓'],['call','阿凯']]);
  expect(blocking(r.at('promise').page)).toMatchObject({channel:'call',contact:'七〇九的姑娘',actor:''});
  const saturday=r.day(6);
  const door=saturday.findIndex(p=>p.cut?.focus==='door');
  const paper=saturday.findIndex(p=>p.cut?.prop==='statement');
  expect(door).toBeGreaterThan(saturday.indexOf(r.at('promise').page));
  expect(paper).toBeGreaterThan(door);
  expect(saturday[paper]!.cut?.parts?.at(-1)).toBe('苏蔓');
  expect(r.at('snap').page.cut).toMatchObject({focus:'console',parts:['','祝铃','']});
  expect(r.at('alone').place).toBe('canteen');
  expect(blocking(r.at('after-kai').page)).toMatchObject({channel:'call',contact:'阿凯'});
  expect(r.day(8).some(p=>p.cut?.prop==='sign')).toBe(true);
 });

 it('群聊照片不触发三人通话。拒绝最后一通电话，番外只翻名片，不出现阿凯本人或没买的招牌',async()=>{
  const r=await walk('decline');
  expect(r.played(5)).toContain('trade');
  expect(r.day(5).some(p=>p.cut?.prop==='memo')).toBe(false);
  expect(r.day(6).some(p=>p.cut?.channel==='group')).toBe(true);
  expect(r.day(6).some(p=>p.cut?.focus==='door')).toBe(false);
  expect(blocking(r.at('after-kai').page).channel).toBeUndefined();
  expect(r.day(8).some(p=>p.cut?.prop==='card-back')).toBe(true);
  expect(r.day(8).some(p=>blocking(p).actor||p.cut?.prop==='sign')).toBe(false);
  const photo=r.day(5).findIndex(p=>accepts(p,'trade'));
  expect(r.day(5)[photo+1]?.cut?.channel).toBe('message');
 });

 it.each(['audience','missed','early'] as const)('取消叫早后，观众、失约、放早音乐的演出记录各自独立 · %s',async route=>{
  const r=await walk(route);
  const saturday=r.day(6);
  expect(saturday.some(p=>blocking(p).contact==='阿凯'&&p.cut?.channel==='call')).toBe(false);
  expect(accepts(r.at('alone').page,'kai')).toBe(false);
  expect(accepts(r.at('alone').page,'zhu')).toBe(route!=='missed');
  expect(saturday.some(p=>p.cut?.prop==='music')).toBe(route==='audience');
  expect(saturday.some(p=>accepts(p,'count'))).toBe(route==='early');
  expect(saturday.some(p=>nameOf(p.face)==='祝铃'&&p.cut?.channel==='voice')).toBe(route==='missed');
  if(route==='early'){
   expect(r.played(5)).toContain('terms');
   expect(saturday.some(p=>p.cut?.parts?.join('/')==='苏蔓/你')).toBe(true);
  }
  if(route==='missed'){
   expect(r.day(7).some(p=>p.cut?.parts?.join('/')==='沈霁/你')).toBe(true);
   expect(blocking(r.at('message').page)).toMatchObject({channel:'voice',contact:'沈霁'});
  }
 });
});
