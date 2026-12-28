import type { MemoryPage } from './journal.js';
import { categories, names, roads, type Who } from './model.js';
import { isStoryExchange } from './voices.js';

type Hand = Extract<MemoryPage, {type:'hand'}>;
type Move = NonNullable<Hand['moves']>[number];
type Note = NonNullable<Hand['beats']>[number];
type Memory = {at:number; day:number; title:string; line:string; quote?:string};
type Moment = {kind:'recall'|'question'|'contest'|'gesture'|'speech'; priority:number; memory:Memory};

// Old journal snapshots had display text only. An exact speaker separator is
// evidence; a name somewhere inside someone else's words isn't.
function legacyBeats(hand:Hand, who:Who):Note[] {
  const name=names(who), said=name+'　', moved=name+' · ';
  const notes:Note[]=[];
  hand.talk.forEach((row,i)=>{
    if(row.startsWith(moved))notes.push({who,move:true,words:row.slice(moved.length)});
    // The original logger omitted the prefix for a gesture beginning with the
    // actor's own name. Never treat text with another speaker tag this way.
    else if(row.startsWith(name)&&!row.includes('　')&&!row.includes(' · '))
      notes.push({who,move:true,words:row});
    if(!row.startsWith(said))return;
    const before=hand.talk[i-1];
    notes.push({who,move:false,words:row.slice(said.length),
      ...(before?.startsWith('你　')?{question:before.slice(2)}:{})});
  });
  return notes;
}

// Describe a single contested award. Gross awards aren't net winnings and a
// different pot may have a different winner. Never inspect either hole card.
function showdown(hand:Hand, seat:number, name:string):string|undefined {
  const {seats,pots}=hand.result;
  const mine=seats.find(s=>s.seatIndex===0)?.category;
  const theirs=seats.find(s=>s.seatIndex===seat)?.category;
  if(!mine||!theirs)return;
  for(const pot of pots){
    if(!pot.eligibleSeatIndexes.includes(0)||!pot.eligibleSeatIndexes.includes(seat))continue;
    const winners=pot.winnerSeatIndexes;
    const you=winners.indexOf(0), other=winners.indexOf(seat);
    if(you>=0&&other>=0){
      const a=pot.awards[you]!,b=pot.awards[other]!;
      return a===b?`你和${name}从${pot.label}里各分到 ${a}。`:
        `${pot.label}里，你分到 ${a}，${name}分到 ${b}。`;
    }
    if(winners.length!==1||you<0&&other<0)continue;
    if(other>=0&&mine!==theirs)return `${name}亮出${categories[theirs]}，收走了${pot.label}里的 ${pot.amount}。`;
    const cards=mine===theirs?`你和${name}都是${categories[mine]}`:`${name}亮出${categories[theirs]}`;
    return `${cards}，${pot.label}里的 ${pot.amount} 归了${you>=0?'你':name}。`;
  }
}

function describe(actor:string, m:Move):string {
  if(m.kind==='check')return actor+'过牌';
  if(m.kind==='fold')return actor+'弃了牌';
  if(m.kind==='call')return actor+(m.allIn?'拿最后的 ':'跟了 ')+m.paid+(m.allIn?' 跟注':'');
  return actor+(m.allIn?'全下到 ':m.kind==='raise'?'加到 ':'下了 ')+m.to;
}

// Keep third parties in the sequence. Removing them first could turn a call
// of somebody else's raise into a head-to-head exchange.
function exchange(moves:readonly Move[], seat:number, name:string){
  let best:{line:string; priority:number}|undefined;
  for(let i=1;i<moves.length;i++){
    const a=moves[i-1]!,b=moves[i]!;
    if(a.kind==='fold'&&(a.seat===0||a.seat===seat))break;
    if(a.street!==b.street||!Object.hasOwn(roads,a.street))continue;
    if(!(a.seat===0&&b.seat===seat||a.seat===seat&&b.seat===0))continue;
    const response=(a.kind==='bet'||a.kind==='raise')&&['call','raise','fold'].includes(b.kind);
    if(!response&&!(a.kind==='check'&&b.kind==='bet'))continue;
    const line=roads[a.street as keyof typeof roads]+'，'+describe(a.seat===0?'你':name,a)+'，'+
      describe(b.seat===0?'你':name,b)+'。';
    const priority=a.allIn||b.allIn?8:b.street==='river'?7:response?5:4;
    if(!best||priority>=best.priority)best={line,priority};
  }
  return best;
}

/** Plain text for the character sheet. The hand cursor points to the start of
 * this exact hand, even when a day opening shares its cursor. */
export function memoriesOf(who:Who,pages:readonly MemoryPage[]):readonly Memory[] {
  const name=names(who), candidates:Moment[]=[];
  for(const hand of pages){
    if(hand.type!=='hand'||!hand.result.pots.length||!Number.isSafeInteger(hand.at)||hand.at<0)continue;
    const seat=hand.people.indexOf(who)+1;
    if(!seat)continue;
    const there=hand.result.seats.find(s=>s.seatIndex===seat);
    const hero=hand.result.seats.find(s=>s.seatIndex===0);
    // An eliminated player still occupies their seat in later hand summaries.
    // Count the hand they busted on, never a subsequent zero-stack entry.
    if(!there||!hero||there.finalStack-there.net<=0||hero.finalStack-hero.net<=0)continue;
    const {at,day}=hand, title=hand.title+' · 第 '+hand.result.handNumber+' 手';
    function add(kind:Moment['kind'],priority:number,line:string,quote?:string){
      candidates.push({kind,priority,memory:{at,day,title,line,...(quote?{quote}:{})}});
    }
    const beats=(hand.beats??legacyBeats(hand,who)).filter(b=>b.who===who&&b.words.trim());
    const result=showdown(hand,seat,name);
    const play=exchange(hand.moves??[],seat,name);
    for(const b of beats){
      if(b.move)add('gesture',3,b.words);
      else if(b.question){
        // Keep the player's actual exchange ahead of a greeting on the same hand.
        const priority=isStoryExchange(who,b.question,b.words)?12:10;
        add('question',priority,(/[？?]$/.test(b.question)?'你问'+name:'你对'+name+'说')+'「'+b.question+'」',b.words);
      }
      else if(b.recalls)add('recall',11,result??play?.line??name+'提起了先前的事。',b.words);
      else add('speech',1,name+'在桌边说过',b.words);
    }
    if(result||play){
      const speech=beats.find(b=>!b.move&&!b.question&&!b.recalls);
      add('contest',result?9:play!.priority,result??play!.line,speech?.words);
    }
  }
  // Reserve space for different kinds of moments before filling spare slots.
  candidates.sort((a,b)=>b.priority-a.priority||b.memory.at-a.memory.at);
  const picked:Memory[]=[], seen=new Set<string>(), kinds=new Set<Moment['kind']>();
  for(const distinct of [true,false]){
    for(const {kind,memory:m,priority} of candidates){
      if(picked.length===4)break;
      // An earlier question with a later payoff must survive even if
      // another table has supplied a second story question since.
      if(distinct&&((kinds.has(kind)&&priority<12)||kind==='speech'))continue;
      if(picked.some(p=>p.at===m.at))continue;
      if(seen.has(m.line)&&!m.quote)continue;
      if(m.quote&&seen.has(m.quote))continue;
      seen.add(m.line);
      if(m.quote)seen.add(m.quote);
      kinds.add(kind);
      picked.push(m);
    }
  }
  return picked.sort((a,b)=>b.at-a.at);
}
