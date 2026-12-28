import { openGameSession, continueAfterHandResult, submitSessionCommand } from '../game/game-session.js';
import { LivingParticipant, TableMemory, adaptProfile } from '../agents/table-memory.js';
import { ParametricHoldemAgent } from '../agents/parametric-agent.js';
import type { Participant } from '../game/participant.js';
import type { PublicActionEvent } from '../core/public-events.js';
import type { ActionIntent } from '../core/legal-actions.js';
import type { TableView, SeatIdentity } from '../web/protocol.js';
import type { SessionCommand } from '../game/session-types.js';
import { advanceTableView, applyPublicEvents } from '../web/view.js';
import { prompt as teach } from './coach.js';
import { startRoom, settleRoom } from './table-goals.js';
import { abilityRisk, watch } from './suspicion.js';
import { reaction, tell, conversation, quietGesture, lateQuestion } from './voices.js';
import { accepts, changeCash, names, remember, powers, sign, type Who, type Book, type Page, type Beat, type Choice, type Table } from './model.js';

export type Memory=Map<Who,{seat:number;mem:TableMemory;spoken:Set<string>}>;
type Match={title:string;people:Who[];limit:number;cash?:boolean;fair?:boolean;lesson?:number;goal?:'room';
 coverDeadline?:boolean; lateTopic?:Who; arrival?:(hand:number,who:Who)=>Beat|null};
function opponent(w:Who,mem:TableMemory):Participant{
 if(w!=='shen')return new LivingParticipant(({kai:'maniac',lin:'hunter',mo:'calling-station',zhu:'small-ball',su:'trapper'} as const)[w],mem,()=>0,{equitySamples:90});
 return {playerId:'沈霁',async decide(ctx){
   const o=ctx.observation;
   mem.observe(o.handNumber,o.actionHistory);
   let profile=adaptProfile({looseness:.36,aggression:.54,bluffing:.14,stickiness:.58,positionAwareness:.96,
    riskAppetite:.34,slowPlay:.22,variability:.11,sizing:{preferredPotFraction:.5,variance:.09,overbetFrequency:.03}},
    mem.evidence(0,o.handNumber),0,false,0);
   if(o.street==='river'&&o.legalActions.call&&o.legalActions.call.pay*3<=o.potTotal)profile={...profile,stickiness:Math.min(1,profile.stickiness+.12)};
   return new ParametricHoldemAgent('night-shen',profile,{equitySamples:96}).decide(ctx);
 }};
}
export { watch, risk } from './suspicion.js';

export async function* sit(b:Book,seed:string,memo:Memory,config:Match):AsyncGenerator<Page,number,string>{
 const {title,people,limit}=config;
 const stake=config.cash?300:100;
 let roomGoal=config.goal==='room'?startRoom():undefined;
 if(config.cash&&b.cash<stake)throw Error('带入不足');
 const memories=people.map((w,i)=>{
   remember(b,w);
   const prev=memo.get(w),mem=new TableMemory();
   if(prev)mem.carryFrom(prev.mem,new Map([[0,0],[prev.seat,i+1]]));
   memo.set(w,{seat:i+1,mem,spoken:new Set(prev?.spoken)});return mem;
 });
 const npcs=people.map((w,i)=>opponent(w,memories[i]!));
 const roster:SeatIdentity[]=['你',...people.map(names)].map((name,i)=>({name,seatIndex:i,playerId:i?npcs[i-1]!.playerId:'你',nickname:'',style:'',characterId:people[i-1]??'hero'}));
 const mode=b.powers&&!config.fair?'ability-lab':'classic';
 const start=await openGameSession({config:{startingStack:stake,handsPerLevel:limit,initialButtonSeat:0,maxSeats:roster.length,
  blindLevels:[config.cash?{smallBlind:2,bigBlind:5}:{smallBlind:1,bigBlind:2}]},
  runSeed:seed+'-'+title,mode,humanSeatIndex:0,participants:[null,...npcs],invalidAgentActionMode:'throw',
  seats:roster.map(({seatIndex,playerId})=>({seatIndex,playerId}))});
 if(config.cash)changeCash(b,'南桥 · 换筹码',-stake,'buyin');
 const log:string[]=[];
 let packet=start.packet,view:TableView|null=null,chat=false,pressure=0,carried:Beat|null=null;
 const actions:PublicActionEvent[]=[];
 // Freeze only the observed history at arrival: hands on this table must
 // never be credited to an earlier encounter. Questions count only if asked.
 const prior=new Map(people.map(w=>[w,memo.get(w)!.mem.evidence(0,1)]));
 const topics=new Map<string,ReturnType<typeof conversation>>();
 const here=new Set(memories);
 const gestures=new Set<Who>();
 let cutaway=false,speaker:Who|undefined;
 let said=0;
 for(;;){
  if(packet.kind==='game-result')throw Error('missing hand');
  const frames:Table['frames']=[];
  if(packet.viewerEventsSinceLastPacket.some(e=>e.type==='handStarted')&&view){
   view.seats.slice(1).forEach((seat,i)=>{if(!seat.stack)here.delete(memories[i]!)});
  }
  let display:TableView|null=view;
  let npc:Extract<PublicActionEvent,{type:'playerActed'}>|undefined,hero:typeof npc,bid:typeof npc;
  for(const e of packet.viewerEventsSinceLastPacket){
   // Project each award separately. A shared pot can have different odd-chip
   // amounts; animating only the first winner would label the wrong seat.
   if(e.type==='potAwarded'){
    for(const [index,active] of e.winners.entries()){
     const amount=e.amounts[index]!;
     const one={...e,winners:[active],amounts:[amount],oddChipRecipients:e.oddChipRecipients.filter(i=>i===active)};
     display=applyPublicEvents(display,[one],roster);
     frames.push({view:display,active,label:display.log.at(-1)!,effect:e.type,amount});
    }
    continue;
   }
   display=applyPublicEvents(display,[e],roster);
   if(e.type==='handStarted'){actions.length=0;chat=false;said=0;speaker=undefined;pressure=0;log.length=0}
   if(e.type==='blindPosted'||e.type==='playerActed')actions.push(e);
   if(e.type==='playerActed'){
    if(e.seatIndex===0){hero=e;if(e.kind==='raise'||e.kind==='bet')pressure++}
    else {
     npc=e;
     if(e.kind==='bet'||e.kind==='raise')bid=e;
    }
   }
   if(e.type==='communityCardsDealt')npc=hero=bid=undefined;
   if(e.type==='handEvaluated')for(const m of here)m.recordShowdown(display.handNumber,e.seatIndex,e.category);
   if(e.type==='playerActed'||e.type==='communityCardsDealt'||e.type==='holeCardsRevealed'||e.type==='uncalledBetReturned'){
    const active='seatIndex' in e?e.seatIndex:-1;
    frames.push({view:display,active,label:e.type==='holeCardsRevealed'?roster[active]!.name+'亮牌':display.log.at(-1)??'发牌',
      effect:e.type==='playerActed'?e.kind:e.type,amount:e.type==='playerActed'?e.paid:e.type==='uncalledBetReturned'?e.amount:0});
   }
  }
  const v:TableView=advanceTableView(view,packet,roster);
  // The observation caps each contribution at what the hero could match.
  // Playback needs every chip still on the felt, including uncalled excess
  // and side pots, until refund and award events actually move those chips.
  if(packet.kind==='decision')v.potTotal=v.seats.reduce((sum,seat)=>sum+seat.committedHand,0);
  view=v;
  const n=v.handNumber,result=packet.kind==='hand-result'?packet.handResult:null;
  if(roomGoal&&result)roomGoal=settleRoom(roomGoal,result,actions);
  const done=!!result&&(n>=limit||v.seats[0]!.stack===0||v.seats.slice(1).every(x=>x.stack===0));
  for(const m of here){
   m.observe(n,actions);
   if(result)for(const r of result.seats)m.recordOutcome(n,r.seatIndex,r.net,v.bigBlind);
  }
  const active=people.filter((_,i)=>v.seats[i+1]!.status!=='eliminated');
  const first=said===0;
  const opening=!actions.some(e=>e.type==='playerActed');
  const returning=opening&&n===1?active.find(w=>prior.get(w)!.hands):undefined;
  // A call or fold behind a bet doesn't set the price we have to answer.
  // Only the last live bet on this street gets priority over the last actor.
  const acted=bid??npc;
  const who=people[(acted?.seatIndex??0)-1]??returning??(active.length?active[(n-1)%active.length]!:people[0]!);
  const setting={present:active,sisters:b.extra==='seven',fitting:!!b.epilogue&&b.place==='tailor'};
  let beat:Beat|null=carried;
  carried=null;
  // Settlement owns its panel. Do not put "跟吗" over a finished hand
  // or let a check from the previous street cover a new decision.
  if(config.lesson&&!result&&packet.kind==='decision'){
   const call=packet.observation.legalActions.call;
   const words=teach({street:v.street,invested:v.seats[0]!.committedStreet,
     price:call?.pay??0,allIn:!!call?.isAllIn,round:config.lesson});
   beat=words?{who:'mo',move:false,words}:null;
  }else if(!result&&!beat&&(said<2||bid?.allIn)&&(acted||opening)){
   const {mem,spoken}=memo.get(who)!;
   const arrival=first&&v.street==='preflop'&&!bid?.allIn?config.arrival?.(n,who):null;
   beat=arrival??reaction({w:who,place:b.place,seen:spoken,first,prior:prior.get(who)!,history:mem.evidence(0,n),
    acted,...setting,heroRaised:hero?.kind==='raise'||hero?.kind==='bet',raisedTwice:pressure>=2,
    bareHighCard:mem.keyEvidence(0,n).shownHighCardAggression>0});
   if(beat){
    said++;speaker=beat.who;
    if(beat.move)gestures.add(beat.who);
   }
  }
  // At most one cutaway per table, in an unused second slot. A chat,
  // ability or cover already added to this hand's log leaves it alone.
  if(!cutaway&&!beat&&!config.lesson&&said===1&&log.length===1&&people.length===2&&
    packet.kind==='decision'&&packet.observation.legalActions.check&&v.street!=='preflop'&&!bid&&
    v.seats.slice(1).every(s=>s.status==='active')){
   const other=people.find(w=>w!==speaker&&!gestures.has(w));
   if(other&&speaker)beat=quietGesture(b.place,other,speaker);
   if(beat){cutaway=true;said++}
  }
  if(beat){
   const name=names(beat.who);
   log.push(beat.aside?'掩护 · '+beat.words:beat.move&&beat.words.startsWith(name)?beat.words:name+(beat.move?' · ':'　')+beat.words);
  }
  const legal=packet.kind==='decision'?packet.observation.legalActions:null;
  const panel=packet.kind==='decision'?packet.abilities:null;
  const abilities=panel&&active.some(w=>watch(b,w)>=3)?{...panel,availableCommands:[]}:panel;
  const current=packet.kind==='decision'?packet.actionPanel.currentBetTo:0;
  let key='',page:Table;
  for(;;){
   const choices:Choice[]=[];
   if(result){
    if(!done)choices.push(['next','下一手']);
    choices.push(['leave',config.lesson?'结束练习':done?'收好筹码':'提前离桌']);
   }else if(legal){
    if(legal.fold)choices.push(['fold','弃牌']);
    if(legal.check)choices.push(['check','过牌']);
    if(legal.call)choices.push(['call',(legal.call.isAllIn?'跟到底 ':'跟注 ')+legal.call.pay]);
    if(legal.allIn&&legal.allIn.mode!=='call')choices.push(['allIn','全下']);
    if(!chat)for(const w of active){
     const {spoken,mem}=memo.get(w)!;
     const outcome=n>1?mem.lastSignificantOutcome(0,n):null;
     const pair=conversation(w,b.place,people,spoken,abilities?watch(b,w):0,
      outcome?.hand===n-1?outcome:null,setting);
     topics.set('talk:'+w,pair);
     choices.push(['talk:'+w,pair[0]]);
    }
    const guest=config.lateTopic;
    if(!chat&&guest&&active.includes(guest)&&v.seats[people.indexOf(guest)+1]?.status==='active'){
     const extra=lateQuestion(guest,v.street,memo.get(guest)!.spoken);
     if(extra){
      const key='talk:'+guest+':late';
      topics.set(key,extra);
      choices.push([key,extra[0]]);
     }
    }
    if(abilities){
     for(const a of abilities.availableCommands){
      const k=a.ability+':'+(a.ability==='swap'?a.holeCardIndex:a.targetSeatIndex);
      const label=powers[a.ability]+' · '+(a.ability==='swap'?(a.holeCardIndex?'右手牌':'左手牌'):names(people[a.targetSeatIndex-1]!));
      choices.push([k,label]);
      if(b.gifts>0)choices.push(['hide:'+k,label]);
     }
    }
   }
   page={kind:'table',people,title,limit,cash:!!config.cash,view:v,frames:frames.splice(0),log:[...log],beat,choices,legal,abilities,result,current,
    ...(config.fair?{fair:true}:{}),...(config.lesson?{lesson:config.lesson}:{}),...(roomGoal?{roomGoal}:{}),
    ...(config.coverDeadline?{coverDeadline:true}:{})};
   key=yield page;
   if(!accepts(page,key))throw Error('此刻不能这样做');
   if(!key.startsWith('talk:'))break;
   const target=key.split(':')[1] as Who;
   const [question,words]=topics.get(key)!;
   chat=true;beat={who:target,move:false,words};
   log.push('你　'+question,names(target)+'　'+words);
   memo.get(target)!.spoken.add(words);
  }
  if(key==='leave'){
   const stack=v.seats[0]!.stack;
   if(config.cash)changeCash(b,'南桥 · 收回余筹',stack,'cashout');
   b.games.push({title,hands:n,net:stack-stake,cash:!!config.cash,...(roomGoal?{roomWon:roomGoal.won}:{})});
   b.notes.push(title+' · '+n+' 手，'+(config.cash?'手头 ':'记分 ')+sign(stack-stake));
   return stack-stake;
  }
  if(key==='next'){
   const res=await continueAfterHandResult(start.handle,packet.packetIndex);
   if(!res.accepted)throw Error(res.rejection);
   packet=res.step.packet;continue;
  }
  if(packet.kind!=='decision')throw Error('牌桌已结算');
  const base={decisionKey:packet.decisionKey,expectedPacketIndex:packet.packetIndex};
  const trick=abilityRisk(page,b,key);
  let command:SessionCommand;
  if(trick){
   const {ability,index}=trick;
   command=ability==='swap'?{...base,type:'useAbility',ability,holeCardIndex:index as 0|1}
    :{...base,type:'useAbility',ability,targetSeatIndex:index};
  }else{
   const [op,argument]=key.split(':');
   const intent:ActionIntent=op==='raise'?{type:'raiseTo',amount:Number(argument)}:{type:op as 'fold'|'check'|'call'|'allIn'};
   command={...base,type:'act',intent};
  }
  const res=await submitSessionCommand(start.handle,command);
  if(!res.accepted)throw Error(res.rejection);
  // Only commit the cost once the engine has accepted the command.
  if(trick){
   const {ability,target,hidden,after}=trick;
   if(hidden){b.gifts--;carried={who:target,aside:true,words:b.gifts===0?'纸响了一声。你趁机放下手。':'走廊里啪地一响。你趁大家回头，扣好袖扣。',move:true}}
   else {
    b.watched[target]=after;
    b.lastTell[target]=ability;
    carried=tell(target,ability,after);
   }
   b.used++;
   b.notes.push(title+' · 第 '+n+' 手，'+powers[ability]+(hidden?'，用了响纸':'，'+names(target)+'注意到你的手'));
  }
  packet=res.step.packet;
 }
}
