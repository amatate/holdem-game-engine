import { describe, expect, it } from 'vitest';
import { parseCard } from '../../src/core/cards.js';
import { lessonDetail } from '../../src/night/coach.js';
import { drawHints } from '../../src/night/draws.js';
import { felt } from '../../src/night/felt.js';
import { accepts, newBook } from '../../src/night/model.js';
import { atThisPoint, cardFaces, shortResult, showPots } from '../../src/night/showdown.js';
import { sit } from '../../src/night/table.js';

type Game = Parameters<typeof sit>[3];
const mo:Game={title:'莫叔的筷子筒',people:['mo'],limit:1,fair:true,lesson:1};
const trio:Game={title:'周四三人桌',people:['lin','shen'],limit:6};
const south:Game={title:'南桥 · 靠门的椅子',people:['su','kai'],limit:8,cash:true};

async function deal(config:Game,seed:string,moves:string){
 const game=sit(newBook(),seed,new Map(),config);
 const step=async(key?:string)=>{
  const s=key===undefined?await game.next():await game.next(key);
  if(s.done||s.value.kind!=='table')throw Error('没有牌局');
  return s.value;
 };
 let page=await step();
 for(const key of moves.split(' ')){
  expect(accepts(page,key)).toBe(true);
  page=await step(key);
 }
 return {page,step};
}

describe('看牌型、记录和摊牌选择同一组牌',()=>{
 it.each([
  ['spot-46','call check check','check','5c 4c 3d 2c As','最佳五张全是公共牌'],
  ['spot-83','call call call','call','Qs Jh Td 9s 8d','用了你的 1 张底牌'],
 ])('同点数可互换时优先公共牌 %s',async(seed,path,last,five,usage)=>{
  const {page,step}=await deal(mo,seed,path);
  const cards=five.split(' ').map(parseCard);
  const faces=cardFaces(cards);
  expect(lessonDetail(page)).toContain(usage);
  expect(atThisPoint(page)).toContain(faces);
  const end=await step(last);
  expect(showPots(end.result!,end.people)).toContain(faces);
  expect(end.result!.seats[0]!.bestFive?.map(c=>c.code).sort()).toEqual(five.split(' ').sort());
  expect(shortResult(end.result!,end.people)).toContain('平分底池');
 });
 it('听同一张时，区分公共顺子和自己能接到的顶张',async()=>{
  const {page,step}=await deal(mo,'spot-3011','call check');
  expect(page.view.street).toBe('turn');
  const detail=lessonDetail(page);
  expect(detail).toContain('来 6');
  expect(detail).toContain('8 高顺子');
  expect(detail).toContain('9 高顺子');
  expect(detail).toContain('再来一张 ♥');
  expect(detail).not.toMatch(/必赢|胜率/);
  expect(page.beat?.words).not.toContain('顺子');
  expect(lessonDetail(await step('check'))).toContain('目前是9 高顺子');
  const end=await step('check');
  expect(shortResult(end.result!,end.people)).toContain('9 大过 8');
 });
 it.each([
  ['8h 9c','3s 4c 6d 7h','5','7','9'],
  ['6h Qc','As 2c 3d 4h','5','5','6'],
  ['Ac 2s','9d Th Jc Qd','K','K','A'],
 ])('同一个缺口只提示一次，能接两张就取最高的那组 %s', (hole,board,gap,low,high)=>{
  const cards=(s:string)=>s.split(' ').map(parseCard);
  const hints=drawHints(cards(hole),cards(board),{explainShared:true});
  const shared=hints.filter(line=>line.startsWith('来 '+gap+'，'));
  expect(shared).toHaveLength(1);
  expect(shared[0]).toContain(low+' 高顺子');
  expect(shared[0]).toContain(high+' 高顺子');
 });
});

describe('结算短评只比较有资格拿这一池的亮牌',()=>{
 it('玩家没有平分时，指明谁在平分及玩家输在哪',async()=>{
  const {page}=await deal(trio,'spot-18','call check check check');
  expect(page.result!.seats[0]!.net).toBe(-2);
  const recap=shortResult(page.result!,page.people);
  expect(recap).toContain('林岚和沈霁平分底池');
  expect(recap).toContain('10 大过 9');
  expect(felt(page,newBook())).toContain(recap);
 });
 it.each([
  ['spot-81','call check check check','两对大过一对','4 大过 2'],
  ['spot-147','call check check call','A 大过 Q','10 大过 8'],
 ])('短评和明细先讲玩家自己的比较 %s',async(seed,path,reason,other)=>{
  const {page}=await deal(trio,seed,path);
  const result=page.result!;
  const reversed={...result,seats:[...result.seats].reverse()};
  const recap=shortResult(reversed,page.people);
  expect(recap).toContain(reason);
  expect(recap).not.toContain(other);
  const detail=showPots(reversed,page.people);
  expect(detail).toContain(reason);
  expect(detail).toContain(other);
  expect(detail.indexOf(reason)).toBeLessThan(detail.indexOf(other));
 });
 it('玩家平分但有零头时，按实际派彩注明多得一分的人',async()=>{
  const {page}=await deal(trio,'split-91','raise:6 check check check');
  expect(page.result!.pots[0]!.awards).toEqual([6,7]);
  const recap=shortResult(page.result!,page.people);
  expect(recap).toContain('你和沈霁平分底池');
  expect(recap).toContain('沈霁多得 1 分');
  expect(recap).not.toMatch(/大过|林岚/);
 });
 it.each([
  ['split-111','call check check check','三家平分底池。'],
  ['split-443','call check check check','你和沈霁平分底池。'],
  ['split-163','fold next allIn','主池归林岚，边池归沈霁。'],
  ['split-10737','fold next allIn','主池由你和沈霁平分，边池归你。'],
 ])('平分或主边池得主不同时，短评逐池说明归属 %s',async(seed,path,expected)=>{
  const {page}=await deal(trio,seed,path);
  expect(shortResult(page.result!,page.people)).toBe(expected);
 });
 it('玩家输光也要分清主池边池，不能把弃牌者当成对手亮牌',async()=>{
  const {page}=await deal(south,'seat-4','raise:180 next check raise:5 call call allIn next call');
  const result=page.result!;
  expect(result.seats[0]!.finalStack).toBe(0);
  expect(result.seats[1]!.holeCards).toBeNull();
  expect(result.pots.map(p=>p.eligibleSeatIndexes)).toEqual([[0,2],[2]]);
  expect(shortResult(result,page.people)).toBe('阿凯收下主池和边池。');
  expect(showPots(result,page.people)).toContain('未亮牌');
 });
});
