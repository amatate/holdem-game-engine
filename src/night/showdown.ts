import { compareHandRanks, evaluateBest, evaluateFive, type HandRank } from '../core/hand-evaluator.js';
import type { Card } from '../core/types.js';
import type { HandResultPot, HandResultSummary } from '../game/hand-result.js';
import { categories, names, sign, type Table, type Who } from './model.js';

import { callLimit } from './wager.js';

const suit = {c:'♣',d:'♦',h:'♥',s:'♠'};
const pip = (n:number) => ['J','Q','K','A'][n - 11] ?? String(n);

export function rankName(hand: HandRank): string {
  const [, hi, lo] = hand.vector;
  const a = pip(hi!), b = pip(lo!);
  switch (hand.category) {
    case 'high-card': return a + ' 高牌';
    case 'one-pair': return '一对 ' + a;
    case 'two-pair': return a + ' 和 ' + b + ' 两对';
    case 'three-of-a-kind': return '三条 ' + a;
    case 'four-of-a-kind': return '四条 ' + a;
    case 'full-house': return '葫芦 · 三张 ' + a + ' 配一对 ' + b;
    case 'straight-flush': case 'straight': case 'flush':
      return a + ' 高' + categories[hand.category];
  }
}

// Use the exact evaluation vector, never the ordering of cards in a player's hand.
export function difference(a: HandRank, b: HandRank) {
  const index = a.vector.findIndex((n,i) => n !== b.vector[i]);
  const category = a.category;
  if (index < 0) return {reason:'最佳五张点数相同，花色不分大小。', decisive:null};
  if (index === 0) return {reason:categories[category] + '大过' + categories[b.category] + '。', decisive:null};
  const kickers: Partial<Record<HandRank['category'],number>> = {'one-pair':2, 'two-pair':3, 'three-of-a-kind':2, 'four-of-a-kind':2};
  const firstKicker = kickers[category];
  const label = firstKicker && index >= firstKicker
    ? '第' + ['一','二','三'][index-firstKicker] + '张踢脚牌'
    : category === 'two-pair' ? (index === 1 ? '大对子' : '小对子')
    : category === 'full-house' ? (index === 1 ? '三条' : '对子')
    : category === 'one-pair' ? '对子'
    : category === 'three-of-a-kind' ? '三条'
    : category === 'four-of-a-kind' ? '四条'
    : category === 'straight' || category === 'straight-flush' ? '顺子顶张'
    : '第' + '一二三四五'[index-1] + '张牌';
  return {reason:'比到' + label + '，' + pip(a.vector[index]!) + ' 大过 ' + pip(b.vector[index]!) + '。',
    decisive:[a.vector[index]!, b.vector[index]!] as const};
}

export function ordered(hand:HandRank) {
  const order = hand.category === 'straight' || hand.category === 'straight-flush'
    ? Array.from({length:5},(_,i)=>hand.vector[1]===5 && i===4 ? 14 : hand.vector[1]!-i) : hand.vector.slice(1);
  return hand.bestFive.slice().sort((a,b)=>order.indexOf(a.rank)-order.indexOf(b.rank));
}
export function cardFaces(cards:readonly Card[], marked?:number) {
  return cards.map(c=>'<span class="rec-card'+(c.suit==='h'||c.suit==='d'?' red':'')+(marked===c.rank?' mark':'')+'">'+
    pip(c.rank)+suit[c.suit]+'</span>').join('');
}

function shownHands(result:HandResultSummary) {
  const hands = new Map<number,HandRank>();
  for (const seat of result.seats) if (seat.bestFive) hands.set(seat.seatIndex,evaluateFive(seat.bestFive));
  return hands;
}

// If the player lost this pot, compare them first even when someone else
// finished second. A folded seat or a winner of the split is never a runner.
function comparisonSeats(pot:HandResultPot,hands:ReadonlyMap<number,HandRank>){
  return pot.eligibleSeatIndexes.filter(i=>!pot.winnerSeatIndexes.includes(i)&&hands.has(i))
    .sort((a,b)=>Number(b===0)-Number(a===0)||compareHandRanks(hands.get(b)!,hands.get(a)!));
}

export function showPots(result:HandResultSummary, people:readonly Who[]) {
  const label = (i:number) => i===0?'你':names(people[i-1]!);
  const hands=shownHands(result);
  const marked = new Map<number,number>();
  const pots=result.pots.map(pot=>{
    const {winnerSeatIndexes:winners,eligibleSeatIndexes:eligible,awards}=pot;
    const award = winners.map((seat,i)=>label(seat)+' '+awards[i]).join(' · ');
    const why:string[]=[];
    const tied=winners.length>1;
    if (tied) why.push('最佳五张一样大，'+(awards.every(n=>n===awards[0])?'平分。':'平分后剩下的零头按座次分配。'));
    const winner=winners[0]!, rank=hands.get(winner);
    if(eligible.length===1) why.push(result.pots.length===1?'其他人都弃牌了，不用亮牌。':'只有'+label(winner)+'仍有资格拿这一池。');
    const others=comparisonSeats(pot,hands);
    for(const i of others) {
      if(!rank)break;
      const cmp=difference(rank,hands.get(i)!);
      why.push((others.length>1||tied?'对'+label(i)+'　':'')+cmp.reason);
      if(cmp.decisive){
        if(!marked.has(winner)) for(const seat of winners) marked.set(seat,cmp.decisive[0]);
        if(!marked.has(i)) marked.set(i,cmp.decisive[1]);
      }
    }
    const title = pot.label.startsWith('边池') ? (result.pots.length===2 ? '边池' : pot.label+' ·') : pot.label;
    return '<section class="rec-pot"><b>'+title+' '+pot.amount+'　→　'+award+'</b>'+
      (result.pots.length>1?'<small>可争夺　'+eligible.map(label).join('、')+'</small>':'')+
      why.map(s=>'<p>'+s+'</p>').join('')+'</section>';
  }).join('');
  const rows=result.seats.map(seat=>{
    const hand=hands.get(seat.seatIndex);
    const delta=seat.net>0?'won':seat.net<0?'lost':'';
    const best=hand?'<div class="rec-five" aria-label="最佳五张">'+cardFaces(ordered(hand),marked.get(seat.seatIndex))+'</div>':'';
    const status=hand?rankName(hand):seat.potWon?'收池':!seat.finalStack&&!seat.invested?'未参局':'弃牌';
    return '<section class="rec-seat"><div><b>'+label(seat.seatIndex)+'</b><span>'+status+'</span><b class="'+delta+'">'+sign(seat.net)+'</b></div>'+
      best+'<div class="rec-stub">'+(seat.holeCards?'底牌 '+cardFaces(seat.holeCards):'未亮牌')+'</div>'+
      '<small>投入 '+seat.invested+'　退回 '+seat.returned+'　收池 '+seat.potWon+'</small></section>';
  }).join('');
  const kicker=pots.includes('踢脚牌')?'<p class="soft">成牌的部分一样大，就把剩下的单牌从大到小逐张比。这些单牌叫踢脚牌。</p>':'';
  return pots + kicker + (result.pots.length>1?'<p class="soft">全下只跟到自己的筹码上限。其他人多跟的部分另算边池。</p>':'')+
    rows+(result.seats.some(r=>r.returned)?'<p class="soft">无人跟上的部分退回原主，不算赢得的筹码。</p>':'');
}

export function shortResult(result:HandResultSummary, people:readonly Who[]) {
  const pot=result.pots[0];
  if(!pot)return '本手已结束。';
  const label=(i:number)=>i===0?'你':names(people[i-1]!);
  const winners=pot.winnerSeatIndexes,winner=winners[0]!;
  const name=label(winner);
  const split=(p:HandResultPot)=>p.winnerSeatIndexes.length===3?'三家':p.winnerSeatIndexes.map(label).join('和');
  if(result.pots.length>1){
    if(result.pots.every(p=>p.winnerSeatIndexes.length===1&&p.winnerSeatIndexes[0]===winner))
      return name+'收下主池和边池。';
    return result.pots.map(p=>{
      const title=p.label.startsWith('边池')&&result.pots.length===2?'边池':p.label;
      return title+(p.winnerSeatIndexes.length===1?'归'+label(p.winnerSeatIndexes[0]!):'由'+split(p)+'平分');
    }).join('，')+'。';
  }
  if(pot.eligibleSeatIndexes.length===1) {
    const refund=result.seats.find(s=>s.returned);
    return name+'收池。'+(refund?'未跟注的 '+refund.returned+' 已退回。':'其他人都弃牌了。');
  }
  const hands=shownHands(result),best=hands.get(winner);
  const runner=comparisonSeats(pot,hands)[0];
  const reason=best&&runner!==undefined?difference(best,hands.get(runner)!).reason:'';
  if(winners.length>1){
    const odd=pot.awards.findIndex(n=>n>Math.min(...pot.awards));
    const extra=odd<0?'':'，'+label(winners[odd]!)+'多得 1 分';
    return split(pot)+'平分底池'+extra+'。'+(runner===0?reason:'');
  }
  return reason?name+'胜。'+reason:name+'收池。';
}

// Settlement evaluates the board first. With equal ranks, a matching
// hole card must not displace a community card just before showdown.
export function currentBest(t:Table) {
  const {board,holeCards}=t.view;
  return board.length+holeCards.length>=5?evaluateBest([...board,...holeCards]):null;
}

export function atThisPoint(t:Table) {
  const price=t.legal?.call;
  const current=currentBest(t);
  const [a,b]=t.view.holeCards;
  const start=a&&b&&a.rank===b.rank?'两张 '+pip(a.rank)+' · 起手对子':a&&b&&a.suit===b.suit?'两张底牌同花色':'两张底牌';
  return '<section class="rec-pot"><div class="rec-stub">底牌 '+cardFaces(t.view.holeCards)+'</div>'+
    (current?'<div class="rec-stub">桌面 '+cardFaces(t.view.board)+'</div>':'')+
    '<b>'+(current?'目前是'+rankName(current):'翻牌前 · '+start)+'</b>'+
    (current?'<div class="rec-five" aria-label="目前最佳五张">'+cardFaces(ordered(current))+'</div>':'')+
    '<p>底池 '+t.view.potTotal+'　'+(callLimit(t)||(price?'再跟 '+price.pay+'，'+(price.isAllIn?'就会全下。':'这轮共投 '+price.to+'。'):'现在可以免费过牌。'))+'</p></section>';
}
