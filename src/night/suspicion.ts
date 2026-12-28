import { names, type Book, type Table, type Who } from './model.js';

export const watch=(b:Book,who:Who)=>b.watched[who]??0;
export const risk=(key:string)=>key.startsWith('hide:')?0:key.startsWith('swap')?2:1;

// A folded player can see your sleeve but cannot be peeked at. The engine's
// offered choices already exclude folded, eliminated and publicly shown cards.
export function abilityRisk(t:Table,b:Book,key:string){
 if(!t.choices.some(([id])=>id===key))return null;
 const hidden=key.startsWith('hide:');
 const [ability,argument]=key.replace(/^hide:/,'').split(':');
 if(ability!=='peek'&&ability!=='read'&&ability!=='swap')return null;
 const index=Number(argument);
 const target=ability==='swap'
  ?t.people.find((_,i)=>t.view.seats[i+1]!.status!=='eliminated')
  :t.people[index-1];
 if(!target)return null;
 const before=watch(b,target);
 const after=Math.min(3,before+risk(key));
 return {ability,index,target,hidden,before,after} as const;
}

export function riskNotice(t:Table,b:Book,key:string):string{
 const action=abilityRisk(t,b,key);
 if(!action)return '';
 if(action.hidden)return '响纸掩护 · 不起疑';
 return names(action.target)+' '+action.before+'→'+action.after+(action.after===3?' · 封锁':'');
}

type TrickHint={
 state:'ready'|'blocked'|'spent'|'used'|'unavailable';
 label:string;
 description:string;
};

export function trickHint(t:Table,b:Book):TrickHint{
 const panel=t.abilities;
 if(!panel)return {state:'unavailable',label:'暗手不可用',description:'此刻不能用暗手。'};
 if(t.choices.some(([id])=>/^(peek|read|swap):/.test(id))){
  return {state:'ready',label:'✦ 暗手',description:'每桌各一次，每次行动只能用一种。用完还要照常行动。'};
 }
 // The last charge is spent immediately, even before the betting action.
 if(Object.values(panel.charges).every(n=>n===0)){
  return {state:'spent',label:'暗手耗尽',description:'这桌的三种暗手都用完了。'};
 }
 const witness=t.people.find((w,i)=>t.view.seats[i+1]!.status!=='eliminated'&&watch(b,w)>=3);
 if(witness){
  return {state:'blocked',label:'被盯住',description:names(witness)+'在盯着你的袖口。只要还在桌上，哪怕弃了牌，也能看见你。响纸也挡不住。'};
 }
 if(panel.usedThisDecision){
  return {state:'used',label:'已用暗手',description:'这次行动已用过暗手。先照常行动，再轮到你时才能用别的。'};
 }
 return {state:'unavailable',label:'暂无目标',description:'还有暗手没用，但现在没有合适的目标。'};
}

// Only the first crossing that changes a later table's rules needs a warning.
// Kai's request at two is optional. Zhu can still offer the cuff at two.
export function nextMeeting(t:Table,b:Book,key:string):boolean{
 const action=abilityRisk(t,b,key);
 if(!action||action.hidden||action.before>=2||action.after<2||b.epilogue)return false;
 if(b.night===2)return action.target==='shen';
 if(b.night===4)return action.target==='lin'&&watch(b,'su')<2;
 if(b.night===5)return action.target==='su'&&watch(b,'lin')<2;
 return false;
}
