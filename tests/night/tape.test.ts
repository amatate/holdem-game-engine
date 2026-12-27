import { describe, expect, it } from 'vitest';
import { createStandardDeck, parseCard } from '../../src/core/cards.js';
import { advanceAutomaticPhases } from '../../src/core/dealing.js';
import { getLegalActions } from '../../src/core/legal-actions.js';
import { applyIntent } from '../../src/core/reducer.js';
import { createTournament, startHand } from '../../src/core/state.js';
import { transcript } from '../../src/night/direction.js';
import { insert } from '../../src/night/inserts.js';
import { newBook, type Scene } from '../../src/night/model.js';
import { tape } from '../../src/night/tape.js';

async function watch(pick:string){
 const book=newBook();
 Object.assign(book,{night:4,place:'tailor',notes:['周二的旧账'],lines:['周四'],cash:317,debt:200,used:2,watched:{lin:1}});
 const before=structuredClone(book);
 const video=tape(book);
 const scenes:Scene[]=[];
 let step=await video.next();
 while(!step.done){
  const p=step.value;
  if(p.kind!=='scene'||scenes.length>=5)throw Error('unexpected clip');
  expect(p.cut?.prop).toBe('video');
  expect(p.cut?.parts).toHaveLength(p.text.split('\n\n').length);
  scenes.push(p);
  step=await video.next(scenes.length===1?pick:'go');
 }
 expect(step.value).toBe(pick);
 expect(book.lines).toEqual([...before.lines,...scenes.map(transcript)]);
 expect({...book,notes:before.notes,lines:before.lines}).toEqual(before);
 return {scenes,notes:book.notes};
}

describe('周四裁缝铺 · 林岚的上一手',()=>{
 it('看到原片先停格，不亮底牌。旧存档的 go 可以原路离开',async()=>{
  const {scenes,notes}=await watch('go');
  expect(scenes).toHaveLength(1);
  expect(notes).toEqual(['周二的旧账']);
  const first=scenes[0]!;
  expect(first.choices.map(([k])=>k)).toEqual(['tape-fold','tape-call','tape-raise','go']);
  expect(first.text).toContain('给你看原片');
  expect(first.cut?.mark).toBe('blank');
  const visible=first.text+insert(first.cut!);
  expect(visible).toContain('底池 60');
  expect(visible).not.toMatch(/9♦|8♦|7♠|8♠|一对九|收走八十|包治脱发/);
 });

 it.each([
  ['tape-call','跟注','下一把她还这么压着'],
  ['tape-fold','弃牌','掸了掸桌布'],
  ['tape-raise','加注','压桌布'],
 ])('%s 影响沈霁的回话，不改录下来的结果和玩家的筹码',async(pick,label,reply)=>{
  const {scenes,notes}=await watch(pick);
  expect(scenes).toHaveLength(4);
  expect(scenes.slice(1).every(p=>p.cut?.mark==='call')).toBe(true);
  expect(scenes[1]!.text).toContain('跟二十。');
  expect(scenes[1]!.text).toContain('一对九收走八十');
  expect(scenes[2]!.text).toContain(reply);
  expect(scenes[3]!.text).toContain('林女士，包治脱发');
  expect(notes).toEqual(['周二的旧账','裁缝铺原片 · 我猜林岚会'+label+'，她跟了 20。']);
 });

 it('拒绝把牌桌指令当录像选择，不记假答案',async()=>{
  const b=newBook(),video=tape(b);
  await video.next();
  await expect(video.next('call')).rejects.toThrow();
  expect(b.notes).toEqual([]);
 });

 it('以固定牌序实打一次，验证下注、三个选项和收池数',async()=>{
  // Lin is on the button. Hole cards alternate, with a burn before each street.
  const top='8s 9d 7s 8d 2c Kd 9s 5c 3c 3s 4c 2h'.split(' ').map(parseCard);
  const fixedDeck=[...top,...createStandardDeck().filter(c=>!top.some(t=>t.code===c.code))];
  const base=createTournament({
   maxSeats:2,startingStack:100,handsPerLevel:1,initialButtonSeat:0,blindLevels:[{smallBlind:1,bigBlind:2}],
  },['lin','shen'].map((playerId,seatIndex)=>({playerId,seatIndex})),'tape').state;
  let state=startHand(base,{fixedDeck}).state;
  function act(k:'check'|'call'|number){
   const play=applyIntent(state,state.activeHand!.currentActorSeat!,typeof k==='number'?{type:'raiseTo',amount:k}:{type:k});
   if(!play.accepted)throw Error(play.rejection.message);
   state=advanceAutomaticPhases(play.state).state;
  }
  for(const key of [4,'call','check',6,'call','check',10,'call',20] as const)act(key);
  expect(state.activeHand!.board.map(c=>c.code)).toEqual(['Kd','9s','5c','3s','2h']);
  expect(state.seats.map(s=>s.holeCards?.map(c=>c.code))).toEqual([['9d','8d'],['8s','7s']]);
  expect(state.seats.map(s=>s.committedHand)).toEqual([20,40]);
  expect(getLegalActions(state,0)).toMatchObject({fold:true,call:{pay:20,to:20},raiseTo:{min:40,max:80}});
  act('call');
  expect(state.seats.map(s=>s.stack)).toEqual([140,60]);
 });
});
