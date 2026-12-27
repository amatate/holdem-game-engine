import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeJournal, type MemoryPage } from '../../src/night/journal.js';
import { names } from '../../src/night/model.js';
import { memoriesOf } from '../../src/night/notebook.js';
import { open, type Save } from '../../src/night/session.js';

type Hand = Extract<MemoryPage,{type:'hand'}>;
const save:Save=JSON.parse(readFileSync(new URL('../fixtures/white-shirt-v1.json',import.meta.url),'utf8')).cases[1].save;
let pages:MemoryPage[];
const hand=(at:number)=>pages.find((p):p is Hand=>p.type==='hand'&&p.at===at)!;

beforeAll(async()=>{
  const journal=makeJournal();
  const session=await open(save,undefined,journal.record);
  pages=journal.snapshot(session.snapshot());
});

describe('人物手记 · 从实际存档回看',()=>{
  it('未结算不留片段，结算、离桌和读旧档再回来都指向同一手',async()=>{
    const journal=makeJournal();
    const s=await open({...save,keys:save.keys.slice(0,11)},undefined,journal.record);
    expect(s.snapshot().page.kind).toBe('table');
    await s.step(save.keys[11]!);
    expect(memoriesOf('kai',journal.snapshot(s.snapshot()))).toEqual([]);
    await s.step(save.keys[12]!);
    await s.step(save.keys[13]!);
    const latest=memoriesOf('kai',journal.snapshot(s.snapshot()));
    expect(latest).toEqual(memoriesOf('kai',[hand(11)]));
    expect(latest[0]?.at).toBe(11);
    await s.step('leave');
    expect(memoriesOf('kai',journal.snapshot(s.snapshot()))).toEqual(latest);
  });

  it('换桌换座后仍能找到当时对话和重逢原话，只记实际在场的人',()=>{
    const before=JSON.stringify(pages);
    const moments=memoriesOf('kai',pages);
    expect(moments).toHaveLength(4);
    expect(moments.map(m=>m.at)).toEqual([...new Set(moments.map(m=>m.at))].sort((a,b)=>b-a));
    const asked=hand(15).beats!.find(b=>b.question)!;
    expect(moments.find(m=>m.at===15)).toMatchObject({day:1,quote:asked.words});
    expect(moments.find(m=>m.at===15)!.line).toContain(asked.question);
    for(const [who,at] of [['kai',116],['shen',89]] as const){
      const p=hand(at);
      expect(p.people.indexOf(who)).toBe(1);
      const remembered=p.beats!.find(b=>b.who===who&&b.recalls)!;
      expect(memoriesOf(who,pages).find(m=>m.at===at)?.quote).toBe(remembered.words);
      expect(memoriesOf(p.people[0]!,pages).some(m=>m.quote===remembered.words)).toBe(false);
    }
    expect(memoriesOf('zhu',pages)).toEqual([]);
    expect(JSON.stringify(pages)).toBe(before);
  });

  it('同手的主池和边池分别算，淘汰当手还在场，淘汰后的空座无记录',()=>{
    const p=hand(125);
    const [main,side]=p.result.pots;
    expect(main!.eligibleSeatIndexes).toEqual([0,1,2]);
    expect(side!.eligibleSeatIndexes).toEqual([0,1]);
    const kai=memoriesOf('kai',[p]);
    expect(kai[0]?.line).toBe(p.beats![0]!.words);
    expect(kai[0]?.line).not.toMatch(/苏蔓|468|268/);
    const su=memoriesOf('su',[p])[0]!;
    expect(su.line).toContain('主池');
    expect(su.line).toContain(String(main!.amount));
    expect(su.line).not.toMatch(/736|446|268|164/);
    const later={...p,at:130,result:{...p.result,seats:p.result.seats.map(s=>s.seatIndex===2?
      {...s,finalStack:0,net:0,invested:0,category:null,holeCards:null,bestFive:null}:s)}};
    expect(memoriesOf('kai',[later])).toEqual([]);
  });
});

describe('人物手记 · 归属和边界',()=>{
  it('只写实际共同争夺的那一池，分池不把赢家之一写成独赢',()=>{
    const p=hand(125),[main,side]=p.result.pots;
    const split:Hand={...p,result:{...p.result,pots:[
      {...main!,winnerSeatIndexes:[2],awards:[468]},
      {...side!,winnerSeatIndexes:[0,1],awards:[134,134]}
    ]}};
    const line=memoriesOf('su',[split])[0]!.line;
    expect(line).toContain('边池 1');
    expect(line).toContain('各分到 134');
    expect(line).not.toMatch(/468|阿凯|独赢/);
    const odd={...split,result:{...split.result,pots:[
      {...main!,amount:467,winnerSeatIndexes:[0,1],awards:[234,233]},side!
    ]}};
    expect(memoriesOf('su',[odd])[0]!.line).toMatch(/你分到 234，苏蔓分到 233/);
  });

  it('第三人隔在中间不能算在对方头上，离手后不续写对方行动',()=>{
    const p=hand(123);
    const prompt={seat:0,street:'river',kind:'bet',to:20,paid:20,allIn:false};
    const raise={...prompt,seat:1,kind:'raise',to:60,paid:60};
    const call={...prompt,seat:2,kind:'call',to:8,paid:8,allIn:true};
    const out={...prompt,kind:'fold',to:0,paid:0};
    const note=(...moves:NonNullable<Hand['moves']>)=>memoriesOf('kai',[{...p,beats:[],moves}]);
    expect(note(prompt,raise,call,out)).toEqual([]);
    expect(note(out,{...prompt,seat:1},call)).toEqual([]);
    expect(note(prompt,call)[0]?.line).toMatch(/河牌.*你下了 20.*阿凯拿最后的 8 跟注/);
  });

  it('有结构就只读角色身份，不碰牌、标签名或拼接日志。保留变更后的原话和数字花色',()=>{
    const p=hand(11);
    const quote='A2　As，9♦？<看牌>。', question='要不要 10♥？';
    const forged='不应引用的名字和底牌 K♠';
    const example:Hand={...p,title:'B3 · A♣',talk:[names('kai')+'　'+forged],board:[forged],actions:[forged],
      beats:[{who:'kai',move:false,words:quote,question},{who:'su',move:false,words:forged}],
      result:{...p.result,seats:p.result.seats.map(s=>({...s,playerId:forged,
        get holeCards():never{throw Error('不得读底牌')},
        get bestFive():never{throw Error('不得读最佳五张')},
      }))}};
    const found=memoriesOf('kai',[example,example]);
    expect(found).toHaveLength(1);
    expect(found[0]?.title).toContain('B3 · A♣');
    expect(found[0]?.line).toContain(question);
    expect(found[0]?.quote).toBe(quote);
    expect(JSON.stringify(found)).not.toContain(forged);
  });

  it('旧手记无结构字段时，只认明确署名，对方名字出现在别人话里不算',()=>{
    const {beats:_beats,moves:_moves,...old}=hand(11);
    const reply='新地址，301 号。';
    const a={...old,talk:['苏蔓　阿凯　你先走吧。','你　钥匙呢？','阿凯　'+reply]};
    expect(memoriesOf('kai',[a])[0]).toMatchObject({at:11,quote:reply});
    expect(memoriesOf('kai',[{...old,talk:['苏蔓　阿凯　你先走吧。']}])).toEqual([]);
    expect(memoriesOf('kai',[{...old,talk:['阿凯 · 他把钥匙放在桌上。']}])[0]?.line).toBe('他把钥匙放在桌上。');
    const gesture=old.talk[0]!;
    expect(memoriesOf('kai',[{...old,talk:[gesture]}])[0]?.line).toBe(gesture);
  });
});
