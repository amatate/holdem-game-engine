import { nameOf, type Book, type Direction, type Scene, type Who } from './model.js';

export function setting(book:Pick<Book,'place'|'night'>){
 return book.place==='bridge'&&book.night===5?'upstairs':book.place;
}

// The person we see, the one we hear and the one a choice is about are
// independent. Only a known, speaking cast member can open a profile.
export function blocking(page:Scene){
 const cut=page.cut;
 const actor=cut?.prop?'':(cut?.hold??page.face);
 const pose=cut?.pose??(actor&&page.speaker&&actor===page.face?'talk':'quiet');
 return {actor,pose,focus:cut?.focus??'wide',channel:cut?.channel,
  person:actor.split('-')[0]??'',contact:cut?.contact||nameOf(actor)};
}
type Script=Pick<Scene,'speaker'|'text'|'face'|'cut'>;
export function paragraphs(page:Script) {
 const parts=page.cut?.parts;
 return page.text.split('\n\n').map((text,i)=>{
  const speaker=parts?parts[i]??'':i===0?page.speaker:'';
  const who=page.face&&speaker.split(' · ')[0]===nameOf(page.face)?page.face.split('-')[0] as Who:'';
  return {speaker,who,text};
 });
}
export function transcript(page:Script){
 return paragraphs(page).map(({speaker,text})=>speaker?speaker+'　'+text:text).join('\n\n');
}
const labels={call:'通话中',group:'三人通话',voice:'语音消息',message:'消息'};
export function channelName(channel:NonNullable<Direction['channel']>){return labels[channel]}
