import type { Table } from './model.js';

// A raise is an absolute target for this street. Size the raise after calling.
// Reject presets outside the legal interval rather than silently moving them.
export function betSizes(t:Table) {
 const legal=t.legal,range=legal?.raiseTo;
 if(!range)return [];
 const {min,max}=range;
 const potAfterCall=t.view.potTotal+(legal.call?.pay??0);
 const options:Array<{name:string;to:number}>=[];
 if(min<max)options.push({name:'最小',to:min});
 for(const [name,share] of [['半池',.5],['满池',1]] as const){
  const to=t.current+Math.round(share*potAfterCall);
  if(to>min&&to<max&&options.at(-1)?.to!==to)options.push({name,to});
 }
 options.push({name:'全下',to:max});
 return options;
}

// A folded stack is unavailable, but its chips on the felt still count.
// Quote a lower bound even if the players behind haven't answered yet.
export function uncalledFloor(t:Table,to:number){
 const [me,...others]=t.view.seats;
 if(!me||!others.length)return 0;
 const covered=Math.max(...others.map(s=>s.committedHand+(s.status==='active'?s.stack:0)));
 return Math.max(0,me.committedHand+to-me.committedStreet-covered);
}

function excess(t:Table,to:number){
 const back=uncalledFloor(t,to);
 if(!back)return '';
 const h=t.view.seats[0]!;
 return '至少退回 '+back+'，本手最多输 '+(h.committedHand+to-h.committedStreet-back)+'。';
}

export function raisePrice(t:Table,to:number){
 const h=t.view.seats[0]!,pay=to-h.committedStreet;
 const note=excess(t,to);
 return '已投 '+h.committedStreet+'　·　再投 '+pay+'　·　'+(note?'暂余 ':'剩 ')+(h.stack-pay)+(note?'。'+note:'');
}

export function callLimit(t:Table) {
 const call=t.legal?.call;
 if(!call?.isAllIn||call.to>=t.current)return '';
 const {seats}=t.view;
 const cap=seats[0]!.committedHand+call.pay;
 const now=seats.reduce((sum,s)=>sum+Math.min(s.committedHand,cap),0)+call.pay;
 // Quote an exact refund only with a single live opponent. A folded
 // third player's chips may still be in the main pot.
 const rivals=seats.slice(1).filter(s=>s.status==='active'||s.status==='all-in');
 const bettor=rivals.length===1&&rivals[0]!.committedStreet===t.current?rivals[0]:undefined;
 const refund=bettor?bettor.committedHand-Math.max(cap,...seats.slice(1).filter(s=>s!==bettor).map(s=>s.committedHand)):0;
 return '对面下到 '+t.current+'，你补 '+call.pay+' 只能到 '+call.to+'。'+
  (bettor?(refund>0?'多出的 '+refund+' 退还对方。':'')+'你可争 '+now+'。':'超过你投入的部分，你不能争。');
}

export function allInText(t:Table,key:string){
 const h=t.view.seats[0]!;
 const call=key==='call'?t.legal?.call:null;
 const to=call?.to??t.legal?.allIn?.to??h.committedStreet+h.stack;
 return (callLimit(t)||('本轮已下 '+h.committedStreet+'，再投 '+h.stack+'，'+
    (call?'跟到 ':t.current?'加到 ':'下到 ')+to+'。'+(call?'':excess(t,to))))+'全下后，这手牌不用再行动。';
}
