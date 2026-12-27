import { transcript } from './direction.js';
import { askedAboutBackRow } from './voices.js';
import { accepts, nameOf, remember, type Book, type Choice, type Direction, type Face, type Scene, type Stage } from './model.js';
import { abilityRisk } from './suspicion.js';
import { sit, watch, type Memory } from './table.js';

type Context={accomplice:string;cue:'front'|'bird'|'snap'|'count'};
const title='再来一个';
const bell:Direction={art:'bell',focus:'table'};
const door:Direction={art:'curtain',focus:'door'};

export async function* afterZhu(b:Book,seed:string,memo:Memory,{accomplice,cue}:Context):Stage{
 remember(b,'zhu');
 b.night=7;
 b.place='backstage';
 b.where='下周二 · 梧桐小剧场';
 b.goal='去最后一排找座位';

 async function* say(cut:Direction,face:Face,text:string,choices:Choice[]=[['go','继续']],speaker=nameOf(face)):Stage{
  const page:Scene={kind:'scene',cut,face,text,speaker,choices};
  b.lines.push(transcript(page));
  const key=yield page;
  if(!accepts(page,key))throw Error('此处不能这样做');
  return key;
 }
 async function* end(cut:Direction,text:string,face:Face=''):Stage{
  b.goal='番外完';
  const page:Scene={kind:'scene',cut,face,text,speaker:'',choices:[],end:title};
  b.lines.push(transcript(page));
  yield page;
  return 'end';
 }

 yield* say(door,'','最后一排，靠门那把椅子上贴了张纸，写着「贵宾」。底下露出半个「修」字。\n\n你一坐，椅子往下矮了一截。');
 yield* say({...door,pose:'close'},'zhu','哎哎哎，坐旁边那把！\n\n礼拜天我在你袖扣里看见你坐最后一排，就想照样给你摆一回。\n谁知道我们这儿的椅子这么不争气。');

 let own=false;
 if(cue==='front'){
  yield* say({focus:'console',parts:['','祝铃']},'zhu','音响旁边还贴着「等它离地」。祝铃把纸揭下来，背面也有四个字。「再来一个」。\n\n我妈上礼拜给你派的活儿。她还问我，你到底喊没喊。我说，妈，台底下那么多人，我哪听得出来啊。');
 }else if(cue==='bird'){
  yield* say({focus:'hands',parts:['祝铃','','祝铃']},'zhu','你上回等毛豆，等了十一秒。我回去试了试。\n\n她把手按在膝盖上。过了一会儿，肩膀往下一塌。\n\n到这儿我就想鞠躬了。才四秒。');
 }else if(cue==='snap'){
  yield* say({focus:'hat'},'zhu','上回你弹那张纸，台下有个小孩喊“我看见啦”。散场我特地问他看见什么了。\n\n他说他爸回来了。');
 }else{
  yield* say({focus:'console',parts:['','祝铃']},'zhu-hurt','踏板旁边盘着根新线。\n\n线钱我给了。师傅问上回是不是在试音，我说是。他把脚底下这块板也给我带来了。今天归我踩。');
  own=(yield* say({focus:'console',hold:'zhu-hurt'},'','祝铃踩下踏板。钢琴的第一个音刚出来，她就抬了脚。',
   [['own','“是我按早了。师傅来，我自己说。”'],['step','帮她把线从鞋跟底下拎出来']]))==='own';
  if(own)yield* say({focus:'door',pose:'quiet'},'zhu','他一会儿来锁门。你可别跟他说我……\n\n哎。试音那句我自己说。');
  else yield* say({focus:'hands',hold:'zhu'},'','祝铃试踩了两下，又把踏板往自己这边挪了一寸。');
 }

 b.goal='试一只上菜铃';
 yield* say(bell,'','你走到台口。桌上摆着一只跟小满酒店传菜口一样的铃。祝铃把十块钱的价签抠下来，贴在自己指甲上。');
 yield* say({focus:'table',pose:'close'},'zhu','端鱼的，借我四个字呗。再、来、一、个。\n\n明晚有场婚宴，我想把这声儿搁最后一排。上回我刚说“下面请看”，有个大伯就开始打包。\n还给我装了六个馒头。');
 yield* say({focus:'console',parts:['你','祝铃',''],pose:'quiet'},'zhu','你自己录一个呗。\n\n有一版了。你先听听。红的录，白的放。铃接在白的上头。\n\n她拿了个矿泉水瓶盖，反扣在红键上。');

 const choices:Choice[]=[['plain','发牌，打普通德州']];
 if(b.powers&&watch(b,'zhu')<3)choices.push(['cuff','“那我这袖扣，也准用？”']);
 choices.push(['listen','“我就听听，你按。”'],['out','“先走了。声音也不借。”']);
 yield* say({focus:'table'},'zhu','陪我排一遍？咱俩打德州。散桌谁的分多谁按铃。一样多就一块儿按。\n\n我看看这声儿能不能叫你回头。我好趁你回头，把……\n哎呀，差点又说了。');
 const plan=yield* say({focus:'table',hold:'zhu'},'',
  (b.powers&&watch(b,'zhu')>=3?'祝铃看了一眼你的袖口。你把扣子摘下来，收进口袋。\n\n':'')+
  '一人 100 分，盲注 1 / 2，最多两手。打完一手就能停。不花生活费。',choices);

 async function* caretaker():Stage{
  if(own){
   yield* say({focus:'door',hold:'zhu',parts:['','你','祝铃']},'zhu','师傅拎着钥匙进来了。祝铃往你身后躲了半步。\n\n师傅，礼拜六是我按早了。\n\n那个……试音那句是我瞎说的。',undefined,'');
   yield* say({focus:'door',hold:'zhu',parts:['音响师傅','']},'','嗯。你们俩谁的车？地库快关了。\n\n你俩一起摇头。他拎着一大串钥匙，又叮叮当当地走了。');
  }
  return 'go';
 }
 async function* goodbye():Stage{
  yield* caretaker();
  return yield* end({focus:'door',hold:'zhu',parts:['祝铃','','']},
   '端鱼的，帮我把门……\n\n她自己跑了半个场，伸手替你拉开门。\n\n你俩一齐低了头。门槛上，毛豆慢悠悠地收了收尾巴。','zhu');
 }
 if(plan==='out'){
  yield* say({focus:'console',parts:['祝铃',''],pose:'quiet'},'zhu','哦。好。\n\n她把那只瓶盖又按紧了一点。');
  return yield* goodbye();
 }

 let continuation:'second'|'left'|'bust'|'listen'='listen';
 let press:string;
 if(plan==='listen'){
  yield* say({...door,parts:['','祝铃']},'zhu','祝铃收起整副牌，反手把一只纸杯扣在铃上。\n\n你坐第一排听。差不多就是主桌。');
  press='祝铃隔着杯底拍了一下。';
 }else{
  if(plan==='cuff'){
   yield* say({focus:'cuff',art:'cufflinks'},'zhu',watch(b,'zhu')
    ?'上回在化妆间，光顾着盯你那只手了。今天换你盯我的。\n\n别让我再逮着啊。'
    :'行。偷看、读牌、换牌，你会什么用什么。\n\n我就想看看你忙着藏自己的手，还有没有空盯我这只。');
  }
  b.goal='收桌时，分多的人按铃';
  const table=sit(b,seed,memo,{title,people:['zhu'],limit:2,fair:plan==='plain'});
  let step=await table.next();
  // Old tells survive a masked command. Remember only what she saw here,
  // and only after the table has successfully applied the player's input.
  let seen:'peek'|'read'|'swap'|undefined,covered=false;
  while(!step.done){
   const page=step.value;
   const key=yield page;
   const trick=page.kind==='table'?abilityRisk(page,b,key):null;
   step=await table.next(key);
   if(trick?.hidden)covered=true;
   else if(trick)seen=trick.ability;
   if(page.kind==='table'&&page.result?.handNumber===1){
    continuation=key==='next'?'second':accepts(page,'next')?'left':'bust';
   }
  }

  const net=step.value;
  b.goal='听听铃声从哪儿来';
  if(net>0){
   yield* say({focus:'hands',hold:'zhu'},'','你赢了 '+net+' 分。祝铃把铃推到你手边。手指头还勾着底座。你看她一眼，她才松手。');
   press='你按下去。';
  }else if(net<0){
   yield* say({focus:'hands',parts:['','祝铃']},'zhu','祝铃赢了 '+(-net)+' 分。她把最上面那枚筹码放在铃上。\n\n这位，替我按。');
   press='祝铃往那枚筹码上一拍。';
  }else{
   yield* say({focus:'hands',hold:'zhu'},'','一人还是一百分。铃顶只有一枚硬币大。你俩的食指在上面挤了半天，谁也不肯垫在底下。');
   press='“一，二……”\n数到二，两根手指一起按了下去。';
  }
  if(seen){
   const glimpse={
    peek:'手腕往里点。对。刚才你那镜面一闪，我连自己牙缝里那根菜都瞧见了。',
    read:'你指缝里刚才也有个红点儿。吓我一跳，还以为我碰着录音了。',
    swap:'你袖口刚才啪的那一下，能借我吗？我这铃就差那么一声。'
   };
   yield* say({focus:'cuff',pose:'quiet'},watch(b,'zhu')>=3?'zhu-hurt':'zhu',glimpse[seen]);
  }else if(covered){
   yield* say({focus:'hands'},'','你把指缝里那点碎纸搓成一粒，塞进兜底。');
  }
 }

 b.goal='最后一排';
 yield* say({...bell,parts:['','录音']},'',press+'眼前的铃没响。最后一排倒是有人扯着嗓子喊了起来。\n\n再来一个！小铃，停车券是不是得走之前扫啊？');
 yield* say(door,'','你回头的时候，那把坏椅子自己翻了起来。\n\n再转回来，桌上多了个塑料袋。袋口压在铃底下。里头整整六个馒头，还冒着热气。');
 yield* say({focus:'console'},'zhu','我妈特意给我录的，说随便放。她那句停车券跟得太紧了。我一剪，“个”字就没了。\n\n你听。“再来一。”\n\n……你要不要装两个？');
 if(accomplice==='trade'){
  yield* say({focus:'hands',parts:['你','祝铃']},'zhu','上次是鸡腿，这次两个馒头。你这儿的工钱越发越少了。\n\n你摸摸底下那俩。里头夹的什么？');
 }else if(accomplice==='tell'){
  yield* say({focus:'table',parts:['你','祝铃']},'zhu','那天新娘她妈在门外哭，也是演的。你俩能搭个班。\n\n那我得先问她。给闺女哭，跟给我哭，能是一个价吗？');
 }else{
  yield* say({focus:'table',parts:['祝铃','你','祝铃']},'zhu','上回你帮我说“戒指找到了”，都不用跟我对词。\n\n戒指确实找到了。就在她手上。\n\n……对哦。');
 }
 if(continuation==='second'){
  yield* say({focus:'table',parts:['祝铃','你']},'zhu','就用刚才那个劲儿。第一把收完，你自己还要了一把呢。\n\n我要的是再发两张牌。');
 }else{
  yield* say({focus:'table',pose:'quiet'},'zhu',continuation==='left'
   ?'我刚想再洗一遍牌，你就收工了。要你喊“再来一个”，是不是得再夹块肉？'
   :continuation==='bust'?'分全在一边了。我还在这儿竖着耳朵等你说“再来一把”。\n\n……这段排漏了。'
   :'上回有个客人听完，特地过来问我，停车券在哪儿领。');
 }

 b.goal='这四个字借不借？';
 const permission=yield* say({focus:'console',pose:'close',parts:['','祝铃']},'zhu',
  '她捏着瓶盖，没拿起来。\n\n就明晚那一场。最后一排，放一遍。别人以为真有客人舍不得我走，我就能把最后那半分钟演完。成吗？',
  [['plant','“装台下有人喊吧。只准这一次。”'],['named','“先告诉大家是录音。我就录。”'],['live','“我坐最后一排喊给你听。别录。”'],['no','“不录。我也不喊。”']]);
 if(permission==='no'){
  yield* say({focus:'console',parts:['祝铃','','祝铃']},'zhu','行。\n\n祝铃拿胶布把瓶盖粘死了。手肘一不小心磕在铃上，空厅里又响起一声“再来一个”。\n\n妈，知道了知道了，停车券我扫过了。');
  return yield* goodbye();
 }
 if(permission==='live'){
  yield* caretaker();
  b.goal='坐到最后一排';
  yield* say({focus:'hands',hold:'zhu'},'','祝铃拔下录音机的电池，装进一只空纸杯，交到你手上。\n\n你挨着坏椅子坐好。她跑回台口，朝你做了一个谢幕的手势。');
  if(plan!=='listen'&&askedAboutBackRow(memo.get('zhu')?.spoken)){
   yield* say({...door,parts:['你','祝铃'],pose:'quiet'},'zhu','你说你妈以前就站这儿？\n\n嗯。她不敢坐，怕中途站起来挡着人家。');
  }
  yield* say({...door,parts:['你','','你']},'','再来一个！\n\n她提着裙摆往前走了两步，把手拢在耳朵旁边。你站了起来。\n\n再来一个！');
  yield* say({art:'curtain',focus:'hands',pose:'close'},'zhu','听见了。头一遍就听见了。\n\n等着啊。给你演个婚宴不让演的。太慢了，他们催我撤桌子。');
  return yield* end({art:'curtain',focus:'hands'},'她把一小张白纸折成鸟，放在手背上等。\n\n你坐得太远，看不见它是什么时候开始呼吸的。\n\n过了很久，你才发现自己也在跟着它，一起一伏。');
 }

 if(permission==='plant'){
  yield* say({focus:'console',parts:['','你','祝铃']},'zhu','她拧了两圈瓶盖，才想起来它是扣在按钮上的。红灯亮了。\n\n再来一个！\n\n好。就这遍。你别再说了，再说我又想挑。');
 }else{
  yield* say({focus:'console',parts:['祝铃','','祝铃']},'zhu','我能把“录音”俩字搁最后说吗？\n\n你把瓶盖往下一按。\n\n好好好。放前头。让我想句好听的。');
  yield* say({focus:'hands',parts:['祝铃','','你']},'zhu','各位，接下来给大家放一段录音。请一位今晚没能来吃席的朋友点个节目。\n\n她把瓶盖拿走，等红灯亮了，才把手递到你面前，掌心朝上。\n\n再来一个！');
 }
 yield* caretaker();
 b.where='下周三 · 婚宴散场以后';
 b.goal='祝铃的收工消息';
 const voice:Direction={focus:'phone',channel:'voice',art:'home'};
 const message:Direction={focus:'phone',channel:'message',art:'home',hold:'zhu',parts:['','祝铃']};
 if(permission==='plant'){
  yield* say(voice,'zhu','放了。真有人回头。\n\n传菜的小哥一路小跑过来，问哪一桌还要一个。我慌得一指，指的我自己这桌。');
  return yield* end(message,'她发来一张照片。桌上两盘一模一样的清蒸鲈鱼。\n\n声音删了。端鱼的，你们这儿员工买菜打几折啊？','zhu');
 }
 yield* say(voice,'zhu','我一字没改啊。放一遍，删了。\n\n主桌那个阿姨听完，让我等会儿再走。她去找服务员了。');
 return yield* end(message,'两只打包盒。盒盖上用记号笔写着「没来那位」。\n\n我能不能先吃个鸡翅膀？','zhu');
}
