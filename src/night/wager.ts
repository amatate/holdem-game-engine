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

export function callLimit(t:Table) {
 const call=t.legal?.call;
 if(!call?.isAllIn||call.to>=t.current)return '';
 const {seats}=t.view;
 const cap=seats[0]!.committedHand+call.pay;
 const now=seats.reduce((sum,s)=>sum+Math.min(s.committedHand,cap),0)+call.pay;
 // With three seats, an overage might be contested by two other players.
 // Only quote the exact refund with one opponent and a covered bet.
 const short=t.current-call.to;
 return '对面下到 '+t.current+'，你补 '+call.pay+' 只能到 '+call.to+'。'+
  (seats.length===2&&seats[1]!.committedStreet===t.current?'多出的 '+short+' 退还对方。你可争 '+now+'。':'超过你投入的部分，你不能争。');
}

export function allInText(t:Table,key:string){
 const h=t.view.seats[0]!;
 const call=key==='call'?t.legal?.call:null;
 const to=call?.to??t.legal?.allIn?.to??h.committedStreet+h.stack;
 return (callLimit(t)||('本轮已下 '+h.committedStreet+'，再投 '+h.stack+'，'+
    (call?'跟到 ':t.current?'加到 ':'下到 ')+to+'。'))+'全下后，这手牌不用再行动。';
}
