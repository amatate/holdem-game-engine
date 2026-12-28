import { btn, esc } from './archive-ui.js';
import { type MemoryPage, dayLabel } from './journal.js';
import { type Book, type Who, names, sign, weekLabel, chapterDay } from './model.js';


const role:Record<Who,string>={kai:'老室友',mo:'夜班厨师',shen:'裁缝',zhu:'魔术师',lin:'南桥牌手',su:'南桥管账'};

export function people(b:Book,portrait:(who:Who)=>string){
 return b.known.map(w=>{
  const suspicion=b.watched[w]??0;
  const hint=suspicion?'疑心 '+suspicion+'/3':role[w];
  return '<button class="contact contact-'+w+'" data-ui="person:'+w+'">'+
    '<span class="snapshot" aria-hidden="true">'+portrait(w)+'</span>'+
    '<span>'+names(w)+'<small'+(suspicion?' class="suspicious"':'')+'>'+hint+'</small></span></button>';
 }).join('');
}

export function pocket(b:Book,final:boolean){
 const waiting=b.wallet?.at(-1)?.type==='buyin';
 const items=(b.gifts?'响纸 × '+b.gifts+'　':'')+(b.powers?'用过 '+b.used+' 次暗手':'');
 return '<div class="pocket-day"><b>'+weekLabel(chapterDay(b))+'</b> '+esc(b.goal)+'</div>'+
  '<button class="purse" data-ui="'+(final?'wallet:final':'wallet')+'">'+
  '<span>手头 <strong>'+b.cash+'</strong></span><span>'+(waiting?'南桥未结':b.debt?'待收 '+b.debt:'')+'</span><b>查账 ›</b></button>'+
  (items?'<p class="pocket-tools">'+items+'</p>':'');
}

// A receipt records actual movements in and out of the wallet. The face value
// of a promise and chips still in play never enter the available balance.
export function ledger(b:Book,final:boolean){
 const rows=b.wallet??[],opening=b.cash-rows.reduce((v,e)=>v+e.delta,0);
 const line=(day:string,title:string,num:number,balance?:number)=>
  '<div class="cash-line"><span>'+day+'</span><span>'+esc(title)+'</span><b>'+
  (balance===undefined?num:sign(num))+'</b>'+(balance===undefined?'':'<small>余 '+balance+'</small>')+'</div>';
 const open=rows.at(-1)?.type==='buyin';
 const game=b.games.find(g=>g.cash);
 return '<div class="cash-paper"><div class="cash-top"><b>小满酒店</b>　随身账本</div>'+
  line('周一','带在身上的钱',opening)+
  rows.map(e=>line(weekLabel(e.day),e.label,e.delta,e.balance)).join('')+
  '<div class="cash-bottom">手头还剩 <b>'+b.cash+'</b></div></div>'+
  (b.debt?'<p class="scout">阿凯还欠你 <b>'+b.debt+'</b>。这笔先记着，收到才算进手头。</p>':'')+
  (open?'<p class="soft">南桥还没散桌。离开时，手里剩的筹码才能换回来。</p>':
   game?'<p class="soft">南桥共 '+game.hands+' 手，'+(game.net?'净'+(game.net>0?'赢 ':'输 ')+Math.abs(game.net)+'。':'没输没赢。')+'其他桌只记分。</p>':
   '<p class="soft">记分局的输赢不计入手头。</p>')+
  btn(final?'finish':'notes','返回手记','gold');
}

export function together(w:Who,pages:MemoryPage[]){
 const hands=pages.filter(page=>{
  if(page.type!=='hand')return false;
  const seat=page.people.indexOf(w)+1;
  const row=seat&&page.result.seats.find(s=>s.seatIndex===seat);
  return row&&row.finalStack-row.net>0;
 });
 if(!hands.length)return '';
 return '<p class="shared-hands">同桌 '+hands.length+' 手　·　最近一次在'+dayLabel(hands.at(-1)!.day)+'</p>';
}
