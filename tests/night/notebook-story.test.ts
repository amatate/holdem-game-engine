import { expect, it } from 'vitest';
import { makeJournal, type MemoryPage } from '../../src/night/journal.js';
import { names, newBook } from '../../src/night/model.js';
import { lateQuestion } from '../../src/night/voices.js';
import { memoriesOf } from '../../src/night/notebook.js';
import { sit, type Memory } from '../../src/night/table.js';

type Hand = Extract<MemoryPage,{type:'hand'}>;

// Replay a real first meeting so that the return hand includes both a greeting
// and the optional conversation. Snapshot before leaving the second table.
async function reunion(who:'kai'|'zhu',ask=true){
  const book=newBook(), journal=makeJournal(), memo:Memory=new Map();
  const kai=who==='kai';
  book.place=kai?'room':'side-room';
  book.night=kai?1:3;
  const first=sit(book,'probe-dec28-1',memo,{title:kai?'叫早赌约':'化妆间',people:[who],limit:kai?4:3});
  let step=await first.next();
  for(const key of ['fold','leave']){
    if(step.done)throw Error('初遇提前结束');
    journal.record({book,page:step.value},key);
    step=await first.next(key);
  }
  book.night=kai?5:7;
  book.place=kai?'bridge':'backstage';
  if(!kai)book.epilogue='第七张票';
  const table=sit(book,'probe-dec28-1',memo,kai
    ?{title:'南桥 · 靠门的椅子',people:['su','kai'],limit:8,cash:true}
    :{title:'再来一个',people:['zhu'],limit:2,fair:true});
  step=await table.next();
  for(const key of ask?['talk:'+who,'fold']:['fold']){
    if(step.done)throw Error('重逢提前结束');
    journal.record({book,page:step.value},key);
    step=await table.next(key);
  }
  if(step.done)throw Error('未结算');
  const hand=journal.snapshot({book,page:step.value}).at(-1);
  if(hand?.type!=='hand')throw Error('缺少手记');
  return hand;
}

it.each([
  {who:'kai',question:'你名片怎么垫椅脚了？',quote:'那是去年的。背面还有我原来的地址。'},
  {who:'zhu',question:'你老看最后一排干吗？',quote:'门就在那儿。以前我妈送外卖，进来站两分钟就得走。'},
] as const)('$who 的实问实答优先于同手寒暄，没问就不写',async({who,question,quote})=>{
  const hand=await reunion(who);
  const greeting=hand.beats!.find(b=>b.recalls)!.words;
  expect(hand.talk).toContain(names(who)+'　'+greeting);
  const moment={at:hand.at,line:'你问'+names(who)+'「'+question+'」',quote};
  expect(memoriesOf(who,[hand])).toMatchObject([moment]);
  const skipped=await reunion(who,false);
  expect(memoriesOf(who,[skipped])).toMatchObject([{quote:greeting}]);
  // Explicit speaker tags also survive the older display-only journal.
  const {beats:_beats,moves:_moves,...legacy}=hand;
  expect(memoriesOf(who,[legacy])).toMatchObject([moment]);
  expect(memoriesOf(who,[{...legacy,talk:['你　'+question,'苏蔓　'+quote]}])).toEqual([]);
  // A tagged journal wins over its display text, even if the latter has a full pair.
  expect(memoriesOf(who,[{...skipped,talk:hand.talk}])).toMatchObject([{quote:greeting}]);
});

it('只有与角色相符的完整问答提高优先级，依然最多四条，同一手只留一条',async()=>{
  const hand=await reunion('kai');
  const greeting=hand.beats!.find(b=>b.recalls)!;
  const answer=hand.beats!.find(b=>b.question)!;
  for(const change of [{question:'你怎么不坐这儿？'},{words:'那是去年的。'}]){
    const altered={...hand,beats:[greeting,{...answer,...change}]};
    expect(memoriesOf('kai',[altered])).toMatchObject([{quote:greeting.words}]);
  }
  const wrong={...hand,beats:[{...greeting,who:'su' as const},{...answer,who:'su' as const}]};
  expect(memoriesOf('su',[wrong])).toMatchObject([{quote:greeting.words}]);
  const later:Hand[]=Array.from({length:5},(_,i)=>({...hand,at:hand.at+1+i,
    beats:[{...greeting,words:'别的回忆 '+i}]}));
  const notes=memoriesOf('kai',[hand,hand,...later]);
  expect(notes.map(n=>n.at)).toEqual([hand.at+5,hand.at+4,hand.at+3,hand.at]);
  expect(notes.at(-1)?.quote).toBe(answer.words);
  const [question,words]=lateQuestion('kai','river',new Set())!;
  const first:Hand={...hand,day:1,at:hand.at-1,beats:[{...answer,question,words}]};
  const other:Hand={...hand,at:hand.at+6,beats:[{...greeting,move:true,words:'阿凯把钥匙捏紧了。'}]};
  const two=memoriesOf('kai',[first,hand,...later,other]);
  expect(two).toHaveLength(4);
  expect(two.map(m=>m.quote)).toEqual(expect.arrayContaining([words,answer.words]));
});
