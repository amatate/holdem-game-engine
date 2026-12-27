import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { dayLabel, fork, makeJournal } from '../../src/night/journal.js';
import { open, type Save } from '../../src/night/session.js';
import { accepts } from '../../src/night/model.js';

const recorded: Save = JSON.parse(readFileSync(new URL('../fixtures/white-shirt-v1.json',import.meta.url),'utf8')).cases[1].save;
async function read(save:Save){
 const journal=makeJournal();
 const session=await open(save,undefined,journal.record);
 return {session,pages:()=>journal.snapshot(session.snapshot())};
}
describe('足迹',()=>{
 it('结算一出来就有当手，复看不新增、离桌不重复，重打保持原牌',async ()=>{
  const original={...recorded,keys:recorded.keys.slice(0,126)};
  const {session,pages}=await read(original);
  const snapshot=pages();
  const last=snapshot.at(-1);
  if(last?.type!=='hand')throw Error('没有第四手');
  expect(last.day).toBe(5);
  expect(last.at).toBe(125);
  expect(last.result.handNumber).toBe(4);
  expect(last.result.seats[0]?.returned).toBe(164);
  expect(pages()).toEqual(snapshot);
  const other=fork(original,last);
  const replay=await read(other);
  expect(replay.pages()).toEqual(snapshot.slice(0,-1));
  const start=replay.session.snapshot().page;
  if(start.kind!=='table')throw Error('不是牌桌');
  expect(start.result).toBeNull();
  expect(start.view.holeCards).toEqual(last.result.seats[0]?.holeCards);
  await replay.session.step(original.keys[125]!);
  expect(replay.pages()).toEqual(snapshot);
  expect(replay.session.snapshot()).toEqual(session.snapshot());
  await session.step('leave');
  expect(pages().filter(p=>p.type==='hand'&&p.at===125)).toEqual([last]);
  expect(original.keys).toHaveLength(126);
  expect(other.keys).toHaveLength(125);
  expect(()=>fork(original,{...last,at:126})).toThrow();
  expect(()=>fork(original,{...last,at:-1})).toThrow();
 });
 it('分岔到剧情选择页不会先替玩家作决定，不保存当前牌、袖扣能力或暗牌',async()=>{
  const {session,pages}=await read({...recorded,keys:recorded.keys.slice(0,12)});
  const points=pages();
  expect(points.map(p=>p.type)).toEqual(['opening','choice','choice','choice']);
  expect(JSON.stringify(points)).not.toMatch(/holeCards|abilities|knowledge|stack|privateCard/);
  const first=points[1]!;
  const other=await read(fork(recorded,first));
  expect(accepts(other.session.snapshot().page,'ride')).toBe(true);
  await other.session.step('ride');
  expect(other.pages()[1]).not.toEqual(first);
  expect(session.snapshot().page.kind).toBe('table');
  expect(pages()).toEqual(points);
 });
 it('同一路径旧版止于结局，新版可选番外，回退能重选，读档不重复扣钱',async()=>{
  const regular=await read(recorded);
  expect(regular.session.snapshot().page).toMatchObject({end:'新乐裁缝铺',choices:[]});
  const revised={...recorded,schema:'white-shirt/2' as const,keys:[...recorded.keys]};
  const v2=await read(revised);
  expect(v2.session.snapshot().page).toMatchObject({end:'新乐裁缝铺'});
  const cash=v2.session.snapshot().book.cash;
  for(const key of ['after-shen','bus']){
   await v2.session.step(key);
   revised.keys.push(key);
  }
  const moved=await read(revised);
  expect(moved.pages()).toEqual(v2.pages());
  expect(moved.session.snapshot()).toEqual(v2.session.snapshot());
  expect(moved.session.snapshot().page).toMatchObject({end:'你把左手带来',choices:[]});
  expect(moved.session.snapshot().book).toMatchObject({epilogue:'新乐裁缝铺',cash});
  const atEnd=v2.pages().filter(p=>p.day===8);
  expect(atEnd.map(p=>p.type)).toEqual(['opening','choice']);
  expect(dayLabel(8)).toBe('番外');
  const revisit=await read(fork(revised,atEnd[0]!));
  expect(accepts(revisit.session.snapshot().page,'ring')).toBe(true);
  expect(accepts(revisit.session.snapshot().page,'bus')).toBe(true);
 });
});
