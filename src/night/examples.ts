import { parseCard } from '../core/cards.js';
import { compareHandRanks, evaluateBest, evaluateFive } from '../core/hand-evaluator.js';
import { cardFaces, difference, ordered, rankName } from './showdown.js';
import { categories } from './model.js';
import { btn } from './archive-ui.js';

const cards=(text:string)=>text.split(' ').map(parseCard);
const hands=[
 ['9c 8c 7c 6c 5c','同花色，点数相连'],
 ['As Ad Ah Ac 9d','四张同点数，加一张'],
 ['Ks Kd Kh 7s 7c','三张同点数，加一对'],
 ['Ad Jd 8d 4d 2d','同花色，点数不必相连'],
 ['8h 7s 6s 5c 4d','五张点数相连'],
 ['Jc Jh Js 7d 3s','三张同点数，加两张散牌'],
 ['Qh Qs 5d 5h 3s','两个对子，加一张'],
 ['9h 9s 7d 5h 2s','一个对子，加三张散牌'],
 ['Ah Jc 8d 5s 2c','都没凑成，先比最大的牌']
] as const;
export function ranks(){
 return '<p class="soft">从大到小。A 可以接在 K 后，也可以在 2 前，不能把 K 和 2 串起来。花色不分大小。</p>'+
 hands.map(([text,description])=>{
  const five=cards(text);
  return '<section class="rank-example"><b>'+categories[evaluateFive(five).category]+'</b>　'+description+
   '<div class="rec-five">'+cardFaces(five)+'</div></section>';
 }).join('')+btn('quiz:0','试着判三手','gold')+btn('guide','返回速记');
}

// Public examples unrelated to the open game. Grade with the actual evaluator.
const examples=[
 ['6s Jh Qh Jc Kh','4c 2c','3c Ac','都拿到了两个 J。莫叔手里的 A 进了最佳五张，你手里的 4 和 2 都没用上。'],
 ['Ah Kd Qs Jc Th','As Ad','2h 3h','桌面已经是最大的顺子。你手里的两个 A 凑成了三条，可三条比顺子小。'],
 ['4c 4s Qd 8h Qc','4d 2s','As Ks','桌面有两对。你的 4 能和两张公共牌凑出三条，再配一对 Q。']
] as const;

export function question(index:number,guess?:string){
 const sample=examples[index];
 if(!sample)return '';
 const [board,a,b,why]=sample,community=cards(board);
 const hero=cards(a),rival=cards(b);
 const left=evaluateBest([...community,...hero]),right=evaluateBest([...community,...rival]);
 const cmp=compareHandRanks(left,right);
 const verdict=cmp>0?'mine':cmp<0?'mo':'split';
 const head='<div class="sub">例题 '+(index+1)+' / '+examples.length+'　·　公共牌</div>'+
   '<div class="rec-five">'+cardFaces(community)+'</div>';
 if(guess===undefined)return head+'<div class="quiz-pairs"><div>你'+cardFaces(hero)+'</div><div>莫叔'+cardFaces(rival)+'</div></div>'+
   '<p>你俩都亮牌，底池谁拿？</p><div class="row">'+btn('mine:'+index,'你')+btn('split:'+index,'平分')+btn('mo:'+index,'莫叔')+'</div>'+
   btn('ranks','看牌型表','quiet');
 const cmpReason=cmp>0?difference(left,right):difference(right,left);
 const marked=cmpReason.decisive;
 const answer={mine:'你赢了',mo:'莫叔赢了',split:'平分'}[verdict];
 const label=guess===verdict?'猜对了。':'再看这五张。';
 return '<div class="receipt">'+label+'　'+answer+'</div>'+
   '<p>'+why+'</p><p class="soft">'+cmpReason.reason+'</p>'+
   '<div>你　'+rankName(left)+'<div class="rec-five">'+cardFaces(ordered(left),marked?.[cmp<0?1:0])+'</div></div>'+
   '<div>莫叔　'+rankName(right)+'<div class="rec-five">'+cardFaces(ordered(right),marked?.[cmp<0?0:1])+'</div></div>'+
   (index+1<examples.length?btn('quiz:'+(index+1),'再看一手','gold'):btn('close','练完了','gold'))+
   btn('quiz:'+index,'重看这题','quiet');
}
