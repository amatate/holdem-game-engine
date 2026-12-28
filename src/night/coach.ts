import { atThisPoint, currentBest, shortResult } from './showdown.js';
import { drawHints } from './draws.js';
import { roads, type Table } from './model.js';

export type PublicLesson={
  street:Table['view']['street'];
  price:number;
  allIn:boolean;
  invested:number;
  round:number;
};

// The teacher can see the amount to match, but never knows the player's cards.
export function prompt({street,price,allIn,invested,round}:PublicLesson){
 if(allIn){
  if(round===3)return '跟的话，剩下的 '+price+' 分就全下了。';
  if(round===2)return '要跟就得全下。手里这 '+price+' 分，一分都不剩。';
  return '要跟就得把剩下的 '+price+' 分都押上。先算一算，弃了能留下多少？';
 }
 if(street==='preflop'&&invested===1&&price===1){
  if(round===2)return '你先放了一分，我放了两分。你要跟到两分，还差几分？';
  if(round===3)return '想多放点儿？点「加注」，填这轮一共要放多少。';
  return '你出了一分小盲，我出两分大盲。你跟一分，我还可以加注。';
 }
 // The first hand explains the rules. The next one leaves the arithmetic to
 // the player. Only the live price matters on the last try.
 if(round===3){
  if(price){
   if(invested)return '还差 '+price+' 分。';
   if(street==='river')return '最后一轮，跟注 '+price+' 分。';
   if(street==='turn')return '跟的话，添 '+price+' 分。';
   return '我下 '+price+' 分。';
  }
  return '';
 }
 if(round===2){
  if(price){
   if(invested)return '你放了 '+invested+' 分。再添 '+price+' 分，一共多少？';
   if(street==='river')return '跟 '+price+' 分，咱俩就亮牌。';
   if(street==='turn')return '这轮另算。要跟，得拿 '+price+' 分。';
   return '我下了 '+price+' 分。你跟完还剩多少？';
  }
  if(street==='flop')return '叔敲过桌子了。你也过，要花几分？';
  if(street==='turn')return '汤还得炖会儿。你数数，桌上还差几张？';
  if(street==='river')return '我过。你也过，咱就摊牌。';
 }
 if(price>0){
  if(invested)return '先放的 '+invested+' 分算数。再添 '+price+' 分就跟上了，不想添就弃。';
  if(street==='river')return '最后一张发完了。你跟 '+price+' 分，咱们就亮牌。';
  if(street==='turn')return '第四张来了。要跟，得再放 '+price+' 分。';
  return '我下了 '+price+' 分。先点「看牌型」瞧瞧，再想跟不跟。';
 }
 if(street==='preflop')return '没人加注。你过牌，咱们就看翻牌。';
 if(street==='flop')return '这三张咱俩都能用。点「看牌型」看看你现在能凑什么。';
 if(street==='turn')return '第四张来了。六张里挑五张，有一张用不上了。';
 return '牌齐了。不打算再放分进去？那就过牌，咱俩亮底。';
}

function position(t:Table){
 const {view:v,legal}=t;
 if(t.current>v.bigBlind&&v.seats[0]!.committedStreet>v.bigBlind)return '';
 const headsUp=v.buttonPosition===v.smallBlindSeat;
 const order=headsUp?'单挑时，按钮下小盲，翻牌前先行动，翻牌后最后行动。':
  '按钮左边依次是小盲、大盲。翻牌前从大盲左边开始，翻牌后从按钮左边开始，跳过不能行动的人。';
 const bb=v.seats.find(s=>s.seatIndex===v.bigBlindSeat);
 let option='';
 if(v.bigBlindSeat===0&&legal?.check){
  option='你下的大盲 '+v.bigBlind+' 已经算进去了。没人加注，你可以免费过牌'+(legal.raiseTo?'，也能加注。':'。');
 }else if(legal?.call&&!legal.call.isAllIn&&t.current===v.bigBlind&&bb?.status==='active'){
  option='你跟到 '+t.current+' 后，大盲仍有权加注。';
 }
 return '<h3>谁先行动</h3><p>D 是按钮。'+order+'</p>'+(option?'<p>'+option+'</p>':'');
}

function combination(t:Table){
 const {board,holeCards}=t.view;
 const now=currentBest(t);
 if(!now)return '';
 const used=now.bestFive.filter(card=>holeCards.some(h=>h.code===card.code)).length;
 const best=used?'这五张用了你的 '+used+' 张底牌。':'最佳五张全是公共牌，对手也能用。';
 const hints=drawHints(holeCards,board,{explainShared:true});
 return '<p>'+best+'</p>'+(hints.length?'<h3>还差什么 · 听牌</h3><p>'+hints.join('')+'</p>':'');
}

export function lessonDetail(t:Table){
 const {view:v,result,legal}=t;
 if(result)return '<p>'+shortResult(result,t.people)+'</p>';
 const me=v.seats[0]!;
 const call=legal?.call,raise=legal?.raiseTo;
 const players=v.seats.filter(s=>s.status!=='eliminated'&&s.status!=='folded').length;
 const side=players>2&&call?.isAllIn&&call.to<t.current?'其他人若跟了超出你投入的部分，那部分另算边池。':'';
 const price=call?'跟注再补 '+call.pay+'，手里剩 '+(me.stack-call.pay)+'。'+
   (call.isAllIn?'全下后不用再行动。'+side:me.committedHand?'弃牌就放弃已投的 '+me.committedHand+' 分。':'弃牌就退出这手。'):'';
 const more=raise&&raise.min!==raise.max?
   '想'+(t.current?'加注':'下注')+'，最少到 '+raise.min+'，你还要放 '+(raise.min-me.committedStreet)+' 分。填的是这轮合计。':
   legal?.allIn&&legal.allIn.mode!=='call'?'想'+(t.current?'加注':'下注')+'，只能全下到 '+legal.allIn.to+'。':'';
 const next=v.street==='flop'?'第 4 张公共牌叫转牌。':
   v.street==='turn'?'最后一张公共牌叫河牌。':'公共牌已经发完，接下来摊牌比大小。';
 return '<div class="sub">'+roads[v.street]+'　·　仅你可见</div>'+atThisPoint(t)+combination(t)+
   '<h3>这轮怎么算</h3><p>你有 '+me.stack+' 分，本轮已投 '+me.committedStreet+'。'+price+'</p>'+
   (more?'<p>'+more+'</p>':'')+
   (v.street==='preflop'?position(t)+'<p>这轮结束，若还有至少两家，就发三张公共牌，叫翻牌。</p>':
    '<h3>接下来呢</h3><p>'+next+'只剩一家没弃牌时，直接收池。</p>');
}
