import { accepts, remember, roads, sign, type Book, type Choice, type Direction, type Face, type Scene, type Stage, type Table } from './model.js';
import { sit, watch, type Memory } from './table.js';

type Context={won:boolean;favor:boolean;training:number|null;show:boolean};
type Reply={
 hand:number; street:Table['view']['street']; price:number; opening:boolean;
 kind:'call'|'fold'|'raise'; paid:number; to:number;
};

// Only the two consecutive public action frames matter. A shove, or a price
// leaving Shen only a short raise, never gives her the three choices on the slip.
function firstReply(before:Table,after:Table):Reply|undefined{
 const bounds=before.legal?.raiseTo;
 const [offer,response]=after.frames;
 if(!bounds||!offer||!response||offer.active!==0||response.active!==1
   ||(offer.effect!=='bet'&&offer.effect!=='raise')
   ||(response.effect!=='call'&&response.effect!=='raise'&&response.effect!=='fold'))return;
 const {handNumber,street}=before.view;
 if([offer,response].some(f=>f.view.handNumber!==handNumber||f.view.street!==street))return;
 const price=offer.view.seats[0]!.committedStreet;
 const shen=before.view.seats[1]!;
 const minReRaise=price+(price-before.current);
 if(price<bounds.min||price>=bounds.max||shen.stack+shen.committedStreet<minReRaise)return;
 return {hand:handNumber,street,price,opening:offer.effect==='bet',kind:response.effect,
  paid:response.amount,to:response.view.seats[1]!.committedStreet};
}

export async function* afterShen(b:Book,seed:string,memo:Memory,context:Context):Stage{
 const {won,favor,training,show}=context;
 const wary=watch(b,'shen')>0;
 remember(b,'shen');
 b.night=7;
 b.place='hotel';
 b.where='下周二 · 小满酒店 · 晚九点';
 b.goal='下班，听一条语音';
 async function* say(cut:Direction,face:Face,text:string,choices:Choice[]=[['go','继续']],speaker=face?'沈霁':''):Stage{
  b.lines.push((speaker?speaker+'　':'')+text);
  const page:Scene={kind:'scene',cut,face,text,speaker,choices};
  const key=yield page;
  if(!accepts(page,key))throw Error('此处不能这样做');
  return key;
 }
 async function* end(cut:Direction,text:string,face:Face=''):Stage{
  b.goal='番外完';
  b.lines.push(text);
  yield {kind:'scene',cut,face,speaker:'',text,choices:[],end:'你把左手带来'};
  return 'end';
 }

 const call:Direction={focus:'phone',hold:'shen',channel:'call'};
 const message:Direction={focus:'phone',hold:'shen',channel:'message'};
 const answer=yield* say({focus:'phone',hold:'shen',channel:'voice'},'','九楼那位又来补房卡。第四回了。你把卡递过去，他提醒你，兜里有东西在震。\n\n沈霁发来一条语音。就三个字。\n“五十八。”',
  [['ring','回拨给她'],['message','打字问「什么五十八？」'],['bus','收起手机，去赶车']]);
 if(answer==='ring'){
  yield* say(call,'','电话里一阵突突突。你说了两次“喂”，缝纫机才停。\n\n“按错了。量衣服的数，我都发给自己。”\n“那我挂了。”');
  yield* say(call,'shen','哎，你左手方便带过来吗？');
  yield* say(call,'','单送一只手有点难。',undefined,'你');
  const go=yield* say(call,'shen','那就都来。穿那件白的。',[['visit','“等我一刻钟。”'],['rest','“今天真有点累。”']]);
  if(go==='rest')return yield* end({focus:'phone'},'“行。那我把毯子收了。”\n\n“什么毯子？”\n\n电话已经挂了。');
 }else{
  let visit=false;
  if(answer==='message'){
   yield* say(message,'','「左袖长。发给自己记一下的。」\n\n对面正在输入。\n\n「你穿着它吗？」\n「穿着。」');
   const go=yield* say(message,'','她拍了张店里的照片。两把凳子，桌上摊了块绿毯子。\n\n「我十点关门。」',
    [['visit','到店里去'],['rest','「今天不改，穿着挺好。」']]);
   visit=go==='visit';
  }
  if(!visit){
   b.where='下周二 · 末班车上';
   return yield* end({focus:'street'},'公交车拐弯。你用左手吊着拉环，袖口往下滑，正好盖住半块表。');
  }
 }

 b.place='tailor';
 b.where='下周二 · 新乐裁缝铺 · 九点二十';
 b.goal='试试左袖';
 yield* say({focus:'door'},'','卷帘门落了一半。你弯腰进门，听见两声脆响。沈霁把一副牌从盒子里磕了出来。');
 yield* say({focus:'counter',pose:'quiet'},wary?'shen-regret':'shen',wary?'小兜在左边。那两粒玻璃的，搁进去。\n\n……你自己搁。我把兜口缝得有点紧。'
  :training!==null?'礼拜天我说给你收一针。你真敢让我收？来，手伸直，够一下那头的粉盒。'
  :'上礼拜你试衣服，胳膊贴着裤缝。我给你量的是个立正的尺寸。');
 yield* say({focus:'hands'},'','她把粉盒推到你指尖够不着的地方。\n\n“再远一点。像你上班递房卡。”\n\n你探了探身。左腕上露出一小截晒不黑的皮肤。');
 yield* say({focus:'counter',pose:'quiet'},'shen','得放。'+(favor?'\n\n这次算我返工。你那张收条拿回去，十条裤腿还是十条。':''));
 yield* say({focus:'cuff'},'','她拿白线把袖口粗粗缝了两针。你顺口说起九楼补了四次房卡的事，等她剪断了线，才问了一句。\n\n“那牌呢？”');
 yield* say({focus:'table',pose:'close'},'shen','我想跟你打几手。');
 const plan=yield* say({focus:'table',pose:'quiet',hold:'shen'},'','“那你怎么不早说？”\n\n她把软尺抽回去，绕在手掌上。一圈，一圈。',
  [['deal','把椅子往桌边拉'],['fit','“今天只试衣服。”']]);
 if(plan==='fit'){
  yield* say({focus:'hands'},'','沈霁拿了根同色的线，把袖子改好。你们隔着台子，拿那个扁扁的粉盒当房卡。\n\n“你上班，一晚上得递多少次？”\n“算上你，大概一百七。”');
  return yield* end({focus:'counter',pose:'close'},'她绕到台子另一头，手指点了两下柜台。\n\n“九楼的。打扰了，第五回。”','shen-smile');
 }

 b.goal='陪她坐一会儿';
 yield* say({focus:'table',pose:'quiet'},'shen',won?(show?'周四南桥那桌坐满了。林岚问我能不能带个人来。你猜她要带谁？我妈。':'咱俩量的那面墙，我裁好布了。挂上去还差两寸。\n\n你说咱俩是不是有一个人扯着尺子玩的？')
  :(show?'周四就在这儿打。你先坐坐看，靠门这把会硌腿吗？':'先把你的汽水拿了。我说过，帮我搬了桌子，每礼拜一罐的。'));
 b.goal='猜她会怎么接这一手';
 const ticket:Direction={focus:'cuff',prop:'ticket'};
 yield* say(ticket,'',(wary?'你捏捏小兜，两粒袖扣碰出一声脆响。沈霁点点头。过了会儿，她又隔着布数了一遍。\n\n':'')+'粉盒底下压着张旧票。沈霁翻过来，背面画了三个小格子。\n\n接。扔。往上加。');
 yield* say({focus:'table',pose:'quiet'},'shen','林岚给我起了个外号，叫“再看一张”。\n\n一会儿你开价，我能跟、能扔、也够往上加。头一次能这么选的时候，你猜我选哪个？');
 yield* say({focus:'hands'},'','“牌还没发。”\n\n“所以现在猜。打完了我又觉得我早就知道了。”\n\n她把铅笔递给你，转身去烧水。');
 const pick=yield* say(ticket,'','一人 100 分，盲注 1 / 2，最多三手。每手打完都能停。不花生活费，不用暗手。',
  [['pick-call','在「接」下面打钩'],['pick-fold','圈住「扔」'],['pick-raise','在「往上加」下面划道线'],['blank','留空，把纸反扣回去']]);

 b.goal='陪沈霁打几手';
 const table=sit(b,seed,memo,{title:'袖长五十八',people:['shen'],limit:3,fair:true});
 let reply:Reply|undefined,settlement='';
 let step=await table.next();
 while(!step.done){
  const page=step.value;
  const key=yield page;
  step=await table.next(key);
  if(step.done||step.value.kind!=='table'||page.kind!=='table')continue;
  reply??=firstReply(page,step.value);
  const result=step.value.result;
  if(reply&&result&&reply.hand===result.handNumber){
   const hero=result.seats.find(s=>s.seatIndex===0)!;
   const shen=result.seats.find(s=>s.seatIndex===1)!;
   const pot=hero.potWon&&shen.potWon?'底池平分':hero.potWon?'你收池 '+hero.potWon+' 分':'沈霁收池 '+shen.potWon+' 分';
   settlement=(hero.returned?'退回你 '+hero.returned+' 分。':'')+pot+'，你这手 '+sign(hero.net)+'。';
  }
 }

 b.where='下周二 · 新乐裁缝铺 · 打烊前';
 b.goal='试试改好的衬衫';
 if(!reply){
  yield* say({focus:'cuff',prop:'ticket-back'},'','沈霁把票摊在柜台上，指指露出来那面。「西裤熨烫」，日期是三年前。\n\n“还留着呢。这人走的时候没拿裤子。”\n“他穿什么走的？”');
  yield* say({focus:'table',pose:'quiet'},'shen','……我明天得问问我妈。\n\n哎，先别翻。说好了，三样都能选才算。票搁我这儿，下回接着来。');
 }else{
  const {hand,street,price,opening,kind,paid,to}=reply;
  const record='第 '+hand+' 手 · '+roads[street]+'，你'+(opening?'下注 ':'加到 ')+price+'，沈霁'+
   (kind==='call'?'补了 '+paid+' 分。':kind==='fold'?'弃牌。':'加到 '+to+'。');
  b.notes.push('袖长五十八 · '+record+settlement);
  // The mark belongs to the player. Shen's actual reply stays in the public
  // recap. A slip left face down never reveals either side of the paper.
  const slip:Direction=pick==='blank'?{focus:'table'}:
   {...ticket,mark:pick==='pick-call'?'call':pick==='pick-fold'?'fold':'raise'};
  yield* say(slip,'',record+settlement+'\n\n'+(kind==='call'?(paid<=4?'沈霁拿铅笔尖在桌上点了点。\n“我当时真想扔的。后来一看，才差 '+paid+' 个。”':'“我都把牌拢齐了。又去数了数你手边那摞。”\n她把铅笔夹回耳朵上。“数完了，手也伸出去了。”')
    :kind==='fold'?'“就那把。你手里到底是……”\n沈霁把牌盒往你那儿推了推。“算了。你肯定瞎说。”'
    :'“你要问我为什么又加，得趁现在。”\n“晚点儿呢？”\n“晚点儿我就能编出个特别有道理的。”'));
  if(pick==='blank'){
   yield* say({focus:'cuff'},'','你把纸推了过去，格子朝下。沈霁把纸压回粉盒下面。她没翻。');
  }else if(pick==='pick-'+kind){
   yield* say(slip,'','她把票举到灯前照了照。\n\n“你真觉得我有那么好猜啊？”\n“胳膊其实也就两条，你还量错一条。”');
   yield* say({focus:'table',pose:'close'},'shen-smile','她伸手来抓你左腕。你换了只手给她。她低头笑了。',undefined,'');
  }else{
   yield* say({...slip,focus:'hands'},'','你把铅笔倒过来，橡皮只剩硬邦邦的一颗。\n\n“别擦。下回再拿出来哄你下注。”');
   yield* say({focus:'table',hold:'shen-regret',pose:'close'},'','她在旁边写了一行小字，笔尖把纸戳了个眼。\n\n“什么字？”\n“我也猜错了。”');
  }
 }
 yield* say({focus:'fan'},'','她把那两针白线挑开。窗台上的电扇摇过来，把你胳膊上的断线吹跑了。\n\n过了会儿，她抖开改好的衬衫，等你穿好。\n\n“劳驾。开一张房卡。”');
 const door=yield* say({focus:'cuff',prop:'sleeve'},'','你从口袋里抽出公交卡递过去。这回袖口刚好停在腕骨上。\n\n沈霁在量衣单上把五十八划掉，改成了五十九。',
  [['again','“下次拿什么过来试？”'],['hand','把左手又递给她'],['home','替她把门拉下来']]);
 if(door==='again')return yield* end({focus:'counter',pose:'quiet'},'“星期三，九点。”\n\n“我问带什么。”\n\n“你自己。衣服爱穿哪件穿哪件。”','shen');
 if(door==='hand')return yield* end({focus:'cuff',pose:'close'},'她把你的手翻过来，拇指在你掌心蹭了一下。蹭下一小块蓝粉笔灰。\n\n“右手。”','shen');
 return yield* end({focus:'door'},'门拉得只剩一条缝，里面的人隔着铁皮叫你。你又蹲下来。\n\n“开一张。”\n\n门缝里伸出两根手指。\n\n“又落屋里了。”');
}
