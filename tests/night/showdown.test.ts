import { readFileSync } from 'node:fs';
import { expect, describe, it } from 'vitest';
import { parseCard } from '../../src/core/cards.js';
import { evaluateBest, evaluateFive } from '../../src/core/hand-evaluator.js';
import { atThisPoint, difference, rankName, showPots } from '../../src/night/showdown.js';
import { open, type Save } from '../../src/night/session.js';
import { newBook } from '../../src/night/model.js';
import { sit } from '../../src/night/table.js';

const best=(s:string)=>evaluateBest(s.split(' ').map(parseCard));

describe('为什么是他收池',()=>{
 it('公共牌一对 J 时按踢脚牌判断，牌从哪里来不影响结果',()=>{
   const board='6s Jh Qh Jc Kh';
   const high=best(board+' 3c Ac'),low=best(board+' 4c 2c');
   expect(rankName(high)).toBe('一对 J');
   expect(difference(high,low)).toEqual({reason:'比到第一张踢脚牌，A 大过 K。',decisive:[14,13]});
   expect(difference(high,best('Ac 3c Kh Qh Jc Jh 6s')).decisive).toBeNull();
 });
 it.each([
   ['Ah Kh 8h 5h 3h','As Ks 8s 5s 2s','第五张牌，3 大过 2'],
   ['Ah As Kh Kc Qd','Ad Ac Kd Ks Td','第一张踢脚牌，Q 大过 10'],
   ['Ah As Kh Kc Qd','Ad Ac Qd Qs Td','小对子，K 大过 Q'],
   ['Ah As Kh Qc 9d','Ad Ac Kd Qs 7d','第三张踢脚牌，9 大过 7'],
   ['Ah As Ad Kc Qd','Ah As Ac Ks Td','第二张踢脚牌，Q 大过 10'],
   ['Ah As Ad Ac Qd','Ad Ac Ah As Td','第一张踢脚牌，Q 大过 10'],
   ['Ah As Ad Kc Kd','Ac Ah Ad Qs Qd','对子，K 大过 Q'],
   ['2h 3s 4d 5c 6d','Ad 2c 3d 4s 5d','顺子顶张，6 大过 5'],
   ['Ah 2h 3h 4h 5h','Ad Ac Ah As Td','同花顺大过四条'],
   ['Ah As Ad Qc Qd','Ad Ac Ah 5s 6d','葫芦大过三条'],
 ])('比较%s 与 %s',(left,right,reason)=>{
   expect(difference(best(left),best(right)).reason).toContain(reason);
 });
 it('顺子 A 可在下，展示不把它说成 A 高',()=>{
   expect(rankName(evaluateFive('Ac 2d 3h 4d 5d'.split(' ').map(parseCard)))).toBe('5 高顺子');
 });
 it('三人主边池公开资格和退回金额，结算不受数组顺序影响',async()=>{
   const f=JSON.parse(readFileSync(new URL('../fixtures/white-shirt-v1.json',import.meta.url),'utf8')) as
      {cases:{save:Save;checks:Record<string,{pots?:unknown[]}>}[]};
   const run=f.cases.find(c=>Object.values(c.checks).some(s=>(s.pots?.length??0)>1))!;
   const cursor=Number(Object.keys(run.checks).find(k=>run.checks[k]!.pots?.length===2));
   const {page}= (await open({...run.save,keys:run.save.keys.slice(0,cursor)})).snapshot();
   if(page.kind!=='table'||!page.result)throw Error('expected a settled side pot');
   const recap=showPots({...page.result,seats:[...page.result.seats].reverse()},page.people);
   expect(recap).toContain('主池 468　→　苏蔓 468');
   expect(recap).toContain('边池 268　→　苏蔓 268');
   expect(recap).toContain('可争夺　你、苏蔓</small>');
   expect(recap).toContain('退回 164');
   expect(recap).toContain('收池 736');
   expect(recap).toContain('大对子，Q 大过 J');
 },12000);
 it('未亮牌不倒推底牌，只有真实平分才显示平分',async()=>{
   const game=sit(newBook(),'tie-6',new Map(),{title:'练习',people:['mo'],limit:1});
   const first=await game.next();
   if(first.done||first.value.kind!=='table')throw Error('first');
   expect(atThisPoint(first.value)).toContain('底池 3');
   expect(atThisPoint(first.value)).not.toContain('目前是');
   let last:Awaited<ReturnType<typeof game.next>>=first;
   for(const k of ['call','check','check','check'])last=await game.next(k);
   if(last.done||last.value.kind!=='table'||!last.value.result)throw Error('tie');
   expect(showPots(last.value.result,['mo'])).toContain('最佳五张一样大，平分');
   const folded=sit(newBook(),'tie-6',new Map(),{title:'练习',people:['mo'],limit:1});
   await folded.next();
   const end=await folded.next('fold');
   if(end.done||end.value.kind!=='table'||!end.value.result)throw Error('fold');
   const recap=showPots(end.value.result,['mo']);
   expect(recap).toContain('不用亮牌');
   expect(recap).not.toContain('平分');
   expect(recap.match(/class="rec-card/g)).toHaveLength(2);
 });
});
