import { describe, expect, it } from 'vitest';
import { parseCard } from '../../src/core/cards.js';
import { drawHints } from '../../src/night/draws.js';
import { lessonDetail, prompt } from '../../src/night/coach.js';
import { newBook } from '../../src/night/model.js';
import { open } from '../../src/night/session.js';
import { sit } from '../../src/night/table.js';

const cards=(text:string)=>text?text.split(' ').map(parseCard):[];
const hints=(hole:string,board:string)=>drawHints(cards(hole),cards(board));

describe('听牌只检查底牌和已发的公共牌',()=>{
 it('A 可以在两端，不能穿过 K 接 2，同点数不得重复占位',()=>{
  expect(hints('As 2d','3c 4h 9s')).toEqual(['来 5，能凑顺子。']);
  expect(hints('2s 3d','4c 5h 9s')).toEqual(['来 6 或 A，能凑顺子。']);
  expect(hints('Ks Qs','3h Jc Td')).toEqual(['来 9 或 A，能凑顺子。']);
  expect(hints('Ks Ac','2d 3h 8s')).toEqual([]);
  expect(hints('4s 4d','5c 6h Qs')).toEqual([]);
 });
 it('一个点数补成几段顺子只提示一次，同一张牌也可能同时补同花',()=>{
  expect(hints('5h 6d','7c 9d Ts')).toEqual(['来 8，能凑顺子。']);
  expect(hints('Ks Qs','3h Js Ts')).toEqual(['来 9 或 A，能凑顺子。','再来一张 ♠，能凑同花。']);
 });
 it('公共牌能独立补出来时才提示对手也能用，和需要底牌的机会分开',()=>{
  expect(hints('8h 9c','3s 4c 6d 7h')).toEqual(['来 10，能凑顺子。','来 5，公共牌就能凑顺子，对手也能用。']);
  expect(hints('Kd Qc','2h 3h 4h 5h')).toEqual(['来 6 或 A，公共牌就能凑顺子，对手也能用。','再来一张 ♥，公共牌就能凑同花，对手也能用。']);
  expect(hints('Ac Ad','5c 7c 9c Qh')).toEqual(['再来一张 ♣，能凑同花。']);
 });
 it('翻牌前和河牌不再提示，已经成的牌不当作听牌，也不介绍更弱的牌',()=>{
  expect(hints('Ks Qs','')).toEqual([]);
  expect(hints('Ks Qs','3h Js Ts 4c 5d')).toEqual([]);
  expect(hints('Ks Qs','9h Js Ts')).toEqual(['再来一张 ♠，能凑同花。']);
  expect(hints('Ks Qs','3s Js Ts')).toEqual([]);
  expect(hints('Ks Qs','9s Js Ts')).toEqual([]);
  expect(hints('Kd Qs','9h Js Ts')).toEqual([]);
 });
});

async function at(seed:string,keys:string){
 const run=await open({schema:'white-shirt/2',label:'看牌型',seed,keys:('go go go run go go go go go fair '+keys).split(' ')});
 const {page}=run.snapshot();
 if(page.kind!=='table')throw Error('expected table');
 return page;
}

describe('教学和实桌共用的看牌型',()=>{
 it.each([
  ['round9-loop-008','learn go go go call','来 9 或 A，能凑顺子。'],
  ['round9-loop-065','learn go go go call','再来一张 ♠，能凑同花。'],
  ['round9-loop-069','deal call','来 J，能凑顺子。'],
 ])('只在个人面板显示听牌 %s',async(seed,path,expected)=>{
  const t=await at(seed,path);
  const detail=lessonDetail(t);
  expect(detail).toContain(expected);
  expect(detail.indexOf('目前是')).toBeLessThan(detail.indexOf('还差什么'));
  expect(detail).not.toMatch(/胜率|必赢|%|牌堆/);
  expect(t.beat?.words).not.toMatch(/听牌|能凑顺子|能凑同花/);
  // Incidental access to a seat's cards or hidden ability information would
  // make this private helper depend on more than the two visible card lists.
  for(const s of t.view.seats.slice(1))Object.defineProperty(s,'cards',{get(){throw Error('rival cards')}});
  Object.defineProperty(t,'abilities',{get(){throw Error('ability panel')}});
  expect(lessonDetail(t)).toBe(detail);
 });
 it('单挑先补小盲仍可能被加注；大盲已跟齐可过牌或加注',async()=>{
  const start=await at('round9-loop-014','learn go go go');
  expect(start.beat?.words).toContain('我还可以加注');
  expect(lessonDetail(start)).toContain('D 是按钮。单挑时，按钮下小盲');
  expect(lessonDetail(start)).toContain('大盲仍有权加注');
  const raised=await at('round9-loop-014','learn go go go call');
  expect(raised.view.street).toBe('preflop');
  expect(raised.legal?.call?.pay).toBe(2);
  const defend=await at('round9-pot-029','deal raise:6 next');
  expect(lessonDetail(defend)).toContain('你下的大盲 2 已经算进去了。没人加注，你可以免费过牌，也能加注。');
  expect(prompt({street:'preflop',price:1,allIn:false,invested:1,round:3})).toContain('点「加注」');
 });
 it('三人桌轮次按盲位解释，全下跟不到时不许诺退回，也不把一人弃牌说成手结束',async()=>{
  const g=sit(newBook(),'round9-week-021',new Map(),{title:'周四三人桌',people:['lin','shen'],limit:6});
  let s=await g.next();
  if(s.done||s.value.kind!=='table')throw Error('expected table');
  const first=lessonDetail(s.value);
  expect(first).toContain('翻牌前从大盲左边开始，翻牌后从按钮左边开始');
  expect(first).not.toMatch(/等双方|如果有人弃牌/);
  for(const k of 'call check check call next check check check check next call call check call check check next call call'.split(' '))s=await g.next(k);
  if(s.done||s.value.kind!=='table')throw Error('expected table');
  const detail=lessonDetail(s.value);
  expect(detail).toContain('你补 70 只能到 83');
  expect(detail).toContain('另算边池');
  expect(detail).not.toMatch(/退还|退回|跟到 94/);
 });
});
