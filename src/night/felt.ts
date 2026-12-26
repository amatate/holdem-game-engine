import { names, roads, categories, sign, type Book, type Table, type Who } from './model.js';
import type { Card } from '../core/types.js';
import type { TableView } from '../web/protocol.js';
import { renderChipPile } from '../web/chips.js';

type Frame=Table['frames'][number];
const suit={c:'♣',d:'♦',h:'♥',s:'♠'};
const pip=(c:Card)=>c.code[0]==='T'?'10':c.code[0]!;
const red=(c:Card)=>c.suit==='h'||c.suit==='d';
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
function rival(w:Who,index:number,v:TableView,t:Table,b:Book,frame?:Frame){
 const i=index+1,s=v.seats[i]!;
 const outcome=!frame?t.result?.seats.find(r=>r.seatIndex===i):undefined;
 const current=frame?frame.active===i:t.beat?.who===w;
 const happy=!!outcome&&outcome.net>0, sad=!!outcome&&outcome.net<0;
 const image=w==='shen'?(happy?'shen-smile':sad?'shen-regret':w):
   w==='kai'&&sad?'kai-shame':w==='zhu'&&sad?'zhu-hurt':w;
 const atlas=['kai','mo','lin','su'].includes(image);
 const out=s.status==='eliminated'&&!s.cards&&!outcome?.invested;
 const fold=s.status==='folded';
 const status=out?'已离桌':outcome?
  (outcome.category?categories[outcome.category]:fold?'弃牌':outcome.potWon?'收池':'本手')+' '+sign(outcome.net):
  fold?'弃牌':s.status==='all-in'?'全下 · '+s.committedHand:s.lastAction.replace(/(跟注|加注|下注) \d+ · 到 /,'$1至 ')||'等待';
 const playerCards=s.cards??outcome?.holeCards??[];
 return `<button type="button" ${frame?'disabled':'data-ui="person:'+w+'"'} class="ft-seat${out||fold?' ft-fade':''}${current?' ft-lit-seat':''}">
   <span class="ft-art${atlas?' ft-strip':''}${happy||current?' ft-live':''}"><img alt="" draggable="false" src="./art/${image}.webp"></span>
   <span class="ft-badge">
    <span class="ft-pocket" aria-label="${playerCards.length?'亮牌':out||fold?'无明牌':'底牌未公开'}">${out||fold?'':cards(playerCards,2,true)}</span>
    <span class="ft-details"><span class="ft-name">${names(w)} ${meter(b,w)}<b>${s.stack}</b></span>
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
function controls(t:Table,b:Book,frame?:Frame){
 const h=t.view.seats[0]!;
 if(frame)return `<div class="ft-footer ft-progress"><div class="ft-text">${frame.label}</div>${btn('skip','跳过 ›','quiet')}</div>`;
 const options=new Map(t.choices);
 const action=(id:string,css='')=>options.has(id)?btn(id,options.get(id)!,css,true):'';
 if(t.result){
  const winners=t.result.seats.filter(s=>s.potWon>0).map(r=>(r.seatIndex?names(t.people[r.seatIndex-1]!):'你')+' '+r.potWon);
  const recap=btn('review','明细','quiet');
  return `<div class="ft-footer"><div class="ft-tools"><span class="ft-text">收池　${winners.join(' · ')}</span>${recap}</div>
   <div class="ft-acts">${action('leave',options.has('next')?'quiet':'gold')}${action('next','gold')}</div></div>`;
 }
 const legal=t.legal!;
 const chat=t.choices.some(([id])=>id.startsWith('talk:'));
 const can=t.choices.some(([id])=>/^(?:peek|read|swap):/.test(id));
 const watched=t.people.some((w,i)=>t.view.seats[i+1]?.status!=='eliminated'&&(b.watched[w]??0)>=3);
 const info=legal.call?'跟后余 '+(h.stack-legal.call.pay):'免费过牌';
 const alt=legal.raiseTo?btn('raise',t.current?'加注':'下注','ft-raise'):action('allIn','ft-raise');
 const privateLine=secrets(t);
 return `<div class="ft-footer">
   ${privateLine?`<div class="ft-secret" role="status">◆ 仅你可见　${privateLine}</div>`:''}
   <div class="ft-tools">
    <span class="ft-text">${info}</span>
    ${t.abilities?btn('ability',can?'✦ 暗手':watched?'被盯住':t.abilities.usedThisDecision?'已用暗手':'暗手耗尽','quiet ft-magic'+(can?'':' ft-spent')):''}
    ${chat?btn('chat','搭话','quiet'):''}
    ${btn('review','记录','quiet')}${btn('guide','?','quiet ft-guide')}
   </div>
   <div class="ft-acts">${action('fold','ft-fold')}${action('check','gold')}${action('call','gold')}${alt}</div>
  </div>`;
}
function speech(t:Table,v:TableView,frame?:Frame){
 const beat=frame?null:t.beat;
 const index=beat?t.people.indexOf(beat.who):-1;
 const x=t.people.length===1?'center':index===0?'left':'right';
 if(beat)return `<div class="ft-talk ft-${x}${beat.move?' ft-emote':''}" aria-live="polite"><strong>${beat.move?'观察':names(beat.who)}</strong><span>${beat.move?beat.words:'「'+beat.words+'」'}</span></div>`;
 const mine=frame?null:t.result?.seats.find(r=>r.seatIndex===0);
 const last=v.log.at(-1);
 const recap=mine?.bestFive?.length?'最佳五张　'+mine.bestFive.map(c=>pip(c)+suit[c.suit]).join(' '):mine?'未摊开的牌仍然保密。':'';
 return `<div class="ft-talk ft-silence"><strong>${frame?'牌桌':mine?'本手':'轮到你'}</strong><span>${frame?roads[v.street]+'　·　'+t.title:recap||last||'轮到你行动'}</span></div>`;
}

/** A playback frame is an isolated prefix. Never project the completed packet while the cards are running out. */
export function felt(t:Table,b:Book,frame?:Frame):string{
 const v=frame?.view??t.view,h=v.seats[0]!;
 const result=frame?null:t.result;
 const mine=result?.seats.find(s=>s.seatIndex===0);
 const amount=result?result.pots.reduce((a,p)=>a+p.amount,0):v.potTotal;
 const alone=t.people.length===1;
 const active=frame?.active;
 const flip=frame?.effect==='communityCardsDealt';
 const heroText=mine?(mine.category?categories[mine.category]:mine.net>0?'收池':mine.net<0?'本手':'持平')+' '+sign(mine.net):
  h.status==='folded'?'弃牌':h.status==='all-in'?'全下':h.committedStreet?'本轮 '+h.committedStreet:'未下注';
 const front=active===0?'bottom':alone?'top':active===1?'tl':'tr';
 const fly=frame&&frame.amount>0?`<span class="ft-transit ft-${front}${frame.effect==='potAwarded'||frame.effect==='uncalledBetReturned'?' ft-pay':''}">${renderChipPile(frame.amount)}</span>`:'';
 return `<section class="nt-felt${alone?' ft-duel':''}" aria-label="${t.title}">
  <div class="ft-studio">
   <img class="ft-backdrop" src="./art/${b.place}.webp" alt="">
   <div class="ft-hud"><span>第 ${v.handNumber} / ${t.limit} 手</span><b>${result?'已结算':roads[v.street]}</b><span>${t.cash?'现金局':'练习'} · ${v.smallBlind}/${v.bigBlind}</span></div>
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
  ${controls(t,b,frame)}
 </section>`;
}
