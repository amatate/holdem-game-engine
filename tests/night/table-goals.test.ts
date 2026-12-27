import { describe, expect, it } from 'vitest';
import { parseCard } from '../../src/core/cards.js';
import type { PublicActionEvent } from '../../src/core/public-events.js';
import type { HandResultPot, HandSeatResult, HandResultSummary } from '../../src/game/hand-result.js';
import { newBook, type Table } from '../../src/night/model.js';
import { sit } from '../../src/night/table.js';
import { earnedShowdown, settleRoom, startRoom } from '../../src/night/table-goals.js';

const call=(paid:number):PublicActionEvent=>({type:'playerActed',seatIndex:0,kind:'call',paid,betTo:paid,allIn:false});
const blind:PublicActionEvent={type:'blindPosted',seatIndex:0,kind:'big',amount:2,allIn:false};
const check:PublicActionEvent={type:'playerActed',seatIndex:0,kind:'check',paid:0,betTo:0,allIn:false};

// J♥ J♣ Q♥ K♥ 6♠. Same pair in every seat. Only the third kicker changes.
const player=(seatIndex:number,c1:string,c2:string,kicker:string,net:number,
  extra:Partial<HandSeatResult>={}):HandSeatResult=>({
  seatIndex,playerId:String(seatIndex),holeCards:[parseCard(c1),parseCard(c2)],
  category:'one-pair',bestFive:['Jh','Jc','Kh','Qh',kicker].map(parseCard),
  invested:2,returned:0,potWon:2+net,net,finalStack:100+net,...extra
});
const hero=player(0,'9c','8c','9c',2);
const weak=player(1,'4c','2c','6s',-2);
const pot:HandResultPot={potId:'p0',label:'底池',amount:4,eligibleSeatIndexes:[0,1],winnerSeatIndexes:[0],awards:[4]};
const hand=(seats:HandSeatResult[]=[hero,weak],pots:HandResultPot[]=[pot],handNumber=1):HandResultSummary=>
  ({seats,pots,handNumber});

describe('周四包房 · 只看真实结算',()=>{
  it('必须有主动留下的投入，大盲免费过牌、退回所有自愿投入都不算',()=>{
    expect(earnedShowdown(hand(),[call(2)])).toBe(true);
    expect(earnedShowdown(hand(),[blind,check])).toBe(false);
    const refund=hand([{...hero,invested:12,returned:10},weak]);
    expect(earnedShowdown(refund,[blind,{type:'playerActed',seatIndex:0,kind:'bet',paid:10,betTo:10,allIn:false}])).toBe(false);
    expect(earnedShowdown(refund,[{type:'playerActed',seatIndex:0,kind:'raise',paid:12,betTo:12,allIn:false}])).toBe(true);
  });

  it('同牌力分到零头、对手未亮牌、无人可争的边池都不能提前拿免租',()=>{
    const tied=player(1,'9d','7c','9d',0);
    const folded={...weak,seatIndex:2,playerId:'2',invested:1,net:-1,finalStack:99,holeCards:null,bestFive:null,category:null};
    const odd=hand([{...hero,net:1,finalStack:101,potWon:3},tied,folded],
      [{...pot,amount:5,winnerSeatIndexes:[0,1],awards:[3,2]}]);
    expect(earnedShowdown(odd,[call(2)])).toBe(false);
    // Defensive checks even if a fixture supplies a contradictory award.
    expect(earnedShowdown(hand([hero,tied]),[call(2)])).toBe(false);
    expect(earnedShowdown(hand([hero,{...weak,holeCards:null}]),[call(2)])).toBe(false);
    expect(earnedShowdown(hand([hero,{...weak,bestFive:null,category:null}]),[call(2)])).toBe(false);
    expect(earnedShowdown(hand([hero,weak],[{...pot,eligibleSeatIndexes:[0]}]),[call(2)])).toBe(false);
  });

  it('输主池仍可凭牌力独赢有争夺的边池；不能拿主池亮牌者替代边池对手',()=>{
    const mine={...hero,invested:50,potWon:80,net:30,finalStack:130};
    const short=player(1,'Ac','3d','Ac',20,{invested:10,potWon:30,finalStack:30});
    const rival=player(2,'4s','2c','6s',-50,{invested:50,potWon:0});
    const main:HandResultPot={...pot,label:'主池',amount:30,eligibleSeatIndexes:[0,1,2],winnerSeatIndexes:[1],awards:[30]};
    const side:HandResultPot={...pot,potId:'p1',label:'边池 1',amount:80,eligibleSeatIndexes:[0,2],awards:[80]};
    expect(earnedShowdown(hand([mine,short,rival],[main,side]),[call(50)])).toBe(true);
    const folded={...rival,holeCards:null,bestFive:null,category:null};
    const alone=hand([mine,short,folded],[{...main,eligibleSeatIndexes:[0,1]},{...side,eligibleSeatIndexes:[0]}]);
    expect(earnedShowdown(alone,[call(50)])).toBe(false);
    // A side award below the total investment is still a loss for this hand.
    const smallSide=hand([{...mine,net:-10,potWon:40,finalStack:90},
      {...short,invested:30,net:60,potWon:90,finalStack:90},rival],
      [{...main,amount:90,awards:[90]},{...side,amount:40,awards:[40]}]);
    expect(earnedShowdown(smallSide,[call(50)])).toBe(false);
  });

  it('曾经摊牌获胜的记录保留，领先状态在每次结算后重新判断',()=>{
    const first=settleRoom(startRoom(),hand(),[call(2)]);
    const loss=(stack:number,n:number)=>hand([
      {...weak,seatIndex:0,playerId:'0',finalStack:stack},
      {...hero,seatIndex:1,playerId:'1',finalStack:200-stack}],[{...pot,winnerSeatIndexes:[1]}],n);
    const tied=settleRoom(first,loss(100,2),[blind,check]);
    const behind=settleRoom(tied,loss(98,3),[blind,check]);
    const even=settleRoom(behind,hand([{...hero,finalStack:100},{...weak,finalStack:100}],[pot],4),[blind,check]);
    const ahead=settleRoom(even,hand([hero,weak],[pot],5),[blind,check]);
    const states=[first,tied,behind,even,ahead];
    expect(states.map(s=>s.won)).toEqual([true,false,false,false,true]);
    expect(states.every(s=>s.qualified)).toBe(true);
    expect(first.stack).toBe(102);
  });

  it('从落后追回两枚也记下一次摊牌胜出，尚未超过入场筹码时仍不能提前免租',()=>{
    const behind={...startRoom(),completed:1,stack:96};
    const result=hand([{...hero,finalStack:98},{...weak,finalStack:102}],[pot],2);
    expect(settleRoom(behind,result,[call(2)])).toMatchObject({qualified:true,won:false,stack:98});
  });

  it('未取得提前资格也可以打满七手领先，或提前清台。恰好 100 没有领先',()=>{
    const status=(n:number,stack:number,other=200-stack)=>settleRoom(startRoom(),
      hand([{...hero,finalStack:stack},{...weak,finalStack:other}],[pot],n),[blind,check]);
    expect(status(6,101)).toMatchObject({won:false,qualified:false});
    expect(status(7,101)).toMatchObject({won:true,qualified:false});
    expect(status(7,100)).toMatchObject({won:false});
    expect(status(3,200)).toMatchObject({cleared:true,won:true});
    expect(status(2,0)).toMatchObject({cleared:false,won:false});
  });
});

function room(seed:string,enabled=true){
  const book=newBook();
  const game=sit(book,seed,new Map(),{title:'周四的包房',people:['su','lin'],limit:7,...(enabled?{goal:'room' as const}:{})});
  async function next(key?:string):Promise<Table>{
    const res=key===undefined?await game.next():await game.next(key);
    if(res.done||res.value.kind!=='table')throw Error('expected a table');
    return res.value;
  }
  return {book,game,next};
}

describe('周四包房 · 旧规则隔离与播放时点',()=>{
  it('只收两家盲注时可选择离开。未开启任务的旧桌不附加任何标识',async()=>{
    const old=room('rent-duel-0',false),modern=room('rent-duel-0');
    for(const key of [undefined,'raise:100']){
      const a=await old.next(key),b=await modern.next(key);
      const {roomGoal,...other}=b;
      expect(other).toEqual(a);
      expect(a).not.toHaveProperty('roomGoal');
      if(key){
        expect(roomGoal).toEqual({completed:1,limit:7,qualified:false,stack:103,cleared:false,won:false});
        expect(b.result?.seats[0]?.returned).toBe(98);
        expect(b.choices.map(([k])=>k)).toContain('leave');
      }
    }
    expect(await modern.game.next('leave')).toEqual(await old.game.next('leave'));
    expect(modern.book.games.at(-1)).toMatchObject({net:3,roomWon:false});
    expect(old.book.games.at(-1)).not.toHaveProperty('roomWon');
  });

  it('摊牌胜出只在结算点更新，牌局帧没有目标结果，下一手不提前记入胜负',async()=>{
    const state=room('rent-duel-8');
    const pages:Table[]=[];
    for(const key of [undefined,'call','check','check','check'])pages.push(await state.next(key));
    const last=pages.at(-1)!;
    for(const page of pages.slice(0,-1))expect(page.roomGoal).toEqual(startRoom());
    expect(last.roomGoal).toMatchObject({qualified:true,completed:1,won:true,stack:104});
    expect(last.frames.some(f=>f.effect==='potAwarded')).toBe(true);
    for(const frame of pages.flatMap(p=>p.frames))expect(frame).not.toHaveProperty('roomGoal');
    expect(state.book.games).toHaveLength(0);
    const ongoing=await state.next('next');
    expect(ongoing.roomGoal).toEqual(last.roomGoal);
    const replay=room('rent-duel-8');
    for(const key of [undefined,'call','check','check','check'])await replay.next(key);
    expect(await replay.game.next('leave')).toEqual({done:true,value:4});
    expect(replay.book.games.at(-1)).toMatchObject({net:4,roomWon:true});
  });
});
