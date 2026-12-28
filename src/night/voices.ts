import type { Beat, Place, Who } from './model.js';
import type { PublicGameEvent } from '../core/public-events.js';
import type { ActionEvidence, PublicOutcome } from '../agents/table-memory.js';

type Action=Extract<PublicGameEvent,{type:'playerActed'}>;
type Setting={present?:readonly Who[]; fitting?:boolean; sisters?:boolean};
// The director only receives witnessed actions, never the deck or either player's private read.
type Pair=readonly [question:string,reply:string];
// Offered alongside the existing conversation. The person who brought
// this story to the table may have folded before the question comes up.
const late:Partial<Record<Who,{street:'turn'|'river';pair:Pair}>>={
 kai:{street:'turn',pair:['换你叫早，怎么叫？','先生，婚车走了。……醒了吧？']},
 shen:{street:'river',pair:['拿七的还让来吗？','来啊。坐我对面。坐旁边我骂她还得扭头。']},
 zhu:{street:'turn',pair:['新娘真跑，你拦吗？','拦一下。得让她换双鞋。车库那坡我摔过。']},
 lin:{street:'river',pair:['十二条回复你都看了？','第九条你写的“给我添麻烦了”。我看了两遍。']},
 su:{street:'turn',pair:['您那三回到底找谁？','你。劳驾，这回别给我转了。']},
};
export function askedLate(w:Who,spoken?:ReadonlySet<string>){
 const pair=late[w]?.pair;
 return !!pair&&!!spoken?.has(pair[1]);
}
export function lateQuestion(w:Who,street:string,spoken:ReadonlySet<string>){
 const subject=late[w];
 if(!subject||askedLate(w,spoken))return;
 if(street===subject.street||street==='river')return subject.pair;
}
const conversations:Record<Who,Pair[]>={
 kai:[
  ['你赢了请不请宵夜？','请啊，楼下有家免费的。你单位。'],
  ['明天闹钟定几个？','我手机一个，你一个。你比较管用。'],
  ['钥匙借我一晚上？','车给你，头盔给我。我垫着睡。'],
  ['上次搬家，电饭锅呢？','你说那口煮过袜子的？我没敢拿。'],
  ['你怎么又剪这么短？','理发店充五百送的。下回你替我去。'],
  ['干嘛老扣着手机？','客户催车。你别跟我一块儿催啊。'],
  ['你说我能当上领班吗？','能。上任以后别管我叫先生，瘆得慌。'],
  ['还记得咱那房东吗？','他可记得你。昨天还问我要窗帘钱。'],
 ],
 shen:[
  ['你盯着我的手干吗？','你一捏牌，袖口就勒。散了我再放放。'],
  ['你也给扑克牌量尺寸？','我给桌布量。你胳膊先挪开。'],
  ['扦裤脚打折吗？','打呀。再问给你打三道褶。'],
  ['给我也留张椅子？','周四只招姑娘。你来修门倒是行。'],
  ['怎么有股糊味？','坏了！……没事，熨斗关了。吓死我了。'],
  ['忙完去哪儿吃？','街角那家。千万别点他家的鱼。'],
  ['老板，能借根针吗？','能借。还的时候连线一起还，省得我穿。'],
  ['你今天几点关门？','打完就关。你是不是收了我妈的钱？'],
 ],
 lin:[
  ['你是不是知道我拿什么？','不知道。我知道你还剩多少。'],
  ['你一直盯着我干吗？','你挡钟了。'],
  ['我好猜吗？','你没开口之前，不好猜。'],
  ['转硬币能练出来吗？','我拿洗衣房的代币练的。掉下去不心疼。'],
  ['电扇够用吗？','有台不会摇头，全程指定吹我一个。'],
  ['你带团也这样？','我举旗你就跟了？那倒好办。'],
  ['换我带团，能行吗？','先从数人头学起。别落下司机。'],
  ['你平时怎么消气？','游泳。手机留岸上。'],
 ],
 mo:[
  ['叔，您能教我一招吗？','先吃口饭。你一饿就老想一把解决。'],
  ['昨晚那锅汤还有吗？','收着呢。你要一碗，还是想泡饭？'],
  ['您年轻时也打？','打。输的人给全班削土豆。'],
  ['您老跟着不累啊？','干咱这行的，不揭锅盖睡不着。'],
  ['食堂能加个菜吗？','你替我切，我就给你加。'],
  ['怎么不用杯盖？','小徒弟拿去压酸菜了。'],
  ['今天谁洗碗？','嗬，想得挺远。先把手里这两张看好。'],
  ['您几点上班？','灯一亮我就得走，别等我。'],
 ],
 zhu:[
  ['能让这堆变两堆吗？','能。你拿走一半，我拿走一半。'],
  ['毛豆也接私活？','它比我贵。新人想跟我拍照还得抱着它。'],
  ['演砸了怎么办？','鞠躬。鞠得够久就有人鼓掌。'],
  ['你还会变什么？','我能把星期一变成星期二。给我一天。'],
  ['哪只手里有东西？','这一只。另一只也有，你别摸！'],
  ['上台之前吃饭吗？','不吃。吃完腰带扣不拢。'],
  ['你也怕鸽子？','我怕它乱飞。尤其是新娘盘头那种。'],
  ['能教我一手吗？','闭眼。数到十。我先走了。'],
 ],
 su:[
  ['你们这儿常缺人？','缺不缺，看是谁来问。'],
  ['手机也要交？','拿着呗。别开摄像头就行。'],
  ['我也得喊你姐吗？','别。喊姐的十个有九个想赊账。'],
  ['这茶能续吗？','能。看你想喝茶，还是想拖时间。'],
  ['你认识阿凯多久了？','有两辆车那么久，都骑坏了。'],
  ['墙上的钟准吗？','快五分。省得人家误了末班车。'],
  ['你平时也下场？','等别人把账结清了，偶尔。'],
  ['打完还有下一桌吗？','你先打好这桌。'],
 ],
};
// The same people talk differently the second time we meet. Nobody at the
// hotel can know about a hand at the bridge unless they actually played it.
const oldCard:Pair=['你名片怎么垫椅脚了？','那是去年的。背面还有我原来的地址。'];
export const askedAboutCard=(spoken?:ReadonlySet<string>)=>!!spoken?.has(oldCard[1]);
const bridge:Pair[]=[
 oldCard,
 ['茶喝不惯？','烫。……凉啦？你先喝。'],
 ['你车停哪儿了？','巷口。下楼别走后门，那儿黑。'],
 ['你手机响了。','闹钟。以前这点儿得去收车。'],
 ['干吗老叫我师傅？','穿成这样我还敢喊你外号？'],
 ['口袋里还有糖吗？','伸手。啧，怎么就剩糖纸了。'],
 ['要不咱先回去？','你想走啊？行。你等我拿个东西。'],
 ['明早还打电话吗？','七点。咱俩谁也别装睡。'],
];
const tailoring=(together:boolean):Pair[]=>[
 ['我这领子歪吗？','你把脖子摆正了我看看。嗯，歪。'],
 together?['你俩刚才还在吵架呢。','吵完啦。她茶里我还放两颗糖呢。']:
  ['她那杯茶你还留着？','倒了干吗？两块糖呢。'],
 ['帘子上的洞补了吗？','我绣了个八。你下回仔细看。'],
 together?['你干吗往桌子底下看？','我踢了她两脚。你脚不疼吧？']:
  ['椅子给她收了？','别。她包还在底下，进了水又赖我。'],
 ['门怎么关不上？','先管窗吧，雨都飘到我裤腿上了。'],
 ['我要买条领带。','找林岚。她带团去过三十家丝绸厂。'],
];
const fittingTalk:Pair[]=[
 ['我这胳膊能弯吗？','弯。线崩了算我的。你别连桌布一块儿拽。'],
 ['你坐那边看得见票吗？','看得见。你那胳膊往旁边挪挪，我还能看清字。'],
 ['那粉盒呢？','拿远点了。你一伸手就够着，我量什么呀。'],
];
const meeting=(together:boolean):Partial<Record<Who,Pair[]>>=>({
 lin:[
  together?['笔能还我了吗？','不行。还得防她顺走。']:
   ['现在能还我笔了吧？','那你帮我找根皮筋。'],
  ['你头发松了。','那你帮我按住这张纸。'],
  ['跟你妹学的牌？','我教她的。后来她嫌我打得慢。'],
  ['沈霁想要多大的桌子？','六人。她说给我留了个面壁的位。'],
  together?['你看几点了？','你问她。她比咱俩都着急。']:
   ['你一直看门口干吗？','她停车券还在我这儿。'],
  ['你真舍得赢我？','舍得。搬桌子我有的是力气。'],
  ['电扇还要吗？','要。给她店里搬一台。'],
 ],
 su:[
  ['还有空在这儿坐着？','车就在楼下。你呢？'],
  ['这纸谁写的？','这会儿还没签名，谁写的都不算。'],
  ['周四最晚能待到几点？','十点。收椅子的时候算我的。'],
  ['壶里没水了。','你们酒店。你告诉我干什么？'],
  ['你怕不怕林岚？','我怕她把我车牌发她们导游群。'],
  together?['林岚头上那支笔……','你要笔？我有。蓝的还是黑的？']:
   ['林岚把我的笔带走了。','你们前台也有丢东西的时候啊？'],
  ['白衬衫有名字。','我知道。叫顺嘴了，改不过来。'],
 ],
});
const warnings:Record<Who,string>={
 kai:'腕子上那点亮光，晃得我直眨眼。',shen:'把袖子再卷一寸。两边都卷。',
 lin:'刚才手腕那一下，你能再来一遍吗？',mo:'袖口卷起来。回头有人找碴，我好替你说话。',
 zhu:'你这手势，在哪个后台学的？',su:'手搁桌面上。照得到的地方。',
};
// Net is already known from settlement, even if the cards stayed face down.
// A lost pot says nothing about whether the player made a bad decision.
const afterSwing:Record<Who,[string,string]>={
 kai:['你以前也这样，一赢就先摸口袋。','你要骂人就骂，别憋成上回那样。'],
 shen:['先别拢！摆着挺好看，我想记一下配色。','分两摞放吧。看起来多点，真的。'],
 lin:['嗯。数完了就坐好。','吸气。你刚才一直没呼气。'],
 mo:['啧，这一勺还真不小。','别急着往回捞。手边那杯水先喝了。'],
 zhu:['鞠躬呀，站起来！这边也有观众。','别看我。你看我，我就想给你变回来。'],
 su:['数清楚。少一张也得当面说。','歇一会儿？不用问我，椅子又不收租。']
};
const backRow:Pair=['你老看最后一排干吗？','门就在那儿。以前我妈送外卖，进来站两分钟就得走。'];
const rehearsal:Pair[]=[
 backRow,
 ['你给这铃开工资吗？','一晚上十块。它要是敢迟到，明天就换碟子。'],
 ['演出完最想听什么？','“小祝，钱打过去了。”我的要求很低的。'],
];
export function askedAboutBackRow(spoken?:ReadonlySet<string>){return !!spoken?.has(backRow[1])}
export function isStoryExchange(who:Who,question:string,reply:string):boolean{
 const extra=late[who]?.pair;
 if(extra?.[0]===question&&extra[1]===reply)return true;
 const pair=who==='kai'?oldCard:who==='zhu'?backRow:undefined;
 return !!pair&&question===pair[0]&&reply===pair[1];
}
export function conversation(w:Who,place:Place,people:Who[],seen:Set<string>,suspicion:number,last:PublicOutcome|null,setting:Setting={}):Pair{
 if(setting.sisters&&w==='lin')return ['你俩小时候也打？','躲被窝里打。她一笑，手电筒就照到天花板上去了。'];
 if(suspicion>=2&&!seen.has(warnings[w]))return ['你看我手干吗？',warnings[w]];
 if(last){
  const reply=afterSwing[w][last.net>0?0:1];
  if(!seen.has(reply))return [last.net>0?'我刚赢了 '+last.net+'，瞧见没？':'刚那把亏了 '+(-last.net)+'……',reply];
 }
 // A busted seat changes who's in the room, not which table this is.
 // Keep the local topics, replacing only lines that require a listener.
 const together=people.every(person=>!setting.present||setting.present.includes(person));
 const local=place==='backstage'&&w==='zhu'?rehearsal:
  place==='bridge'&&w==='kai'?bridge:
  setting.fitting&&w==='shen'?fittingTalk:
  place==='tailor'&&people.includes('lin')&&w==='shen'?tailoring(together):
  place==='side-room'&&people.includes('su')&&people.includes('lin')?meeting(together)[w]:undefined;
 const options=local??conversations[w];
 return options.find(([,reply])=>!seen.has(reply))??options[0]!;
}

// A line is tied to the last speaker's own public action. It must stay true in a multiway pot.
const remarks:Record<Who,Record<Action['kind'],string>>={
 kai:{fold:'你们打，我活动活动脖子。',bet:'哎，手滑。就下这么多吧。',raise:'你别管我怎么数的，够就行。',check:'别催，脑子还没热。',call:'跟。你先别笑，我知道规矩。'},
 shen:{fold:'这一手我先不看了。',bet:'好了。我先开。',raise:'原来那个数我不喜欢。',check:'我敲过啦。刚才你没听见？',call:'等我排一排。嗯，数对了。'},
 lin:{fold:'我不要。',bet:'这个价。',raise:'还跟吗？',check:'过。别替我敲第二回。',call:'跟。手可以拿开了。'},
 mo:{fold:'省点，够买两根葱了。',bet:'来吧，凑个热闹。',raise:'我也试试当回东家。',check:'先歇歇。',call:'我就想看个究竟。'},
 zhu:{fold:'掌声呢？我退场了耶。',bet:'三、二、一！',raise:'前排加座。',check:'等一下，我手里还有个纸团。',call:'我来捧个场。'},
 su:{fold:'这手先到这。',bet:'今天我开个价。',raise:'再添点。',check:'不着急。',call:'好，先跟上。'},
};
const moods:Record<Who,string[]>={
 kai:['阿凯拿钥匙圈套在小指上，差点砸到桌面。','他把手机扣下，屏幕沿儿还亮着。','阿凯伸手去掏兜，摸出一颗椰子糖。','他嘴里咬着块糖，半边腮鼓起来。','他把椅子扳正。没过两秒，又靠到了椅背上。','阿凯对着指甲缝里的机油哈了口气。','他用鞋尖把地上的纸屑拢成一小堆。','他拿胳膊撑着下巴，眼皮直打架。'],
 shen:['沈霁捋起两只袖口，右边又掉了下来。','她拿纽扣去比筹码的厚度。','她坐得笔直，使劲抿着嘴角。','沈霁捻掉桌布上粘着的一根线头。','她把又掉下来的那截袖口别了起来。','沈霁拿下巴抵着双手，朝门口瞟了一眼。','她把手机上的计算器关了。','沈霁眯起一只眼，从桌边看过去。'],
 lin:['林岚转硬币的手停了一拍。','她盯着你握牌的指节。','她伸手把盘起来的头发又往上拢拢。','硬币绕过无名指，又回到拇指上。','手机震了两下，她按下拒接。','林岚看了一眼时间。','她把硬币往桌沿一扣。','林岚用指甲划着桌布的绣边。'],
 mo:['莫叔腾出一只手，捧住搪瓷缸。','他擦了擦眼镜，对着灯看。','莫叔的膝盖晃悠了两下，桌子也跟着晃。','他把外卖单和记分纸调了个位置。','莫叔用拇指掐了下自己虎口。','他张嘴打了个哈欠，又赶紧拿手挡住。','莫叔摸了摸围裙里的钥匙。','他把茶缸往旁边推了推。'],
 zhu:['祝铃握住一枚筹码，摊手，筹码还在。','她拿小指悄悄碰了一下帽檐。','祝铃拍了拍外套上的鸽子毛。','她把十根手指轮流活动了一遍。','她试着让一枚筹码立起来。','祝铃捂住嘴，没忍住，笑出了声。','她朝门外打了个响指。','她把袖口里的亮片抖掉了。'],
 su:['苏蔓低头给一条消息点了个赞。','她用鞋尖把插座推远了些。','苏蔓按灭手机屏幕，又打开。','她把纸巾撕成了两半。','她看着门外，朝人点了点头。','苏蔓把手机调成静音。','她用食指点着桌布，嘴里念念有词。','她往椅背上靠了靠。'],
};
// Let a gesture pick up a prop already established in the scene. No tell
// depends on the strength of either hand, the runout, or a hidden trick.
const laterGestures:Partial<Record<Who,string[]>>={
 kai:[
  '阿凯鞋尖顶住椅脚，压住那两张名片。',
  '阿凯摸出一颗糖，没剥，又塞了回去。',
  '阿凯拿起车钥匙，拇指刮着上面的锈。',
  '门一响，阿凯就往你身后看。',
 ],
 shen:[
  '沈霁挪了挪椅子，正好挡住两只脚。',
  '沈霁给林岚添了茶，给自己倒了白水。',
  '沈霁拿软尺拦住一枚滚远的筹码。',
 ],
 su:[
  '苏蔓把那张纸往回抽了半寸。',
  '苏蔓看了看表，把手机倒扣在纸上。',
  '苏蔓把纸角抚平，松开，又翘了起来。',
 ],
 lin:[
  '林岚抬手，把头发里的笔插紧了。',
  '林岚拿硬币压住纸角。',
  '林岚把椅子往你这边挪了点。'
 ],
};
const fittingGestures=[
 '沈霁伸手要替你捋袖口，半路拐了个弯，去拿铅笔。',
 '沈霁把粉盒又往远处推了一指。',
 '沈霁把软尺绕回手上，留了个头给你。',
];
const release:Record<Who,[words:string,move:boolean]>={
 kai:['阿凯把钥匙往兜里一塞，腾出两只手推筹码。',true],
 mo:['都在这儿了。',false],
 shen:['沈霁把最后一枚推过去，又伸手把它摆正。',true],
 lin:['全下。你慢慢数。',false],
 su:['苏蔓松开手，等那枚筹码自己躺倒。',true],
 zhu:['好啦。两只手都空了。',false],
};
const returnLines:Partial<Record<Who,Record<'fold'|'raise'|'call'|'other',string>>>={
 kai:{
  fold:'那天在楼上你净扔。今儿也行。',raise:'那晚你加我，我腿都抖。真没骗你。',
  call:'上次你跟我，我还挺高兴的。',other:'跟在咱楼上一样，想走就走啊。',
 },
 shen:{
  fold:'上回老扔，这回我把垃圾桶挪近点？',raise:'上回你一加，我就忘了我算到哪儿了。',
  call:'你上回跟的那手，我拿纽扣摆过。',other:'咱俩上回怎么坐的？你还坐这边。'
 },
 zhu:{
  fold:'上回你扔得比我收道具还快。',raise:'上回在化妆间你一加，我就想喊暂停。',
  call:'化妆间那回，你说跟的时候可响了。',other:'这张桌子比化妆间那张稳。'
 },
 lin:{
  fold:'在沈霁那儿老弃。今儿呢？',raise:'在店里敢往上加，今天也别客气。',
  call:'在店里你肯跟。今天还肯吗？',other:'上回桌子矮。今天腿伸得开了吧。'
 },
 su:{
  fold:'南桥那几手，你牌倒是扔得干脆。',raise:'昨晚你往里加那一下，我还以为你赶着下楼呢。',
  call:'昨晚你跟过。今天又不花钱，别紧张。',other:'南桥那把椅子修了。省了两张名片。'
 },
};
const noticed:Record<Who,[string,string,string]>={
 kai:['又扔啊？我手都快洗起皮了。','你等等，我得把这堆数两遍。','你亮的那手，连个小对子都没啊？'],
 shen:['再扔我就拿去堵帘子上的洞了。','又加呀？我刚算清那笔。','你亮的那手，连个对子都没有！'],
 lin:['净看你扔牌了。','又要加？我这次听清了。','你亮的那手高牌，我记下了。'],
 mo:['你这挑得比我买菜还细。','先等等，我眼镜呢？','敢拿高牌加钱。你师父谁啊？'],
 zhu:['再弃两手，我教你拿牌打水漂。','又加？演出都该加场了。','你亮那手高牌时，我差点给你鼓掌。'],
 su:['你扔得干脆。阿凯倒是没说错。','好，刚才你也往里添过。','你亮出来的高牌，我还以为看错了。']
};
export type Cue=Setting & {
 w:Who; place:Place; seen:Set<string>; first:boolean; prior:ActionEvidence; history:ActionEvidence;
 acted:Action|undefined; heroRaised:boolean; raisedTwice:boolean; bareHighCard:boolean;
};
export function reaction(c:Cue):Beat|null{
 const {w,seen,first,prior,history,acted}=c;
 function speak(words:string|undefined,move=false):Beat|null{
  if(!words||seen.has(words))return null;
  seen.add(words);
  return {who:w,words,move};
 }
 // An all-in supersedes small talk; the presenter never sends unseen cards or
 // a future street. A check from the last street is no longer a live remark.
 if(acted?.allIn&&(acted.kind==='bet'||acted.kind==='raise'))return speak(...release[w]);
 if(c.sisters&&w==='lin'&&acted){
  if(acted.kind==='bet')return speak('我下 '+acted.betTo+'。小冬，嘴别动。');
  if(acted.kind==='raise')return speak('加到 '+acted.betTo+'。你别替他数啊。');
  if(acted.kind==='check')return speak('我过。发牌的，坐我看得见的地方。');
 }
 if(first&&prior.hands){
  const kind=prior.folds>=2&&prior.folds===prior.hands?'fold':prior.raises?'raise':prior.calls?'call':'other';
  const hello=speak(returnLines[w]?.[kind]);
  if(hello)return {...hello,recalls:true};
 }
 const [fold,raise,shown]=noticed[w];
 const read=(first&&c.bareHighCard?speak(shown):null)??
   (first&&history.folds>=2&&history.folds===history.hands?speak(fold):null)??
   (c.heroRaised&&c.raisedTwice?speak(raise):null);
 if(read)return {...read,recalls:true};
 if(acted){
  const remark=speak(remarks[w][acted.kind]);
  if(remark)return remark;
 }
 if(!first)return null;
 const later=w==='kai'?c.place==='bridge':w==='shen'?c.place==='tailor'&&c.present?.includes('lin'):c.place==='side-room';
 const gestures=w==='shen'&&c.fitting?fittingGestures:later?laterGestures[w]:undefined;
 const gesture=gestures?.find(x=>!seen.has(x));
 return speak(gesture??moods[w].find(x=>!seen.has(x)),true);
}

// A silent cutaway is specific to the room. It never advances a conversation
// or suggests that a player checked, folded, or knows somebody else's cards.
export function quietGesture(place:Place,who:Who,other:Who):Beat|null{
 const words=place==='tailor'&&who==='lin'&&other==='shen'?'林岚用小指拦住滚向桌缝的硬币。':
  place==='bridge'&&who==='su'&&other==='kai'?'苏蔓翻开登记本，拇指压住空白的那一栏。':
  place==='side-room'&&who==='su'&&other==='lin'?'苏蔓伸手找笔，看到林岚的发髻，又缩了回去。':
  place==='side-room'&&who==='lin'&&other==='su'?'林岚把头发里的笔转了半圈，一绺头发散了下来。':'';
 return words?{who,move:true,words}:null;
}

const witnesses:Record<Who,[string,string,string]>={
 kai:['阿凯探过脑袋。','阿凯低头瞄了一眼桌底。','阿凯一把按住你的袖口。'],
 shen:['沈霁看了眼袖口。','沈霁把眼镜往上推了推。','沈霁捏住了你的衣袖。'],
 mo:['莫叔戴上眼镜。','莫叔放下了茶缸。','莫叔让你把袖子卷起来。'],
 lin:['林岚敲了敲桌沿。','林岚手里的硬币停了。','林岚把椅子拉到你身边。'],
 zhu:['祝铃坐直了。','祝铃学着你转了下手腕。','祝铃伸手捂住你的扣子。'],
 su:['苏蔓抬眼看了看你。','苏蔓往前靠了靠。','苏蔓示意你把手放平。']
};
export function tell(w:Who,ability:string,level:number):Beat{
 const gesture=ability==='swap'?'袖口啪地响了。':ability==='read'?'指缝漏出红光。':'手腕一翻，镜面一亮。';
 return {who:w,move:true,words:gesture+witnesses[w][level-1]+(level>=3?' 暗手封锁。':'')};
}
