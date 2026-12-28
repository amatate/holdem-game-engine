import { dayLabel, fork, type MemoryPage } from './journal.js';
import { decodeSave, encodeSave, MAX_SAVE_BYTES, readSlot, type Save } from './storage.js';
import { names, weekLabel, sign, type Who } from './model.js';
import { showPots } from './showdown.js';

export const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const btn=(id:string,text:string,cls='')=>`<button data-ui="${id}" class="${cls}">${esc(text)}</button>`;
const ids = ['A','B','C'];
type Slot = ReturnType<typeof readSlot>;
export const slotName=(r:Slot)=>r.save?.label || (r.error==='unavailable'?'存储不可用':r.raw!==null?'无法读取，已保留':'空白');
type Action = {id:string; expected:string|null; save:Save|null; replace:boolean};
type Controller = {
  sheet:(title:string,html:string)=>void;
  current:()=>{slot:string; live:Save|null; pages:MemoryPage[]; unsaved:boolean};
  start:(action:Action)=>void;
};

const ink=(s:string)=>esc(s).replace(/\b([2-9TJQKA])([cdhs])\b/g,(_,v:string,s:string)=>(v==='T'?'10':v)+({c:'♣',d:'♦',h:'♥',s:'♠'}[s]??''));
export function logRows(lines:string[],summary:string,open=false){
  return lines.length?'<details class="rec-list"'+(open?' open':'')+'><summary>'+summary+'</summary>'+
    lines.map(line=>'<p class="note">'+ink(line)+'</p>').join('')+'</details>':'';
}
function describe(page:MemoryPage) {
  if(page.type==='opening')return '回到这一天　·　手头 '+page.cash;
  if(page.type==='choice')return page.reply;
  const net=page.result.seats.find(seat=>seat.seatIndex===0)?.net??0;
  return page.title+' 第 '+page.result.handNumber+' 手　'+sign(net);
}

// Nothing here can commit directly. Every import, overwrite, fork or rollback
// must first reach an actual playable screen via a clean Worker.
export function archiveUI({sheet,current,start}:Controller) {
  let observed:Slot|null=null, observedId='', pending:Action|null=null;
  let transfer:Save|null=null, branch=false, download='', fileRequest=0;
  const warning=()=>current().unsaved?'<p class="uncertain">本页进度还没有保存，切换前请先导出。</p>'+btn('export-live','导出本页进度'):'';
  function clean() {
    fileRequest++;
    if(download){URL.revokeObjectURL(download);download=''}
  }
  function list() {
    const {slot,live}=current();
    transfer=null;pending=null;
    sheet('交接簿',warning()+'<p class="soft">每次选择后自动保存。换设备前，请把存档带走。</p>'+
      ids.map(id=>btn('slot:'+id,id+'　'+slotName(readSlot(id)),id===slot?'gold save-row':'save-row')).join('')+
      (live?btn('export-live','导出当前进度'):'')+btn('import','导入存档'));
  }
  function select(id:string) {
    if(!ids.includes(id))return;
    const r=readSlot(id);observed=r;observedId=id;
    sheet('存档 '+id,warning()+'<p class="receipt">'+esc(slotName(r))+'</p>'+
      (r.save?btn('load:'+id,'继续这个存档','gold')+btn('export-slot:'+id,'导出这个存档'):'')+
      (r.backup?btn('restore:'+id,'找回上次覆盖前的进度'):'')+
      (r.raw===null?btn('begin:'+id,'接起电话　·　新游戏','gold'):btn('replace:'+id,'从头开始','quiet'))+
      btn('slots','返回交接簿','quiet'));
  }
  function pickTarget(imported:Save, different:boolean) {
    transfer=imported;branch=different;
    const {slot}=current();
    const targets=ids.filter(id=>!different||id!==slot);
    targets.sort((a,b)=>Number(readSlot(a).raw!==null)-Number(readSlot(b).raw!==null));
    sheet(different?'另开一条路':'导入到哪个位置？',
      '<p class="receipt">'+esc(imported.label)+'</p>'+warning()+
      '<p>'+(different?'存档 '+slot+' 会留在原处。过去的决定和发牌顺序不变。':'先重放存档，确认能继续才会写入。')+'</p>'+
      targets.map(id=>btn('target:'+id,id+'　'+slotName(readSlot(id)),'save-row')).join('')+
      btn('slots','返回交接簿','quiet'));
  }
  function prepare(id:string, r:Slot, save:Save|null, replace:boolean,title:string) {
    pending={id,expected:r.raw,save,replace};
    if(!current().unsaved && !replace) {run();return}
    const existing=r.raw!==null;
    sheet(title+' · '+id,warning()+
      (save?'<p class="receipt">'+esc(save.label)+'</p>':'')+
      (existing&&replace?'<p>将替换「'+esc(slotName(r))+'」。'+(r.save?'只保留一份备份。当前进度无法还原时，会保留已有备份。':'此档已损坏，覆盖后可能无法找回。')+'</p>':'')+
      btn('slots','先不换','gold')+btn('proceed',existing&&replace?'确认覆盖 '+id:'确认切换'));
  }
  function run(){
    if(!pending)return;
    const action=pending;pending=null;
    if(readSlot(action.id).raw!==action.expected){
      sheet('存档已变化','<p>请查看最新的进度，再决定要不要继续。</p>'+btn('slots','查看交接簿'));return;
    }
    start(action);
  }
  function exportFile(save:Save,id:string) {
    const text=encodeSave(save);
    clean();
    download=URL.createObjectURL(new Blob([text],{type:'application/json'}));
    sheet('把进度带走','<p class="receipt">'+esc(save.label)+'</p>'+
      '<a class="save-file" href="'+download+'" download="white-shirt-'+id+'-'+save.keys.length+'.json">下载存档文件 ↓</a>'+
      '<p class="soft">在另一台设备选「选存档 → 导入存档」。也可以复制下方全文。存档包含你的选择和牌局种子，别发到公开牌桌。</p>'+
      '<textarea aria-label="存档文本" readonly rows="3" id="save-out">'+esc(text)+'</textarea>'+
      '<button data-ui="copy">复制存档文本</button><p class="soft" id="copy-status" role="status"></p>'+btn('slots','返回交接簿','quiet'));
  }
  function importForm(){
    clean();
    sheet('接着上次的故事','<p>选择《白衬衫》导出的 JSON 文件，或粘贴存档文本。仅在本机读取。</p>'+
      '<label class="save-select">选取文件<input id="save-file" type="file" accept=".json,application/json"></label>'+
      '<textarea id="save-input" aria-label="粘贴存档文本" rows="4" placeholder="在这里粘贴完整的存档文本" maxlength="'+MAX_SAVE_BYTES+'" spellcheck="false"></textarea>'+
      '<p id="import-status" role="alert" class="uncertain"></p>'+btn('decode','检查存档','gold')+btn('slots','返回交接簿','quiet'));
  }
  function decode(text:string) {
    const parsed=decodeSave(text);
    if(parsed){pickTarget(parsed,false);return}
    const alert=document.getElementById('import-status');
    if(alert)alert.textContent='无法识别，请选《白衬衫》的完整存档（不超过 256 KB）。原进度未变。';
  }
  async function fileChanged(input:HTMLInputElement){
    if(input.id!=='save-file')return;
    const file=input.files?.[0];if(!file)return;
    const request=++fileRequest;
    let text='';
    try { if(file.size<=MAX_SAVE_BYTES)text=await file.text() } catch { /* allow retry */ }
    if(request!==fileRequest||!input.isConnected)return;
    input.value='';
    decode(text);
  }
  async function copy(){
    const box=document.querySelector<HTMLTextAreaElement>('#save-out'),status=document.getElementById('copy-status');
    if(!box||!status)return;
    try {await navigator.clipboard.writeText(box.value);status.textContent='已复制，可以粘贴到另一台设备。'}
    catch {box.focus();box.select();status.textContent='已全选。请长按文本复制。'}
  }
  function timeline(day?:number) {
    const {pages}=current();
    const latest=pages.at(-1)?.day??1;
    const selected=day&&day<=latest?day:latest;
    const days=pages.filter(p=>p.type==='opening').map(p=>btn('journal:'+p.day,weekLabel(p.day),p.day===selected?'gold':''));
    const rows=pages.map((page,i)=>page.day===selected?
      '<button class="memory-row" data-ui="point:'+i+'"><small>'+
      (page.type==='opening'?esc(page.where):page.type==='hand'?'♠　已结算 · 查看牌局':'♦　'+(page.who?names(page.who):esc(page.where)))+
      '</small><span>'+esc(describe(page))+'</span></button>':'').join('');
    sheet('这一周的足迹',pages.length?
      '<nav class="memory-days" aria-label="已走过的日子">'+days.join('')+'</nav><p class="soft">点开一手牌看记录。想换个决定，可以另存重来。</p>'+rows+btn('notes','回到手记','quiet'):
      '<p>做过的选择和打完的牌都会记在这里。</p>'+btn('close','回到故事'));
  }
  function detail(i:number,from?:Who) {
    const page=current().pages[i];if(!page)return;
    const detail=page.type==='opening'?'<p>'+esc(page.where)+'</p>':
      page.type==='choice'?'<p class="note">'+esc(page.text)+'</p><p class="receipt">当时选了　'+esc(page.reply)+'</p>':
      '<p class="soft">'+esc(page.title)+' 第 '+page.result.handNumber+' 手</p>'+
      (page.board.length?'<p>公共牌　'+ink(page.board.join(' '))+'</p>':'')+
      showPots(page.result,page.people)+logRows(page.actions,'行动记录')+logRows(page.talk,'桌边对话与动作');
    sheet(dayLabel(page.day)+' · '+(page.type==='hand'?'牌局回看':page.type==='choice'?'当时的选择':'回到那一刻'),
      (from?btn('person:'+from,'‹ 回到'+names(from)+'的手记','quiet'):'' )+detail+
      (page.type==='hand'&&page.noTurn?'<p class="soft">这手没轮到你行动，只能回看。</p>':
        btn('fork:'+i,page.type==='hand'?'从这手开始另存':'从这里开始另存','gold'))+
      btn('journal:'+page.day,'返回足迹','quiet'));
  }
  function handle(what:string,arg:string):boolean {
    const ref=observedId===arg?observed:null, {slot,live,pages}=current();
    switch(what){
      case 'slots':list();break;
      case 'slot':select(arg);break;
      case 'load':if(ref?.save)prepare(arg,ref,ref.save,false,'继续存档');break;
      case 'begin':case 'replace':if(ref)prepare(arg,ref,null,what==='replace','从头开始');break;
      case 'restore':if(ref?.backup)prepare(arg,ref,ref.backup,true,'恢复备份');break;
      case 'target':
        if(!transfer||!ids.includes(arg)||branch&&arg===slot)return true;
        prepare(arg,readSlot(arg),transfer,true,branch?'另开一条路':'导入存档');break;
      case 'proceed':run();break;
      case 'export-live':if(live)exportFile(live,slot);break;
      case 'export-slot':if(ref?.save)exportFile(ref.save,arg);break;
      case 'copy':void copy();break;
      case 'import':importForm();break;
      case 'decode':decode(document.querySelector<HTMLTextAreaElement>('#save-input')?.value.trim()??'');break;
      case 'journal':timeline(Number(arg));break;
      case 'point':detail(Number(arg));break;
      case 'fork':{
        const point=pages[Number(arg)];
        if(live&&point&&!(point.type==='hand'&&point.noTurn))pickTarget(fork(live,point),true);
        break;
      }
      default:return false;
    }
    return true;
  }
  return {list,select,handle,fileChanged,clean,detail};
}
