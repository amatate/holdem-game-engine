import type { Beat, Who } from './model.js';
import type { PublicGameEvent } from '../core/public-events.js';
import type { ActionEvidence } from '../agents/table-memory.js';

type Action=Extract<PublicGameEvent,{type:'playerActed'}>;
// The director only receives witnessed actions, never the deck or either player's private read.
type Pair=readonly [string,string];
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
  ['你盯着我的手干吗？','你一捏牌，袖口就勒。这件谁改的？'],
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
  ['你真写过十二条投诉？','十一条半。最后一条是我妹补的。'],
  ['你们导游都这么凶？','我可没举旗子让你跟。'],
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
  ['怎么称呼你？','叫名字。谁再叫我姐我都多收一份。'],
  ['这茶能续吗？','能。看你想喝茶，还是想拖时间。'],
  ['你认识阿凯多久了？','有两辆车那么久，都骑坏了。'],
  ['墙上的钟准吗？','快五分。省得人家误了末班车。'],
  ['你平时也下场？','等别人把账结清了，偶尔。'],
  ['打完还有下一桌吗？','你先打好这桌。'],
 ],
};
const warnings:Record<Who,string>={
 kai:'我瞧见你手腕那亮光了。借我看一眼？',shen:'袖子再往上卷一点。别拿扣子晃我。',lin:'刚才手腕那一下，你能再来一遍吗？',
 mo:'袖口卷起来。回头有人找碴，我好替你说话。',zhu:'你这手势，在哪个后台学的？',su:'手搁桌面上。照得到的地方。',
};
function pair(w:Who,index:number,suspicion:number):Pair{
 if(suspicion>=2&&index===0)return ['看什么呢？',warnings[w]];
 return conversations[w][index%conversations[w].length]!;
}
export function talkLabel(w:Who,index=0,suspicion=0){return pair(w,index,suspicion)[0]}
export function answer(w:Who,suspicion:number,index=0):Beat{return {who:w,words:pair(w,index,suspicion)[1],move:false}}

// A line is tied to the last speaker's own public action. It must stay true in a multiway pot.
const remarks:Record<Who,Record<Action['kind'],string>>={
 kai:{fold:'你们打，我活动活动脖子。',bet:'来，凑个整。',raise:'你别管我怎么数的，够就行。',check:'别催，脑子还没热。',call:'跟。你先别笑，我知道规矩。'},
 shen:{fold:'这一手我先不看了。',bet:'好了。我先开。',raise:'原来那个数我不喜欢。',check:'我敲过啦。刚才你没听见？',call:'等我排一排。嗯，数对了。'},
 lin:{fold:'我不要。',bet:'这个价。',raise:'还跟吗？',check:'过。别替我敲第二回。',call:'跟。手可以拿开了。'},
 mo:{fold:'省点，够买两根葱了。',bet:'来吧，凑个热闹。',raise:'我也试试当回东家。',check:'先歇歇。',call:'我就想看个究竟。'},
 zhu:{fold:'掌声呢？我退场了耶。',bet:'三、二、一！',raise:'前排加座。',check:'等一下，我手里还有个纸团。',call:'我来捧个场。'},
 su:{fold:'这手先到这。',bet:'今天我开个价。',raise:'再添点。',check:'不着急。',call:'好，先跟上。'},
};
const moods:Record<Who,string[]>={
 kai:['阿凯拿钥匙圈套在小指上，差点砸到桌面。','他把手机扣下，桌布底下还亮着。','阿凯伸手去掏兜，摸出一颗椰子糖。','他嘴里咬着块糖，半边腮鼓起来。','他把椅子扳正。没过两秒，又靠到了椅背上。','阿凯对着指甲缝里的机油哈了口气。','他用鞋尖把地上的纸屑拢成一小堆。','他拿胳膊撑着下巴，眼皮直打架。'],
 shen:['沈霁捋起两只袖口，右边又掉了下来。','她拿纽扣去比筹码的厚度。','她坐得笔直，使劲抿着嘴角。','沈霁捻掉桌布上粘着的一根线头。','她把又掉下来的那截袖口别了起来。','沈霁拿下巴抵着双手，朝门口瞟了一眼。','她把手机上的计算器关了。','沈霁眯起一只眼，从桌边看过去。'],
 lin:['林岚转硬币的手停了一拍。','她盯着你握牌的指节。','她伸手把盘起来的头发又往上拢拢。','硬币绕过无名指，又回到拇指上。','手机震了两下，她按下拒接。','林岚看了一眼时间。','她把硬币往桌沿一扣。','林岚用指甲划着桌布的绣边。'],
 mo:['莫叔腾出一只手，捧住搪瓷缸。','他擦了擦眼镜，对着灯看。','莫叔的膝盖晃悠了两下，桌子也跟着晃。','他把外卖单和记分纸调了个位置。','莫叔用拇指掐了下自己虎口。','他张嘴打了个哈欠，又赶紧拿手挡住。','莫叔摸了摸围裙里的钥匙。','他把茶缸往旁边推了推。'],
 zhu:['祝铃握住一枚筹码，摊手，筹码还在。','她拿小指悄悄碰了一下帽檐。','祝铃拍了拍外套上的鸽子毛。','她把十根手指轮流活动了一遍。','她试着让一枚筹码立起来。','祝铃捂住嘴，没忍住，笑出了声。','她朝门外打了个响指。','她把袖口里的亮片抖掉了。'],
 su:['苏蔓低头给一条消息点了个赞。','她用鞋尖把插座推远了些。','苏蔓按灭手机屏幕，又打开。','她拿一张纸巾擦了擦杯底。','她看着门外，朝人点了点头。','苏蔓把手机调成静音。','她用食指点着桌布，嘴里念念有词。','她把水杯挪到了左手边。'],
};
const release:Record<Who,string>={kai:'我全下了。等会儿帮我捡钥匙。',mo:'都在这儿了。',shen:'……就这么多。',lin:'全下。看清了？',su:'全在里面。',zhu:'好了，空手给你们看。'};
export function reaction(w:Who,act:Action|undefined,hero:Action|undefined,hand:number,seen:Set<string>,pressure:number,evidence?:ActionEvidence,first=true):Beat|null {
 const price=hero&&(hero.kind==='bet'||hero.kind==='raise');
 const memory=price&&pressure>=2&&w==='lin'?'这桌你第 '+pressure+' 回加钱了。我数着呢。':'';
 const history=first&&evidence&&evidence.folds>=2&&evidence.folds===evidence.hands?
  ({lin:'前 '+evidence.folds+' 手全弃。今天想等什么？',kai:'你再扔一把，我可要怀疑你来蹭饭了。',mo:'你也挺能忍啊，连着扔了 '+evidence.folds+' 手。',shen:'你们上班也这样挑客人吗？',zhu:'又等大牌？要不先排段节目？',su:'前几手都没看上啊。'})[w]:'';
 const line=act?(act.allIn?release[w]:remarks[w][act.kind]):'';
 const gesture=moods[w][(hand-1)%moods[w].length];
 for(const text of [history,memory,line,first?gesture:null]){
  if(!text||seen.has(text))continue;
  seen.add(text);
  return {who:w,words:text,move:text===gesture};
 }
 return null;
}
export function tell(w:Who,ability:string,level:number):Beat{
 const gesture=ability==='swap'?'你袖口弹出一声脆响。':ability==='read'?'红光从你的指缝漏出来。':'你扭过手腕，镜面正对牌角。';
 const witness:Record<Who,string>={kai:'阿凯凑了过来。',shen:'沈霁看向你的袖口。',mo:'莫叔戴上眼镜。',lin:'林岚敲了敲桌沿。',zhu:'祝铃坐直了。',su:'苏蔓瞥了眼镜头。'};
 return {who:w,move:true,words:gesture+witness[w]+(level>=3?' 暗手封锁。':'')};
}
