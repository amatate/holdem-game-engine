import { expect, it } from 'vitest';
import { makeJournal, type MemoryPage } from '../../src/night/journal.js';
import { keepsakes } from '../../src/night/keepsakes.js';
import { accepts, type Who } from '../../src/night/model.js';
import { open, type Save } from '../../src/night/session.js';

it('只跟阿凯打第一手就弃牌，六人的往事仍能回到原来的选择页',async()=>{
  const save:Save={schema:'white-shirt/2',seed:'phone-solo',label:'旁观',keys:[]};
  const journal=makeJournal(), session=await open(save,undefined,journal.record);
  const prefer=['fold','leave','fair','bed','old','skip','bid','bird','shift','no','watch',
    'terms','back','keep','hide','promise','pass','wait','quiet','kai','hang','map','count'];
  for(let i=0;i<250;i++){
    const {page}=session.snapshot();
    if(accepts(page,'seven-count'))break;
    const key=prefer.find(k=>accepts(page,k))??page.choices[0]![0];
    await session.step(key);
    save.keys.push(key);
  }
  expect(accepts(session.snapshot().page,'seven-count')).toBe(true);
  const pages=journal.snapshot(session.snapshot());
  expect(pages.filter(p=>p.type==='hand')).toMatchObject([{people:['kai']}]);
  const expected:Record<Who,string[]>={
    kai:['count','run'],mo:['kai','deal'],shen:['wait','old'],
    zhu:['kai','bird'],lin:['hide','shen'],su:['back','terms'],
  };
  for(const who of Object.keys(expected) as Who[]){
    const moments=keepsakes(who,pages,save.keys);
    expect(moments.map(({index,day})=>{
      const page=pages[index]!;
      expect(page).toMatchObject({type:'choice',day});
      return save.keys[page.at];
    })).toEqual(expected[who]);
  }
  expect(keepsakes('kai',pages,save.keys)[0]!.line).toContain('名片');
  expect(keepsakes('su',pages,save.keys)[0]!.line).toContain('不签');

  // The invitation to 《七》 alone does not commit either branch.
  for(const [pick,detail] of [['seven-wait','算了'],['seven-count','十秒']] as const){
    const replay=makeJournal(),keys=[...save.keys,pick];
    const forked=await open({...save,keys},undefined,replay.record);
    const notes=keepsakes('lin',replay.snapshot(forked.snapshot()),keys);
    expect(notes).toMatchObject([{day:9,line:expect.stringContaining(detail)},{day:4}]);
    expect(notes[0]!.line).not.toMatch(/底牌|弃牌|跟了|语音/);
  }
});

it('只认已落笔的剧情选择，忽略无效位置、同名异义、牌桌指令和正文',()=>{
  const choice:MemoryPage={type:'choice',at:1,day:2,who:'shen',where:'',text:'内部文字',reply:'内部文字'};
  const keys=['go','old'];
  const opening:MemoryPage={type:'opening',at:1,day:2,cash:600,where:''};
  const pages=[opening,choice];
  expect(keepsakes('shen',pages,keys)).toEqual([{index:1,day:2,line:expect.stringContaining('帘子')}]);
  expect(keepsakes('shen',pages,keys)[0]!.line).not.toContain('内部文字');
  for(const at of [-1,0.5,NaN,2])expect(keepsakes('shen',[{...choice,at}],keys)).toEqual([]);
  for(const key of ['leave','fold','talk:shen','peek:1','go','constructor'])
    expect(keepsakes('shen',pages,['go',key])).toEqual([]);
  expect(keepsakes('shen',[{...choice,day:8}],keys)).toEqual([]);
  expect(keepsakes('shen',[{...choice,who:'kai'}],keys)).toEqual([]);
  expect(keepsakes('shen',pages,[])).toEqual([]);
});
