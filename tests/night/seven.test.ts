import { expect, it } from 'vitest';
import { createStandardDeck, parseCard } from '../../src/core/cards.js';
import { advanceAutomaticPhases } from '../../src/core/dealing.js';
import { getLegalActions } from '../../src/core/legal-actions.js';
import { applyIntent } from '../../src/core/reducer.js';
import { createTournament, startHand, type TournamentState } from '../../src/core/state.js';
import { blocking, paragraphs, transcript } from '../../src/night/direction.js';
import { insert } from '../../src/night/inserts.js';
import { accepts, newBook, type Book, type Scene, type Table } from '../../src/night/model.js';
import { seven } from '../../src/night/seven.js';
import type { Memory } from '../../src/night/table.js';

function begin(seed='seven-0'){
 const b:Book={...newBook(),night:7,epilogue:'第七张票',extra:'seven',known:['lin'],cash:0,debt:2850,
  powers:true,used:1,gifts:2,watched:{lin:1},lastTell:{lin:'peek'},
  lines:['原来的对白'],notes:['原来的笔记'],games:[{title:'南桥',hands:2,net:-300,cash:true}],
  wallet:[{day:5,label:'换筹码',delta:-300,balance:0,type:'buyin'}]};
 const before=structuredClone(b);
 const memo:Memory=new Map();
 return {b,before,memo,stage:seven(b,seed,memo)};
}

async function play(path:string[],seed?:string){
 const {b,before,memo,stage}=begin(seed);
 const scenes:Scene[]=[],tables:Table[]=[];
 let step=await stage.next(),i=0;
 while(!step.done&&scenes.length+tables.length<60){
  const p=step.value;
  if(p.kind==='scene'){
   scenes.push(p);
   const rows=paragraphs(p);
   expect(p.cut?.focus).toBeTruthy();
   expect(p.cut?.parts).toHaveLength(rows.length);
   expect(rows.length).toBeLessThanOrEqual(3);
   if(p.cut?.hold==='dong')expect(p.face).toBe('');
   if(p.speaker==='小冬')expect(p.cut?.hold).toBe('dong');
   for(const row of rows)if(row.speaker==='小冬')expect(row.who).toBe('');
   if(p.end){
    expect(p).toMatchObject({end:'七',choices:[]});
    expect(i).toBe(path.length);
    expect((await stage.next('go')).done).toBe(true);
    expect(b.lines).toEqual([...before.lines,...scenes.map(transcript)]);
    expect(b.notes.slice(0,before.notes.length)).toEqual(before.notes);
    expect(b.games.slice(0,before.games.length)).toEqual(before.games);
    expect({...b,lines:[],notes:[],games:[]}).toEqual({...before,lines:[],notes:[],games:[],
     place:'side-room',where:b.where,goal:'短篇完'});
    return {b,before,memo,scenes,tables,text:scenes.map(transcript).join('\n'),end:p};
   }
  }else{
   tables.push(p);
   expect(p).toMatchObject({title:'蓝背这一手',people:['lin'],limit:1,fair:true,cash:false,
    abilities:null,view:{smallBlind:1,bigBlind:2,handNumber:1}});
   expect(accepts(p,'next')||accepts(p,'peek:1')).toBe(false);
  }
  const key=accepts(p,'go')?'go':path[i++];
  if(!key||!accepts(p,key))throw Error('指令和牌局不符 '+key+' / '+JSON.stringify(p.choices));
  step=await stage.next(key);
 }
 throw Error('短篇未完');
}

const hidden=/Q♠|J♠|A♣|3♣|红背.*亮牌|你喊七那会儿/;
const visible=(p:Scene)=>transcript(p)+insert(p.cut!);
it('让座不摸蓝背，两边都不翻牌。小冬亲自说出小名，再约姐姐叫早',async()=>{
 const {b,before,scenes,tables,text,memo,end}=await play(['seven-wait']);
 expect(tables).toEqual([]);
 expect(memo.size).toBe(0);
 expect(b.games).toEqual(before.games);
 expect(b.notes).toEqual(before.notes);
 const intro=scenes.findIndex(p=>p.text.includes('你叫我小冬'));
 expect(intro).toBeGreaterThan(0);
 expect(scenes.slice(0,intro).map(p=>visible(p)+blocking(p).contact).join('')).not.toMatch(/小冬/);
 expect(scenes.slice(intro+1).some(p=>p.speaker==='小冬'&&p.cut?.hold==='dong')).toBe(true);
 expect(scenes.flatMap(p=>p.cut?.prop??[])).toEqual(['red-river','red-river']);
 expect(scenes.map(visible).join('')).not.toMatch(hidden);
 expect(text).toContain('六十退给小冬');
 expect(text).toContain('池里那八十');
 expect(text).toContain('林岚　跟我。');
 expect(text).toContain('小冬　你坐我后头。');
 expect(text).toContain('小冬　五点四十你叫我');
 expect(blocking(end)).toMatchObject({actor:'dong',channel:'voice',contact:'小冬'});
 expect(transcript(end)).toContain('林岚　十。九。八。');
});

it('数到七才跟，只有公开摊牌的镜头和文字能看见红背底牌',async()=>{
 const {scenes,text,end}=await play(['seven-count','fold','leave']);
 const gate=scenes.findIndex(p=>accepts(p,'seven-count'));
 const shown=scenes.findIndex(p=>p.cut?.prop==='red-show');
 expect(scenes[gate]!.choices.map(c=>c[0])).toEqual(['seven-count','seven-wait']);
 expect(shown).toBeGreaterThan(gate);
 expect(scenes.flatMap(p=>p.cut?.prop??[])).toEqual(['red-river','red-river','red-show']);
 for(const p of scenes.filter(p=>p.cut?.prop)){
  const html=insert(p.cut!);
  expect(blocking(p).actor).toBe('');
  expect(html.match(/[AKQJ2-9][♠♥♦♣]/g)?.slice(0,5)).toEqual(['K♠','8♥','6♠','2♦','4♣']);
  if(p.cut?.prop==='red-show'){
   for(const value of [html,p.text])expect(value.match(/[AQJ3][♠♣]/g)).toEqual(['Q♠','J♠','A♣','3♣']);
   expect(html).toContain('200');
  }else expect(html).toMatch(/80.*60/);
 }
 expect(scenes.slice(0,shown).map(visible).join('')).not.toMatch(hidden);
 expect(scenes.slice(gate+1,shown).map(transcript).join('')).toMatch(/小冬　七。[^]*林岚　跟。/);
 expect(text).toContain('林岚收走两百分');
 expect(text).toContain('你喊七那会儿');
 expect(text).not.toMatch(/五点四十你叫我|顺子/);
 expect(end.text).toContain('捂住了嘴');
 expect(end.cut?.hold).toBe('dong-seven');
 expect(scenes.slice(0,-1).every(s=>s.cut?.hold!=='dong-seven')).toBe(true);
});

it.each([
 {seed:'seven-0',actions:['talk:lin','fold'],net:-1,reply:'亮一下呗'},
 {seed:'seven-0',actions:['allIn'],net:2,reply:'怎么扔得下去'},
 {seed:'seven-0',actions:['call','call','call','check','check'],net:-10,reply:'他问你了吗'},
 {seed:'seven-16',actions:['call','check','check','check'],net:0,reply:'他问你了吗'},
])('蓝背实战 $net 分，按最后一次弃牌或公开摊牌接话，不加第二手',async({seed,actions,net,reply})=>{
 const {tables,text,b,before,memo}=await play(['seven-count',...actions,'leave'],seed);
 expect(tables.filter(t=>t.result)).toHaveLength(1);
 const last=tables.at(-1)!;
 expect(last.result!.seats[0]!.net).toBe(net);
 expect(last.choices.map(c=>c[0])).toEqual(['leave']);
 expect(b.games).toEqual([...before.games,{title:'蓝背这一手',hands:1,net,cash:false}]);
 expect([...memo.keys()]).toEqual(['lin']);
 expect(text.match(/亮一下呗|怎么扔得下去|他问你了吗/g)).toEqual([reply]);
 expect(last.frames.some(f=>f.effect==='fold')).toBe(reply!=='他问你了吗');
});

it('发牌人不能替林岚跟注，蓝背不接受伪造的暗手',async()=>{
 for(const key of ['call','peek:1']){
  const {stage,b,before}=begin();
  let s=await stage.next();
  while(!s.done&&accepts(s.value,'go'))s=await stage.next('go');
  if(key==='peek:1'){
   s=await stage.next('seven-count');
   while(!s.done&&accepts(s.value,'go'))s=await stage.next('go');
   expect(s.value).toMatchObject({kind:'table',fair:true});
  }
  await expect(stage.next(key)).rejects.toThrow('不能这样做');
  expect(b.games).toEqual(before.games);
  expect(b.watched).toEqual(before.watched);
  expect(b.cash).toBe(before.cash);
 }
});

it('用固定牌序打到红背河牌，核实 A 高、退回未跟的六十和两条结算',()=>{
 // Seat 0 is on the button. Seat 1 gets the first card.
 const top='Ac Qs 3c Js 2c Ks 8h 6s 5d 2d 9d 4c'.split(' ').map(parseCard);
 const fixedDeck=[...top,...createStandardDeck().filter(c=>!top.some(t=>t.code===c.code))];
 const base=createTournament({
  maxSeats:2,startingStack:100,handsPerLevel:1,initialButtonSeat:0,blindLevels:[{smallBlind:1,bigBlind:2}],
 },['dong','lin'].map((playerId,seatIndex)=>({playerId,seatIndex})),'seven-red').state;
 function act(state:TournamentState,k:'check'|'call'|'fold'|'allIn'|number){
  const play=applyIntent(state,state.activeHand!.currentActorSeat!,typeof k==='number'?{type:'raiseTo',amount:k}:{type:k});
  if(!play.accepted)throw Error(play.rejection.message);
  return advanceAutomaticPhases(play.state);
 }
 let state=startHand(base,{fixedDeck}).state;
 for(const k of [6,'call','check',12,'call','check',22,'call','check','allIn'] as const)state=act(state,k).state;
 expect(state.activeHand!.board.map(c=>c.code)).toEqual(['Ks','8h','6s','2d','4c']);
 expect(state.seats.map(s=>s.holeCards?.map(c=>c.code))).toEqual([['Qs','Js'],['Ac','3c']]);
 expect(state.seats.map(s=>s.committedHand)).toEqual([100,40]);
 expect(getLegalActions(state,1)).toMatchObject({fold:true,call:{pay:60,isAllIn:true},raiseTo:null});
 const call=act(state,'call'),fold=act(state,'fold');
 expect(call.events.find(e=>e.type==='HandEvaluated'&&e.seat===1)).toMatchObject({
  rank:{category:'high-card',vector:[0,14,13,8,6,4]},
 });
 expect(call.state.seats.map(s=>s.stack)).toEqual([0,200]);
 expect(fold.events.some(e=>e.type==='HoleCardsRevealed')).toBe(false);
 expect(fold.events.find(e=>e.type==='UncalledBetReturned')).toMatchObject({seat:0,amount:60});
 expect(fold.events.find(e=>e.type==='PotAwarded')).toMatchObject({winners:[0],amounts:[80]});
 expect(fold.state.seats.map(s=>s.stack)).toEqual([140,60]);
});
