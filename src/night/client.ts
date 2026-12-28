import { accepts, chapterDay, weekLabel, cast, names, roads, nameOf, type Shot, type Table, type Who, type Portrait } from './model.js';
import { edition } from './edition.js';
import { blocking, channelName, paragraphs, transcript, setting } from './direction.js';
import { insert } from './inserts.js';
import { betSizes, allInText, raisePrice } from './wager.js';
import { showPots, atThisPoint, cardFaces } from './showdown.js';
import { nextMeeting, riskNotice, trickHint } from './suspicion.js';
import { memoriesOf } from './notebook.js';
import { keepsakes } from './keepsakes.js';
import { ledger, pocket, people, together } from './pocket.js';
import { lessonDetail } from './coach.js';
import { counting } from './counting.js';
import { canCallAhead, lastCall } from './curtain.js';
import { question, ranks } from './examples.js';
import { felt } from './felt.js';
import { commitSlot, lastSlot, readSlot, type Save } from './storage.js';
import { archiveUI, esc, btn, logRows, slotName } from './archive-ui.js';
import { dayLabel, type MemoryPage } from './journal.js';
import { readDay, readingTime, type Bookmark } from './reading.js';

const app=document.querySelector<HTMLElement>('#app')!,dialog=document.querySelector<HTMLDialogElement>('#panel')!;

const act=(key:string,text:string,cls='')=>`<button data-do="${esc(key)}" class="${cls}">${esc(text)}</button>`;
const byId=(id:string)=>document.getElementById(id)!;
let noticeTimer=0;
function toast(text:string){
 byId('toast').textContent=text;clearTimeout(noticeTimer);
 noticeTimer=window.setTimeout(()=>byId('toast').textContent='',2600);
}
function sheet(title:string,html:string){
 pauseReading();
 dialog.innerHTML=`<div class="sheethead"><h2 id="panel-title">${esc(title)}</h2>${btn('close','关闭','quiet')}</div><div class="sheetbody">${html}</div>`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
const storage='nt:white-shirt:1:';
function read(id:string){try{return localStorage.getItem(storage+id)}catch{return null}}
function write(id:string,data:string){try{localStorage.setItem(storage+id,data);return true}catch{return false}}
let slot=lastSlot(),raw:string|null=null;
let pages:MemoryPage[]=[];
let marks:Bookmark[]=[];
const archive=archiveUI({sheet,current:()=>({slot,live:shot?save:null,pages,unsaved:volatile||stale}),
 start:action=>enter(action.id,action.save,action.expected,action.replace)});
dialog.addEventListener('change',e=>{if(e.target instanceof HTMLInputElement)void archive.fileChanged(e.target)});
dialog.addEventListener('close',()=>{if(!dialog.open)archive.clean()});
let running:Worker|null=null,shot:Shot|null=null,save:Save|null=null;
let busy=false,writing=false,anim=0,frameTimer=0,volatile=false,stale=false;
let speed=Number(read('speed')??(matchMedia('(prefers-reduced-motion: reduce)').matches?0:1));
if(![0,1,2,4].includes(speed))speed=1;
let sounds=read('sound')!=='off';
const sizes=['标准','大字','特大'];
let typeSize=Math.max(0,sizes.indexOf(read('type')??''));
function applyType(){
 if(app.dataset)app.dataset.type=String(typeSize);
 if(dialog.dataset)dialog.dataset.type=String(typeSize);
}
applyType();
const music=new Audio();music.loop=true;music.preload='none';music.volume=.18;
function sound(id:string){
 if(!sounds||document.hidden)return;
 const s=new Audio('../audio/'+id+'-v1.wav');s.volume=.32;void s.play().catch(()=>{});
}
function face(f:Portrait,style=''){
 return f?`<div class="actor ${style} ${['lin','mo','kai','su'].includes(f)?'atlas ':''}hero-${f}"><img src="./art/${f}.webp" alt="${nameOf(f)}" draggable="false"></div>`:'';
}
let pausedFrames=false,offscreen=false,resumeJazz=false;
function stopFrames(){clearTimeout(frameTimer);anim=0;pausedFrames=false}
let observedCaption:ResizeObserver|undefined;
let automatic=false,readingTimer=0,changedAt=-Infinity;
function readerLabel(){
 const control=app.querySelector<HTMLButtonElement>('[data-ui="auto"]');
 if(control){
  control.textContent=automatic?'暂停':'自动阅读';
  control.setAttribute('aria-pressed',String(automatic));
 }
}
function pauseReading(){
 clearTimeout(readingTimer);
 if(!automatic)return;
 automatic=false;
 readerLabel();
}
function scheduleReading(){
 clearTimeout(readingTimer);
 const scene=shot?.page;
 const delay=scene&&readingTime(scene);
 if(!automatic||!delay||document.hidden||dialog.open||stale||volatile)return pauseReading();
 if(app.querySelector('.caption.scroll-more')){
  pauseReading();toast('这一页较长，读完后请手动继续。');return;
 }
 readerLabel();
 readingTimer=window.setTimeout(()=>{
  if(!automatic||document.hidden||dialog.open||busy||shot?.page!==scene||
    app.querySelector('.caption.scroll-more'))return pauseReading();
  move('go');
 },delay);
}
function historySheet(day?:number){
 if(!shot)return;
 const {entries,days,selected}=readDay(shot.book.lines,marks,day);
 const controls=days.map(n=>'<button data-ui="history:'+n+'" aria-pressed="'+(selected===n)+'"'+
   (selected===n?' class="gold"':'')+'>'+weekLabel(n)+'</button>').join('');
 const text=entries.map(line=>{
  const copy=line.text.split('\n\n').map(s=>{
   const split=s.indexOf('　');
   return split>0&&split<=14?'<p><b>'+esc(s.slice(0,split))+'</b> '+esc(s.slice(split+1))+'</p>':'<p>'+esc(s)+'</p>';
  }).join('');
  return (line.where?'<h3>'+esc(line.where)+'</h3>':'')+'<div class="entry">'+copy+
   (line.reply?'<p class="reply">♦　'+esc(line.reply)+'</p>':'')+'</div>';
 }).join('');
 sheet('对话回放', (days.length>1?'<nav class="memory-days by-day" aria-label="查看哪天的对话">'+controls+'</nav>':'')+
  '<div class="readings" tabindex="0" role="region" aria-label="已读对话">'+text+'</div>');
 const transcript=dialog.querySelector?.('.readings');
 if(transcript&&day===undefined)transcript.scrollTop=transcript.scrollHeight;
}
function announce(text:string){
 const live=document.getElementById('reading-voice');
 if(live&&live.textContent!==text)live.textContent=text;
}
function bindReading(){
 const caption=app.querySelector<HTMLElement>('.caption');
 if(!caption)return;
 const update=()=>{
  const scrollable=caption.scrollHeight-caption.clientHeight;
  caption.classList.toggle('scroll-more',scrollable-caption.scrollTop>3);
  if(automatic&&scrollable-caption.scrollTop>3)pauseReading();
  if(scrollable>3)caption.tabIndex=0;
  else caption.removeAttribute('tabindex');
 };
 if(typeof ResizeObserver!=='undefined'){
  observedCaption=new ResizeObserver(update);
  observedCaption.observe(caption);
  for(const c of Array.from(caption.children))observedCaption.observe(c);
 }
 caption.addEventListener('scroll',update,{passive:true});
 update();
}
function home(){
 pauseReading();
 observedCaption?.disconnect();announce('');
 stopFrames();running?.terminate();running=null;retrySave=null;retryLoad=null;busy=false;stale=false;shot=null;dialog.close();
 save=null;pages=[];marks=[];volatile=false;
 const state=readSlot(slot);
 homeRaw=state.raw;const filled=homeRaw!==null;
 app.innerHTML=`<section class="cover">
 <div class="homebar"><span>♠　夜 桌　<span> /　NIGHT TABLE</span></span>${btn('settings','设置　☰','quiet')}</div>
 ${face('shen','poster')}
 <div class="wordmark"><small>第一章　<span>◆</span>　小满酒店</small><h1>白衬<span>衫</span></h1><div class="thread"></div>
 <p>他只求你坐一手。</p></div>
 <div class="homefoot"><div class="savehint">${filled?slot+'　·　'+esc(slotName(state)):state.error?'浏览器存储不可用　/　可手动导出':'七日剧情　/　单机德州　/　自动存档'}</div>
 ${btn(state.error==='invalid'?'slots':filled?'resume':'new',state.error==='invalid'?'查看存档　→':filled?'接着玩　→':'接起电话　→','gold enter')}
 <nav>${btn('slots','选存档','quiet')}${btn('guide','玩法','quiet')}<a href="../?lang=zh">经典桌 ↗</a></nav></div></section>`;
}
function roomHint(t:Table){
 const g=t.roomGoal!;
 if(t.result&&!t.choices.some(([k])=>k==='next'))return g.won?'免租到手':'没能免租';
 if(t.result&&g.won)return '现在离桌就免租';
 return g.qualified?'已赢摊牌 · 离桌须超 100':'免租 · 摊牌赢或打满七手';
}
function roomRules(t:Table){
 const g=t.roomGoal!;
 const stacked=g.completed?'第 '+g.completed+' 手后　'+g.stack+' 分':'起手　100 分';
 sheet('周四的包房','<p>离桌时手里得有 <strong>超过 100 分</strong>，还要满足下面任意一条。</p>'+
  '<div class="receipt">'+stacked+'<br>'+(g.qualified?'✓':'◇')+' 自己出分后靠摊牌赢过一手<br>'+
  (g.completed===g.limit?'✓':'◇')+' 打满 '+g.limit+' 手（'+g.completed+' / '+g.limit+'）<br>'+
  (g.cleared?'✓':'◇')+' 两位对手都已出局</div>'+
  (t.coverDeadline?'<p>祝铃七点开场。每手算两分钟，读字和想牌不计时。'+
    (canCallAhead(t.view.handNumber)?'最晚第四手收牌就走，还能打给她，让师傅替你放音乐。':'师傅来不及替班了。')+
    '打满七手直接去后台，也赶得上。</p>':'')+
  '<p class="soft">摊牌要亲自跟注、下注或加注，有对手和你亮牌比大小。得独赢至少一个有人争的池，这手还要净赚。只下盲注、没人跟的下注、平分都不算。</p>'+
  (t.result&&g.won&&t.choices.some(([k])=>k==='next')?'<p>现在收手就能免租。继续打，分数跌回 100 或更低就会失去包间。</p>':'')+
  btn('close','回牌桌','gold'));
}
function draw(frame?:Table['frames'][number]){
 if(!shot)return;
 observedCaption?.disconnect();
 const {page:p,book:b}=shot;
 const room=p.kind==='table'&&!frame&&p.roomGoal;
 const hud=`<header class="top"><button data-ui="${room?'room':'notes'}" class="quiet where${room?' room-hint':''}"><b>${dayLabel(chapterDay(b))}　·　手头 ${b.cash}${volatile||stale?' · 未保存':''}</b><span>${esc(p.kind==='table'?room?roomHint(p)+' ›':p.title:b.where)}</span></button>
 <nav>${p.kind==='scene'?btn('history','回看','quiet'):''}${btn('notes','手记','quiet')}${btn('settings','菜单','quiet')}</nav></header>`;
 if(p.kind==='table'){
  pauseReading();
  app.innerHTML=hud+felt(p,b,frame,pausedFrames);
  if(frame&&pausedFrames)announce('回看。'+frame.label);
  if(!frame)announce(p.title+'。第 '+p.view.handNumber+' 手，'+roads[p.view.street]+'。'+
     (p.result?'已结算。'+(app.querySelector('.ft-score')?.textContent??''):
      '轮到你。'+(p.legal?.call?'还差 '+p.legal.call.pay+'。':'可以过牌。')));
  return;
 }
 const end=p.end,{actor,person,pose,focus,channel,contact}=blocking(p);
 const previous=app.querySelector<HTMLElement>('.novel')?.dataset;
 const kept=previous?.person===person&&previous?.channel===(channel??'');
 const portrait=face(actor,'pose-'+pose+(kept?' stays':''));
 const stage=p.cut?.prop?insert(p.cut):channel?
  `<div class="wire" aria-hidden="true">
    ${portrait?'<div class="wire-photo">'+portrait+'</div>':''}
    <div class="wire-info"><span>${channelName(channel)}</span>
    ${contact?'<b>'+esc(contact)+'</b>':''}<i class="wire-pulse"></i></div>
   </div>`:portrait;
 const lines=paragraphs(p);
 const copy=lines.map(({speaker,who,text},i)=>{
  const title=speaker?(who?btn('person:'+who,speaker+'　›','speaker'):'<b class="speaker">'+esc(speaker)+'</b>'):'';
  return '<p'+(p.cut?.parts?' class="dialogue-run'+(speaker?' quoted':'')+'"':'')+'>'+
    (title&&i===0&&!p.cut?.parts?title+'<br>':title)+esc(text)+'</p>';
 }).join('');
 const canRead=readingTime(p)>0&&!stale&&!volatile;
 const options=end?p.choices.map(([k,v])=>act(k,v,'gold')).join('')+btn('finish','回看这一周　→',p.choices.length?'':'gold')+btn('journal','回到过去的选择'):
 (canRead?'<button class="auto-read" aria-pressed="false" data-ui="auto">自动阅读</button>':'')+
 p.choices.map(([k,v])=>act(k,(p.choices.length===1?v+'　›':v),p.choices.length===1?'gold solo':'pick')).join('');
 app.innerHTML=hud+`<section class="novel bg-${p.cut?.art??setting(b)} focus-${focus} ${end?'is-end':''}" data-person="${person}" data-channel="${channel??''}">
 <div class="view">${stage}<div class="goal"><span>♦</span> ${esc(b.goal)}</div><span class="read-more" aria-hidden="true">还有内容　↓</span></div>
 <article class="caption" aria-label="故事和选项"><div class="speech">
 ${end?'<small>'+(b.epilogue?weekLabel(chapterDay(b)):'第一章')+'　·　完</small><h1>'+esc(end)+'</h1>':''}
 <div class="noveltext">${copy}</div>
 </div><div class="picks${canRead?' linear':''}">${options}</div></article></section>`;
 bindReading();
 if(automatic)scheduleReading();
 announce([p.end,channel?channelName(channel):'',transcript(p),p.choices.length>1?'有 '+p.choices.length+' 个选项。':''].filter(Boolean).join('。'));
}
// One-based visual cursor within the already committed packet. A rewind can
// never post a move, disclose the next card or replay a sound on its own.
function showFrame(at:number,playSound=false){
 clearTimeout(frameTimer);
 const p=shot?.page;
 if(p?.kind!=='table')return;
 const f=p.frames[at-1];
 if(!f){stopFrames();draw();return}
 anim=at;
 draw(f);
 if(offscreen||document.hidden||pausedFrames)return;
 if(playSound)sound(({check:'check',fold:'fold',holeCardsRevealed:'reveal',communityCardsDealt:'deal-2',potAwarded:'payout'} as Record<string,string>)[f.effect]??'chips');
 frameTimer=window.setTimeout(()=>showFrame(at+1,true),(f.effect==='communityCardsDealt'?750:570)/speed);
}
function playback(){
 stopFrames();
 if(!shot||shot.page.kind!=='table'||!speed){draw();return}
 showFrame(1,true);
}
function conflict(){
 stale=true;
 sheet('另一页的进度变了','<p>这里已暂停，不会覆盖另一页。可以先导出本页，再查看最新进度。</p>'+btn('export-live','导出这一页')+btn('slots','查看存档','gold'));
}
let retryLoad:(()=>void)|null=null;
let retrySave:(()=>Promise<void>)|null=null;
let cancelLoad:(()=>void)|null=null;
let move:(key:string)=>void=()=>{};
function enter(id:string,source:Save|null,expected:string|null,replace=false){
 pauseReading();
 const previous=readSlot(id);
 if(previous.raw!==expected){archive.list();return}
 const rollback=replace&&previous.backup?previous.save:null;
 let keepBackup=false;
 retryLoad=null;
 dialog.close();stopFrames();observedCaption?.disconnect();
 const run:Save=source?structuredClone(source):{schema:'white-shirt/2',seed:crypto.randomUUID(),label:'小满酒店',keys:[]};
 busy=true;
 app.innerHTML='<div class="loading">'+(!source?'♠　小满酒店 · 07:03':'正在翻开交接簿…')+
   '<div id="reading" role="status"></div>'+btn('cancel-load',shot?'返回游戏':'返回标题','quiet')+'</div>';
 // Two-phase switch. Keep the previous worker and exportable in-memory slot
 // until the new route has successfully replayed. Cancellation never writes.
 let w:Worker|undefined, loading=true, ended=false;
 function abort(message?:string,retry=false){
   if(ended||(!loading&&running!==w))return;
   ended=true;w?.terminate();cancelLoad=null;busy=false;writing=false;
   if(!loading){running=null;stale=true}
   if(shot)draw();else home();
   if(retry)retryLoad=()=>enter(id,source,expected,replace);
   if(message)sheet('暂时没能接上','<p>'+message+'</p>'+(retry?btn('retry-load','重试载入','gold'):'')+
     (shot?btn('export-live','导出原进度'):'')+btn('slots','查看存档')+btn('close',shot?'回到游戏':'返回标题','quiet'));
 }
 const broken=()=>abort(loading?'无法还原这段经历。原进度没有被替换，请检查文件或从备份恢复。':'牌桌中断，请从交接簿继续。你可以先导出最近一次行动前的进度。');
 const unavailable=()=>loading?abort('游戏组件没能载入。进度没有改动，请检查连接后再试。',true):broken();
 const mismatch=()=>abort('游戏组件版本不同，已暂停。请刷新页面后再打开进度。');
 if(edition&&new URL(import.meta.url).searchParams.get('v')!==edition)return mismatch();
 try{w=new Worker('./engine.js'+new URL(import.meta.url).search,{type:'module'})}catch{return unavailable()}
 const worker=w;
 cancelLoad=()=>abort();
 let pending:string|undefined;
 let autoTurn=false;
 worker.onerror=unavailable;
 worker.onmessageerror=broken;
 const step=(key:string)=>{
  if(!shot||busy||anim||!accepts(shot.page,key))return;
  if(stale||readSlot(slot).raw!==raw)return conflict();
  busy=true;writing=true;pending=key;autoTurn=automatic;
  worker.postMessage({key,count:run.keys.length});
 };
 worker.onmessage=async ({data}:{data:{version?:string;shot?:Shot;count:number;progress?:number;pages:MemoryPage[];marks:Bookmark[];rollbackFailed?:boolean}})=>{
  if(ended||(!loading&&running!==worker))return;
  if(data.version!==edition)return mismatch();
  if(data.progress!==undefined){
   if(loading)byId('reading').textContent='还原进度　'+data.progress+' / '+run.keys.length;
   return;
  }
  if(!data.shot||data.count!==run.keys.length+Number(pending!==undefined))return broken();
  if(loading){
   cancelLoad=null;
   writing=true;
   byId('reading').textContent='正在保存…';
   const cancel=app.querySelector<HTMLButtonElement>('button[data-ui="cancel-load"]');
   if(cancel)cancel.hidden=true;
  }
  const key=pending;pending=undefined;
  if(key!==undefined)run.keys.push(key);
  const {page,book}=data.shot;
  run.label=dayLabel(chapterDay(book))+' · '+(page.kind==='table'?page.title+' 第 '+page.view.handNumber+' 手':page.end??book.where);
  if(loading&&rollback)keepBackup=data.rollbackFailed===true;
  const stored=await commitSlot(id,loading?expected:raw,run,replace,keepBackup);
  if(ended||(!loading&&running!==worker))return;
  if(loading) {
   if(!stored.ok&&stored.error==='conflict')return abort('存档已在另一页更新。这里没有覆盖它，请重新选择进度。');
   if(!stored.ok&&shot&&(volatile||stale))return abort('新进度没能保存。上一个存档还留在这里，请先导出。');
   running?.terminate();running=worker;move=step;slot=id;raw=expected;
   volatile=false;stale=false;loading=false;
  }
  shot=data.shot;pages=data.pages;marks=data.marks;save=run;busy=false;writing=false;retrySave=null;
  if(autoTurn)changedAt=performance.now();
  if(stored.ok){
   raw=stored.raw;volatile=false;replace=false;
   if(keepBackup){toast('旧进度无法还原，已保留原备份。');keepBackup=false}
   else if(stored.lastError)toast('已保存在 '+id+'，下次请从选存档进入。');
  }else if(stored.error==='conflict'){
   stale=true;draw();return conflict();
  }else{
   if(!volatile)toast((stored.error==='quota'?'本机空间不足。':'无法自动存档。')+'离开前请从菜单导出进度。');
   volatile=true;
   // Retry a confirmed snapshot only. Never resubmit the action (e.g. a
   // payment), and retain the original CAS token across the background trip.
   retrySave=async()=>{
    // Frames are visual only. The Worker has already confirmed this action.
    if(!volatile||stale||busy||ended||running!==worker||save!==run)return;
    busy=true;writing=true;
    const result=await commitSlot(id,raw,run,replace,keepBackup);
    if(running!==worker||ended)return;
    busy=false;writing=false;
    if(result.ok){
     raw=result.raw;volatile=false;replace=false;retrySave=null;
     const status=app.querySelector<HTMLElement>('.where b');
     if(status)status.textContent=status.textContent?.replace(' · 未保存','')??'';
     if(dialog.open&&dialog.querySelector?.('[data-ui="retry-save"]'))settings();
     toast('进度已补存至 '+id+'。'+(keepBackup?'旧进度无法还原，已保留原备份。':''));keepBackup=false;
    }else if(result.error==='conflict')conflict();
    else toast('仍未保存，请先从存档菜单导出。');
   };
  }
  if(key===undefined)draw();
  else{
   if(page.kind==='table'&&(!page.frames.length||key==='next')){
    if(/(peek|read|swap):/.test(key))sound('ability');
    else if(!key.startsWith('talk:'))sound('deal-1');
   }
   playback();
  }
 };
 worker.postMessage({version:edition,save:run,progress:true,...(rollback?{rollback}:{})});
}
function suspend(){
 offscreen=true;
 pauseReading();
 clearTimeout(frameTimer);
 if(music.paused===false){resumeJazz=true;music.pause()}
}
function resumeWrite(){
 if(document.visibilityState!=='visible')return suspend();
 if(offscreen){
  offscreen=false;
  if(anim&&!pausedFrames)showFrame(anim);
  if(resumeJazz){
   resumeJazz=false;
   void music.play().catch(()=>{if(dialog.open&&dialog.querySelector?.('[data-ui="music"]'))settings()});
  }
 }
 void retrySave?.();
}
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',resumeWrite);
document.addEventListener('visibilitychange',resumeWrite);
window.addEventListener('beforeunload',e=>{
 if(volatile||stale||writing){e.preventDefault();e.returnValue=true}
});
function settings(){
 const speeds=[1,2,4,0].map(n=>btn('speed:'+n,n?n+'×':'即时',n===speed?'gold':'')).join('');
 const fonts=sizes.map((name,i)=>btn('type:'+i,name,i===typeSize?'gold':'')).join('');
 sheet('菜单',`<div class="preferences">
 <div class="sub">对话字号</div><div class="row">${fonts}</div>
 <div class="sub">打牌速度</div><div class="row">${speeds}</div></div>
 <div class="row">${btn('sound','音效 · '+(sounds?'开':'关'))}${btn('music','爵士乐 · '+(music.paused?'播放':'暂停'))}</div>
 ${shot?btn('notes','手记与人物')+btn('journal','选择与牌局回看')+btn('history','回看对话'):''}
 ${volatile&&!stale?btn('retry-save','重试保存','gold'):''}
 ${btn('guide','怎么玩')+btn('slots','存档 '+slot+' · 切换与导入导出')}
 ${shot?btn('home','回到标题','quiet'):''}
 <p class="credit">仅虚拟筹码　·　${volatile||stale?'进度未保存':'浏览器自动存档'}<br><a href="../audio/MUSIC-CREDITS.txt" target="_blank" rel="noopener">Cool Vibes · Kevin MacLeod</a> (incompetech.com) · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · <a href="../audio/CREDITS.txt" target="_blank" rel="noopener">音效 Kenney</a></p>`);
}
function notes(final=false){
 if(!shot)return;
 const b=shot.book;
 sheet(final?'这一周的收据':'随身手记',pocket(b,final)+
  '<div class="row">'+btn('journal','重选与复盘')+btn('history','回看对话')+'</div>'+
  (b.known.length?'<h3>认识的人　·　往事和打法</h3><div class="friends">'+people(b,face)+'</div>':'')+
  (final?btn('slots','从另一个存档开始','gold')+btn('home','回到标题'):'')+
  (b.notes.length?'<h3>记下来的事</h3>':'')+
  b.notes.slice().reverse().map(n=>'<p class="note">'+esc(n)+'</p>').join(''));
}
function person(w:Who){
 if(!shot||!cast[w])return;
 const [name,about,style]=cast[w];
 const b=shot.book,memories=memoriesOf(w,pages);
 const moments=keepsakes(w,pages,save?.keys??[]).map(({index,day,line})=>
  '<button class="memory-row off-table" data-ui="moment:'+index+':'+w+'"><small>'+
    weekLabel(day)+'　›</small><span>'+esc(line)+'</span></button>').join('');
 const place={kai:'breakfast',shen:'tailor',lin:'side-room',mo:'room',zhu:'backstage',su:'bridge'}[w];
 const notes=memories.map(m=>{
  const i=pages.findIndex(p=>p.type==='hand'&&p.at===m.at);
  if(i<0)return '';
  return '<button class="memory-row" data-ui="memory:'+i+':'+w+'">'+
   '<small>'+dayLabel(m.day)+'　'+esc(m.title)+'　›</small>'+
   '<span>'+esc(m.line)+'</span>'+(m.quote?'<span class="said">“'+esc(m.quote)+'”</span>':'')+'</button>';
 }).join('');
 const seen=b.watched[w]??0;
 sheet(name,`<div class="filepic bg-${place}">${face(w)}${together(w,pages)}</div><p>${about}</p>
 <p class="scout"><b>打法</b>　${style}</p>
 ${b.powers&&seen?'<p class="soft">对你起了疑心　'+seen+' / 3'+(seen>=3?'　·　在场时无法用暗手':'')+'</p>':''}
 ${moments?'<h3>牌桌外　·　当时的选择</h3>'+moments:''}
 ${notes?'<h3>同桌时　·　点一条回到当时</h3>'+notes:''}
 ${btn('notes','查看手记')}`);
}
function guide(){
 sheet('桌边速记',`<p>目标是拿走底池。你有两张底牌，桌上先后发三张、一张、一张公共牌。用其中任意五张比大小。别人都弃了，你也能直接赢。</p>
 <h3>轮到你</h3><p>过牌不花钱。跟注补齐差额，加注填这一轮你要投入的总额。弃牌放弃这一手。全下只争取你能跟上的部分。</p>
 <div class="row">${btn('ranks','图解牌型')}${btn('quiz:0','猜三手输赢')}</div>
 <p class="soft">同牌型继续比点数。对子一样大时，依次比剩下的单牌，叫踢脚牌。五张一样大才平分。</p>
 <h3>桌边搭话</h3><p>一手能问一句，不占行动。有些话等到转牌或河牌再问，「搭话」旁会亮起一颗绿菱形。对方还在这手里才有机会。散桌后，去手记里点对方的头像就能回看。</p>
 <h3>D、盲注与顺序</h3><p>D 是按钮，每手轮转。单挑时按钮先下小盲，翻牌前先说话，翻牌后对面先说话。三人桌从按钮左手起依次下小盲、大盲。翻牌前从大盲左边起，翻牌后从按钮左边起，跳过不能行动的人。</p>
 <h3>玻璃袖扣</h3><p>第一天可以决定要不要戴。偷看一张、粗略读牌、换掉一张自己的牌，每桌各一次，每次行动只能用一种。暗手后仍要正常行动。旁人能看见小动作。对你起疑满三格的人还在桌上，你就不能再用暗手。弃牌仍算在桌。每张响纸能掩护一次。</p>
 <p>手头与练习分分开。南桥入座扣带入，离桌收回余筹。全程虚拟，没有充值或提现。输完仍可继续。</p>${btn('close','知道了','gold')}`);
}

function swapCard(t:Table,key:string){
 const index=key.endsWith('0')?0:1;
 return (index?'右':'左')+'手牌 '+cardFaces([t.view.holeCards[index]!]);
}
function ability(t:Table,hide=false){
 if(!shot||!t.abilities)return;
 const b=shot.book;
 const target=t.people.find((_,i)=>t.view.seats[i+1]!.status!=='eliminated');
 const items=t.choices.filter(([k])=>hide?k.startsWith('hide:'):/^(peek|read|swap):/.test(k));
 const hint=trickHint(t,b);
 const charges=t.abilities.charges;
 const stock='<div class="cuff-stock">'+(['peek','read','swap'] as const).map((k,i)=>
  '<span'+(charges[k]?'':' class="depleted"')+'>'+['偷看','读牌','换牌'][i]+'　'+(charges[k]?'× 1':'已用')+'</span>').join('')+'</div>';
 const desc={peek:'随机看一张底牌，记到这手结束。',read:'按当前人数，估对方打随机牌有多强。没拿你的牌来比，发新牌也不重算。',swap:'换成下一张未发的牌，不能撤销。'+(target&&!hide?'会被'+names(target)+'看见。':'')};
 const lastPaper=b.gifts===1&&b.promisedShow&&b.night<=6&&!b.epilogue;
 const sections=Object.entries(desc).map(([op,hint])=>{
  const avail=items.filter(([k])=>k.replace('hide:','').startsWith(op+':'));
  if(!avail.length)return '';
  return '<p>'+hint+'</p><div class="row">'+avail.map(([id,title])=>{
   const label=op==='swap'?'换'+swapCard(t,id):esc(title);
   const risk=riskNotice(t,b,id);
   return '<button data-do="'+esc(id)+'" class="magic rec-stub">'+label+'<small>'+
    esc(hide||op==='swap'?risk:risk.replace(/^\S+ /,'疑心 '))+'</small>'+
    (nextMeeting(t,b,id)?'<small>下回可能得摘袖扣</small>':'')+'</button>';
  }).join('')+'</div>';
 }).join('');
 sheet('玻璃袖扣',stock+(sections?`<p class="soft">${hint.description}箭头表示疑心变化。满三格会封住暗手，直到对方离桌。</p>
 ${b.gifts?btn(hide?'ability':'cover',hide?'✓ 用一张响纸掩护 · 本次不加疑心':'响纸 × '+b.gifts+'　·　开启掩护',hide?'gold':''):''}
 ${lastPaper?'<p class="paper-warn">最后一张。现在用了，周六上台就没法替祝铃打掩护了。</p>':''}
 ${sections}`:'<p>'+esc(hint.description)+'</p>')+btn('close','回牌桌','quiet'));
}
function review(t:Table){
 const result=t.result;
 sheet('第 '+t.view.handNumber+' 手　·　'+roads[t.view.street],
   (result?showPots(result,t.people):atThisPoint(t))+
   logRows(t.view.log,'行动记录',!result)+logRows(t.log,'桌边对话与动作')+btn('close','回牌桌','gold'));
}
function countChips(t:Table,selected?:number){
 const q=counting(t);
 if(!q||selected!==undefined&&!q.options.includes(selected))return;
 const seat=t.view.seats[0]!;
 const answer=selected!==undefined;
 const board='<div class="count-board">'+
  [['手里还剩',seat.stack],['本轮已投',seat.committedStreet],['桌上叫到',t.current]]
   .map(([label,amount])=>'<div>'+label+'<b>'+amount+'</b></div>').join('')+'</div>';
 const feedback=selected===q.answer?'算对了。':'你选了 '+selected+'，这里是 '+q.answer+'。';
 const buttons=q.options.map(n=>'<button data-ui="count:'+n+'"'+
  (answer?' disabled class="'+(n===q.answer?'correct':n===selected?'missed':'')+'"':'')+'>'+n+' 分</button>').join('');
 sheet('莫叔 · '+esc(q.title),board+'<p class="count-question">'+esc(q.prompt)+'</p>'+
  '<div class="row count-options">'+buttons+'</div>'+
  (answer?'<p role="status" class="count-feedback"><b>'+feedback+'</b><br>'+esc(q.explanation)+'</p>':
   '<p class="soft">借这手牌算一算。选数字不会下注。</p>')+
  btn('close','回牌桌',answer?'gold':'quiet'));
}
function raise(t:Table){
 if(!t.legal?.raiseTo)return;
 const {min,max}=t.legal.raiseTo,base=t.current;
 const sizes=betSizes(t).map(p=>'<button data-ui="size:'+p.to+'">'+p.name+'<b>'+p.to+'</b></button>').join('');
 sheet(base?'加注到':'下注到',`<label>这一轮的总投入　${min} – ${max}<input id="amount" type="number" min="${min}" max="${max}" step="1" inputmode="numeric" value="${min}"></label>
 <input id="range" type="range" aria-label="选择金额" min="${min}" max="${max}" value="${min}">
 <div class="row sizes">${sizes}</div>
 <p class="soft">${t.legal.call?'先补 '+t.legal.call.pay+' 到 '+base+'，再按补齐后的底池 '+(t.view.potTotal+t.legal.call.pay)+' 计算加多少。':'半池和满池按当前底池 '+t.view.potTotal+' 计算。'}</p>
 <p id="price" role="status"></p><button class="gold" id="commit" data-do="">确认</button>`);
 setPrice(t,min);
}
function setPrice(t:Table,value:number){
 const field=byId('amount') as HTMLInputElement,ok=Number.isSafeInteger(value)&&value>=+field.min&&value<=+field.max;
 const button=byId('commit') as HTMLButtonElement;
 button.disabled=!ok;
 dialog.querySelectorAll<HTMLButtonElement>('.sizes button').forEach(el=>el.setAttribute('aria-pressed',String(ok&&el.dataset.ui==='size:'+value)));
 if(!ok){byId('price').textContent='金额超出范围';return}
 (byId('range') as HTMLInputElement).value=String(value);
 if(field.valueAsNumber!==value)field.value=String(value);
 const h=t.view.seats[0]!,pay=value-h.committedStreet;
 byId('price').textContent=raisePrice(t,value);
 button.dataset.do='raise:'+value;button.textContent=pay===h.stack?'全下到 '+value+' ›':'确认'+(t.current?'加注到 ':'下注到 ')+value;
}
function confirmAction(key:string){
 if(!shot||!accepts(shot.page,key))return;
 pauseReading();
 const p=shot.page;
 if(p.kind==='table'){
  if(key==='next'&&p.coverDeadline&&p.roomGoal&&lastCall(p.roomGoal.completed)){
   sheet('祝铃等你回话','<p>已经 18:42。现在走，还能打给祝铃，让她先找师傅试音。再打一手，就得你自己赶去后台了。</p>'+
    '<p class="soft">'+(p.roomGoal.won?'现在收手能拿到包间，继续打可能会失去免租。':'现在离桌，沈霁就得另找地方。')+'</p>'+
    btn('ok:leave','现在离桌，到后门再选','gold')+btn('ok:next','再打两分钟')+btn('close','回牌桌','quiet'));
   return;
  }
  if(key==='leave'&&p.roomGoal&&!p.roomGoal.won&&p.choices.some(([k])=>k==='next')){
   sheet('还没拿到免租','<p>现在离桌，沈霁就得另找地方。留在桌上还有 '+(p.limit-p.roomGoal.completed)+' 手可以打。</p>'+
   (p.coverDeadline&&canCallAhead(p.roomGoal.completed)?'<p>现在走，想帮沈霁搬桌子的话，还来得及先替祝铃安排好试音。</p>':'')+
   btn('close','回牌桌','gold')+btn('room','看看免租条件')+btn('ok:leave','现在离桌'));
   return;
  }
  const all=key==='allIn'||(key.startsWith('raise:')&&Number(key.slice(6))===p.legal?.allIn?.to)||key==='call'&&p.legal?.call?.isAllIn;
  const warning=nextMeeting(p,shot.book,key)?'这次让人起疑，下回同桌可能会被要求摘掉袖扣。':'';
  if(warning&&!key.includes('swap:')){
   const command=p.choices.find(([k])=>k===key)![1];
   sheet(command+'？','<p>'+esc(riskNotice(p,shot.book,key))+'。'+warning+'</p>'+
    btn('ability','再想想')+btn('ok:'+key,'确定使用','gold'));
   return;
  }
  if(all||key.includes('swap:')){
   const swap=!all;
   sheet(swap?'更换底牌？':'确认全下？','<p class="confirm-stakes rec-stub">'+(swap?'将替换'+swapCard(p,key)+'。'+(key.startsWith('hide:')?'消耗一张响纸，不起疑。':riskNotice(p,shot.book,key)+'。'+warning):allInText(p,key))+'</p>'+btn('ok:'+key,swap?'确定换牌':'确定全下','gold')+btn('close','再想想'));return;
  }
 }
 dialog.close();move(key);
}
function ui(id:string){
 const [what,arg='']=id.split(':');
 if(what==='auto'&&automatic)return pauseReading();
 if(what==='skip'&&anim){stopFrames();draw();return}
 if(what==='pause'&&anim){pausedFrames=!pausedFrames;showFrame(anim);return}
 if(what==='back-frame'&&pausedFrames&&anim>1){showFrame(anim-1);return}
 if(what==='next-frame'&&pausedFrames&&anim){showFrame(anim+1);return}
 if(what==='close'){dialog.close();return}
 if(what==='cancel-load'){cancelLoad?.();return}
 if(anim||busy)return;
 if(what&&archive.handle(what,arg))return;
 const t=shot?.page.kind==='table'?shot.page:null;
 switch(what){
 case 'retry-load':retryLoad?.();break;
 case 'retry-save':void retrySave?.();break;
 case 'new':enter(slot,null,homeRaw);break;
 case 'resume':{
  const r=readSlot(slot);
  if(r.save&&r.raw===homeRaw)enter(slot,r.save,r.raw);else archive.list();
  break;
 }
 case 'settings':settings();break;
 case 'guide':guide();break;
 case 'ranks':sheet('牌型大小',ranks());break;
 case 'quiz':case 'mo':case 'mine':case 'split':sheet('莫叔出题',question(+arg,what==='quiz'?undefined:what));break;
 case 'lesson':
  if(t)sheet('看牌型',lessonDetail(t)+(counting(t)?btn('count','莫叔出题 · 算算这轮筹码'):'')+
   '<div class="row">'+btn('ranks','查牌型大小')+btn('guide','桌边速记')+'</div>'+btn('close','回牌桌','gold'));
  break;
 case 'count':if(t)countChips(t,arg===''?undefined:Number(arg));break;
 case 'home':
  if(volatile||stale)sheet('本页进度还没保存','<p>离开后会丢失当前进度。</p>'+btn('export-live','先导出','gold')+btn('exit','放弃本页进度'));
  else home();
  break;
 case 'exit':home();break;
 case 'person':person(arg as Who);break;
 case 'moment':{
  const who=id.split(':')[2] as Who;
  if(shot&&save&&cast[who]&&keepsakes(who,pages,save.keys).some(m=>m.index===Number(arg)))
   archive.detail(Number(arg),who);
  break;
 }
 case 'memory':{
  const who=id.split(':')[2] as Who;
  const entry=pages[Number(arg)];
  if(entry?.type==='hand'&&entry.people.includes(who))archive.detail(Number(arg),who);
  break;
 }
 case 'notes':notes();break;
 case 'wallet':if(shot)sheet('零钱簿',ledger(shot.book,arg==='final'));break;
 case 'finish':notes(true);break;
 case 'history':historySheet(arg?Number(arg):undefined);break;
 case 'auto':automatic=true;scheduleReading();break;
 case 'type':if(sizes[+arg]){typeSize=+arg;applyType();write('type',sizes[typeSize]!);settings()}break;
 case 'speed':speed=Number(arg);write('speed',arg);settings();break;
 case 'sound':sounds=!sounds;write('sound',sounds?'on':'off');sound('check');settings();break;
 case 'music':
  if(music.paused){
   if(!music.src)music.src='../audio/cool-vibes-v1.mp3';
   void music.play().then(()=>{if(dialog.open&&dialog.querySelector('[data-ui="music"]'))settings()}).catch(()=>toast('暂时无法播放音乐'));
  }else{music.pause();settings()}
  break;
 case 'ok':dialog.close();move(id.slice(3));break;
 case 'room':if(t?.roomGoal)roomRules(t);break;
 case 'review':if(t)review(t);break;
 case 'chat':if(t){
  const questions=t.choices.filter(([k])=>k.startsWith('talk:'));
  const buttons=questions.map(([k,l])=>act(k,names(k.split(':')[1] as Who)+'　·　'+l,k.endsWith(':late')?'pick new-topic':'')).join('');
  sheet('搭句话',buttons+'<p>每手一次，不占打牌动作。</p>');
 }break;
 case 'ability':case 'cover':if(t)ability(t,what==='cover');break;
 case 'raise':if(t)raise(t);break;
 case 'size':if(t)setPrice(t,+arg);break;
 }
}
// A story page can finish saving between the two taps of a double tap.
// Keep rapid reading possible, but don't let the next button inherit a bet.
let previousTap:{x:number;y:number;at:number;plain:boolean}|null=null;
function repeatedTap(e:MouseEvent,button?:HTMLButtonElement){
 const key=button?.dataset.do;
 if(e.detail<=0||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)){
  previousTap=null;
  return false;
 }
 const previous=previousTap;
 const now=performance.now();
 const x=e.clientX,y=e.clientY;
 const ui=button?.dataset.ui??'';
 const plain=key==='go'&&!!shot&&readingTime(shot.page)>0;
 const consequential=key!==undefined||ui.startsWith('ok:')||ui==='proceed'||ui==='exit';
 // Opening a slot or dismissing a sheet can put an irreversible action
 // where any other control was. Track even a blocked tap in the burst.
 const blocked=consequential&&(now-changedAt<450||!!previous&&!(plain&&previous.plain)
   &&now-previous.at<330&&Math.hypot(previous.x-x,previous.y-y)<=34);
 previousTap={x,y,at:now,plain:plain&&!blocked};
 return blocked;
}
document.addEventListener('click',e=>{
 const target=e.target as HTMLElement;
 if(target===dialog){
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){
   repeatedTap(e);
   dialog.close();
  }
  return;
 }
 const button=target.closest('button');
 if(!button||button.disabled||repeatedTap(e,button))return;
 if(button.dataset.ui)ui(button.dataset.ui);
 else if(button.dataset.do)confirmAction(button.dataset.do);
});
dialog.addEventListener('input',e=>{
 const field=e.target as HTMLInputElement;
 if(shot?.page.kind==='table'&&['amount','range'].includes(field.id))setPrice(shot.page,field.valueAsNumber);
});
document.addEventListener('keydown',e=>{
 if(e.repeat||dialog.open||e.altKey||e.metaKey||busy||anim)return;
 if(e.key==='Escape'){e.preventDefault();settings()}
 if(e.key===' '&&shot?.page.kind==='scene'&&!shot.page.end&&shot.page.choices.length===1&&!(e.target instanceof HTMLButtonElement)){
  const article=app.querySelector<HTMLElement>('.caption.scroll-more');
  e.preventDefault();
  if(article)article.scrollBy({top:article.clientHeight*.75});
  else confirmAction(shot.page.choices[0]![0]);
 }
});
let homeRaw:string|null=null;
home();
