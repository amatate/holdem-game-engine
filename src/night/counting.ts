import type { Table } from './model.js';

type Question={title:string;prompt:string;options:number[];answer:number;explanation:string};

function question(title:string,prompt:string,answer:number,explanation:string,...other:number[]):Question{
 const choices=new Set([answer,...other,answer-1,answer+1,answer+2].filter(n=>n>=0));
 const options=[...choices].slice(0,3).sort((a,b)=>a-b);
 return {title,prompt,options,answer,explanation};
}

// The exercise reads the public price and the player's own stack. An answer
// is just a number, never an action or a prediction about the other seats.
export function counting(t:Table):Question|null{
 const {legal,current}=t;
 if(t.result||!legal)return null;
 const {stack,committedStreet:paid}=t.view.seats[0]!;
 const {call,raiseTo,allIn}=legal;
 const opening=t.lesson&&t.view.street==='preflop'&&paid===t.view.smallBlind&&current===t.view.bigBlind;
 const placed=opening?'小盲那 '+paid+' 分，叔给你记上了。':paid?'这轮你已经放了 '+paid+' 分。':'这轮你还没下。';

 if(call&&call.to<current){
  const gap=current-call.to;
  return question('还差几分',placed+'手里剩 '+stack+' 分，桌上叫到 '+current+' 分。全下还差几分才跟得齐？',
   gap,paid+' 加 '+call.pay+'，这轮顶多跟到 '+call.to+' 分。离 '+current+' 分还差 '+gap+' 分。',call.pay,call.to,current-paid);
 }
 if(allIn?.mode==='shortRaise'){
  const extra=allIn.to-current,match=call?.pay??0;
  return question('能多放几分',placed+'手里剩 '+stack+' 分。全下能比桌上的 '+current+' 分多几分？',
   extra,'这轮合起来是 '+allIn.to+' 分。'+(match?'跟齐要补 '+match+' 分，':'你本来就跟齐了，')+'多出的只有 '+extra+' 分。',match,stack,allIn.to);
 }
 if(call&&paid&&(!raiseTo||t.lesson===2)){
  return question('跟注补几分',placed+'要跟到 '+call.to+' 分，还得添几分？',
   call.pay,'先放的也算。'+call.to+' 减 '+paid+'，还得添 '+call.pay+' 分。'+(call.isAllIn?'这下手里就空了。':''),
   call.to,paid,paid+call.to);
 }
 if(raiseTo&&paid){
  const to=raiseTo.min,add=to-paid;
  if(t.lesson===3&&to<raiseTo.max){
   return question('加到几分',placed+'再添 '+add+' 分，「加注到」那一格填几分？',
    to,'填这轮的总数。'+paid+' 加 '+add+'，合起来是 '+to+' 分。',add,current,paid);
  }
  return question('再放几分',placed+'要是加到 '+to+' 分，手里还得拿出几分？',
   add,'加到 '+to+' 分，先放的 '+paid+' 分也算。再放 '+add+' 分就够了。'+(add===stack?'这么一放，你就全下了。':''),
   to,call?.pay??paid,to-current);
 }
 if(call){
  const left=stack-call.pay;
  return question('跟完剩几分','你手里有 '+stack+' 分。要是跟到 '+call.to+' 分，还剩几分？',
   left,'这轮要掏 '+call.pay+' 分。'+stack+' 减 '+call.pay+'，手里还剩 '+left+' 分。',call.pay,stack,0);
 }
 if(legal.check){
  if(raiseTo&&t.view.street!=='flop'){
   const left=stack-raiseTo.min;
   return question('下完剩几分','手里有 '+stack+' 分。这轮要是下 '+raiseTo.min+' 分，还剩几分？',
    left,'前一轮的账算过了。这轮从 '+stack+' 分里拿出 '+raiseTo.min+' 分，剩 '+left+' 分。',stack,raiseTo.min,0);
  }
  const short=allIn?.mode==='shortBet';
  return question('过牌花几分','这轮还没人下注。你手里有 '+stack+' 分，过牌要掏几分？',
   0,'过牌一分也不用掏。'+(short?'平常下注至少 '+t.view.bigBlind+' 分。你只剩 '+stack+' 分，全下才算例外。':'手里那 '+stack+' 分，原封不动。'),
   t.view.bigBlind,stack);
 }
 return null;
}
