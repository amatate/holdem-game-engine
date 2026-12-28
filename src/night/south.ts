import { transcript } from './direction.js';
import { accepts, type Book, type Choice, type Direction, type Face, type Scene, type Page } from './model.js';
import { sit, type Memory } from './table.js';

export type Box = {cover:boolean;stay:boolean};
type Balance = {net:number;finalStack:number;invested:number};

async function* line(b:Book,face:Face,parts:[string,string][],choices:Choice[]=[['go','继续']],cut:Direction={}):AsyncGenerator<Scene,string,string>{
 const page:Scene={kind:'scene',face,speaker:'',text:parts.map(([,text])=>text).join('\n\n'),choices,
  cut:{focus:'table',pose:'quiet',...cut,parts:parts.map(([speaker])=>speaker)}};
 b.lines.push(transcript(page));
 const key=yield page;
 if(!accepts(page,key))throw Error('这一句不能这么接');
 return key;
}

// Only the public settlement and our own chips enter this scene. The next deal,
// release of the buy-in and per-hand journal stay with the original game.
async function* boxScene(b:Book,{net,finalStack,invested}:Balance):AsyncGenerator<Scene,Box,string>{
 const before=b.goal;
 b.goal='桌上还有 '+finalStack+' 块。阿凯在收盒子';
 yield* line(b,'kai',[
  ['你','阿凯，你要走啊？'],
  ['','阿凯把空筹码盒推过来。盒盖朝着你。'],
  ['阿凯','你走。'],
 ]);
 const remark=net>0?'刚赢了 '+net+' 块，你就往外撵人？':
  net<0?'还差 '+(-net)+' 块呢。你看，装不满了。':
  !invested?'我刚把牌扔了。一分没下。你连这也算一手？':'三百拿上来，三百拿下去。我给你俩跑腿来了？';
 yield* line(b,'',[
  ['','你把盖子摁上。咔。\n他顺手又给掀开了。'],
  ['你',remark],
 ],undefined,{art:'tray',focus:'hands'});
 const cover=(yield* line(b,'kai-shame',[
  ['阿凯','你拿过牌就算。'],['你','算什么？'],
  ['','他抠着盒盖上那张写了「300」的贴纸。纸撕成两层，白的那层还粘在盒上。'],
 ],[['press','“苏女士，我这一手算什么？”'],['lie','替他圆场。“楼下说好了，只坐一手。”']]))==='lie';

 if(cover){
  yield* line(b,'su',[['苏蔓','楼下说好的？'],['阿凯','对。'],['','你小腿上挨了一下。']]);
  yield* line(b,'',[
   ['','合租那会儿，房东来收租，谁先编出一句，另一个就得跟上。桌子底下碰两下鞋，算是听明白了。'],
   ['','你把脚往椅子底下收了收。第二下，他碰了个空。'],
  ],undefined,{focus:'door'});
 }else{
  yield* line(b,'su',[
   ['苏蔓','阿凯，上礼拜天我怎么回你的？'],['阿凯','你消息那么多，哪句啊？'],
   ['','苏蔓把茶杯从窗台上拿回来。桌上湿了一圈。'],
  ]);
  yield* line(b,'kai-shame',[
   ['苏蔓','你问我，坐完他要走呢。'],
   ['','阿凯把那张撕坏的贴纸贴在自己手背上。'],
   ['阿凯','你别替他答。'],['苏蔓','嗯。那你问他。'],
  ],undefined,{pose:'close'});
 }
 const stay=(yield* line(b,'kai-shame',[['阿凯','那你还打吗？']],
  [['cash-out','拿过盒子，兑回 '+finalStack+' 块'],['deal-on','把盒子推回去，再打一手']]))==='deal-on';
 b.notes.push('南桥第一手 · '+(cover?'替阿凯说了句假话。':'当面问了苏蔓。')+(stay?'又坐了一手。':'收了盒子。'));
 b.goal=before;
 return {cover,stay};
}

export async function* southTable(b:Book,seed:string,memo:Memory,revised:boolean):AsyncGenerator<Page,{net:number;box:Box|undefined},string>{
 let box:Box|undefined;
 const table=sit(b,seed,memo,{title:'南桥 · 靠门的椅子',people:['su','kai'],limit:8,cash:true,
  ...(revised?{lateTopic:'su' as const}:{}),
  arrival(hand,who){
   if(!box?.stay||hand!==2)return null;
   if(who==='kai')return {who,move:true,downcast:true,words:box.cover?
    '阿凯把两只脚都缩到了椅子底下。':'阿凯往袖口里藏了藏贴着纸的那只手。'};
   return {who,move:true,words:box.cover?'苏蔓朝桌子底下看了一眼。':'苏蔓拿盒底盖住了杯子留下的水印。'};
  }});
 let step=await table.next();
 while(!step.done){
  const page=step.value;
  if(page.kind!=='table')throw Error('南桥牌局中断');
  const result=page.result;
  if(revised&&result?.handNumber===1&&accepts(page,'next')&&result.seats.every(s=>s.finalStack>0)){
   const screen={...page,choices:[...page.choices,['box','问阿凯'] as const]};
   const key:string=yield screen;
   if(!accepts(screen,key))throw Error('第一手已结算');
   if(key==='box'){
    const self=result.seats.find(s=>s.seatIndex===0)!;
    box=yield* boxScene(b,self);
    step=await table.next(box.stay?'next':'leave');
    continue;
   }
   step=await table.next(key);
  }else{
   const key:string=yield page;
   step=await table.next(key);
  }
 }
 return {net:step.value,box};
}

export async function* atSupper(b:Book,box:Box){
 if(box.cover){
  yield* line(b,'kai-shame',[
   ['你','你知道我说楼下商量好了，是瞎编的吧？'],['阿凯','知道。'],
   ['你','我说完，你还“对”。'],['',box.stay?'这回你先碰了碰他的鞋。两下。':'阿凯把两只脚都缩到了凳子底下。'],
  ]);
 }else if(box.stay){
  yield* line(b,'kai-shame',[
   ['你','发第二把的时候，你已经不欠她钱了？'],['阿凯','嗯。'],
   ['你','那你还接着打？'],['阿凯','我走了，留你一个人跟她打？'],
  ]);
  yield* line(b,'',[['你','我跟你俩打，占便宜了？']],undefined,{focus:'hands'});
 }else{
  yield* line(b,'kai-shame',[
   ['你','我要是没走呢？'],['阿凯','那也给我抵。'],
   ['你','你急着赶我干吗？'],['阿凯','我想着，能让你少打一把是一把。'],
  ]);
 }
}
