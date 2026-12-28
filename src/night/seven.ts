import { transcript } from './direction.js';
import { accepts, remember, type Book, type Choice, type Direction, type Scene, type Stage } from './model.js';
import { sit, type Memory } from './table.js';

type Line=[speaker:string,text:string];
const river:Direction={focus:'table',prop:'red-river'};

export async function* seven(b:Book,seed:string,memo:Memory):Stage{
 b.extra='seven';
 b.place='side-room';
 b.where='下周五 · 小满酒店二楼 · 20:47';
 b.goal='给姐妹俩发一手';
 remember(b,'lin');

 // Only Lin has a player profile. The name on a line and the person in
 // the shot can be different, including on the last voice message.
 function scene(cut:Direction,lines:Line[],choices:Choice[]):Scene{
  const page:Scene={kind:'scene',face:cut.hold==='lin'?'lin':'',speaker:lines[0]![0],
   text:lines.map(([,text])=>text).join('\n\n'),choices,cut:{...cut,parts:lines.map(([speaker])=>speaker)}};
  b.lines.push(transcript(page));
  return page;
 }
 async function* say(cut:Direction,lines:Line[],choices:Choice[]=[['go','继续']]):Stage{
  const page=scene(cut,lines,choices);
  const key=yield page;
  if(!accepts(page,key))throw Error('此处不能这样做');
  return key;
 }
 async function* end(cut:Direction,lines:Line[]):Stage{
  b.goal='短篇完';
  yield {...scene(cut,lines,[]),end:'七'};
  return 'end';
 }

 yield* say({focus:'door'},[
  ['','你已经换下了制服。刚下半层楼，有人从栏杆缝里伸出一只手，五根手指头朝你勾。'],
  ['楼上的姑娘','师傅，还记得我吗？'],
 ]);
 yield* say({focus:'hands'},[
  ['你','七〇九？'],
  ['七〇九的姑娘','嗯。你下班了吧？来给我们凑个数。'],
 ]);
 yield* say({focus:'table',hold:'lin',pose:'quiet'},[
  ['','二楼小间里，林岚把两把椅子并排摆好。她妹妹拿走一把，拖到桌子对面，椅背一直抵到墙。'],
  ['林岚','你坐那边，我怎么看你牌？'],
  ['七〇九的姑娘','我要跟你打。'],
 ]);
 yield* say({focus:'table',hold:'lin',pose:'talk'},[
  ['','林岚手里还拎着第三把椅子。她看见你，把椅子往你腿弯里一送。'],
  ['林岚','给我俩发一把。下把你坐她那儿。'],
 ]);
 yield* say({focus:'door'},[
  ['','楼梯上有人喊“小林”，两个人一齐往门口看。一个戴着耳麦的阿姨探进来。'],
  ['领舞的阿姨','哎哟，都在。九点我们要排舞啊。八点五十五以后别开新的一把了，开了的让你们打完。'],
 ]);
 yield* say({focus:'hands',hold:'dong',pose:'talk'},[
  ['七〇九的姑娘','你叫我小冬吧。“小林”让她用。'],
  ['','小冬把两副牌交给你。一副红背，一副蓝背。'],
 ]);
 yield* say({focus:'table',hold:'dong',pose:'talk'},[
  ['小冬','按我们家规矩，想了一分钟还没动静，谁等急了都能喊最后十秒。你发牌也能喊。要跟就得在数完以前跟。'],
  ['你','谁这么慢？'],
  ['小冬','你看她。'],
 ]);
 yield* say({focus:'table',hold:'lin',pose:'quiet'},[
  ['','林岚抬起头。'],['林岚','行。听你数。'],['','你把红背的牌在桌上磕了两下，开始发。'],
 ]);

 // The red hand is witnessed, never played by the viewer. Only a call
 // exposes the sisters’ hands. Waiting here costs story time, not real time.
 b.where='二楼小间 · 20:54';
 b.goal='红背这手，轮到林岚跟六十或弃牌';
 yield* say(river,[
  ['','开局各一百分。河牌发完，两人都已放进去四十。'],
  ['','K♠　8♥　6♠　2♦　4♣'],
  ['','林岚过牌。小冬把剩下六十全推了。'],
 ]);
 yield* say({focus:'hands',hold:'lin',pose:'close'},[
  ['','小冬说“全下”的时候，墙上的秒针正往上爬。现在，它已经第二次越过了十二。'],
  ['','林岚拿一枚硬币压住底牌。你坐在她侧面，正好看见她拇指上那道白印，退了，又压出来。'],
 ]);
 b.goal='要不要给林岚数最后十秒？';
 const pick=yield* say(river,[
  ['','小冬把洗好的蓝背牌递过来，短边朝你，方便切。'],
  ['','八点五十四分二十秒。还有四十秒，过了就轮不上你了。'],
 ],[['seven-count','“林岚，最后十秒。”　接着跟她打一手'],['seven-wait','装好蓝背牌。“我这把算了。”']]);

 if(pick==='seven-wait'){
  b.goal='把这一手留给她们';
  b.where='二楼小间 · 20:55';
  yield* say({focus:'hands',hold:'dong',pose:'quiet'},[
   ['','牌盒有个小耳朵折在外面，怎么也合不上。你刚想拿指甲挑，小冬就接过去，一下给你扣好了。'],
   ['','门口的阿姨敲敲表。八点五十五。你朝她点了点头。'],
  ]);
  yield* say({focus:'table',hold:'dong',pose:'talk'},[
   ['小冬','姐，你问我呀。'],['林岚','问什么？'],['小冬','你每次想跟又不敢跟，不是都要问我一句，“有吗”？'],
  ]);
  yield* say({focus:'table',hold:'lin',pose:'close'},[
   ['林岚','以后还打吗？'],['','小冬把牌盒还给你。'],['小冬','南桥我不去了。那个事我自己跟他们说过了。'],
  ]);
  yield* say({focus:'door',hold:'lin',pose:'quiet'},[
   ['林岚','跟我。'],['','门口有人在解音箱的线。长长的一根，一圈一圈甩进屋里。'],
  ]);
  yield* say({focus:'table',hold:'dong',pose:'close'},[
   ['小冬','你上回跟我打，是我还戴牙套那年。'],['林岚','过年呢？我陪你坐了一个正月。'],['小冬','你坐我后头。'],
  ]);
  yield* say({focus:'hands',hold:'lin',pose:'quiet'},[
   ['','林岚把硬币拿起来，两张牌并在一起，顺着桌面推给你。'],['林岚','扔了。'],
   ['','你把六十退给小冬，又把池里那八十推过去。她把自己的两张也递给你。你把四张牌一起收掉了。'],
  ]);
  b.goal='跟林岚把桌子抬出去';
  yield* say({focus:'door',hold:'lin',pose:'quiet'},[
   ['','小冬捧走桌上的东西。你跟林岚一人一头，抬起桌子。快出门时，小冬从里面叫住她。'],
   ['小冬','姐，明早你几点走？'],['林岚','六点二十。怎么了？'],
  ]);
  yield* say({focus:'door',hold:'dong',pose:'talk'},[
   ['小冬','五点四十你叫我。够咱俩打几把的。'],['','桌子那头往下一沉。你赶紧拿膝盖顶了一下。'],
  ]);
  yield* say({focus:'door',hold:'lin',pose:'close'},[
   ['林岚','我打你手机？'],['小冬','你进来，往我床上挤。我没地方睡就醒了。'],
  ]);
  b.where='次日早晨 · 手机里';
  b.goal='听一条语音';
  const voice:Direction={art:'home',channel:'voice',contact:'小冬',hold:'dong',focus:'phone'};
  yield* say(voice,[
   ['','第二天，你醒来才看见，小冬五点四十七发来一条语音。'],
   ['小冬','昨晚没轮到你，下回我给你留——'],['林岚','都等你一分钟了。'],
  ]);
  return yield* end(voice,[['小冬','等我跟人家说完。'],['林岚','十。九。八。'],['','语音断在这儿。']]);
 }

 b.goal='数到林岚开口';
 yield* say({focus:'table',hold:'dong',pose:'close'},[
  ['你','十。九。八。'],['小冬','七。'],['','她赶在你前头。你俩的七叠在一块儿。'],
 ]);
 yield* say({focus:'hands',hold:'lin',pose:'talk'},[['林岚','跟。'],['','林岚把最后六十推了过去。']]);
 b.goal='翻开两家的牌';
 yield* say({focus:'table',prop:'red-show'},[
  ['','小冬一手掀开 Q♠　J♠，另一手已经伸到林岚跟前。林岚松开硬币。'],
  ['','A♣　3♣。'],
 ]);
 yield* say({focus:'hands',hold:'dong',pose:'talk'},[
  ['','小冬把那个三拿到眼前，又拿到你眼前。'],['小冬','你看见了啊。她就一张 A。'],
  ['','谁都没凑成对，A 大。林岚收走两百分，刚在桌上拢成一堆，小冬就从中间给她分开了。'],
 ]);
 b.goal='换你跟林岚打一手';
 yield* say({focus:'table',hold:'dong',pose:'quiet'},[
  ['小冬','你一百，他一百。换。'],['','你挨着墙坐下。小冬接过蓝背的牌，照你刚才的样子，先往桌上磕了两下。'],
  ['','一人 100 分，盲注 1 / 2，只打一手。不花生活费，不用暗手。'],
 ]);

 const table=sit(b,seed,memo,{title:'蓝背这一手',people:['lin'],limit:1,fair:true,
  arrival:()=>({who:'lin',move:true,words:'林岚又把那枚硬币压在了两张牌上。'})});
 let step=await table.next();
 let folded:number|undefined;
 while(!step.done){
  const page=step.value;
  // Heads-up, a public fold ends the hand immediately. Net alone would
  // confuse a won showdown with a fold or an uncalled all-in.
  if(page.kind==='table'&&page.result)folded=page.frames.find(frame=>frame.effect==='fold')?.active;
  step=await table.next(yield page);
 }

 b.where='二楼小间 · 排舞前';
 b.goal='听听林岚为什么跟了那六十';
 if(folded===0){
  yield* say({focus:'hands',hold:'lin',pose:'quiet'},[
   ['','小冬伸手收你的牌，朝姐姐抬抬下巴。'],['小冬','亮一下呗。'],['林岚','你想看？'],
  ]);
  yield* say({focus:'hands',hold:'dong',pose:'quiet'},[
   ['','你还没张嘴，小冬先认了。'],['小冬','我想看。'],['','林岚把自己的两张也反扣着交给她。'],
  ]);
 }else if(folded===1){
  yield* say({focus:'hands',hold:'dong',pose:'talk'},[
   ['','小冬收了牌，摊着手等姐姐。林岚把那枚硬币放上去。'],['林岚','拿去。'],
   ['小冬','我要这干吗？我想知道你这次怎么扔得下去。'],
  ]);
 }else{
  yield* say({focus:'table',hold:'lin',pose:'talk'},[
   ['','小冬低头看着你们摊开的四张牌。'],['林岚','这把你要是——'],['','小冬的手横过来，挡在牌上。'],
  ]);
  yield* say({focus:'hands',hold:'dong',pose:'talk'},[
   ['小冬','他问你了吗？'],['','林岚转过脸等你。你忍住了，没问。'],
  ]);
 }
 yield* say({focus:'door'},[
  ['','小冬把两副牌和筹码收进袋子。门口进来两个阿姨，一人抬起桌子一头。你刚站起来，桌子已经从三个人中间撤走了。'],
 ]);
 yield* say({focus:'door',hold:'dong',pose:'talk'},[
  ['小冬','姐，刚才我推六十，你什么时候知道我没牌的？'],['林岚','你喊七那会儿。你巴不得他快点数完。'],
  ['小冬','那我要是不喊呢？'],
 ]);
 yield* say({focus:'hands',hold:'lin',pose:'close'},[
  ['','林岚弯下腰去，把妹妹连人带椅子往墙根挪了挪，给抬音箱的人让路。'],
  ['林岚','我都想好扔哪儿了。'],['','她伸手在半空中点了一下。刚才你坐那儿发牌，弃牌堆在你左手边。'],
 ]);
 return yield* end({focus:'door',hold:'dong-seven',pose:'close'},[
  ['','音箱里，有人领着试了一遍拍子。'],['领舞的阿姨','五，六——'],['','你扭头去看小冬。她拿两只手捂住了嘴。'],
 ]);
}
