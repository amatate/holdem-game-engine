import { names, roads, categories, sign, type Beat, type Book, type Table, type Who } from './model.js';
import type { Card } from '../core/types.js';
import type { TableView } from '../web/protocol.js';
import { shortResult } from './showdown.js';
import { setting } from './direction.js';
import { counting } from './counting.js';
import { departureMinute, lastCall } from './curtain.js';
import { trickHint } from './suspicion.js';
import { renderChipPile } from '../web/chips.js';

type Frame=Table['frames'][number];
const suit={c:'♣',d:'♦',h:'♥',s:'♠'};
const pip=(c:Card)=>c.code[0]==='T'?'10':c.code[0]!;
const red=(c:Card)=>c.suit==='h'||c.suit==='d';
// Keep the replay's canonical log intact. Only the text on the felt uses faces.
const label=(text:string)=>text.replace(/\b([2-9TJQKA])([cdhs])\b/g,
 (_,rank:string,s:keyof typeof suit)=>(rank==='T'?'10':rank)+suit[s]);
const btn=(id:string,label:string,css='',action=false)=>`<button type="button" data-${action?'do':'ui'}="${id}" class="${css}">${label}</button>`;
function cards(list:readonly Card[],total:number,conceal=false,bright:readonly Card[]=[]){
 return Array.from({length:total},(_,i)=>{
  const c=list[i];
  if(!c)return `<i class="ft-card ${conceal?'ft-back':'ft-slot'}" aria-hidden="true"></i>`;
  const win=bright.some(b=>b.code===c.code);
  return `<i class="ft-card${red(c)?' ft-red':''}${c.rank===10?' ft-ten':''}${win?' ft-highlight':''}" aria-label="${pip(c)}${suit[c.suit]}"><b>${pip(c)}</b><span>${suit[c.suit]}</span></i>`;
 }).join('');
}
function position(v:TableView,i:number){
 return (v.buttonPosition===i?'<i class="ft-dealer" aria-label="庄位">D</i>':'')+
  (v.bigBlindSeat===i?'大盲':v.smallBlindSeat===i?'小盲':'');
}
function meter(b:Book,w:Who){
 if(!b.powers)return '';
 const n=b.watched[w]??0;
 return `<span class="ft-watch" role="img" aria-label="起疑 ${n} 格">${[1,2,3].map(at=>at<=n?'<i class="ft-lit"></i>':'<i></i>').join('')}</span>`;
}
// The director gets the public gesture/line and suspicion meter. A paid pot
// is not a final win: side pots, refunds and split awards are still possible.
function portrait(w:Who,beat:Beat|null,watch:number,net?:number){
 const pose=net!==undefined?(net>0?'win':net<0?'loss':'rest'):
   watch>=3?'blocked':watch>=2||watch>0&&beat?.move?'alert':
   beat?.move?'gesture':beat?'talk':'rest';
 const wary=pose==='alert'||pose==='blocked';
 const image=w==='kai'?(beat?.downcast?'kai-shame':wary?'kai-alert':pose==='loss'?'kai-shame':w):
   w==='shen'?(pose==='win'?'shen-smile':pose==='loss'?'shen-regret':w):
   w==='zhu'&&(pose==='loss'||wary)?'zhu-hurt':w;
 const format=w==='shen'?'full':w==='zhu'||image!==w?'bust':'strip';
 return `<span class="ft-art ft-${format} ft-pose-${pose}"><img alt="" draggable="false" src="./art/${image}.webp"></span>`;
}
function rival(w:Who,index:number,v:TableView,t:Table,b:Book,frame?:Frame){
 const i=index+1,s=v.seats[i]!;
 const outcome=!frame?t.result?.seats.find(r=>r.seatIndex===i):undefined;
 const beat=!frame&&!outcome&&t.beat?.who===w&&!t.beat.aside?t.beat:null;
 const current=frame?frame.active===i:!!beat;
 const out=s.status==='eliminated'&&!s.cards&&!outcome?.invested;
 const fold=s.status==='folded';
 const watch=!out&&b.powers&&!t.fair?b.watched[w]??0:0;
 // Folded players can still notice the cuff. Losing a folded blind doesn't
 // warrant a full defeat pose on every hand.
 const art=portrait(w,beat,watch,fold&&outcome?0:outcome?.net);
 // The deal frame already resets this street's chips. The common viewer
 // clears lastAction on the following event, which playback can pause before.
 const status=out?'已离桌':outcome?
  (outcome.category?categories[outcome.category]:fold?'弃牌':outcome.potWon?'收池':'本手')+' '+sign(outcome.net):
  fold?'弃牌':s.status==='all-in'?(s.committedStreet?'全下到 '+s.committedStreet:'已全下'):
  frame?.effect==='communityCardsDealt'?(s.cards?.length?'已亮牌':'未下注'):
  s.lastAction.replace(/^[大小]盲 /,'已下 ').replace(/(跟注|加注|下注) \d+ · 到 /,'$1至 ')||'等待';
 const playerCards=s.cards??outcome?.holeCards??[];
 return `<button type="button" ${frame?'disabled':'data-ui="person:'+w+'"'} class="ft-seat${out||fold&&!beat?' ft-fade':''}${current?' ft-lit-seat':''}">
   ${art}
   <span class="ft-badge">
    <span class="ft-pocket" aria-label="${playerCards.length?'亮牌':out||fold?'无明牌':'底牌未公开'}">${out||fold?'':cards(playerCards,2,true)}</span>
    <span class="ft-details"><span class="ft-name">${names(w)} ${t.fair?'':meter(b,w)}<b>${s.stack}</b></span>
     <span class="ft-stat"><span>${position(v,i)}</span> ${status}</span></span>
   </span>
  </button>`;
}
function secrets(t:Table){
 return (t.abilities?.knowledge??[]).map(k=>{
  if(k.type==='swap')return '换入 '+pip(k.newCard)+suit[k.newCard.suit];
  const w=t.people[k.targetSeatIndex-1]!;
  const tag=names(w)+' ';
  return tag+(k.type==='read'?roads[k.street]+' · '+({weak:'弱',medium:'中',strong:'强'} as const)[k.band]:pip(k.card)+suit[k.card.suit]);
 }).join('　');
}
function controls(t:Table,b:Book,frame?:Frame,paused=false){
 if(frame){
  const replay=paused?'<button data-ui="back-frame"'+(frame===t.frames[0]?' disabled':'')+'>上一步</button>'+
   btn('next-frame',frame===t.frames.at(-1)?'看完':'下一步'):'';
  return '<div class="ft-footer ft-progress'+(paused?' ft-paused':'')+'"><div class="ft-text">'+label(frame.label)+'</div>'+
   '<div class="ft-transport">'+replay+btn('pause',paused?'继续':'暂停',paused?'gold':'')+btn('skip','跳过 ›','quiet')+'</div></div>';
 }
 const h=t.view.seats[0]!;
 const options=new Map(t.choices);
 if(t.roomGoal?.won)options.set('leave','拿下包间');
 const action=(id:string,css='')=>options.has(id)?btn(id,options.get(id)!,css,true):'';
 if(t.result){
  const winners=t.result.seats.filter(s=>s.potWon>0).map(r=>(r.seatIndex?names(t.people[r.seatIndex-1]!):'你')+' '+r.potWon);
  const recap=btn('review','明细','quiet');
  return `<div class="ft-footer"><div class="ft-tools"><span class="ft-text">收池　${winners.join(' · ')}</span>${recap}</div>
   <div class="ft-acts">${action('retry')}${action('leave',options.has('next')&&!t.roomGoal?.won?'quiet':'gold')}${action('box','ft-box')}${action('next',t.roomGoal?.won?'quiet':'gold')}</div></div>`;
 }
 const legal=t.legal!;
 const chat=t.choices.some(([id])=>id.startsWith('talk:'));
 const topic=t.choices.some(([id])=>id.endsWith(':late'));
 const trick=t.abilities&&trickHint(t,b);
 const info=legal.call?.isAllIn?'全下到 '+legal.call.to:legal.call?'跟后余 '+(h.stack-legal.call.pay):'免费过牌';
 const range=legal.raiseTo;
 const alt=range&&range.min<range.max?btn('raise',t.current?'加注':'下注','ft-raise'):
  options.has('allIn')?btn('allIn','全下 '+h.stack,'ft-raise',true):'';
 const privateLine=secrets(t);
 return `<div class="ft-footer">
   ${privateLine?`<div class="ft-secret" role="status">◆ 仅你可见　${privateLine}</div>`:''}
   <div class="ft-tools">
    <span class="ft-text">${info}</span>
    ${trick?btn('ability',trick.label,'quiet ft-magic'+(trick.state==='ready'?'':' ft-spent')):''}
    ${t.lesson&&counting(t)?btn('count','算一算','quiet ft-count'):''}
    ${chat?btn('chat',topic?'搭话<span class="sr-only">，有新话题</span>':'搭话',topic?'quiet ft-new-topic':'quiet'):''}
    ${btn('review','记录','quiet')}${btn('lesson','看牌型','quiet ft-coach')}
   </div>
   <div class="ft-acts">${action('fold','ft-fold')}${action('check','gold')}${action('call','gold')}${alt}</div>
  </div>`;
}
function speech(t:Table,v:TableView,frame?:Frame){
 const beat=frame?null:t.beat;
 if(beat?.aside)return `<div class="ft-talk ft-silence" aria-live="polite"><strong>掩护</strong><span>${beat.words}</span></div>`;
 const index=beat?t.people.indexOf(beat.who):-1;
 const x=t.people.length===1?'center':index===0?'left':'right';
 if(beat){
  const name=names(beat.who);
  const speaker=beat.move&&beat.words.includes(name)?'观察':name;
  return `<div class="ft-talk ft-${x}${beat.move?' ft-emote':''}" aria-live="polite"><strong>${speaker}</strong><span>${beat.move?beat.words:'「'+beat.words+'」'}</span></div>`;
 }
 const mine=frame?null:t.result?.seats.find(r=>r.seatIndex===0);
 // A silent decision still needs the live price, even if another player
 // folded or called after it. Never read ahead during an animation.
 const bid=!frame&&t.legal?.call?t.frames.findLast(f=>f.view.street===v.street&&
   f.active>0&&(f.effect==='bet'||f.effect==='raise')):undefined;
 const last=bid?names(t.people[bid.active-1]!)+' · '+
   (v.seats[bid.active]!.status==='all-in'?'全下到 ':bid.effect==='raise'?'加注到 ':'下注 ')+v.seats[bid.active]!.committedStreet:
   label(v.log.at(-1)??'');
 const recap=mine&&t.result?shortResult(t.result,t.people):'';
 return `<div class="ft-talk ft-silence"><strong>${frame?'牌桌':mine?'本手':'轮到你'}</strong><span>${frame?roads[v.street]+'　·　'+t.title:recap||last||'轮到你行动'}</span></div>`;
}

/** A playback frame is an isolated prefix. Never project the completed packet while the cards are running out. */
export function felt(t:Table,b:Book,frame?:Frame,paused=false):string{
 const v=frame?.view??t.view,h=v.seats[0]!;
 const result=frame?null:t.result;
 const mine=result?.seats.find(s=>s.seatIndex===0);
 const clock=result&&t.coverDeadline&&t.roomGoal?'18:'+departureMinute(v.handNumber)+
  (lastCall(v.handNumber)&&t.choices.some(([key])=>key==='next')?' · 替班截止':''):'';
 const amount=result?result.pots.reduce((a,p)=>a+p.amount,0):v.potTotal;
 const alone=t.people.length===1;
 const active=frame?.active;
 const flip=frame?.effect==='communityCardsDealt';
 const heroText=mine?(mine.category?categories[mine.category]:mine.potWon?'收池':'弃牌')+' '+sign(mine.net):
  h.status==='folded'?'弃牌':h.status==='all-in'?'全下':h.committedStreet?'本轮 '+h.committedStreet:'未下注';
 const front=active===0?'bottom':alone?'top':active===1?'tl':'tr';
 const fly=frame&&frame.amount>0?`<span class="ft-transit ft-${front}${frame.effect==='potAwarded'||frame.effect==='uncalledBetReturned'?' ft-pay':''}">${renderChipPile(frame.amount)}</span>`:'';
 return `<section class="nt-felt${alone?' ft-duel':''}${b.extra==='seven'?' ft-blue':''}" aria-label="${t.title}">
  <div class="ft-studio">
   <img class="ft-backdrop" src="./art/${setting(b)}.webp" alt="">
   <div class="ft-hud"><span>${t.lesson?'第 '+t.lesson+' 次教学':'第 '+v.handNumber+' / '+t.limit+' 手'}</span><b>${result?clock||'已结算':roads[v.street]}</b><span>${t.lesson?'教学':t.cash?'带入局':t.fair&&b.powers?'纯德州':t.roomGoal?'包间局':t.title==='叫早赌约'?'叫早局':'记分局'} · ${v.smallBlind}/${v.bigBlind}</span></div>
   <div class="ft-rivals">${t.people.map((w,i)=>rival(w,i,v,t,b,frame)).join('')}</div>
  </div>
  <div class="ft-table">
   ${speech(t,v,frame)}
   <div class="ft-board">
    <div class="ft-pot">${renderChipPile(amount)}<span>${result?'总底池':'底池'}</span><b>${amount}</b>${fly}</div>
    <div aria-label="公共牌" class="ft-cards${flip?' ft-deal':''}${flip&&v.street==='flop'?' ft-flop':''}">${cards(v.board,5,false,mine?.bestFive??[])}</div>
   </div>
   <div class="ft-hero${frame?.active===0?' ft-playing':''}">
    <div class="ft-pair" aria-label="我的手牌">${cards(v.holeCards,2,false,mine?.bestFive??[])}</div>
    <div class="ft-score"><span>你 <small>${position(v,0)}</small><b>${h.stack}</b></span>
     <span class="${mine&&mine.net>0?'ft-won':''}">${heroText}</span></div>
   </div>
  </div>
  ${controls(t,b,frame,paused)}
 </section>`;
}
