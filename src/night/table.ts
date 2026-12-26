import { openGameSession, continueAfterHandResult, submitSessionCommand } from '../game/game-session.js';
import { LivingParticipant, TableMemory, adaptProfile } from '../agents/table-memory.js';
import { ParametricHoldemAgent } from '../agents/parametric-agent.js';
import type { Participant } from '../game/participant.js';
import type { PublicActionEvent } from '../core/public-events.js';
import type { ActionIntent } from '../core/legal-actions.js';
import type { TableView, SeatIdentity } from '../web/protocol.js';
import type { SessionCommand } from '../game/session-types.js';
import { advanceTableView, applyPublicEvents } from '../web/view.js';
import { reaction, tell, answer, talkLabel } from './voices.js';
import { accepts, names, remember, powers, sign, type Who, type Book, type Page, type Beat, type Choice, type Table } from './model.js';

export type Memory=Map<Who,{seat:number;mem:TableMemory}>;
type Match={title:string;people:Who[];limit:number;cash?:boolean;fair?:boolean};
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
export const watch=(b:Book,who:Who)=>b.watched[who]??0;
export const risk=(key:string)=>key.includes('swap')?2:1;

export async function* sit(b:Book,seed:string,memo:Memory,config:Match):AsyncGenerator<Page,number,string>{
 const {title,people,limit}=config;
 const stake=config.cash?300:100;
 if(config.cash&&b.cash<stake)throw Error('带入不足');
 const memories=people.map((w,i)=>{
   remember(b,w);
   const prev=memo.get(w),mem=new TableMemory();
   if(prev)mem.carryFrom(prev.mem,new Map([[0,0],[prev.seat,i+1]]));
   memo.set(w,{seat:i+1,mem});return mem;
 });
 const npcs=people.map((w,i)=>opponent(w,memories[i]!));
 const roster:SeatIdentity[]=['你',...people.map(names)].map((name,i)=>({name,seatIndex:i,playerId:i?npcs[i-1]!.playerId:'你',nickname:'',style:'',characterId:people[i-1]??'hero'}));
 const mode=b.powers&&!config.fair?'ability-lab':'classic';
 const start=await openGameSession({config:{startingStack:stake,handsPerLevel:limit,initialButtonSeat:0,maxSeats:roster.length,
  blindLevels:[config.cash?{smallBlind:2,bigBlind:5}:{smallBlind:1,bigBlind:2}]},
  runSeed:seed+'-'+title,mode,humanSeatIndex:0,participants:[null,...npcs],invalidAgentActionMode:'throw',
  seats:roster.map(({seatIndex,playerId})=>({seatIndex,playerId}))});
 if(config.cash)b.cash-=stake;
 const seen=new Set<string>(),log:string[]=[];
 let packet=start.packet,view:TableView|null=null,chat=false,pressure=0,carried:Beat|null=null;
 const actions:PublicActionEvent[]=[];
 // Rotate a returning opponent's conversation without borrowing another seat's memory.
 const offset=(w:Who)=>memo.get(w)!.mem.evidence(0,1).hands;
 const topics=new Map(people.map(w=>[w,offset(w)]));
 const here=new Set(memories);
 let said=0;
 for(;;){
  if(packet.kind==='game-result')throw Error('missing hand');
  const frames:Table['frames']=[];
  if(packet.viewerEventsSinceLastPacket.some(e=>e.type==='handStarted')&&view){
   view.seats.slice(1).forEach((seat,i)=>{if(!seat.stack)here.delete(memories[i]!)});
  }
  let display:TableView|null=view;
  let npc:Extract<PublicActionEvent,{type:'playerActed'}>|undefined,hero:typeof npc;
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
   if(e.type==='handStarted'){actions.length=0;chat=false;said=0;log.length=0}
   if(e.type==='blindPosted'||e.type==='playerActed')actions.push(e);
   if(e.type==='playerActed'){
    if(e.seatIndex===0){hero=e;if(e.kind==='raise'||e.kind==='bet')pressure++}else npc=e;
   }
   if(e.type==='handEvaluated')for(const m of here)m.recordShowdown(display.handNumber,e.seatIndex,e.category);
   if(e.type==='playerActed'||e.type==='communityCardsDealt'||e.type==='holeCardsRevealed'||e.type==='uncalledBetReturned'){
    const active='seatIndex' in e?e.seatIndex:-1;
    frames.push({view:display,active,label:e.type==='holeCardsRevealed'?roster[active]!.name+'亮牌':display.log.at(-1)??'发牌',
      effect:e.type==='playerActed'?e.kind:e.type,amount:e.type==='playerActed'?e.paid:e.type==='uncalledBetReturned'?e.amount:0});
   }
  }
  const v:TableView=advanceTableView(view,packet,roster);view=v;
  const n=v.handNumber,result=packet.kind==='hand-result'?packet.handResult:null;
  const done=!!result&&(n>=limit||v.seats[0]!.stack===0||v.seats.slice(1).every(x=>x.stack===0));
  for(const m of here){
   m.observe(n,actions);
   if(result)for(const r of result.seats)m.recordOutcome(n,r.seatIndex,r.net,v.bigBlind);
  }
  const active=people.filter((_,i)=>v.seats[i+1]!.status!=='eliminated');
  const who=people[(npc?.seatIndex??0)-1]??active[0]??people[0]!;
  let beat:Beat|null=carried;
  carried=null;
  if(!beat&&said<2&&(npc||!actions.some(e=>e.type==='playerActed'))){
   const memory=memo.get(who)!.mem;
   beat=reaction(who,npc,hero,n,seen,pressure,memory.evidence(0,n),said===0);
   if(beat)said++;
  }
  if(beat)log.push(names(beat.who)+(beat.move?' · ':'　')+beat.words);
  const legal=packet.kind==='decision'?packet.observation.legalActions:null;
  const panel=packet.kind==='decision'?packet.abilities:null;
  const abilities=panel&&active.some(w=>watch(b,w)>=3)?{...panel,availableCommands:[]}:panel;
  const current=packet.kind==='decision'?packet.actionPanel.currentBetTo:0;
  let key='';
  for(;;){
   const choices:Choice[]=[];
   if(result){
    if(!done)choices.push(['next','下一手']);
    choices.push(['leave',done?'收好筹码':'提前离桌']);
   }else if(legal){
    if(legal.fold)choices.push(['fold','弃牌']);
    if(legal.check)choices.push(['check','过牌']);
    if(legal.call)choices.push(['call',(legal.call.isAllIn?'跟到底 ':'跟注 ')+legal.call.pay]);
    if(legal.allIn&&legal.allIn.mode!=='call')choices.push(['allIn','全下']);
    if(!chat)for(const w of active)choices.push(['talk:'+w,talkLabel(w,topics.get(w)!,watch(b,w))]);
    if(abilities){
     for(const a of abilities.availableCommands){
      const k=a.ability+':'+(a.ability==='swap'?a.holeCardIndex:a.targetSeatIndex);
      const label=powers[a.ability]+' · '+(a.ability==='swap'?(a.holeCardIndex?'右手牌':'左手牌'):names(people[a.targetSeatIndex-1]!));
      choices.push([k,label]);
      if(b.gifts>0)choices.push(['hide:'+k,label]);
     }
    }
   }
   const page:Table={kind:'table',people,title,limit,cash:!!config.cash,view:v,frames:frames.splice(0),log:[...log],beat,choices,legal,abilities,result,current};
   key=yield page;
   if(!accepts(page,key))throw Error('此刻不能这样做');
   if(!key.startsWith('talk:'))break;
   const target=key.slice(5) as Who;
   const topic=topics.get(target)!;
   chat=true;beat=answer(target,watch(b,target),topic);
   log.push('你　'+talkLabel(target,topic,watch(b,target)),names(target)+'　'+beat.words);
   topics.set(target,topic+1);
  }
  if(key==='leave'){
   const stack=v.seats[0]!.stack;
   if(config.cash)b.cash+=stack;
   b.games.push({title,hands:n,net:stack-stake,cash:!!config.cash});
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
  const hidden=key.startsWith('hide:'),[op,argument]=key.replace(/^hide:/,'').split(':');
  const i=Number(argument);
  let command:SessionCommand;
  if(op==='peek'||op==='read'||op==='swap'){
   command=op==='swap'?{...base,type:'useAbility',ability:'swap',holeCardIndex:i as 0|1}
    :{...base,type:'useAbility',ability:op,targetSeatIndex:i};
  }else{
   const intent:ActionIntent=op==='raise'?{type:'raiseTo',amount:i}:{type:op as 'fold'|'check'|'call'|'allIn'};
   command={...base,type:'act',intent};
  }
  const res=await submitSessionCommand(start.handle,command);
  if(!res.accepted)throw Error(res.rejection);
  // Only commit the cost once the engine has accepted the command.
  if(command.type==='useAbility'){
   const target=command.ability==='swap'?active[0]!:people[command.targetSeatIndex-1]!;
   if(hidden){b.gifts--;carried={who:target,words:'走廊里响了一声。等大家回头，你已把袖扣扣好。',move:true}}
   else {
    b.watched[target]=Math.min(3,watch(b,target)+risk(key));
    carried=tell(target,command.ability,watch(b,target));
   }
   b.used++;
   b.notes.push(title+' · 第 '+n+' 手，'+powers[command.ability]+(hidden?'，用了响纸':'，'+names(target)+'注意到你的手'));
  }
  packet=res.step.packet;
 }
}
