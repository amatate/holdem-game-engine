import { expect, it } from 'vitest';
import { afterKai } from '../../src/night/after-kai.js';
import { accepts, newBook, type Scene } from '../../src/night/model.js';
import { decodeSave, encodeSave } from '../../src/night/storage.js';
import { open, type Save } from '../../src/night/session.js';

type History=Parameters<typeof afterKai>[1];
const base:History={called:false,bought:false,cardTalk:false,parcel:'stay',promoted:false};
const yesNo=[false,true];
function enter(history:History){
 const book=newBook();
 Object.assign(book,{night:7,epilogue:history.called?'七点，别拿录音糊弄我':'各付各的',
  powers:true,used:2,gifts:1,cash:157,debt:2850,watched:{kai:1},known:['kai'],
  notes:['南桥入座'],lines:['上一周'],games:[{title:'叫早赌约',hands:1,net:-1,cash:false}]});
 return {book,stage:afterKai(book,history)};
}

async function read(history:History,path:string[]){
 const {book,stage}=enter(history);
 const before=structuredClone(book);
 const keys:string[]=[],pages:Scene[]=[];
 let cursor=0,step=await stage.next();
 while(!step.done&&pages.length<30){
  const page=step.value;
  if(page.kind!=='scene')throw Error('不应在酒店代收时开桌');
  pages.push(page);
  if(page.end){
   expect(page).toMatchObject({end:'背面',choices:[]});
   expect(cursor).toBe(path.length);
   expect(book.where).toContain('下周三');
   expect(book).toEqual({...before,place:'hotel',where:book.where,goal:'番外完',lines:['上一周',...pages.map(
    p=>(p.speaker?p.speaker+'　':'')+p.text)]});
   expect((await stage.next('go')).done).toBe(true);
   return {keys,pages,book,text:book.lines.join('\n'),end:page.text};
  }
  const key=page.choices.length===1?'go':path[cursor++];
  if(!key||!accepts(page,key))throw Error('到不了选择 '+key);
  keys.push(key);
  step=await stage.next(key);
 }
 throw Error('番外未能谢幕');
}

it.each([
 {first:'take',then:'count',end:'头盔开了'},
 {first:'map',then:'count',end:'过了公厕往左'},
 {first:'take',then:'number',end:'另外两顶'},
 {first:'map',then:'number',end:'占线我才打'},
])('$first + $then 都能在次日看见自己经手的事',async({first,then,end})=>{
 for(const called of yesNo){
  const route=await read({...base,called},[first,then]);
  expect(route.end).toContain(end);
  expect(route.text.includes('右边签送达')).toBe(first==='take');
  expect(route.text.includes('往右的箭头')).toBe(first==='map');
  expect(route.text.includes('五百')).toBe(then==='count');
  expect(route.text.includes('只给号码')).toBe(then==='number');
  expect(route.pages.some(p=>p.face==='kai')).toBe(called);
  if(called){
   expect(route.pages[0]!.text).toContain('阿凯照你们在馄饨店里说好的，打了最后一通电话');
   expect(route.text).toContain('我问了你肯定不让');
   expect(route.text).not.toContain('另一位老板');
  }else{
   expect(route.pages.every(p=>p.face===''&&p.speaker==='')).toBe(true);
   expect(route.text).toContain('车行另一位老板');
   expect(route.text).not.toMatch(/昨[天晚]早上七点|最后一通|阿凯进来|阿凯收了伞|阿凯来电|替他捎/);
  }
 }
});

it.each([
 {parcel:'ride',echo:'你扶着箱子'},
 {parcel:'stay',echo:'你隔着手机替他认人'},
 {parcel:'pay',echo:'两根捆行李的绳子'},
])('只提真实发生过的 $parcel、买字、问话与试岗',async({parcel,echo})=>{
 for(const called of yesNo)for(const cardTalk of yesNo)for(const bought of yesNo)for(const promoted of yesNo){
  const out=await read({called,cardTalk,bought,promoted,parcel},['map','count']);
  expect(out.text).toContain(echo);
  expect(out.text.includes('四点五十三')).toBe(parcel!=='pay');
  expect(out.text.includes('垫椅脚')).toBe(cardTalk);
  expect(out.text.includes('八块钱')).toBe(bought);
  expect(out.text.includes('试岗领的')).toBe(promoted);
  expect(out.text).not.toMatch(/修轮子|轮子好使|你们柜台上那个男的|还清|和好/);
 }
});

it('两种原结局和四种收尾都能按命令序列逐页重演',async()=>{
 for(const called of yesNo)for(const first of ['take','map'])for(const then of ['count','number']){
  const history={...base,called,cardTalk:true,bought:true,promoted:true};
  const route=await read(history,[first,then]);
  const saved=decodeSave(encodeSave({seed:'kai-epilogue',schema:'white-shirt/2',label:'背面',keys:route.keys}))!;
  const {book,stage}=enter(history);
  let packet=await stage.next();
  for(const [n,key] of saved.keys.entries()){
   expect(packet.value).toEqual(route.pages[n]);
   packet=await stage.next(key);
  }
  expect(packet.value).toEqual(route.pages.at(-1));
  expect(book).toEqual(route.book);
 }
});

it('先前的入座、还钱或番外入口按键不能跳过开场',async()=>{
 for(const key of ['take','number','after-kai','seven','hang','call']){
  const {stage}=enter(base);
  await stage.next();
  await expect(stage.next(key)).rejects.toThrow('此处不能这样做');
 }
});

it.each(['seven','hang'])('第一夜同样输了，最后一通电话由周日的 %s 决定，旧档仍能停在原结局',async reply=>{
 const save:Save={schema:'white-shirt/2',seed:'kai-room',label:'从叫早到交班',keys:[]};
 const session=await open(save);
 const prefs=['fair','deal','eat','buy','fix','skip','trick','save','watch','go','stay','in','take','keep','hide','copy','pass','wait','report','kai',reply];
 let original:ReturnType<typeof session.snapshot>|undefined;
 for(let i=0;i<300;i++){
  const {page,book}=session.snapshot();
  let key:string;
  if(page.kind==='scene'&&page.end==='背面'){
   if(!original)throw Error('没有原结局');
   const text=book.lines.slice(original.book.lines.length).join('\n');
   expect(text.includes('最后一通电话')).toBe(reply==='seven');
   expect(text).toContain('垫椅脚');
   expect(text).toContain('八块钱');
   expect(text).toContain('试岗领的');
   expect(text).toContain('隔着手机替他认人');
   expect(book).toMatchObject({debt:2850,cash:original.book.cash,games:original.book.games,epilogue:reply==='seven'?'七点，别拿录音糊弄我':'各付各的'});
   expect((await open(save)).snapshot()).toEqual(session.snapshot());
   return;
  }
  if(page.kind==='table'){
   key=page.result?'leave':book.night===5&&accepts(page,'talk:kai')?'talk:kai':page.legal?.fold?'fold':'check';
  }else if(page.end){
   original=structuredClone(session.snapshot());
   expect(book.games[0]?.net).toBe(-1);
   expect(page.choices.map(([id])=>id)).toEqual(['after-kai']);
   const old=await open({...save,schema:'white-shirt/1'});
   expect(old.snapshot().page).toMatchObject({end:page.end,choices:[]});
   await expect(old.step('after-kai')).rejects.toThrow();
   key='after-kai';
  }else if(book.epilogue){
   key=accepts(page,'map')?'map':accepts(page,'count')?'count':'go';
  }else key=prefs.find(k=>accepts(page,k))??page.choices[0]![0];
  await session.step(key);
  save.keys.push(key);
 }
 throw Error('未完成第一章和背面');
});

it('挂断线全程保持空位，直到许女士翻面才读到名片，次日才有「只给号码」',async()=>{
 const r=await read({...base,bought:true,cardTalk:true},['take','number']);
 const cuts=r.pages.map(p=>p.cut);
 expect(cuts.every(c=>c?.focus&&!c.hold&&!c.channel)).toBe(true);
 expect(cuts[0]?.focus).toBe('phone');
 expect(cuts.slice(1,4).map(c=>c?.prop)).toEqual(['card','card-back','sign']);
 expect(cuts.filter(c=>c?.prop==='signature')).toHaveLength(2);
 expect(cuts.some(c=>c?.prop==='map'||c?.prop==='cross')).toBe(false);
 const note=r.pages.findIndex(p=>p.cut?.prop==='number');
 expect(r.pages[note]?.text).toContain('夜班同事');
 expect(cuts.at(-1)).toMatchObject({focus:'phone',prop:'number'});
});

it('先画路后划名片。主角问话时阿凯留在画面里，署名和手记归属不变',async()=>{
 const r=await read({...base,called:true,cardTalk:true},['map','count']);
 const props=r.pages.map(p=>p.cut?.prop);
 expect(props.indexOf('map')).toBeGreaterThan(props.indexOf('card-back'));
 expect(props.indexOf('cross')).toBeGreaterThan(props.indexOf('map'));
 expect(props).not.toContain('signature');
 expect(props).not.toContain('number');
 expect(props).not.toContain('sign');
 const entrance=r.pages.find(p=>p.face==='kai');
 expect(entrance?.text).toContain('阿凯收了伞');
 expect(entrance?.speaker).toBe('');
 const question=r.pages.find(p=>p.speaker==='你');
 expect(question).toMatchObject({face:'',cut:{hold:'kai',pose:'quiet'}});
 const choice=r.pages.find(p=>accepts(p,'count'));
 expect(choice).toMatchObject({face:'kai-shame',speaker:'',cut:{prop:'card',hold:''}});
 expect(r.pages.every(p=>p.cut?.focus&&(!p.cut.prop||!(p.cut.hold??p.face)))).toBe(true);
});
