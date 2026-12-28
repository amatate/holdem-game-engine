import { chapterDay, type Page, type Shot } from './model.js';

// A line index lives only in the running Worker. A restored slot rebuilds it by
// following the same route. It has no command, chip, hole-card or outcome data.
export type Bookmark = {line:number;day:number;where:string;reply?:string};

export function readingIndex(){
 const marks:Bookmark[]=[];
 function mark({book,page}:Shot,key?:string){
  if(page.kind!=='scene'||!book.lines.length)return;
  const line=book.lines.length-1,day=chapterDay(book),where=book.where;
  const last=marks.at(-1);
  const reply=key!==undefined&&(page.choices.length>1||page.end)
   ?page.choices.find(([id])=>key===id)?.[1]:undefined;
  if(reply||last?.day!==day||last.where!==where)
   return {line,day,where,...(reply?{reply}:{})};
 }
 function record(shot:Shot,key:string){
  const entry=mark(shot,key);
  if(entry)marks.push(entry);
 }
 function snapshot(shot:Shot){
  const current=mark(shot);
  return current?[...marks,current]:marks.slice();
 }
 return {record,snapshot};
}

export function readDay(lines:string[],marks:Bookmark[],day?:number){
 const days=[...new Set(marks.map(x=>x.day))];
 const selected=day!==undefined&&days.includes(day)?day:days.at(-1);
 const entries:{text:string;where?:string;reply?:string}[]=[];
 let at=0,current:Bookmark|undefined;
 for(const [line,text] of lines.entries()){
  let heading='';
  const next=marks[at];
  if(next?.line===line){
   if(current?.where!==next.where||current.day!==next.day)heading=next.where;
   current=next;
   at++;
  }
  if(current?.day===selected)
   entries.push({text,...(heading?{where:heading}:{}),
    ...(current?.line===line&&current.reply?{reply:current.reply}:{})});
 }
 return {days,selected,entries};
}

// Only a literal, solitary "continue" is eligible. Some multiple-choice
// screens deliberately reuse the old "go" command for a branch.
export function readingTime(page:Page){
 if(page.kind!=='scene'||page.end||page.choices.length!==1||page.choices[0]?.[0]!=='go')return 0;
 const letters=Array.from(page.text.replace(/\s/g,'')).length;
 return Math.max(3300,1500+letters*165+(page.cut?.prop?1800:0));
}
