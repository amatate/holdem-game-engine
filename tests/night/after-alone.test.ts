import { expect, it } from 'vitest';
import { afterAlone } from '../../src/night/after-alone.js';
import { paragraphs, transcript } from '../../src/night/direction.js';
import { fork, makeJournal } from '../../src/night/journal.js';
import { accepts, newBook, type Scene } from '../../src/night/model.js';
import { open, type Save } from '../../src/night/session.js';

type Context=Parameters<typeof afterAlone>[1];
const base:Context={missed:false,south:null,parcel:'pay',cardTalk:false};

async function play(branch:string[],context:Partial<Context>={},cash=4,debt=0){
 const b=newBook();
 Object.assign(b,{night:7,epilogue:'睡到自然醒',lines:['前情'],cash,debt,gifts:1,powers:true,used:2,watched:{kai:2}});
 const before=structuredClone(b),pages:Scene[]=[];
 const stage=afterAlone(b,{...base,...context});
 let i=0,step=await stage.next();
 while(!step.done&&pages.length<24){
  const p=step.value;
  if(p.kind!=='scene')throw Error('独处线意外开桌');
  pages.push(p);
  expect(p.cut?.focus).toBeTruthy();
  expect(p.cut?.art).toBe('monday');
  if(p.cut?.parts)expect(p.cut.parts).toHaveLength(paragraphs(p).length);
  if(p.end){
   expect(p).toMatchObject({choices:[],end:'趁热'});
   expect(i).toBe(branch.length);
   const paid=branch.includes('bowl');
   expect(b).toEqual({...before,place:'home',where:b.where,goal:'番外完',cash:cash-(paid?4:0),
    notes:paid?['轮休早饭 · 豆花一碗　−4']:[],lines:['前情',...pages.map(transcript)]});
   expect((await stage.next('go')).done).toBe(true);
   return {pages,text:b.lines.join('\n'),end:p.text};
  }
  const key=accepts(p,'go')?'go':branch[i++];
  if(!key||!accepts(p,key))throw Error('选项不可达 '+key);
  step=await stage.next(key);
 }
 throw Error('未完成番外');
}

it('不花钱也能直接吃早饭，不见阿凯、不替玩家打电话',async()=>{
 const noodles=await play(['noodles','eat'],{missed:true},3);
 expect(noodles.pages.some(p=>accepts(p,'bowl'))).toBe(false);
 expect(noodles.pages.every(p=>!p.face&&!p.cut?.channel)).toBe(true);
 expect(noodles.end).toContain('又绕了一圈');
 const bowl=await play(['bowl','eat']);
 expect(bowl.pages.some(p=>accepts(p,'ring'))).toBe(false);
 expect(bowl.end).toContain('窗户推到底');
});

it.each([
 {south:null,debt:0,line:'我没坐'},
 {south:0,debt:3000,line:'原数拿回'},
 {south:-300,debt:2850,line:'空手下楼'},
 {south:142,debt:0,line:'拿回 442 块'},
 {south:-112,debt:0,line:'拿回 188 块'},
])('周五净额 $south 与私人借条 $debt 分开，拒坐和坐过打平各有台词',async({south,debt,line})=>{
 for(const cardTalk of [false,true]){
  const {text}=await play(['bowl','write','night'],{south,cardTalk},4,debt);
  expect(text).toContain(line);
  expect(text.includes('我是吃砂锅的时候才知道的')).toBe(south!==null);
  expect(text.includes('背面还是老地址')).toBe(south!==null&&cardTalk);
  expect(text.includes('点菜单')).toBe(debt>0);
  expect(text.includes('两千八百五')).toBe(debt===2850);
  expect(text.includes('还没收')).toBe(debt===3000);
 }
});

it.each([['ride','我在后面扶着'],['stay','他一个人把箱子送到了'],['pay','拎着两根绳子']])('下午从真实托运路线 %s 写起',async(parcel,echo)=>{
 const {text}=await play(['noodles','write','afternoon'],{parcel});
 expect(text).toContain(echo);
 expect(text.includes('四点五十三')).toBe(parcel!=='pay');
 expect(text).toContain('还是星期五');
});

it('只有失约后才有道歉入口，可主动对妈妈说实话，或听见自己已经被替换',async()=>{
 const mum=await play(['bowl','ring','mum'],{missed:true});
 expect(mum.text).toContain('我没忘');
 expect(mum.text).toContain('我也猜错了');
 expect(mum.text).not.toContain('我妈会了');
 const offer=await play(['noodles','ring','offer'],{missed:true});
 expect(offer.text).toContain('不用。我妈会了');
 expect(offer.end).toContain('从头放到尾');
 const stage=afterAlone(newBook(),base);
 await stage.next();
 await stage.next('go');
 await stage.next('noodles');
 const meal=await stage.next('go');
 expect(meal.value).toMatchObject({kind:'scene'});
 await expect(stage.next('ring')).rejects.toThrow('此处不能这样做');
});

// A synthetic, pre-epilogue command log. This exact chapter can finish on both
// save schemas. Neither schema should quietly start the new scene on load.
const known:Save={schema:'white-shirt/2',label:'睡到自然醒',seed:'reader11-2',keys:(
 'go go go run go go go go go fair deal talk:kai fold leave go bed go go go go go go old go go go offer go go go go tie go go skip go ask go '+
 'go go go go go go bride go go go go go tell go go trick go go go save me go go no go go go go go go go go lin go go go watch go go go why '+
 'go go go go go pay go go go go ask go go follow go go go go in talk:kai fold leave go go go go go show go go go go go go owe go keep '+
 'go go go go go go go hide go go promise go go go go go go go go back go go go go pass go wait go go go go report go go go alone go'
).split(' ')};

it('旧命令仍停在睡到自然醒，番外开销只结算一次，可退回购买前另选',async()=>{
 const legacy=await open({...known,schema:'white-shirt/1'});
 expect(legacy.snapshot().page).toMatchObject({end:'睡到自然醒',choices:[]});
 await expect(legacy.step('after-alone')).rejects.toThrow();
 const save=structuredClone(known),journal=makeJournal();
 const game=await open(save,undefined,journal.record);
 const initial=structuredClone(game.snapshot());
 expect(initial.page).toMatchObject({end:'睡到自然醒',choices:[['after-alone','番外 · 趁热']]});
 expect(initial.book.epilogue).toBeUndefined();
 expect(initial.book).toMatchObject({cash:575,debt:3000});
 await expect(game.step('bowl')).rejects.toThrow();
 for(const key of ['after-alone','go','bowl','go','write','go','go','go','night','go']){
  await game.step(key);
  save.keys.push(key);
 }
 const result=game.snapshot();
 expect(result.page).toMatchObject({end:'趁热'});
 expect(result.book).toMatchObject({cash:571,debt:3000,epilogue:'睡到自然醒',games:initial.book.games});
 expect(result.book.lines.join('')).toContain('背面还是老地址');
 expect((await open(save)).snapshot()).toEqual(result);
 const meal=journal.snapshot(result).find(p=>p.type==='choice'&&p.day===8&&save.keys[p.at]==='bowl')!;
 expect(meal).toMatchObject({reply:expect.stringContaining('−4')});
 const retry=await open(fork(save,meal));
 expect(retry.snapshot().book.cash).toBe(575);
 for(const key of ['noodles','go','eat'])await retry.step(key);
 expect(retry.snapshot().book.cash).toBe(575);
 expect(retry.snapshot().page).toMatchObject({end:'趁热'});
});

it.each([
 {first:'fold',seed:'reader11-2',net:-1,link:'keep',line:'你自己定个闹钟'},
 {first:'allIn',seed:'reader11-2',net:2,link:'keep',line:'最后一通免了'},
 {first:'check',seed:'yuzhen-24',net:0,link:'keep',line:'你三回，我三回'},
 {first:'fold',seed:'reader11-2',net:-1,link:'cut',line:'九点十七'},
])('叫早赌约净额 $net，周五选择 $link 后各自睡到九点十七',async({first,seed,net,link,line})=>{
 const game=await open({...known,seed,keys:[]});
 for(let i=0;i<300;i++){
  const {page,book}=game.snapshot();
  if(page.kind==='scene'&&page.end){
   expect(book.games[0]!.net).toBe(net);
   expect(page.text).toContain(line);
   expect(page.text.includes('阿凯')).toBe(link==='keep');
   expect(page.text.includes('最后一通免了')).toBe(link==='keep'&&net>0);
   expect(page.text).not.toContain('闹钟往下滑');
   const promised=link==='cut';
   expect(book.lines.filter(l=>l.includes('关掉了重复'))).toHaveLength(promised?1:0);
   for(const key of ['after-alone','go','noodles','go'])await game.step(key);
   expect(accepts(game.snapshot().page,'ring')).toBe(promised);
   return;
  }
  const prefs=page.kind==='table'?['leave',first,'call','check']:['go','fair','deal','bed','old','offer','tie','skip','ask','trick','save','me',
   link==='cut'?'yes':'no','watch','pay','out',link,'pass','wait','alone'];
  await game.step(prefs.find(k=>accepts(page,k))??page.choices[0]![0]);
 }
 throw Error('未到独处结局');
});
