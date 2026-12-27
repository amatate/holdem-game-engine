import { evaluateBest } from '../core/hand-evaluator.js';
import type { Card } from '../core/types.js';

const symbols={c:'♣',d:'♦',h:'♥',s:'♠'};
const pip=(rank:number)=>['J','Q','K','A'][rank-11]??String(rank);

// Ten legal runs, from A2345 through TJQKA. A duplicate rank cannot fill
// two gaps. A single missing rank can close several runs, so show it once.
function gaps(cards:readonly Card[]){
 const ranks=new Set<number>(cards.map(c=>c.rank));
 const missing=new Set<number>();
 for(let high=5;high<=14;high++){
  const run=Array.from({length:5},(_,i)=>high-i===1?14:high-i);
  const absent=run.filter(rank=>!ranks.has(rank));
  if(absent.length===1)missing.add(absent[0]!);
 }
 return [...missing].sort((a,b)=>a-b);
}

// Only visible ranks and suits. A candidate describes a five-card shape,
// not how many copies are left, the next card, or who would win the hand.
export function drawHints(hole:readonly Card[],board:readonly Card[]):string[]{
 if(hole.length!==2||(board.length!==3&&board.length!==4))return [];
 const cards=[...hole,...board];
 const made=evaluateBest(cards).category;
 if(['flush','full-house','four-of-a-kind','straight-flush'].includes(made))return [];
 const hints:string[]=[];
 if(made!=='straight'){
  const shared=gaps(board);
  const personal=gaps(cards).filter(rank=>!shared.includes(rank));
  if(personal.length)hints.push('来 '+personal.map(pip).join(' 或 ')+'，能凑顺子。');
  if(shared.length)hints.push('来 '+shared.map(pip).join(' 或 ')+'，公共牌就能凑顺子，对手也能用。');
 }
 // The two hints can overlap. Never add them together as separate outs.
 const suit=cards.find(c=>cards.filter(x=>x.suit===c.suit).length===4)?.suit;
 if(suit){
  const shared=board.length===4&&board.every(c=>c.suit===suit);
  hints.push('再来一张 '+symbols[suit]+(shared?'，公共牌就能凑同花，对手也能用。':'，能凑同花。'));
 }
 return hints;
}
