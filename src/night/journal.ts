import type { HandResultSummary } from '../game/hand-result.js';
import { chapterDay, weekLabel, type Beat, type Shot, type Table, type Who } from './model.js';
import type { Save } from './storage.js';

type Move = {seat:number;street:string;kind:string;paid:number;to:number;allIn:boolean};
type Note = Beat & {question?:string};
export type MemoryPage =
  | { type:'opening'; at:number; day:number; where:string; cash:number }
  | { type:'choice'; at:number; day:number; text:string; reply:string; where:string; who:Who|'' }
  | { type:'hand'; at:number; day:number; title:string; people:Who[]; result:HandResultSummary;
      board:string[]; actions:string[]; talk:string[]; beats?:Note[]; moves?:Move[]; noTurn?:true };

function publicMoves(table:Table):Move[]{
  return table.frames.flatMap(({active,view,effect,amount})=>{
    const actor=view.seats[active];
    if(!actor||!['bet','raise','call','check','fold'].includes(effect))return [];
    return [{seat:active,street:view.street,kind:effect,paid:amount,
      to:actor.committedStreet,allIn:actor.status==='all-in'}];
  });
}

// Derive the journal from the same command stream on load. Keep only settled,
// player-visible information. Never retain a mutable Book or ability outputs.
export function makeJournal() {
  const pages:MemoryPage[]=[];
  let cursor=0,day=0,handStart=-1;
  const beats:Note[]=[],moves:Move[]=[];
  let question:string|undefined;
  function handEntry(table:Table,at:number):MemoryPage {
    // Everyone can fold to our big blind before we get an action. In that
    // case this cursor replays straight to settlement, with no choice to redo.
    return {type:'hand',day,title:table.title,people:table.people.slice(),
      ...(handStart<0?{at,noTurn:true}:{at:handStart}),
      result:table.result!,board:table.view.board.map(c=>c.code),
      actions:table.view.log.slice(),talk:table.log.slice(),beats:beats.slice(),moves:moves.concat(publicMoves(table))};
  }
  function record({book,page}:Shot, key:string) {
    const at=cursor++;
    const current=chapterDay(book);
    if (day!==current) {
      day=current;
      pages.push({type:'opening',at,day,where:book.where,cash:book.cash});
    }
    if (page.kind==='scene') {
      if (page.choices.length>1||page.end) {
        pages.push({type:'choice',day,at,where:book.where,text:page.text,
          who:page.face.split('-')[0] as Who|'',reply:page.choices.find(([k])=>key===k)![1]});
      }
      return;
    }
    if(!page.result){
      if(handStart<0) handStart=at;
      if(page.beat&&!page.beat.aside)beats.push(question?{...page.beat,question}:{...page.beat});
      question=key.startsWith('talk:')?page.choices.find(([k])=>k===key)?.[1]:undefined;
      moves.push(...publicMoves(page));
      return;
    }
    pages.push(handEntry(page,at));
    handStart=-1;
    question=undefined;
    moves.length=beats.length=0;
  }
  // A settled hand is immediately available, even before pressing "next".
  // Do not mutate the permanent list until an action actually closes it.
  function snapshot({page}:Shot) {
    if(page.kind==='table'&&page.result)
      return [...pages,handEntry(page,cursor)];
    return pages.slice();
  }
  return {record,snapshot};
}

export function fork(save:Save, point:MemoryPage): Save {
  if(point.type==='hand'&&point.noTurn)throw Error('这手没轮到你行动');
  if(!Number.isSafeInteger(point.at)||point.at<0||point.at>=save.keys.length) throw Error('这一页还没写完');
  return {schema:save.schema,seed:save.seed,keys:save.keys.slice(0,point.at),label:dayLabel(point.day)+' · 另一条路'};
}
export function dayLabel(day:number){return day>=8?weekLabel(day):'第 '+day+' 天'}
