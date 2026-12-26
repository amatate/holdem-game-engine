import { accepts, cast, names, roads, categories, sign, nameOf, type Shot, type Table, type Who, type Face } from './model.js';
import { felt } from './felt.js';
import type { Save } from './session.js';

const app=document.querySelector<HTMLElement>('#app')!,dialog=document.querySelector<HTMLDialogElement>('#panel')!;
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(id:string,text:string,cls='')=>`<button data-ui="${id}" class="${cls}">${esc(text)}</button>`;
const act=(key:string,text:string,cls='')=>`<button data-do="${esc(key)}" class="${cls}">${esc(text)}</button>`;
const byId=(id:string)=>document.getElementById(id)!;
let noticeTimer=0;
function toast(text:string){
 byId('toast').textContent=text;clearTimeout(noticeTimer);
 noticeTimer=window.setTimeout(()=>byId('toast').textContent='',2600);
}
function sheet(title:string,html:string){
 dialog.innerHTML=`<div class="sheethead"><h2 id="panel-title">${esc(title)}</h2>${btn('close','关闭','quiet')}</div><div class="sheetbody">${html}</div>`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
const storage='nt:white-shirt:1:';
function read(id:string){try{return localStorage.getItem(storage+id)}catch{return null}}
function write(id:string,data:string){try{localStorage.setItem(storage+id,data);return true}catch{return false}}
const parse=(raw:string|null)=>{try{return JSON.parse(raw??'null') as Save|null}catch{return null}};
const coords=['A','B','C'];
const label=(slot:string)=>{const item=parse(read(slot));return typeof item?.label==='string'?item.label:read(slot)?'无法读取，已保留':'空白'};
let slot=coords.includes(read('last')??'')?read('last')!:'A',raw:string|null=null;
let running:Worker|null=null,shot:Shot|null=null,save:Save|null=null;
let busy=false,anim=0,frameTimer=0,volatile=false,stale=false;
let speed=Number(read('speed')??(matchMedia('(prefers-reduced-motion: reduce)').matches?0:1));
if(![0,1,2,4].includes(speed))speed=1;
let sounds=read('sound')!=='off';
const music=new Audio();music.loop=true;music.preload='none';music.volume=.18;
function sound(id:string){
 if(!sounds)return;
 const s=new Audio('../audio/'+id+'-v1.wav');s.volume=.32;void s.play().catch(()=>{});
}
function face(f:Face,style=''){
 return f?`<div class="actor ${style} ${['lin','mo','kai','su'].includes(f)?'atlas ':''}hero-${f}"><img src="./art/${f}.webp" alt="${nameOf(f)}" draggable="false"></div>`:'';
}
function stopFrames(){clearTimeout(frameTimer);anim=0}
function home(){
 stopFrames();running?.terminate();running=null;busy=false;stale=false;shot=null;dialog.close();
 homeRaw=read(slot);const filled=!!homeRaw;
 app.innerHTML=`<section class="cover">
 <div class="homebar"><span>♠　夜 桌　<span> /　NIGHT TABLE</span></span>${btn('settings','设置　☰','quiet')}</div>
 ${face('shen','poster')}
 <div class="wordmark"><small>第一章　<span>◆</span>　小满酒店</small><h1>白衬<span>衫</span></h1><div class="thread"></div>
 <p>他只求你坐一手。</p></div>
 <div class="homefoot"><div class="savehint">${filled?slot+'　·　'+esc(label(slot)):'七日剧情　/　单机德州　/　自动存档'}</div>
 ${btn(filled?'resume':'new',filled?'接着玩　→':'接起电话　→','gold enter')}
 <nav>${btn('slots','选存档','quiet')}${btn('guide','玩法','quiet')}<a href="../?lang=zh">经典桌 ↗</a></nav></div></section>`;
}
function draw(frame?:Table['frames'][number]){
 if(!shot)return;
 const {page:p,book:b}=shot;
 const hud=`<header class="top"><button data-ui="notes" class="quiet where"><b>第 ${b.night} 天　·　手头 ${b.cash}</b><span>${esc(p.kind==='table'?p.title:b.where)}</span></button>
 <nav>${btn('notes','手记','quiet')}${btn('settings','菜单','quiet')}</nav></header>`;
 if(p.kind==='table'){app.innerHTML=hud+felt(p,b,frame);return}
 const end=p.end,who=p.face.split('-')[0]!;
 const copy=esc(p.text).split('\n\n').map(line=>'<p>'+line+'</p>').join('');
 const options=end?btn('finish','回看这一周　→','gold')+btn('slots','另开一段故事'):
 p.choices.map(([k,v])=>act(k,(p.choices.length===1?v+'　›':v),p.choices.length===1?'gold solo':'pick')).join('');
 app.innerHTML=hud+`<section class="novel bg-${b.place} ${end?'is-end':''}">
 <div class="view">${face(p.face)}<div class="goal"><span>♦</span> ${esc(b.goal)}</div></div>
 <article class="caption"><div class="speech">
 ${end?'<small>第一章　·　完</small><h1>'+esc(end)+'</h1>':p.speaker?who?btn('person:'+who,p.speaker+'　›','speaker'):'<b class="speaker">'+esc(p.speaker)+'</b>':''}
 <div class="noveltext" aria-live="polite">${copy}</div>
 </div><div class="picks">${options}</div></article></section>`;
}
function playback(){
 if(!shot||shot.page.kind!=='table'||!speed){draw();return}
 const p=shot.page;
 function tick(){
  const f=p.frames[anim++];
  if(!f){anim=0;draw();return}
  draw(f);
  sound(({check:'check',fold:'fold',holeCardsRevealed:'reveal',communityCardsDealt:'deal-2',potAwarded:'payout'} as Record<string,string>)[f.effect]??'chips');
  frameTimer=window.setTimeout(tick,(f.effect==='communityCardsDealt'?750:570)/speed);
 }
 tick();
}
function stopWithError(){
 busy=false;running?.terminate();running=null;
 app.innerHTML='<div class="loading">读取中断<br>'+btn('reload','返回标题')+'</div>';
 sheet('暂时没能接上','<p>原存档还在。请刷新后重试，或从另一个空位开始。</p>'+btn('reload','重新载入')+btn('slots','其他存档'));
}
function persist(){
 if(!shot||!save)return;
 if(read(slot)!==raw){stale=true;return}
 const {page,book}=shot;
 save.label='第 '+book.night+' 天 · '+(page.kind==='table'?page.title+' 第 '+page.view.handNumber+' 手':page.end??book.where);
 const blob=JSON.stringify(save);
 if(!write(slot,blob)){volatile=true;toast('此浏览器无法存档，离开会丢失进度');return}
 raw=blob;volatile=false;write('last',slot);
}
function enter(id:string,fresh:boolean,expect=read(id)){
 if(!coords.includes(id)||expect!==read(id)){slots();return}
 dialog.close();stopFrames();running?.terminate();
 slot=id;raw=read(slot);volatile=false;stale=false;
 save=fresh?{schema:'white-shirt/1',seed:crypto.randomUUID(),label:'小满酒店',keys:[]}:parse(raw);
 shot=null;busy=true;
 app.innerHTML='<div class="loading">♠　'+(fresh?'小满酒店 · 07:03':'正在翻开交接簿…')+'</div>';
 if(!save)return stopWithError();
 const w=running=new Worker('./engine.js'+new URL(import.meta.url).search,{type:'module'});
 let pending:string|undefined;
 w.onerror=()=>{if(running===w)stopWithError()};
 w.onmessage=({data}:{data:{shot?:Shot;count:number}})=>{
  if(running!==w||!save)return;
  if(!data.shot||data.count!==save.keys.length+Number(pending!==undefined))return stopWithError();
  const key=pending;pending=undefined;
  if(key!==undefined)save.keys.push(key);
  shot=data.shot;busy=false;persist();
  if(stale)return conflict();
  if(key===undefined)draw();
  else{
   if(shot.page.kind==='table'&&(!shot.page.frames.length||key==='next')){
    if(/(peek|read|swap):/.test(key))sound('ability');
    else if(!key.startsWith('talk:'))sound('deal-1');
   }
   playback();
  }
 };
 w.postMessage({save});
 move=(key:string)=>{
  if(!shot||!save||busy||anim||stale||!accepts(shot.page,key))return;
  if(read(slot)!==raw)return conflict();
  busy=true;pending=key;
  w.postMessage({key,count:save.keys.length});
 };
}
let move:(key:string)=>void=()=>{};
function conflict(){stale=true;sheet('存档已在另一页变化','<p>这里已暂停，防止覆盖另一页的进度。</p>'+btn('reload','读取最新进度','gold'))}
let observed:string|null=null;
function slots(){
 sheet('三个独立存档','<p>每次选择、打牌后自动保存。只留在本机当前浏览器。</p>'+coords.map(id=>btn('slot:'+id,id+'　'+label(id),id===slot?'gold':'')).join(''));
}
function settings(){
 const speeds=[1,2,4,0].map(n=>btn('speed:'+n,n?n+'×':'即时',n===speed?'gold':'')).join('');
 sheet('菜单',`<div class="sub">打牌速度</div><div class="row">${speeds}</div>
 <div class="row">${btn('sound','音效 · '+(sounds?'开':'关'))}${btn('music','爵士乐 · '+(music.paused?'播放':'暂停'))}</div>
 ${shot?btn('notes','手记与人物')+btn('history','回看对话'):''}
 ${btn('guide','怎么玩')+btn('slots','切换存档 · '+slot)}
 ${shot?btn('home','回到标题','quiet'):''}
 <p class="credit">仅虚拟筹码　·　${volatile?'进度未保存':'浏览器自动存档'}<br><a href="../audio/MUSIC-CREDITS.txt" target="_blank" rel="noopener">Cool Vibes · Kevin MacLeod</a> (incompetech.com) · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · <a href="../audio/CREDITS.txt" target="_blank" rel="noopener">音效 Kenney</a></p>`);
}
function notes(final=false){
 if(!shot)return;
 const b=shot.book;
 sheet(final?'这一周的收据':'随身手记',`<p>第 ${b.night} 天　·　${esc(b.goal)}</p><div class="receipt">手头　${b.cash}　/　待收　${b.debt}<br>响纸　${b.gifts}　/　暗手　${b.used} 次</div>
 <div class="sub">认识的人　·　点名字看打法</div>
 <div class="friends">${b.known.map(w=>btn('person:'+w,names(w)+(b.watched[w]?' · '+b.watched[w]+'/3':''))).join('')||'还没遇见'}</div>
 ${b.notes.slice().reverse().map(n=>'<p class="note">'+esc(n)+'</p>').join('')}
 ${btn('history','回看对话')+(final?btn('slots','从另一个存档开始','gold')+btn('home','回到标题'):'')}`);
}
function person(w:Who){
 if(!shot||!cast[w])return;
 const [name,about,style]=cast[w];
 sheet(name,`<div class="filepic">${face(w)}</div><p>${about}</p><h3>牌桌上</h3><p>${style}</p>
 ${shot.book.powers?'<p>对你的疑心　'+(shot.book.watched[w]??0)+' / 3</p>':''}${btn('notes','查看手记')}`);
}
function guide(){
 sheet('桌边速记',`<p>目标是拿走底池。你有两张底牌，桌上先后发三张、一张、一张公共牌。用其中任意五张比大小。别人都弃了，你也能直接赢。</p>
 <h3>轮到你</h3><p>过牌不花钱。跟注补齐差额，加注填这一轮你要投入的总额。弃牌放弃这一手。全下只争取你能跟上的部分。</p>
 <h3>从大到小</h3><p>同花顺 › 四条 › 葫芦 › 同花 › 顺子 › 三条 › 两对 › 一对 › 高牌。相同牌型继续比较点数与踢脚牌，最佳五张同等大才平分。</p>
 <h3>玻璃袖扣</h3><p>第一天可以决定要不要戴。偷看一张、粗略读牌、换掉一张自己的牌，每桌各一次，每次行动只能用一种。暗手后仍要正常行动。旁人会看见小动作，疑心到三格会封住这桌的暗手。响纸可掩护一次。</p>
 <p>手头与练习分分开。南桥入座扣带入，离桌收回余筹。全程虚拟，没有充值或提现。输完仍可继续。</p>${btn('close','知道了','gold')}`);
}

function ability(t:Table,hide=false){
 if(!shot||!t.abilities)return;
 const b=shot.book;
 const target=t.people.find((_,i)=>t.view.seats[i+1]!.status!=='eliminated');
 const items=t.choices.filter(([k])=>hide?k.startsWith('hide:'):/^(peek|read|swap):/.test(k));
 const desc={peek:'随机看一张底牌，这一手保留。',read:'估计此刻牌力。发出新牌后不会更新。',swap:'用下一张未发的牌替换，不能撤销。'};
 const sections=Object.entries(desc).map(([op,hint])=>{
  const avail=items.filter(([k])=>k.replace('hide:','').startsWith(op+':'));
  if(!avail.length)return '';
  return '<p>'+hint+'</p><div class="row">'+avail.map(([id,title])=>{
   const w=op==='swap'?target:t.people[Number(id.split(':').at(-1))-1];
   return act(id,title+(hide?'　掩护':(op==='swap'&&w?'　'+names(w):'')+' +'+(op==='swap'?2:1)),'magic');
  }).join('')+'</div>';
 }).join('');
 const limits=t.abilities.usedThisDecision?'这次行动已用过暗手。轮到你时再试。':t.people.some((w,i)=>t.view.seats[i+1]!.status!=='eliminated'&&(b.watched[w]??0)>=3)?'有人盯紧了你的袖口。这一桌无法再用暗手。':'本桌剩余能力暂无可用目标。';
 sheet('玻璃袖扣',sections?`<p class="soft">每桌各一次。名字旁的数字是增加的疑心，满三格会被盯住。</p>
 ${b.gifts?btn(hide?'ability':'cover',hide?'✓ 用一张响纸掩护 · 本次不加疑心':'响纸 × '+b.gifts+'　·　开启掩护',hide?'gold':''):''}
 ${sections}`:'<p>'+limits+'</p>');
}
function review(t:Table){
 const result=t.result;
 const labels=['你',...t.people.map(names)];
 const card=(c:{code:string})=>c.code.charAt(0).replace('T','10')+({c:'♣',d:'♦',h:'♥',s:'♠'}[c.code.charAt(1)]??'');
 sheet('第 '+t.view.handNumber+' 手　·　'+roads[t.view.street],(result?
 result.pots.map(p=>'<p class="receipt">'+p.label+' '+p.amount+'　→　'+p.winnerSeatIndexes.map((i,j)=>labels[i]+' '+p.awards[j]).join('，')+'</p>').join('')+
 result.seats.map(r=>`<h3>${labels[r.seatIndex]}　${sign(r.net)}</h3><p>${r.holeCards?.map(card).join(' ')??'未亮牌'}　${r.category?categories[r.category]:''}
 ${r.bestFive?'<br>最佳五张　'+r.bestFive.map(card).join(' '):''}<br>投入 ${r.invested}　退回 ${r.returned}　收池 ${r.potWon}</p>`).join(''):'')+
 '<h3>行动</h3>'+t.view.log.map(line=>'<p class="note">'+esc(line)+'</p>').join('')+
 (t.log.length?'<h3>桌边</h3>'+t.log.map(line=>'<p>'+esc(line)+'</p>').join(''):'')+btn('close','回牌桌','gold'));
}
function raise(t:Table){
 if(!t.legal?.raiseTo)return;
 const {min,max}=t.legal.raiseTo,base=t.current,pot=t.view.potTotal+(t.legal.call?.pay??0);
 const amount=(value:number)=>Math.min(max,Math.max(min,value));
 sheet(base?'加注到':'下注到',`<label>这一轮的总投入　${min} – ${max}<input id="amount" type="number" min="${min}" max="${max}" step="1" inputmode="numeric" value="${min}"></label>
 <input id="range" type="range" aria-label="选择金额" min="${min}" max="${max}" value="${min}">
 <div class="row">${btn('size:'+min,'最小')+btn('size:'+amount(base+Math.round(pot/2)),'半池')+btn('size:'+amount(base+pot),'满池')+btn('size:'+max,'全下')}</div>
 <p id="price"></p><button class="gold" id="commit" data-do="">确认</button>`);
 setPrice(t,min);
}
function setPrice(t:Table,value:number){
 const field=byId('amount') as HTMLInputElement,ok=Number.isSafeInteger(value)&&value>=+field.min&&value<=+field.max;
 const button=byId('commit') as HTMLButtonElement;
 button.disabled=!ok;
 if(!ok){byId('price').textContent='金额超出范围';return}
 (byId('range') as HTMLInputElement).value=String(value);
 if(field.valueAsNumber!==value)field.value=String(value);
 const h=t.view.seats[0]!,pay=value-h.committedStreet;
 byId('price').textContent='再投 '+pay+'　·　剩 '+(h.stack-pay);
 button.dataset.do='raise:'+value;button.textContent='确认'+(t.current?'加注到 ':'下注到 ')+value;
}
function confirmAction(key:string){
 if(!shot||!accepts(shot.page,key))return;
 const p=shot.page;
 if(p.kind==='table'){
  const all=key==='allIn'||(key.startsWith('raise:')&&Number(key.slice(6))===p.legal?.allIn?.to)||key==='call'&&p.legal?.call?.isAllIn;
  if(all||key.includes('swap:')){
   const swap=!all;
   sheet(swap?'更换底牌？':'确认全下？','<p>'+(swap?'将替换'+(key.endsWith('0')?'左':'右')+'边的底牌。'+(key.startsWith('hide:')?'消耗一张响纸。':'会引起两格疑心。'):'投入剩余 '+p.view.seats[0]!.stack+'，本手不能再行动。')+'</p>'+btn('ok:'+key,swap?'确定换牌':'确定全下','gold')+btn('close','再想想'));return;
  }
 }
 dialog.close();move(key);
}
function ui(id:string){
 const [what,arg='']=id.split(':');
 if(what==='skip'){stopFrames();draw();return}
 if(what==='close'){dialog.close();return}
 if(anim||busy)return;
 const t=shot?.page.kind==='table'?shot.page:null;
 switch(what){
 case 'new':enter(slot,true,homeRaw);break;
 case 'resume':enter(slot,false);break;
 case 'settings':settings();break;
 case 'guide':guide();break;
 case 'home':home();break;
 case 'reload':location.reload();break;
 case 'slots':slots();break;
 case 'slot':
  observed=read(arg);
  if(observed===null){enter(arg,true,null);break}
  sheet('存档 '+arg,'<p>'+esc(label(arg))+'</p>'+btn('load:'+arg,'继续这个存档','gold')+btn('replace:'+arg,'重新开始')+btn('slots','返回','quiet'));break;
 case 'load':enter(arg,false,observed);break;
 case 'replace':sheet('重开存档 '+arg+'？','<p>会覆盖该位置的进度。希望留下原路线时，请另选空白存档。</p>'+btn('slots','保留，另选存档','gold')+btn('reset:'+arg,'确认覆盖 '+arg));break;
 case 'reset':enter(arg,true,observed);break;
 case 'person':person(arg as Who);break;
 case 'notes':notes();break;
 case 'finish':notes(true);break;
 case 'history':
  if(shot){sheet('对话回放',shot.book.lines.map(line=>'<p class="note">'+esc(line)+'</p>').join(''));dialog.scrollTop=dialog.scrollHeight}
  break;
 case 'speed':speed=Number(arg);write('speed',arg);settings();break;
 case 'sound':sounds=!sounds;write('sound',sounds?'on':'off');sound('check');settings();break;
 case 'music':
  if(music.paused){
   if(!music.src)music.src='../audio/cool-vibes-v1.mp3';
   void music.play().then(()=>{if(dialog.open&&dialog.querySelector('[data-ui="music"]'))settings()}).catch(()=>toast('暂时无法播放音乐'));
  }else{music.pause();settings()}
  break;
 case 'ok':dialog.close();move(id.slice(3));break;
 case 'review':if(t)review(t);break;
 case 'chat':if(t)sheet('搭句话',t.choices.filter(([k])=>k.startsWith('talk:')).map(([k,l])=>act(k,names(k.slice(5) as Who)+'　·　'+l)).join('')+'<p>每手一次，不占打牌动作。</p>');break;
 case 'ability':case 'cover':if(t)ability(t,what==='cover');break;
 case 'raise':if(t)raise(t);break;
 case 'size':if(t)setPrice(t,+arg);break;
 }
}
document.addEventListener('click',e=>{
 const target=e.target as HTMLElement;
 if(target===dialog){
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  return;
 }
 const button=target.closest('button');
 if(!button||button.disabled)return;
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
 if(e.key===' '&&shot?.page.kind==='scene'&&shot.page.choices.length===1&&!(e.target instanceof HTMLButtonElement)){
  e.preventDefault();confirmAction(shot.page.choices[0]![0]);
 }
});
let homeRaw:string|null=null;
home();
