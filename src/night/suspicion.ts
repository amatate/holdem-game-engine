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
