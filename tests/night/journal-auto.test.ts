import { describe, expect, it } from 'vitest';
import { archiveUI } from '../../src/night/archive-ui.js';
import { fork, makeJournal } from '../../src/night/journal.js';
import { open, type Save } from '../../src/night/session.js';

// 南桥第二手只剩两人。苏蔓弃掉小盲，你的大盲直接收池。
const auto: Save = {
  schema:'white-shirt/2',seed:'checker-25',label:'南桥',
  keys:[
    'go go go run go go go go go fair deal fold leave go bed go go go go go',
    'go old go go go offer go go go go tie go go skip go ask go go go go',
    'go go go bride go go go go go tell go go trick go go go save me go go',
    'no go go go go go go go go lin go go go watch go go go why go go',
    'go go go ride go go go go go ask go go follow go go go go in fold next',
  ].join(' ').split(' '),
};

async function replay(save: Save){
  const journal=makeJournal();
  const session=await open(save,undefined,journal.record);
  return {session,pages:()=>journal.snapshot(session.snapshot())};
}

describe('无需主角行动的结算',()=>{
  it('当场回看，刷新及离桌不重记，另存不会回到没有决定可做的结算页',async()=>{
    const {session,pages}=await replay(auto);
    const journal=pages(),last=journal.at(-1)!;
    expect(last).toMatchObject({type:'hand',day:5,at:auto.keys.length,noTurn:true,
      result:{handNumber:2},moves:[{seat:1,kind:'fold'}]});
    if(last.type!=='hand')throw Error('缺少结算');
    expect(last.result.seats[0]?.net).toBe(2);
    expect(pages()).toEqual(journal);
    expect((await replay(auto)).pages()).toEqual(journal);
    const left={...auto,keys:[...auto.keys,'leave']};
    await session.step('leave');
    expect(pages()).toEqual(journal);
    expect((await replay(left)).pages()).toEqual(journal);
    for(const live of [auto,left]){
      expect(()=>fork(live,last)).toThrow('没轮到你');
      let html='';
      const ui=archiveUI({current:()=>({slot:'A',live,pages:journal,unsaved:false}),
        sheet:(_,body)=>{html=body},start:()=>{throw Error('不应打开存档')}});
      ui.detail(journal.length-1);
      expect(html).toContain('苏蔓 · 弃牌');
      expect(html).toContain('只能回看');
      expect(html).not.toContain('data-ui="fork:');
      ui.handle('fork',String(journal.length-1));
      expect(html).toContain('只能回看');
      ui.detail(journal.length-2);
      expect(html).toContain('从这手开始另存');
    }
  });

  it('隔一手仍能另存，回到搭话前的真实决策点',async()=>{
    const later={...auto,keys:[...auto.keys,'next','talk:su','fold']};
    const {pages}=await replay(later);
    const last=pages().at(-1)!;
    expect(last).toMatchObject({type:'hand',at:auto.keys.length+1,result:{handNumber:3}});
    const branch=fork(later,last);
    const redo=await replay(branch);
    expect(redo.session.snapshot().page).toMatchObject({kind:'table',result:null,view:{handNumber:3}});
    expect(redo.pages()).toEqual(pages().slice(0,-1));
    await redo.session.step('talk:su');
    await redo.session.step('fold');
    expect(redo.pages()).toEqual(pages());
  });
});
