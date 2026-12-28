import type { TableView } from '../web/protocol.js';
import type { HandResultSummary } from '../game/hand-result.js';
import type { LegalActionSet } from '../core/legal-actions.js';
import type { AbilityPanel } from '../game/peek-ability.js';

export const cast = {
 kai: ['阿凯','修车行合伙人。上学时跟你合租过一间漏水的房子。','老爱把价钱喊高，偶尔真有货。'],
 shen:['沈霁','裁缝铺的小老板。想把铺面隔出半间，开个女子牌社。','喜欢花小钱验证猜想，记性很好。'],
 lin:['林岚','南桥的常客。牌桌上有笔账她一直没弄明白。','入池少，抢到位置会连续施压。'],
 mo:['莫叔','小满酒店夜厨。厨房里的人都叫他莫师傅。','爱跟到底，不好吓走。'],
 zhu:['祝铃','跑婚宴的魔术师。演出合同里专门写了鸽子的伙食。','爱打小底池，拿位置换便宜牌。'],
 su:['苏蔓','替南桥管账，也在那儿打牌。','会拿好牌等你自己加价。'],
} as const;
export type Who=keyof typeof cast;
export const names=(w:Who)=>cast[w][0];
export type Face=Who|'shen-smile'|'shen-regret'|'zhu-hurt'|'kai-shame'|'';
export type Portrait=Face|'dong'|'dong-seven';
export type Place='hotel'|'breakfast'|'room'|'side-room'|'tailor'|'backstage'|'bridge'|'supper'|'canteen'|'home';
export type Choice=readonly [string,string];
export type Beat={who:Who; words:string; move:boolean; recalls?:boolean; aside?:boolean; downcast?:boolean};
export type Book={
 night:number; place:Place; where:string; goal:string; cash:number; debt:number; gifts:number;
 wallet?:{day:number;label:string;delta:number;balance:number;type?:'buyin'|'cashout'}[];
 powers:boolean; used:number; lastTell:Partial<Record<Who,'peek'|'read'|'swap'>>; watched:Partial<Record<Who,number>>;
 known:Who[]; notes:string[]; lines:string[]; games:{title:string;hands:number;net:number;cash:boolean;roomWon?:boolean}[];
 epilogue?:string; promisedShow?:boolean; extra?:'seven';
};
export function newBook():Book{return {night:1,place:'hotel',where:'小满酒店',goal:'交班',cash:600,debt:0,gifts:0,powers:false,used:0,lastTell:{},watched:{},known:[],notes:[],lines:[],games:[]}}
export function chapterDay(b:Pick<Book,'night'|'epilogue'|'extra'>){
 return b.extra?9:b.epilogue?8:b.night;
}
export function weekLabel(day:number){
 return day===9?'短篇':day===8?'番外':day>=1&&day<=7?'周'+'一二三四五六日'[day-1]:'';
}
// Only a full chapter has a running ledger. A standalone scene can start
// with any balance and no transaction history.
export function changeCash(b:Book,label:string,delta:number,type?:'buyin'|'cashout'){
 b.cash+=delta;
 b.wallet?.push({day:chapterDay(b),label,delta,balance:b.cash,...(type?{type}:{})});
}
// A cut is presentation only. A listener can stay in frame without becoming
// the person speaking or acquiring a journal entry.
export type Direction={
 art?:'alley'|'home'|'monday'|'tray'|'cufflinks'|'curtain'|'bell'|'dove'|'hallway';
 focus?:'phone'|'ledger'|'door'|'table'|'counter'|'fan'|'cuff'|'console'|'hat'|'window'|'street'|'hands';
 hold?:Portrait;
 pose?:'quiet'|'talk'|'close';
 contact?:string;
 channel?:'call'|'message'|'voice'|'group';
 prop?:'video'|'card'|'card-back'|'sign'|'signature'|'map'|'cross'|'number'|'ticket'|'ticket-back'|'sleeve'|
  'call-slip'|'order'|'memo'|'statement'|'case'|'alarm'|'music'|'shop'|'red-river'|'red-show';
 mark?:'call'|'fold'|'raise'|'blank';
 parts?:string[];
};
export type Scene={cut?:Direction;kind:'scene';face:Face; text:string; speaker:string; choices:Choice[]; end?:string};
export type Table={
 kind:'table'; title:string; cash:boolean; limit:number; people:Who[]; view:TableView; legal:LegalActionSet|null;
 lesson?:number; fair?:boolean; coverDeadline?:boolean;
 roomGoal?:import('./table-goals.js').RoomProgress;
 abilities:AbilityPanel|null; current:number; result:HandResultSummary|null;
 choices:Choice[]; beat:Beat|null; log:string[]; frames:{view:TableView;active:number;label:string;effect:string;amount:number}[];
};
export type Page=Scene|Table;
export type Shot={page:Page;book:Book};
export type Stage=AsyncGenerator<Page,string,string>;
export function remember(b:Book,w:Who){if(!b.known.includes(w))b.known.push(w)}
export function sign(x:number){return x>0?'+'+x:String(x)}
export function nameOf(face:Portrait){return face==='dong-seven'?'小冬':face==='dong'?'林岚的妹妹':face?names(face.split('-')[0] as Who):''}
export const roads={preflop:'翻牌前',flop:'翻牌',turn:'转牌',river:'河牌'};
export const categories={'high-card':'高牌','one-pair':'一对','two-pair':'两对','three-of-a-kind':'三条',straight:'顺子',flush:'同花','full-house':'葫芦','four-of-a-kind':'四条','straight-flush':'同花顺'};
export const powers={peek:'偷看',read:'读牌',swap:'换牌'};
export function accepts(p:Page,key:string){
 if(p.choices.some(([id])=>key===id))return true;
 if(p.kind==='scene')return false;
 const r=p.legal?.raiseTo;
 return !!r&&/^raise:[1-9][0-9]{0,5}$/.test(key)&&Number(key.slice(6))>=r.min&&Number(key.slice(6))<=r.max;
}
