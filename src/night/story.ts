import { changeCash, names, remember, type Choice, type Book, type Direction, type Scene, type Face, type Place, type Stage, type Who } from './model.js';
import { sit, watch, type Memory } from './table.js';

import { transcript } from './direction.js';
import { practice } from './lesson.js';
import { tape } from './tape.js';
import { canCallAhead, departureMinute } from './curtain.js';
import { afterZhu } from './after-zhu.js';
import { afterKai } from './after-kai.js';
import { askedAboutCard, askedLate } from './voices.js';
import { afterShen } from './after-shen.js';
import { afterAlone } from './after-alone.js';
import { seven } from './seven.js';
import { southTable, atSupper, type Box } from './south.js';

// Each yield is an actual, resumable player decision. Only choices and engine inputs are persisted.
export async function* chapter(b:Book,seed:string,schema:'white-shirt/1'|'white-shirt/2'='white-shirt/1'):Stage {
 b.wallet??=[];
 const revised=schema==='white-shirt/2';
 const memo:Memory=new Map();
 const room=(night:number,place:Place,where:string,goal:string)=>Object.assign(b,{night,place,where,goal});
 const note=(line:string)=>b.notes.push(line);
 async function* say(face:Face,text:string,choices:Choice[]=[['go','继续']],speaker?:string,cut?:Direction):Stage{
  const w=face.split('-')[0] as Who;
  if(w)remember(b,w);
  const title=speaker??(w?names(w):'');
  const page:Scene={kind:'scene',face,text,speaker:title,choices,...(cut?{cut}:{})};
  b.lines.push(transcript(page));
  return yield page;
 }
 async function* scene(...lines:[Face,string,(string|undefined)?,Direction?][]):Stage{
  for(const [face,text,speaker,cut] of lines)yield* say(face,text,undefined,speaker,cut);
  return 'go';
 }
 const heard=(w:Who)=>askedLate(w,memo.get(w)?.spoken);
 const game=(title:string,people:Who[],limit:number,cash=false,fair=false)=>sit(b,seed,memo,{title,people,limit,cash,fair,
  ...(revised&&people[0]?{lateTopic:people[0]}:{})});
 room(1,'hotel','小满酒店 · 周一早班 · 七点零三分','把七楼赶去领证的新郎叫醒');
 yield* scene(
  ['','电话打到第九遍，七楼终于有人接了。\n\n“退房是十二点。你们酒店是按小时赶人的？”',undefined,{focus:'phone',parts:['','七楼的客人']}],
  ['','“早上好，您约了七点叫早，去领证。您还特意交代，皮鞋昨晚送下来擦了，记得……”','你',{focus:'phone'}],
  ['','“我靠。”\n\n电话那头咚的一声。三分钟后，浴室拖鞋啪嗒啪嗒拍过大堂。你抱着一双锃亮的皮鞋追出去。',undefined,{focus:'window',parts:['七楼的客人','']}]);
 b.goal='把新郎的皮鞋送上婚车';
 const shoe=yield* say('kai','新郎官！鞋！\n\n……绿灯了。你跑得过婚车，还是我那小电驴跑得过？',[['run','拎上鞋，抄近道去红灯口'],['ride','“你骑，我坐后面。”']],undefined,{focus:'street',pose:'talk'});
 yield* scene(shoe==='run'?['kai','嚯！你上回体测有这速度，咱俩也不至于毕了业还回学校补考。']:['kai','别蹬我！车是客人的，我出来试个刹车，没说要接婚庆的活儿！'],
 ['','你把鞋塞进车窗，接了包喜糖。阿凯挑走了所有的椰子糖。\n\n合租那两年，家里就一支牙膏，也是他挑的。早晚刷两遍椰子味。',undefined,{focus:'street',hold:'kai',pose:'quiet'}],
 ['kai','晚上车行停电。你下了班，咱上二楼玩会儿，你来不来？有个东西想还你。']);
 room(1,'room','二楼 · 晚饭后','散桌时比阿凯分多，明早就归他叫你');
 yield* scene(['kai','房东把咱俩落下的东西装了一袋，搁我车行门口了。你那件白衬衫都长毛了，我给扔了。\n\n喏，扣子给你拆下来了。'],
 ['','一对玻璃袖扣。你记得是银的。\n\n阿凯切牌时，玻璃里有张牌也跟着转过来。你把袖扣翻到背面，那张牌还在。',undefined,{focus:'cuff',art:'cufflinks'}]);
 const mode=yield* say('kai','还瞅？我拿牙刷刷了三遍，嫌脏你就自个儿再刷一遍。\n\n先说好，谁输谁给对方打一个礼拜的叫早电话，七点整。',[['power','扣上试试　·　可用三种暗手'],['fair','装进口袋　·　全章纯德州']]);
 b.powers=mode==='power';
 note(b.powers?'戴上了旧袖扣。每桌三种暗手各一次，整章都可以不用。':'袖扣放在口袋里。这一章只凭牌技。');
 const lesson=yield* say('mo','我那炉子上还炖着汤，借你俩半个钟头。筷子筒里有红筹码，各拿一百分。\n\n谁把咱食堂的饭票掺进去，我就找谁去。',[['deal','跟阿凯打　·　最多四手'],['learn','“叔，先教我一手。”']]);
 if(lesson==='learn'){
  b.goal='跟莫叔练一手，不计入赌约';
  yield* scene(['mo','你手里两张。桌上摆三张，再一张，又一张，谁都能用。\n\n看最后哪五张凑起来最大。桌上那五张好，光用它们也行。'],
   ['mo','轮到你，没人要你补钱，就能过牌。有人开价了，你能跟，能加。\n\n不想掏？扣上，弃了。先头放进去的可就收不回了。'],
   ['mo',revised?'嗯？输了怎么办？\n\n我这儿有三筒筷子。打完一手就换一筒，你说会了咱就停。':'先练一手。点「看牌型」，自己看看能凑出什么牌。我不偷看。']);
  yield* practice(b,seed,memo,revised);
 }
 b.goal='散桌时超过一百分，阿凯给你打七天电话';
 if(b.powers)yield* say('','阿凯一抬牌，袖口就亮了。你把手往桌子下藏了藏。\n\n轮到你时可点「暗手」。偷看、读牌、换牌每桌各一次。有人起疑到三格，他还在桌边，你就用不了暗手。',[['deal','让他先切牌']],undefined,{focus:'cuff',art:'cufflinks'});
 const bet=yield* game('叫早赌约',['kai'],4);
 const sawOnMonday=b.lastTell.kai;
 const calls=bet>0?'阿凯':bet<0?'你':'轮流';
 // Tuesday is the first call. On a draw Kai calls first, then we alternate.
 const kaiCalls=(morning:number)=>bet>0||(bet===0&&morning%2===1);
 b.goal=bet===0?'明早七点，阿凯先打':bet>0?'明早七点，等阿凯来电':'明早七点，叫阿凯起床';
 note('七天叫早 · '+(bet?'由'+calls+'负责':'轮流打，阿凯先来'));
 yield* scene(['kai',bet>0?'等会儿，我给你改个备注。以前存的“房租催收”，我怕明早手一滑拉黑了。\n\n叫“七点祖宗”，行吧？':bet<0?'你听见我报出当天的日期才算叫醒。上回你问我醒了没，我说醒了。\n\n我在梦里跟你吃完早饭，起来都中午了。':'一人一百，白忙活。那就轮着打，明天我先。\n\n……等会儿，七天？那我不就得打四回？']);
 if(sawOnMonday)yield* scene(['kai',sawOnMonday==='swap'?'刚才什么响？\n\n你再弄一遍。我听着跟我家防盗门上那把锁似的。':'对了，你刚才那个袖口怎么还会亮？\n\n能不能拆一个给我？我晚上开锁找不着眼儿。']);
 const meal=yield* say('kai','走，馄饨去。你要是不跟我吃，我就回去给人家换电瓶了。',[['eat','去吃，跟他要回我的椰子糖'],['bed','明天还上班，回去睡']]);
 const close=meal==='eat';
 let bought=false;
 if(close){
  room(1,'breakfast','老金馄饨 · 打烊前','问问车行怎么了');
  yield* scene(['','阿凯把椰子糖码在桌上，给你划了条三八线。老金端来两碗馄饨，你这边一碗全是皮。\n\n你拿筷子捅了捅。',undefined,{focus:'table'}],
   ['kai','以前你不是说这家皮好吃嘛。我跟他说你就好这口。\n\n……别动手，我给你倒一半。',undefined,{pose:'talk'}],
   ['kai','对了，车行门头换了。下回来从东边进，别走原来那扇玻璃门。'],
   ['','“东边是厕所。”','你',{hold:'kai',pose:'quiet'}],
   ['kai','厕所旁边！我把临街那半间退了。门头上我那个凯字也锯掉了。老板不肯给我，按废铁算还要八块。']);
  const letter=yield* say('','你隔着马路就能看见，红色的「凯」斜靠在废品店的卷闸门上。',[['buy','付 8 块，把字扛回来'],['leave','“下回咱做个大的。”']],undefined,{focus:'street',prop:'shop'});
  bought=letter==='buy';
  if(bought){changeCash(b,'买回「凯」字',-8);note('花 8 块买回阿凯的招牌。');yield* scene(['kai','你是不是有病。\n\n……慢点慢点，那个勾是我自己焊的，别给我碰断了。'])}
  else yield* scene(['kai','多大？\n\n至少比这家馄饨店的金字大吧。咱得让姓金的在马路对面看清楚。']);
 }else yield* scene(['','回去睡了两个钟头，门把上多了袋馄饨。\n\n阿凯发来一段语音，前十秒是风，后面一句“醋在汤底下”。',undefined,{channel:'voice',hold:'kai',focus:'phone',art:'home'}]);

 room(2,'tailor','周二 · 新乐裁缝铺','找件能穿去面试的衣服');
 yield* scene(['',bet<0?'七点你拨过去。'+(heard('kai')?'你刚说了个“婚”字，阿凯就开始报日期。':'阿凯报起日期，')+'电话那头有风声，还有一模一样的两声狗叫。\n\n你挂了，重拨。两声狗叫，分毫不差。':'七点整，阿凯来电。\n\n'+(heard('kai')?'先生，婚……哎，别挂！':'')+'你让我打印的简历，我昨晚搁你们前台了。\n\n哪个抽屉？\n\n……就收领班报名表那个箱子。我看还没封。',undefined,{channel:'call',hold:'kai',focus:'phone',art:'home',parts:bet<0?['','']:['','阿凯','你','阿凯']}],
  ['',(bet<0?'八点半，阿凯打来认了录音的账。临挂还说，你托他打印的简历，他昨晚顺手投进了酒店的报名箱。\n\n':'')+'小满酒店内聘大堂领班，每月多六百。周日面试，自备白衬衫。\n\n你唯一一件没绣店名的，昨天让人扔了。'],
  ['shen','成衣八十。改袖子十块。急着穿的话，这件洗过，二十五。\n\n别拽。针还在领子里。'],
  ['','“这件底下是不是绣了个凯？”','你',{hold:'shen',pose:'quiet'}],
  ['shen','你就是他那个朋友？上星期他把这件押给我，说有个人跟他胳膊一样长，准会来赎。\n\n你胳膊伸直，我看看。']);
 const cloth=yield* say('shen','试试呗。帘子拉到底。隔壁麻将馆那面镜子正好照过来，我给他们讲了八百遍。',[['old','穿阿凯那件　−25'],['new','买合身的新衬衫　−80'],['fix','“能用我两件旧的拼一件吗？”　−10']]);
 const price=cloth==='old'?25:cloth==='new'?80:10;
 changeCash(b,cloth==='old'?'赎回白衬衫':cloth==='new'?'买新衬衫':'拼改旧衬衫',-price);
 note(['衬衫 · ',cloth==='old'?'赎了阿凯那件':cloth==='new'?'新买的':'两件拼的','　−'+price].join(''));
 yield* scene(['shen',cloth==='old'?'谁跟他一样长啊？你瞧，左手腕都露出来了。别动，我给你放两公分。':cloth==='fix'?'你还真带了？……行。反正去面试的时候你别脱西装，尤其别背过身。':'一会儿我把吊牌塞领子底下。你要是没面上，别弄脏，回来我给你退。'],
 ['','帘子上扎着一排牌，红桃七下面写着「星期四 19:30，还差一人」。'],
 ['shen','别动那张。靠它挡洞呢。\n\n你也打？',undefined,{focus:'cuff'}]);
 const intro=yield* say('','“还差一个？”\n\n上礼拜的。每周四我把两台缝纫机一拼，正好坐四个姑娘。上回打牌的录像给人发进了街坊群，这礼拜就剩我了。',[['offer','“我陪你练。你看，手机镜头朝下。”'],['press','“拍到你输牌了？”']],undefined,{hold:'shen',parts:['你','沈霁']});
 const kind=intro==='offer';
 yield* scene(['shen',kind?'嗯，挺好。\n\n我这儿有胶布。麻烦把你那个前置也贴了。':'我妈看见了。她跟我说，霁霁，你晚上要是还有空，就把你舅那十二条裤腿给扦了吧。'],
 ['shen','我以后要有钱，就租下隔壁。前头裁衣服，后头打牌。手机全放我这儿充电。\n\n名字都起好了。'],
 ['','“叫什么？”','你',{hold:'shen',pose:'quiet'}],
 ['shen','新乐裁缝铺。\n\n换灯箱三百六。']);
 b.goal='花二十跟注，五回赢一回，值不值？';
 const puzzle=yield* say('shen-smile','我拿一对九，河牌发完了。池里原有六十，她又推了二十。\n\n换你坐我这儿，打五回赢一回。跟吗？',[['tie','“刚好打平。你干吗问这个？”'],['yes','“跟！来都来了。”'],['no','“不跟。那可是两条裤腿。”']]);
 yield* scene(['shen',puzzle==='tie'?'对。五回花一百，赢那回也只拿回来一百。\n\n那天我按了两遍计算器。第二遍连等号都找不着。':puzzle==='yes'?'算你每次都跟。五回掏一百，赢的那回连本带利拿一百。\n\n白坐半宿。要不你来替我踩会儿缝纫机？':'一条。牛仔裤涨价了。五回掏一百，赢一回能收回一百。你这是省了点工夫。'],
 ['shen','我把九扔了。她翻出一张七、一张二，连对都没有。\n\n喏，红桃那张我讨回来了。帘子每天拉八十回，我每天骂她八十遍。']);
 b.goal='陪沈霁练牌，或给她留个电话';
 const rematch=yield* say('shen','你今天有事吗？我还有半个钟头才关店。',[['sit','坐下练五手'],['skip','赶回酒店，给她留个电话']]);
 let training:number|null=null;
 if(rematch==='sit'){
  b.goal='陪沈霁练五手，想走随时收牌';
  training=yield* game('帘子后面的牌',['shen'],5);
  yield* scene([training<=0?'shen-smile':'shen-regret',training<0?'你数数，你少的那 '+(-training)+' 分可全在我这儿。\n\n哎，帘子上那张七，今天我就不骂她了。':training===0?'一百对一百。早知道拿你来问刚才那道题了。这回谁都不用按计算器。':'你先别告诉我你哪手在吓唬我。我拿粉笔画在台子上，咱俩再摆一遍。\n\n……你要急着走，就点一下头。']);
  if(watch(b,'shen')>=2)yield* scene(['shen-regret','你那手腕疼吗？一直往上翻。\n\n下回来把那对袖扣摘了吧。你动一次，我就忍不住往那儿看。']);
 }else yield* scene(['shen','行，我给你备注上。你姓什么？\n\n算了，已经存好了。阿凯长臂版。']);
 b.goal='那段录像要不要交给培训班？';
 const secret=yield* say('shen','办培训班的那人又找我了。两百块，把我脸糊掉，拿那段录像去招学生。\n\n“判断失误典型案例”。你说，典型的能多要点吗？',[['ask','“你真想让人看吗？”'],['bid','“问他要三百六。够换灯箱。”'],['veto','“别给。我先付你两百。”　−200']]);
 const favor=secret==='veto';
 if(favor)changeCash(b,'预付沈霁改衣费',-200);
 yield* scene(['shen-smile',favor?'你来真的？等会儿，我得给你写个收条。改裤脚，二十条。你收好。':secret==='bid'?'行，我试试。……他回了。\n\n秒回的。三百六是不是报低了？':'我想让他把前半截放出来。前头那几手，我打得可漂亮了。\n\n哎，我自己问他。']);
 if(favor)note('预付沈霁 200。她给你开了张手写收条。');


 room(3,'backstage','周三 · 酒店三楼喜宴厅','客人到场前，把戒指找回来');
 yield* scene(['', (kaiCalls(2)?'阿凯打来叫早，问你今天喜宴有没有剩菜。':'你打去叫早，阿凯闭着眼报了遍今天酒店的喜宴菜单。')+'\n\n中午，领班替你看前台，叫你上三楼帮忙端两条鱼。\n\n厨师长趴在地毯上，两个伴郎给他打手电。一只白鸽拖着半截红绸，擦过你头顶。'],
 ['zhu','那位！就那个端鱼的！帮我把门带上！\n\n慢点，慢点，夹着尾巴了！'],
 ['','“毛豆！不许上吊灯！”\n\n你关门的时候她还在追那只白鸽。你再回头，鸽子上了吊灯，她上了音箱。','',{focus:'door',hold:'zhu',pose:'quiet',parts:['祝铃','']}],
 ['zhu','我叫祝铃。合同上写的是祝您幸福那个祝，铃铛的铃。等一下有人来问，你说我去上厕所了。'],
 ['','“新娘的戒指呢？”','你',{hold:'zhu'}],
 ['zhu','……你是哪边派来的？']);
 const search=yield* say('','她的外套有七只口袋。台上摆着一顶礼帽和一个装满水的玻璃杯。门外，新娘妈妈在喊人。',[['hat','先把帽子翻过来'],['bird','给鸽子撒把喜米'],['bride','开门，请新娘自己进来找']]);
 yield* scene(search==='hat'
  ?['','“别！”\n\n礼帽里掉出一整只烤鸡。祝铃伸手接住，顺手递给刚挤进来的新娘。\n\n“帮我拿一下，我午饭。”',undefined,{focus:'hat',parts:['祝铃','','祝铃']}]
  :search==='bird'
   ?['','“毛豆！你吃了人家的米，咱们一会儿怎么演？”\n\n白鸽扑下来，一头扎进米碗。新娘拎着裙子，一步跨了进来。',undefined,{focus:'table',hold:'zhu',parts:['祝铃','']}]
   :['','“你等一下，我还没跟新郎对过……”\n\n新娘从门缝里挤进来。\n\n“小铃，行了，你歇会儿。”',undefined,{focus:'door',hold:'zhu',parts:['祝铃','','新娘']}],
 ['','新娘反锁了门，一下把高跟鞋蹬飞。\n\n“说好帮我拖半个小时的。还有十一分钟。”',undefined,{focus:'door',hold:'zhu',parts:['','新娘']}],
 ['zhu','你让我留的车库小门我拿钥匙开了。真走啊？'],
 ['','“走什么走。我点的螺蛳粉，叫他送到地下车库。让我吃饱了再上去挨个敬酒行不行？”','新娘',{hold:'zhu',pose:'quiet'}],
 ['','戒指好端端在她手上。新娘妈妈还在外面指挥两个伴郎翻垃圾桶。']);
 b.goal='再替新娘拖十一分钟？';
 const accomplice=yield* say('zhu','我下楼拿粉，外头那几个能交给你吗？',[['cover','去找伴郎，说我找到了'],['tell','提醒新娘给她妈回个电话'],['trade',search==='hat'?'“行。我要半只鸡。”':'“行。拿你的午饭来换。”']]);
 yield* scene(accomplice==='tell'?['','新娘把手机递给你。通话时长十九分钟。\n\n“我不喊得惨一点，她婆婆能放她躲这儿吃粉？”',undefined,{focus:'phone',parts:['','新娘妈妈 · 电话']}]:['zhu',accomplice==='trade'?'成交。我吃鸡翅膀，腿归你。':'你趁机瞧瞧那个高个儿的伴郎。等会儿你就知道了。'],
 ['','你出去说戒指找到了。高个儿的伴郎还在翻垃圾桶。过了会儿，他举起一串车钥匙。\n\n“师傅，这个能不能算你们捡的？我老婆刚骂完我。”',undefined,{parts:['','伴郎']}]);
 b.goal='留在后台学一招，或去挣加班费';
 const magic=yield* say('zhu','端鱼的，刚才那把钥匙是我变的。信不信？\n\n……行，那个真不是我。等我剪完新郎的领带，教你个真的？',[['trick','跟她学藏东西　·　可练三手'],['shift','替同事收尾　·　加班费 +90']]);
 if(magic==='trick'){
  room(3,'side-room','喜宴厅 · 临时化妆间','试试祝铃的拿手戏');
  yield* scene(['zhu','看清楚了？这个叫响纸。食指一弹，那边一响。\n\n你看，我手里什么都没有。你兜里呢？'],
   ['','你从口袋摸出半只鸡腿。保鲜袋还是温的。'],
   ['zhu','再来。你看我左手。我说一，二——\n\n“你右手就没松开过。”\n\n“……你怎么不看我左手？”',undefined,{focus:'hands',parts:['祝铃','你','祝铃']}]);
  b.gifts=2;
  note('祝铃给了你两张响纸。'+(b.powers?'一张可遮掩一次暗手，也能留给周六的演出。':'可以留到周六的演出。'));
  const warm=yield* say('zhu','藏钱算违法，藏牌算找打。拿我的道具试试？最多三把，毛豆还等着我呢。',[['test','跟祝铃玩三手'],['save','先把鸡腿还她']]);
  if(warm==='test'){
   const win=yield* game('化妆间',['zhu'],3);
   yield* scene(['zhu',win>0?'毛豆，你这个月工资没了！\n\n……开玩笑的。你别跟着它看我。':win===0?'一分没少？我连你兜里的牌都变不走，今晚谢幕得让你站门口收道具。':'谢谢这位贵宾赞助的 '+(-win)+' 分。能再赞助半小时吗？周六我缺个人。']);
  }
  if(watch(b,'zhu'))yield* scene(['zhu-hurt',(b.lastTell.zhu==='read'?'你指缝里，刚才有道红光。':b.lastTell.zhu==='swap'?'你袖口刚才响了。那声儿，我的纸弹不出来。':'你一翻手腕，我就看见镜面了。')+'你那袖扣……\n\n算了，你不问我鸽子藏哪，我也不问你。']);
 }else{
  changeCash(b,'收桌加班费',90);note('加班收了十八张圆桌。实收 90。');
  yield* scene(['','一张桌子五块，十八桌。你原以为自己能收完。\n\n阿凯进来的时候，桌上还摆着十四口没动过的鱼头锅。'],
   ['kai','别叫我哥，叫我也没用。你收十三张，我收一张。\n\n……行行行。一人七张。你把那条鲈鱼给我装上。']);
 }
 room(3,'hotel','员工通道 · 夜里十一点','决定周六把时间留给谁');
 const promise=yield* say('zhu','周六我自己租了个小剧场。卖了八张票，退了两张。我妈买了五张。\n\n第六张，你猜谁买的？',[['kai','“阿凯吧，他闲。”'],['me','“那你可得给我留第七张。”']]);
 yield* scene(['zhu',promise==='kai'?'他想拿补胎券换，我没答应。第六张我买的，给你。':'第六张我都替你买好了。翻过来看看。'],
 ['zhu','你接过票。票背面写着「音响师」，圆珠笔把纸都划破了。\n\n帮毛豆放个出场音乐呗。它爱先溜达一圈。台上我数我的，你等它两只脚都离地再按。周六晚上七点，行吗？',undefined,{parts:['','祝铃']}]);
 const promised=(yield* say('','阿凯的消息还挂在屏幕上。「周六晚上，老金家，糖我带。」',[['yes','答应祝铃，告诉阿凯得晚一点'],['no','不接这件事，提醒她找个替补']],undefined,{channel:'message',hold:'kai'}))==='yes';
 if(promised)b.promisedShow=true;
 note(promised?'周六 19:00 答应帮祝铃放音乐。':'周六祝铃另找人放音乐。');
 yield* scene(['zhu',promised?'行。那我让我妈少带一副老花镜。她排练的时候一直点到天气预报。':'好，那我跟我妈说一声。\n\n你要来，也不许坐最后排。坐前面，显得人多。']);

 room(4,'tailor','周四 · 裁缝铺外下着暴雨','去取衬衫，顺便见见拿红桃七的人');
 yield* scene(['',(kaiCalls(3)?'早上七点，阿凯问你，今天去不去裁缝铺。':'早上你打过去，阿凯含含糊糊问，今天去不去裁缝铺。')+'\n\n快下班时，沈霁发来消息。\n「衣服好了。伞带上。」\n「我门口漏水。进来前先撑开。」'],
 ['shen',heard('shen')?'瞧见没？我把她椅子搁对面了。今儿骂人不用扭头。\n\n来，给林岚看看。她们招过领班。':'领子我给你压过了。你回去别学阿凯往枕头底下塞。\n\n来，给林岚看看。她们招过领班。'],
 ['lin','小满酒店？我带团住过。七楼空调坏了，你拿了十二台电扇，一台一台往上送。\n\n我妹还问你借了个充电器。'],
 ['','“你怎么认得我？”','你',{hold:'lin',pose:'quiet'}],
 ['lin','我写了十二条投诉。每一条都是你回的。\n\n别慌。我要不写，旅行社不给退差价。']);
 if(secret==='bid')yield* scene(['shen-smile','灯箱的钱到了！你不准笑，我已经下单了。','沈霁'],['','新招牌从头到尾还是那五个字。只有右下角多了一小颗红桃。']);
 if(favor)yield* scene(['shen','来，把前天那张收条换一下。\n\n你给我两百，一条二十，是十条。不是二十条。你也不提醒我！']);
 yield* scene(['lin','那张七她还挂着？那天我手都伸到弃牌堆了，看她去摸计算器，就知道我还能再要二十。'],
 ['shen','她跟你说我算术差？那她肯定没提后来。\n\n那个视频就是她拍的。']);
 const side=yield* say('lin','她让我拍的。你问她。',[['shen','“她让你发群里了？”'],['lin','“原片还在你那儿吗？”'],['both','“开着摄像头打。今天只拍手。”']]);
 const photograph=side==='both';
 yield* scene(['shen-regret',side==='shen'?'我就想看看我拿好牌的时候会不会笑。她说只有我们俩看。':secret==='bid'?'我自己挑的那几秒能卖三百六。我输了钻到桌子底下捡筹码那段，她也给发了。':'我是让她拍我。可那天群里有我舅，哪儿还有不认识我的人？'],
 ['lin',side==='lin'?'原片在。群里那份是我发的。那天我就退群了。\n\n“你退群顶屁用！”\n\n嗯。你把我拉回去。我问问谁存了，当你面问。':'她问我拍着没，我就当她想发。\n\n……我没问她。行，我现在就问群里谁存了。你看着我发。',undefined,{...(side==='lin'?{parts:['林岚','沈霁','林岚']}:{}),pose:'quiet'}],
 ['shen','林岚，叫她们下周四七点来，当我面删。来了别走，顺便打牌。\n\n她们四个，加上咱俩……你帮我问问南桥，六个人的包间贵不贵？']);
 if(photograph)yield* scene(['lin','你先问她。'],['shen','成。用我手机，回头我自己剪。别照到我脚。我今天两只袜子不一样。']);
 b.goal='看看林岚怎么打，或留下帮忙看录像';
 const plan=yield* say('shen-smile','你还没见过她输吧？帮个忙。今晚我们三个，一人一百分。',[['sit','来六手，看看她怎么打'],['watch',revised?'看一段原片，猜林岚下一步':'只帮她看录像，早点回家']]);
 let trio:number|null=null,guess='go';
 if(plan==='sit'){
  const fair=watch(b,'shen')>=2;
  if(fair)yield* scene(['shen','这次借我戴一下你的袖扣。\n\n压在针线盒下面也行。'+(b.lastTell.shen==='swap'?'上回一响，我就老惦记你手边那两张。':'你上回闪得我眼睛疼。')+'\n\n这桌只能凭牌技。']);
  b.goal='坐在沈霁旁边，看看林岚怎么打';
  trio=yield* game('周四三人桌',['lin','shen'],6,false,fair);
  yield* scene(['lin',trio>0?'多了 '+trio+' 分。你们酒店还招不招人？下回投诉我直接请你来算差价。':trio===0?'开局一百，散桌一百。领班考不上就去干出纳，挺合适。':'差 '+(-trio)+' 分，要不要明天再来？\n\n……逗你的。明天我带团。你们七楼空调修了没？']);
 }else if(revised)guess=yield* tape(b);
 else yield* scene(['','你陪她把旧录像倒了五遍。她拿好牌确实会笑。\n\n她拿烂牌也笑。因为林岚夹在手机后面的广告纸上写着“林女士，包治脱发”。']);
 if(watch(b,'lin')>=1)yield* scene(['lin',(b.lastTell.lin==='swap'?'刚才那一下，隔着雨声我都听见了。':'刚才你手腕上亮过。')+'别急着解释，我没说你换了牌。\n\n要到南桥去，最好别让那儿的人看见。']);
 b.goal='回阿凯一条消息';
 yield* scene(['','阿凯发来一张包间定位。底下有八秒语音。\n\n“南桥，明晚，带三百。好不容易才空一个位子。'+(trio===null?'你在裁缝铺，见着林岚了吧？':'听说你跟林岚都打上了？行啊你。')+'”',undefined,{channel:'voice',hold:'kai',parts:['','阿凯 · 语音']}],
 ['lin','他倒会挑日子。你们酒店几号发工资？\n\n别拿饭钱去凑。手机也别交给他们充电。']);
 const proof=yield* say('','你给阿凯回了消息。',[['why',trio===null?'“谁告诉你我在裁缝铺？”':'“谁告诉你我跟林岚打过？”'],['work','“我周五有班。”'],['poor','“我手里没多少。”']]);
 yield* scene(['kai',proof==='why'?(trio===null?'苏姐在楼下买生煎，瞧见有人进店还撑着伞。我一听就是你。':'还真打了啊？苏姐在楼下买生煎，看见你进去了。林岚那把伞也在门口。我就随口一问。'):proof==='poor'?'三百封顶。不够跟我说一声。我这两天能结一笔。':'你上礼拜给我发的那张表，周五四点半交班。又替谁顶了？','阿凯 · 语音',{channel:'voice',focus:'phone'}],
 ['shen','你要跟他去，白衬衫就先穿一穿。新领子硬，别等面试那天脖子给你磨一圈红的。']);


 room(5,'hotel','周五 · 交班前半小时','赶在四点五十六分之前，把箱子送到车站');
 yield* scene(['', (kaiCalls(4)?'七点，阿凯叫醒你，又问了一遍你几点交班。':'七点，你叫醒阿凯。他没报日期，倒把你的交班时间背得一字不差。')+'\n\n下午四点，前天退房的客人打来电话。\n\n我到东站了。你们送箱子的师傅穿什么颜色的衣服？\n\n麻烦您把寄存牌翻过来，右下角几号？',undefined,{parts:['','','客人','你']}],
 ['','十七号。箱子还在你脚边。吊牌上是你的字，四点前送到东站。交班本上，十六号底下直接是十八。\n\n火车四点五十六开。司机说走高架得一个钟头。',undefined,{focus:'ledger'}],
 ['kai','多大？我问箱子！你照着车票给我念一遍，我能给你焊节火车出来？',undefined,{channel:'call',focus:'phone'}]);
 const parcel=yield* say('','你拍给他看。车行还有辆带斗的三轮，今早说好送给客人。',[['ride','“你来，我跟你一块儿去。”'],['stay','请阿凯单独跑，我得守前台'],['pay','找站里的行李托运，赔客人 60 块']]);
 if(parcel==='pay'){
  changeCash(b,'垫付行李托运费',-60);note('行李晚到，自掏 60。');
  yield* scene(['','客人把六十块的托运凭单拍给你。你把钱转过去，他说其实不是什么要紧的东西。\n\n阿凯还是来了，带着两根捆行李的绳子。',undefined,{focus:'ledger',prop:'order'}],
   ['kai','钱赔出去了？行。绳子白带了。给我找把十字的，你柜子底下这只轮子早晚要砸脚。']);
 }else{
  yield* scene(['kai',parcel==='stay'?'行。你把手机充上电。等会儿我给你开视频，你认人。':'你给同事说一声，咱从鱼市里面穿过去。你在后面扶着点。',undefined,{channel:'call',focus:'phone'}],
   ['',parcel==='stay'?'四点五十三，视频里，客人抱着箱子冲进站。一通电话挤掉了画面。\n\n阿凯再拨回来，嗓子已经哑了。':'四点五十三，客人抱着箱子冲进站。四点五十四，三轮车的买主打来电话骂人。\n\n你听见阿凯一口一个哥，赔了三次不是。',undefined,{prop:'case',focus:'street'}],
   ['kai','我那客户话多，挂了得有一刻钟，耳朵眼儿里还有个他。\n\n你那边呢？领班的事没黄吧？',undefined,parcel==='stay'?{channel:'call'}:{focus:'street'}]);
 }
 room(5,'hotel','周五 · 傍晚六点 · 前台','趁阿凯还没钻出来，问他一句');
 yield* scene(['','傍晚六点，阿凯趴在酒店前台底下修轮子。你蹲下来，拿手机给他打光。\n\n“你今天对我这么好，想借多少？”','你',{focus:'counter',parts:['','你']}],
 ['kai','借你个屁。我今天叫你帮我拿个十字，你给我递了三回一字。\n\n……你真有钱啊？',undefined,{focus:'counter',hold:''}]);
 const lend=yield* say('','他还趴着，脸在柜子底下。工具包敞着口，扳手底下压着一只洗得发白的枕套。',[['help','“你说个数，我看看。”'],['laugh','“有，存在债主那儿呢。”'],['ask','“你现在睡车行？”']]);
 yield* scene(['kai',lend==='help'?'三千。\n\n别翻手机，逗你的。等今天晚上过去就不用了。':lend==='ask'?'车行晚上挺安静的。十点以后，补胎的都不来。\n\n他把那只枕套往扳手底下捅了捅。\n\n上个月退的房。':'那咱俩可能存的同一家。',undefined,{focus:'counter',hold:'',...(lend==='ask'?{parts:['阿凯','','阿凯']}:{})}],
 ['','柜子终于推得动了。阿凯冲你一伸手，你把十字螺丝刀递过去。\n\n“拉我一把啊祖宗，我腿麻了！”',undefined,{focus:'hands',hold:'kai',parts:['','阿凯']}]);
 b.goal='出发去南桥';
 const early=yield* say('kai','你这身白制服直接去也行。我在南桥等你。\n\n车你骑走，头盔底下有零钱，停车要两块。',[['call','先打给沈霁'],['change','回出租屋换衣服'],['follow','直接跟他过去']]);
 if(early==='call')yield* scene(['shen','白的。听我的，就白的。\n\n你刚才问三套衣服穿哪套，还是问我阿凯靠不靠谱？',undefined,{channel:'call'}],
  ['','“都问。”','你',{channel:'call',hold:'shen'}],['shen','他帮我把九十斤的缝纫机一个人搬上三楼。转头把我给他的搬家费全输给林岚。\n\n你问哪半截？',undefined,{channel:'call'}]);
 if(early==='change')yield* scene(['','你换了三件衣服，最后还是穿白的。\n\n自拍发给阿凯，他说像卖保险的。隔了一会儿又发一条。\n\n「别换了，人都等你。」',undefined,{channel:'message',hold:'kai',art:'home'}]);
 if(early==='follow')yield* scene(['','等他去取头盔的工夫，你看见车后座塞着个行李袋。两双鞋，牙刷，一把挂面，橡皮筋缠了三道。\n\n你帮他把拉链拉好了。']);
 room(5,'bridge','南桥 · 三楼最里面','决定要不要坐进这个局');
 yield* scene(['su','阿凯，登记。你朋友姓什么？\n\n阿凯刚张嘴，她把本子一合。\n\n先坐吧，白衬衫。',undefined,{parts:['苏蔓','','苏蔓']}],
 ['','苏女士？上星期给您转了三回值班经理，您接通了吗？\n\n苏蔓没答，把茶挪去窗台。桌边三把椅子，一把椅脚底下垫了两张名片。全是阿凯的。',undefined,{focus:'table',parts:['你','']}],
 ['kai','我坐那个，我来。你坐靠门的，凉快。',undefined,{pose:'quiet'}]);
 if(b.powers&&watch(b,'kai')>=2)yield* scene(['kai','你那对玻璃的，今儿能不能别拿出来。\n\n这屋顶上有四个镜头，连我打哈欠少了颗牙她都知道。']);
 const reserve=b.cash>=600;
 const reserveWarning=reserve?'':'，会动用饭钱';
 const seat=yield* say('su',b.cash>=300?'三百带入，小盲二，大盲五。最多八手。第一手打完，想走随时可以走。\n\n我给你兑？':'三百带入。差一点也不行。\n\n阿凯，你别摸兜。你那张卡能刷出多少，我比你清楚。',
  [...(b.cash>=300?[['in','我自己出 300　·　余 '+(b.cash-300)+reserveWarning] as Choice]:[]),['terms','“你们为什么非得等我？”'],['out','给阿凯使个眼色，先下楼']]);
 let sat=seat==='in';
 if(seat==='terms'){
  yield* scene(['su','那张椅子从六点半空到现在。你朋友不许别人坐。\n\n坐一手吧。就当给我过生日。'],
  ['','“你昨天也过生日。”\n\n阿凯把茶杯递给你。杯里还套着没拆封的塑料袋。','阿凯',{hold:'kai',pose:'quiet',parts:['阿凯','']}]);
  sat=(yield* say('','阿凯没看你。苏蔓把一摞红筹码推到空位前。',[...(b.cash>=300?[['buy','兑 300 入座　·　余 '+(b.cash-300)+reserveWarning] as Choice]:[]),['back','把筹码推回去']]))==='buy';
 }
 let south=0,box:Box|undefined;
 if(sat){
  b.goal='带入 300，收手时兑回桌上余筹';
  note('南桥入座。带入 300，离桌时按余筹结算。');
  ({net:south,box}=yield* southTable(b,seed,memo,revised));
  b.goal='问清苏蔓说的那笔账';
  yield* scene(['su',south>0?'三百带入，拿走 '+(300+south)+'。阿凯，带这么个朋友来，你可真疼我。\n\n……行。答应你的，给你平了。':south===-300?'数什么，盒子给我就行。橘子拿两个走，空肚子坐车难受。\n\n阿凯，你那一栏我划了啊。':south===0?'三百换三百。你倒好，连橘子都没动。\n\n阿凯，你那笔，照说好的，平了。':'退你 '+(300+south)+'。点一下，出了门我可不认了。\n\n阿凯，你那笔不用点了。平了。']);
  if(watch(b,'su')>=2)yield* scene(['su','看见你头顶那盏灯了吗？灯底下那颗黑点才是镜头。'+(b.lastTell.su==='swap'?'那声响，我这儿录得清清楚楚。':'你袖口反光，晃到我了。')+'\n\n下回交前台，给你个信封装着。']);
  yield* scene(['kai',south>0?'你看！我说你坐得住吧。\n\n……袋子给我，楼下风大。':south===-300?'我送你回去。你要想骂我，冲左耳骂，右边这个今天听够了。':'想吃什么？我请。老金今天打烊早，隔壁砂锅还开着。']);
 }else{
  yield* scene(['su','那就下回吧。阿凯，你留一下。'],
   ['','楼梯间的灯坏了。你站在二楼等他。\n\n“人都上来了啊，姐。”\n\n“上回你带那个送水的，人家还上来两趟呢。”',undefined,{focus:'door',parts:['','阿凯','苏蔓']}],
   ['kai','走，砂锅去，我请。\n\n……你一直站这儿？']);
  note('没坐南桥。手头的钱一分没动。');
 }
 room(5,'supper','周五深夜 · 砂锅店','听一听阿凯怎么说');
 yield* scene(['','你们俩面前各有一只砂锅。阿凯拿了四双筷子，拆一双，折一双。\n\n“你欠她钱？”','你',{focus:'table',parts:['','你']}],
 ['kai','嗯。以前开店，跟她借过。\n\n“你带我去，她给你减多少？”\n\n他把第四双筷子完整地递给你。',undefined,{focus:'hands',hold:'',parts:['阿凯','你','']}],
 ['kai-shame','三千。',undefined,{pose:'close'}]);
 b.goal=sat?'那一手，替阿凯抵了三千':'没坐那一手，阿凯还欠她三千';
 if(box)yield* atSupper(b,box);
 const see=yield* say('','老板来加汤，你把手掌摊在碗口上。',[['show','“把你们的聊天给我看。”'],['price',sat&&south>=0?'“我一块没输，凭什么抵三千？”':'“我得输多少，才值你这三千？”'],['bowl','把他那碗也挡住']],undefined,{hold:'kai-shame',pose:'quiet'});
 const chat=see==='show';
 if(chat)yield* scene(['','我往前台打三回，他给我转三回经理。你约他下班来，陪我坐一手，剩那三千给你销。\n\n坐完他要走呢？\n\n你别替他答。','聊天记录 · 上周日',{channel:'message',contact:'上周日',parts:['苏蔓','阿凯','苏蔓']}],
  ['','上周日。那晚你跟他争房东押金里那七十块洗窗帘的钱。最后你多转给他一块，让他拿去买根冰棍。']);
 else yield* scene(['kai-shame',see==='price'?'你赢了也行。她说一打电话你就来那句“给您转经理”。有我在，你总肯听她说两句。':'我吃不下了。你别管我。\n\n你也别不吭声行吗？你知道我最受不了这个。']);
 yield* scene(['kai-shame',sat?'你第一手刚把牌拿起来，她就给我发了张图。\n\n我那张借条，撕了。':b.cash<300?'她追到门口，又改口说我能替你垫。\n\n差的那点我有。付款码都点开了。':'你没坐。钱还欠着。\n\n我刚才在楼上，还想让她再给我一天。'],
 ['','“你帮我投简历，也是她让的？”','你',{hold:'kai-shame',pose:'quiet'}],['kai','这事真没有。你那份少写了半年，我怕你年头不够，翻了半宿才找着你头一回领工资的截图。\n\n那天你还给我发了六块六。',undefined,{pose:'quiet'}]);
 if(bought)yield* scene(['','你手机壁纸还是他举着半截「凯」站在凌晨的大街上，左边的你被路人拍糊了。\n\n那八块钱你到现在都没舍得跟他要。',undefined,{prop:'sign',focus:'phone'}]);
 if(early==='change')yield* scene(['','“我今天在家换了三件衣服。”\n\n白的挺好看。我本来想说你穿着精神。说出来就成了卖保险的。\n\n我怕你换着换着，不来了。',undefined,{hold:'kai-shame',parts:['你','阿凯','']}]);
 if(early==='follow'||lend==='ask')yield* scene(['','“那你今晚睡哪儿？”\n\n问完这句你就烦自己。\n\n阿凯说车行有张行军床，睡习惯了还行。',undefined,{hold:'kai-shame',parts:['你','','']}]);
 if(favor)yield* scene(['','沈霁半小时前拍了领班的招聘简章发给你。最下面一行写着，面试时请携带两张白底照片。\n\n你回了一句“收到”，然后盯着那两个字发呆。',undefined,{channel:'message',hold:'shen'}]);
 b.goal=sat?'这三千块，跟他怎么算？':'还要听他往下说吗？';
 const deal=yield* say('kai-shame',sat?'她那张撕了。三千……那我就欠你的。笔借我，我给你写一张。\n\n卡里一百五十七块四。我留七块四坐车，先给你转一百五？':'她说你明天去也行。\n\n我跟她说……我问问你。',[...(sat?[['take','先收 150，剩下写清楚'] as Choice,['owe','“你写。写完我再看。”'] as Choice]:[['no','“明天你自己去。我到此为止。”'] as Choice]),['trade','“她要过我的照片吗？删了。”'],['talk','“我就想知道她为什么挑我。”']]);
 if(deal==='take'||deal==='owe'){
  b.debt=deal==='take'?2850:3000;if(deal==='take')changeCash(b,'阿凯还款',150);
  note('阿凯写了欠条。已收 '+(3000-b.debt)+'，还欠你 '+b.debt+'。');
  yield* scene(['','阿凯把欠条写在点菜单背后。你指指自己名字的最后一个字。\n\n“这儿少一横。”\n\n他凑到灯底下看了半天，划掉重写。\n\n“我一直这么写的啊。”',undefined,{prop:'memo',focus:'table',parts:['','你','','阿凯']}]);
 }else if(deal==='trade')yield* scene(['','群里有张你推电扇的照片。车轮卡在电梯缝里，嘴张到一半。\n\n“两分钟，过了就撤不回了。”\n\n阿凯按住那张照片。你看着他按了半天，底下只有一个「删除」。\n\n群聊的名字后面，括号里三百六十个人。',undefined,{channel:'message',contact:'群聊 · 360 人'}]);
 else if(deal==='no')yield* scene(['kai-shame','我知道。你把那车骑走吧。\n\n你别这么看我，明天有雨。你打车又晕。']);
 else yield* scene(['kai','她问我空调坏的那个晚上，是不是你守的前台。\n\n她没说别的。我说你倒班，上星期几上的什么班，我也记不住。']);
 b.goal='明早七点，还要不要通电话？';
 const keep=(yield* say('','明晚老金那顿，算了吧。\n\n'+(close?'行。我跟老金说一声，别给咱留皮了。':'行。我跟老金说一声。')+
  '\n\n'+(kaiCalls(5)?'阿凯的手机轻响一声。明早七点，闹钟名叫「七点祖宗」。':'你手机上跳出明早七点的闹钟，备注是「别让那孙子睡过头」。'),
  [['keep',kaiCalls(5)?'“七点，你打过来。”':'留着。明天七点听他说完'],['cut','取消叫早，把车钥匙放下']],undefined,{prop:'alarm',focus:'phone',parts:['你','阿凯','']}))==='keep';
 note(keep?'明早七点还会通电话。':'停掉了和阿凯的叫早约定。');


 room(6,'hotel','周六 · 七点整','弄清楚南桥为什么找你');
 if(keep)yield* scene(['kai-shame',kaiCalls(5)?'喂，七点了。我在你们后门。\n\n……我不上来。你听一下我刚转给你的语音。':'六月十三，礼拜六。阴转小雨。\n\n醒了。没录音。\n\n你等会儿，我给你听个东西。','阿凯 · 电话',{channel:'call'}],
  ['','“阿凯，我要名单干吗？你就问他一句。七〇九那天早上，他到底打没打叫早电话？”','苏蔓 · 转发的语音',{channel:'voice',hold:'su'}],
  ['kai','那回我去找你，你推着一车电扇往电梯里挤，没看见我。你们是不是还留着投诉单？你翻翻，七〇九。',undefined,{channel:'call'}]);
 else yield* scene(['','七点零一分，手机安安静静。你又躺了八分钟。\n\n到酒店，莫叔从窗口递来一杯豆浆，杯子底下压着一张投诉单。'],
  ['mo','有人来厨房问，空调坏掉那天七〇九叫没叫过早。我说我只管把早饭做出来。\n\n你说她怎么想的？我都不住七楼。']);
 yield* scene(['', (keep?'你在前台翻到了七楼那沓投诉单。':'你摊开豆浆杯底下那张纸。')+'七〇九，签名是林岚。\n\n空调坏掉那晚，有个穿拖鞋的姑娘在前台坐到天亮，帮你把夜厨送来的一盆毛豆全剥了。'],
 ['lin','七〇九？我妹住那间。省决赛那天，早上七点的车，她没赶上。\n\n她说酒店没叫她。我信了。补了张票，又找你们要了投诉回执。','林岚 · 电话',{channel:'call'}],
 ['','“那苏蔓找我干什么？”','你',{channel:'call',hold:'lin'}],
 ['lin','我妹替南桥打牌。省决赛空了个座，赞助商要扣南桥两万。苏蔓跟我要了那张回执，打算找酒店赔。\n\n我还帮她扫了个彩的。',undefined,{channel:'call'}]);
 b.goal='交接簿上那一行，能告诉林岚吗？';
 const trust=yield* say('','你把交接簿翻到那一夜。七〇九那栏空着。你还记得问过那姑娘，要不要到点叫她。\n\n她把手里的豆子捏成了两半，说不用。',[['hide','“你直接问你妹妹。这事我不能讲。”'],['hint','“我记得那天大堂坐了个姑娘。”'],['meeting','“晚上两个都来。我当面告诉你们。”']],undefined,{focus:'ledger',prop:'call-slip'});
 const privateLine=trust==='hide';
 note(privateLine?'没向客人透露七楼的事。':trust==='hint'?'跟林岚提过大堂里的姑娘。':'约好当面把话说清楚。');
 yield* scene(['lin',privateLine?'行。我不问你。\n\n给我两分钟。我问问她，肯不肯接你电话。':trust==='hint'?'她还在大堂坐过？她跟我说她睡到九点。\n\n你先别挂。……算了，你挂吧。':'六点多我过去。苏蔓七点前得走，她还有一桌。\n\n这事别在前台说，我妹在这儿还有朋友。',undefined,{channel:'call'}],
 ['','隔了两分钟，林岚发来一个号码。「她说可以。」\n你拨过去，刚报完酒店名字，电话那头急了。\n\n“充电器还在我这儿！你们扣谁的钱了？”',undefined,{channel:'call',contact:'七〇九的姑娘',parts:['','七〇九的姑娘']}]);
 b.goal='让七〇九的姑娘自己选怎么开口';
 const girl=yield* say('','“那晚？没睡啊。我就坐你跟前剥毛豆。七点零一，车开走了，我才敢喘气。”\n\n“训练的时候，赞助我们那个人老站我背后。我闻见他身上的烟味就想吐。这句你别替我讲，好不好？”',[['promise','“我等你说。你要我留个地方吗？”'],['face','“你姐该知道。我陪你打给她。”']],'七〇九的姑娘 · 电话',{channel:'call',contact:'七〇九的姑娘'});

 const callNow=girl==='face';
 if(callNow)yield* scene(['','她把林岚拉进来。三个人的通话，头两分钟只有搅拌机的声音。\n\n“姐，你能先把那个破豆浆机关了吗？”',undefined,{channel:'group',parts:['','七〇九的姑娘']}],
  ['lin','关了。你说。\n\n……我听着呢，不插嘴。',undefined,{channel:'group'}],
  ['','“你要骂人，先按一下静音。姐，我有点怕你。\n\n那张票你别再给我买了。我自己退赛的。”','七〇九的姑娘',{channel:'group',contact:'七〇九的姑娘'}],
  ['','电话结束的时候，林岚发来一笔转账截图。她把第二张车票的钱退给了妹妹。\n\n「上个月从她生活费里扣的。我连手续费都扣了。」',undefined,{channel:'message',hold:'lin',parts:['','林岚']}]);
 else {
  yield* scene(['','“有门能锁的地方吗？我姐一着急就抢话。我怕我说不完。”','七〇九的姑娘',{channel:'call',contact:'七〇九的姑娘'}]);
  room(6,'side-room','二楼小间门外 · 十八点一刻','把地方留给她们');
  yield* scene(['','你把二楼小间的钥匙留给了她。六点一刻，门从里面锁上。过了五分钟，林岚敲了敲门。\n\n“开门。”',undefined,{focus:'door',parts:['','林岚']}],
  ['lin','她让我贴门上听。你们这门隔音好不好？',undefined,{focus:'door',pose:'quiet'}],
  ['','“不好。”\n\n隔着门都听得一清二楚。你走到拐角，身后那道门开了条缝。\n\n“姐，别补票了。我自己退的赛。你进来，等我说完。”',undefined,{focus:'door',parts:['七〇九的姑娘','','七〇九的姑娘']}]);
 }
 room(6,'side-room','二楼小间 · 十八点二十五','听听苏蔓提的条件');
 yield* scene(['',(trust==='meeting'?'“你约的苏蔓在楼下，问咱们哪一间。”':'“苏蔓在楼下等我。你肯留下，我就叫她上来。”')+'\n\n你拉开第三把椅子。苏蔓上楼，把一张纸反扣在桌上，伸手去拿你的笔。林岚先她一步，拿走盘了头发。',undefined,{focus:'table',parts:['林岚','']}],
  ['lin',callNow?'我妹刚打给南桥了。她让我带句话给你。\n\n“充电器在老金馄饨店，报我房号就行。”':'我妹从后门回去了。以后她自己跟南桥谈。\n\n对了，她还让我给你这个充电器。'],
  ['su',(heard('su')?'早知道第三回我就该直说找你。你们家停车券还能扫吗？超一个钟头，加六块。':'你们家停车券还能扫吗？我五点半进的车场。超一个钟头，加六块。')+'\n\n那两万也是我签的字。财务问我，选手都没来，你凭什么给人担保？',undefined,{pose:'talk'}],
 ['','「因工作疏忽，未按时提供叫醒服务。」\n\n落款已经打好了你的名字。'+(b.debt?'最后那个字，跟阿凯昨晚写错的那个一模一样。':'')+'\n\n“那两万，我拿这个去跟酒店谈。'+(sat?'你朋友那张借条，撕之前我拍了。签完发你。':'你朋友欠我那三千，明天我就给他销掉。')+'”','苏蔓',{focus:'table',prop:'statement',parts:['','','苏蔓']}]);
 const paper=yield* say('',sat?(watch(b,'su')?'苏蔓把手机推到你跟前。屏幕上是昨晚的你。'+(b.lastTell.su==='swap'?'她把声音开到最大。咔哒。':b.lastTell.su==='read'?'她拿红笔圈出你指缝里透出来的红光。':'袖口那一点光，让她拿红笔圈了起来。'):'苏蔓把手机推到你跟前。昨晚你坐在靠门那把椅子上，脸和面前那摞筹码都拍得清清楚楚。')+'\n\n“你们经理见过你穿这身衣服打牌吗？”':'苏蔓翻着手机，停在昨晚那张空椅子上。\n\n“你要是肯坐五分钟，咱俩也用不着到这儿来谈。”',[['copy','给这张纸拍照，发给值班经理'],['back','把纸翻回去。“我不签。”'],['kai','“他知道你连我的名字都填好了？”']],undefined,{hold:'su',pose:'close',parts:['','苏蔓']});
 const sent=paper==='copy';
 if(sent)yield* scene(['','经理几乎秒回。\n\n「收到。明天面试提早一小时。你把这事从头说一遍。」',undefined,{channel:'message',contact:'值班经理',parts:['','值班经理']}]);
 else if(paper==='kai')yield* scene(['su','名字他给的。你问他去。\n\n“那你再问问他，我名字最后一个字怎么写。”','苏蔓',{pose:'quiet',parts:['苏蔓','你']}],
  ['','苏蔓低头看了半天。\n\n你伸手把自己那个写错的字圈了出来。',undefined,{focus:'hands',prop:'statement'}]);
 else yield* scene(['lin','你回去得把这张纸的事儿说了。她能印一张，就能印第二张。']);
 note(sent?'把未签字的情况说明发给了值班经理。':'没签苏蔓的情况说明。');
 b.goal='问清袖扣是谁给的';
 const lens=photograph?'这回连手也不拍。':side==='shen'&&sat?'他让你拍了？……这句我前天也挨过。':sat?'前头那颗也贴上。':'一把空椅子你都拍。前头那颗也贴上。';
 yield* scene(['su','走之前，把那对玻璃扣子还我。\n\n“你的？”\n\n我让阿凯拿去的。他说，让你从背面看见牌，你准肯坐下。'+(sat?'我得有张你坐在牌桌上的照片，才好开这个口。':'三千都没换到一张你坐在那儿的照片。亏得没先撕借条。')+'\n\n你攥住扣子。林岚撕了两截胶布，一截贴住自己的手机镜头，另一截往苏蔓手心里一搁。苏蔓看了你一眼，也贴了。',undefined,{parts:['苏蔓','你','苏蔓',''],pose:'quiet'}]);
 b.goal='替沈霁问周四的包间';
 yield* scene(['lin',lens+'\n小沈约人来当面删录像。你发三张果盘照干吗？我要看包间的天花板。\n\n靠窗那间没装。\n\n那就问这间。果盘底下那行小字，头一回订，能找人代打。赢了免场租。还算吗？',undefined,{focus:'table',parts:['林岚','苏蔓','林岚']}],
  ['su',revised?'你倒会找。行，白衬衫，你替她打？一人一百。打满七手，多一分，房钱我出。\n\n想早走，得自己掏分进去，摊牌赢一手，走时还得过百。把我俩都打光也行。':'你拿那个堵我？行。最多七手，一人一百分。白衬衫离桌的时候过了一百，周四包房费我出。\n\n林岚，你要放水，我可看得出来。']);
 b.goal=revised?'替沈霁赢下周四的场租':'离桌多一分，就替沈霁赢下周四场租';
 const lock=watch(b,'su')>=2||watch(b,'lin')>=2;
 if(lock)yield* scene(['lin','袖子卷上去。我把我的也卷上去。今天这桌，看清楚了再发牌。']);
 note('苏蔓承认，玻璃袖扣是她交给阿凯的。'+(sat?'她留了你入座时的照片。':'她没拍到你入座。'));
 const coverDeadline=revised&&promised;
 const coin=guess!=='go'?'林岚拿硬币压住纸角。你认出那是录像里那一枚。\n\n':'';
 const theatre=promised?'祝铃发来一张后台通行证。':'祝铃说她妈已经找到了播放键。';
 const reminder=coverDeadline?'\n\n“端鱼的，要是来不了，最晚 18:42 打给我。师傅六点四十五下楼检票，我得借他两分钟试音。”':'';
 const duel=(yield* say('',coin+'骑车到小剧场要十分钟。'+theatre+reminder,
  [['duel','陪林岚打一场　·　最多七手'],['pass','“我不坐。价目表给我看看。”']],undefined,
  coverDeadline?{channel:'voice',hold:'zhu',focus:'phone',parts:coin?['','','祝铃 · 语音']:['','祝铃 · 语音']}:undefined))==='duel';
 let score:number|null=null,won=false;
 if(duel){
  score=yield* sit(b,seed,memo,{title:'周四的包房',people:['su','lin'],limit:7,fair:lock,...(revised?{goal:'room' as const}:{}),...(coverDeadline?{coverDeadline:true}:{})});
  won=b.games.at(-1)?.roomWon??(score>0);
  yield* scene(['su',won?'说好了我出，就我出。桌子用完擦干净。\n\n还有啊，屋子随你们布置，别往墙上钉东西。':score>0?'你多拿了 '+score+' 分。早走那条呢？\n\n你得自己掏分跟进去，翻过牌来赢一把，我才认。':score===0?'正好一百。差一分也是差。\n\n林岚，那间还要留吗？留就按钟点收。':'还剩 '+(100+score)+' 分。周四那间，还是按钟点算。'],
   ['lin',won?'六把椅子，周四七点。我这就给小沈报个喜。你别笑，她真能把灯箱一块儿扛过来。':'那间不留了。我车上有两把折椅，给小沈送去。上回带团看日出，有人坐上头睡到九点。']);
 }else yield* scene(['lin','那间不留了。你看价目表，白水一壶八十。\n\n我车上有两把折椅，给小沈送去。水我也带。']);
 note(won?'替沈霁赢得周四免租的包间。':'周四没订南桥的包间。');
 const hands=duel?b.games.at(-1)!.hands:0;
 const minute=departureMinute(hands);
 room(6,'hotel','酒店后门 · 18:'+minute,promised?'还有 '+(60-minute)+' 分钟，祝铃在等你':'去看演出，还是帮沈霁？');
 const waitLabel=won?'先帮她量墙':'先帮她挪一趟机器';
 const stage=yield* say('','沈霁把小电驴停在路边，递给你一顶头盔。\n\n“上来，送你去剧场。'+(won?'南桥那面墙我待会儿自己量。你说，卷尺那头拿什么压得住？”':'林岚说借我两把折椅。她倒把六个人都算进去了，忘了我那扇门也得占个座。”'),
  [['showtime',promised?'赶去后台，答应过祝铃':'去坐第一排'],
   ['wait',promised?waitLabel+'，会错过开场':won?'陪沈霁去南桥量墙':'陪沈霁试试第六把椅子'],
   ...(coverDeadline&&canCallAhead(hands)?[['call-ahead','先打给祝铃说不去，再帮沈霁'] as Choice]:[])],undefined,{art:'alley',hold:'shen',pose:'quiet',parts:['','沈霁']});
 const show=stage==='showtime';
 const calledAhead=stage==='call-ahead';
 const missed=promised&&stage==='wait';
 let flew=false,cue:'front'|'bird'|'snap'|'count'='front';
 if(show){
  room(6,'backstage','梧桐小剧场 · 开场前',promised?'等毛豆起飞再放音乐':'坐在前排，把掌声给足');
  yield* scene(['zhu','快快快，你会不会缝扣子？\n\n……你怎么带了个裁缝来啊？好大的排场。'],
   ['shen','别动。你这扣子底下怎么还有半包瓜子？'],
   ['zhu','它爱吃的！今天我都没舍得吃。']);
  if(promised){
   const timing=yield* say('','台上，祝铃一甩披风。\n\n“三！二！一！”\n\n毛豆从帽子里钻出来，迈着小碎步，朝前排走去。',[['bird','手放在播放键上，等它飞'],['count','按下播放键'],...(b.gifts?[['snap','弹一张响纸，把视线引到另一边'] as Choice]:[])],undefined,{focus:'console',parts:['','祝铃','']});
   cue=timing==='snap'||timing==='count'?timing:'bird';
   flew=timing!=='count';
   if(timing==='snap'){b.gifts--;yield* scene(['','啪。大家一起看向空中。有个小孩抢先喊了声“我看见啦”。\n\n毛豆趁机扑腾上了祝铃的肩头。你按下播放。'])}
   else yield* scene(['',flew?'足足走了十一秒。前排有个老太太先鼓起掌。\n\n毛豆忽然展开翅膀。你的手指落了下去，钢琴的第一个音正好响在它腾空的那一刻。':'音乐响了。毛豆循着声音，一路小跑到了你脚下。\n\n你头一次被一整排人架着手机拍。']);
   yield* scene([flew?'zhu':'zhu-hurt',timing==='snap'?'刚才谁弹的响纸？我直愣愣朝台下看，差点跟着他们一块儿鼓掌。\n\n行啊，出师了。':flew?'刚才那十一秒，我连明年找什么工作都想好了。\n\n你怎么敢等啊？':'你明明知道要等的。\n\n……帮个忙，把音响后面那只肥的请回来。下一场我自己踩踏板。']);
  }else yield* scene(['','祝铃的妈妈坐在音响旁边，膝盖上放着一张纸，整页只写了四个大字。\n\n「等　它　离　地」。',undefined,{prop:'music',focus:'console'}],
   ['zhu','我跟她说了，你这张票归我请。她说你坐第一排，得负责在谢幕的时候喊再来一个。']);
  note(promised?flew?'兑现了和祝铃的约定。毛豆赶上了第一个音。':'去了后台。音乐放早了。':'坐在前排看完了祝铃的演出。');
 }else{
  if(calledAhead){
   b.goal='趁师傅还在，打给祝铃';
   yield* scene(['zhu-hurt','“祝铃，今晚我不过去了。我想留下帮沈霁搬桌子。对不起。”\n\n“啊？你等下。师傅！您先别下楼！”','祝铃 · 电话',{art:'alley',channel:'call',focus:'phone',parts:['你','祝铃']}],
    ['zhu','听筒里钢琴响了一声，断了。\n\n“早啦，抬一只脚是要挠痒痒。您等它两只脚都离地。对！今晚就拜托您了。”','祝铃 · 电话',{art:'alley',channel:'call',focus:'phone',parts:['','祝铃']}]);
  }
  room(6,won?'bridge':'tailor','周六傍晚 · 两个人搬桌子','替沈霁摆好周四的第一桌');
  yield* scene(['shen',won?'不许钉？正好，墙上有俩旧钩子。咱拿鱼线挂帘子。\n\n搭把手，桌子往外搬一点，卷尺才贴得上墙。':'林岚送来的。来，你坐第六把。我开一下门。\n\n哎，不许吸肚子！往后每周请你喝罐汽水，坐实在点。'],
   ['',won?'你俩把桌子抬到门口。量到窗框，沈霁让你再过去一点。你挪了半步，卷尺嗖地一下全回她手里了。':'你俩挪了四回缝纫机。最后一回挪了十二厘米，门终于能从你膝盖前面擦过去了。']);
  if(calledAhead)yield* scene(['','“借张硬纸，桌脚有点晃。”\n\n你把第六张票对折了一下。「音响师」三个字还露在外面。\n\n“等会儿，我换一张。”',undefined,{focus:'hands',hold:'shen',parts:['沈霁','','你']}]);
  if(missed)yield* scene(['','「我马上到。」\n\n这四个字还在输入框里。七条未接来电。最后一条语音只有五秒，背景里有人在喊检票。',undefined,{focus:'phone',parts:['你 · 未发送','']}],
   ['zhu-hurt','你不用来了。我跟剧场借到人了。\n\n下回你没空，能早点告诉我吗？','祝铃 · 语音',{channel:'voice',focus:'phone'}]);
  note(calledAhead?'18:'+minute+' 提前打给祝铃。师傅替你放音乐，你陪沈霁搬了桌子。':missed?'陪沈霁搬桌子，失约。祝铃临时找人救了场。':'和沈霁摆好了周四的第一桌。');
 }
 room(7,'hotel','周日 · 小满酒店人事室','换上白衬衫，去面试');
 yield* scene(['',(keep?(kaiCalls(6)?'七点，阿凯打来电话。这回你接起来，他只说了句“面试顺利”。':'七点，你拨过去。他报完日期，说了句“面试顺利”，抢先挂了。'):'七点，手机安安静静。')+'\n\n'+(cloth==='fix'?'背后那条接缝有点痒。好在人事室冷气足，你不用脱西装。':cloth==='old'?'你把衬衫下摆塞进裤腰，“凯”字也跟着藏了进去。':'沈霁留的吊牌顺着脊梁滑下去。你伸手把它拽下来，撕成了两半。'),undefined,{focus:'hands'}],
  ['',sent?'“照片我收到了。那张纸上的字，当时还有谁看见了？”':'“昨晚南桥送来一份没签字的材料。上面怎么写着你的名字？”','值班经理',{focus:'hands'}]);
 b.goal='把周五寄存柜的事也说出来吗？';
 const report=(yield* say('','门外，下一位已经在等。\n\n“再问你个事。周五那只箱子，十七号。交接簿上怎么没这号？”',[['report','从自己漏抄的那一行开始讲'],['quiet','只讲南桥。箱子的事已经处理好了']],undefined,{focus:'ledger',parts:['','值班经理']}))==='report';
 const promoted=report&&(sent||privateLine);
 const manager=report
  ?(parcel==='pay'?'六十你垫的？把凭单找回来，下午给你报。':'你朋友能帮你送一趟。你轮休那天呢？接班的上哪儿查这只箱子？')+
   '\n\n'+(sent?'昨晚那张照片，下回别等我回消息。直接打我电话。':privateLine?'林女士说她打听妹妹的事，你连她也没告诉。她今天倒又来问，你挨批了没有。':trust==='hint'?'林女士说，你跟她确认了她妹妹在大堂坐了一晚。你说你只提了一句？她写进投诉里，就是一整晚。':'约人来店里对质，也没给我打个电话。那张纸传到我手里的时候，你知道已经转了几道吗？')
  :'我问十七号，你又绕回南桥了。行，先回去把十七号那行补上。';
 yield* scene(['',manager,'值班经理',{focus:'hands'}]);
 room(7,'hotel','周日 · 早班前台','把交接簿那一行补上');
 yield* scene(
  ['','你回前台补完十七号，电话就响了。又有人要寄存。\n\n你翻到簿子空白的那面，画了两列，左边签收，右边签送达。下午再回去看，两列都已经填满了。',undefined,{prop:'signature',focus:'hands'}]);
 if(report&&parcel==='pay'){changeCash(b,'报销行李托运费',60);note('拿凭单报回行李托运费 60。')}
 note(promoted?'大堂领班试岗两周。试岗通过再涨薪。':'这回没升领班。下月可再报名。');
 room(7,'canteen','周日 · 员工餐厅','听莫叔念试岗名单');
 yield* scene(['mo',promoted?'你把面端稳了我再说。\n\n有你。试两礼拜。下回上班记得领钥匙，帮我把仓库那十二台电扇找齐，少俩。':'名单上没你。先坐下，面马上来。\n\n领班一个月招一回。我这锅面，今天就剩这碗了。']);
 b.goal='下班了，今晚去哪儿？';
 const end=yield* say('',(keep?'叫早的赌约还剩明早最后一通。'+(kaiCalls(7)?'轮到阿凯打。':'得你打。'):'明早轮休。你把七点的闹钟往下滑，关掉了重复。')+'\n\n快八点了。你吃完最后一口面，莫叔已经把旁边的椅子全倒扣上桌。',[...(keep?[['kai','把车行那串号码拨回去'] as Choice]:[]),['shen','去裁缝铺看看'],...(show?[['zhu','去剧场后门等祝铃'] as Choice]:[]),['alone','回去，好好睡一觉']]);
 let ending='',last='',face:Face='',called=false;
 if(end==='kai'){
  room(7,'breakfast','老金馄饨 · 靠窗','听听明早的约定');
  yield* scene(['kai-shame',b.debt?'我算过了，每月还三百。'+(b.debt===2850?'第十个月还一百五。':'十个月还完。')+'\n\n你别介意啊，今儿馄饨各付各的。':sat?'我把她撕掉的那张借条要回来了。她问我想干吗。\n\n我说，我想贴回去。':'刚给苏蔓打过电话。往后我的账，我自己跟她谈。'],
   ['','“苏蔓给了你一对玻璃的。那我那对呢？”','你',{hold:'kai-shame',pose:'quiet'}],
   ['kai-shame','你那对银的，我卖了。\n\n玻璃那对是苏蔓拿来的。她问我，这东西真能叫你去？我说能。\n\n其实我都不知道它管不管用。',undefined,{pose:'close'}],
   ['','“那件白衬衫呢？”\n\n“……在车行挂着。你穿了两年的衣服，扣子一换，你一上手就知道了。”',undefined,{hold:'kai-shame',pose:'quiet',parts:['你','阿凯']}],
   ['kai',deal==='trade'?'群里那张，是我以前拍的。你推着一车电扇，一个轱辘卡在电梯缝里，嘴张得老大。\n\n那天我在边上笑。后来有人拿这张做了个表情，我还给自己存了一份。':sawOnMonday?(sawOnMonday==='swap'?'啪的一声，跟车闸断了似的。我差点伸手去抢。':'你手一翻，玻璃一亮，我就想夺回来。')+'\n\n'+(bet<0?'第二天你打来，连我那段狗叫都听了两遍。':'第二天我在楼下等着，一到七点就给你打，报了个喜。')+'我想，等明早打完再说。都拖到最后一天了。':watch(b,'kai')?'南桥那天，你手一抬，我才知道那东西真能用。\n\n我一直盯着门口，想等你一出去就跟你说。走到楼下了，我还在想头一句管你叫什么。':'她问我你试了没有。我说我不知道。她叫我发张照片过去。我拍了，没发。你可以看，最后一张。',undefined,{hold:'kai-shame',pose:'quiet'}]);
  const reply=yield* say('kai-shame','你倒说句话啊。',[['seven','“明早七点，你打。再骗我一句就挂。”'],['hang',b.debt?'“还钱发消息。别打来了。”':'“白衬衫送前台吧。别打来了。”']]);
  called=reply==='seven';
  // Only a lost wager led to the recorded Tuesday call. Keep the original
  // chapter title on archived first-edition journeys.
  ending=!called?'各付各的':revised&&bet>=0?'七点，叫我名字':'七点，别拿录音糊弄我';
  face='kai-shame';
  last=reply==='seven'?'周一，七点整。\n\n“喂。祖宗？”\n\n他抢在你挂断之前，连名带姓叫了你一声。最后那个字，他特地放慢了念。':'阿凯把两份馄饨都付了款。\n\n你追到门口，把自己那份钱塞进他手里。这次，他没跟你争。';
 }else if(end==='shen'){
  room(7,'tailor','新乐裁缝铺 · 打烊以后','把衬衫挂回衣架');
  const seen=b.lastTell.shen;
  const exchange=seen&&{
   swap:['那天你手边响了一声。','响那一下，我换了自己一张牌。'],
   read:['那天你指缝里闪了下红光。','那回我想摸摸你牌有多大。'],
   peek:['那天你手腕上有个亮点。','那回我偷看了你一张牌。'],
  }[seen];
  yield* scene(['shen',won?(show?'我去过南桥，包间订下了。饮料咱们在楼下喝完再上去。':'昨天咱们量的那面墙，刚好能挂两幅帘子。今晚帮我挑块布？'):(show?'周四还在店里打。别穿白的，机器漏油。':'昨天咱搬的那张桌子，今天又挪了半寸。要不然坐在门边的人只能往里吸气。')],
   [exchange?'shen-regret':'shen-smile',exchange?'我问你件事，你别笑。'+exchange[0]+'你是不是也在拍我？\n\n“没拍。'+exchange[1]+'”':training!==null?'上回我坐你对面，没好意思说。你的左袖子比右边长了一点。我再给你收一针。':'你倒挺会挑日子。我妈今天不在，给自己打牌去了。就街对面，散了要我去接。',undefined,exchange?{parts:['沈霁','你']}:{pose:'quiet'}],
   ['shen',exchange?'……哪一手？\n\n算了。你把它搁这儿，我缝个兜。下回咱俩再打，它待兜里，不许出来。':favor?'那两百块的收条你还留着吧？我想跟你商量个事。以后能不能一回只拿两条裤子来？别攒着，我怕我到时候做不完。':'你给我看一下那对扣子。\n\n这不是你的呀。你那对我给阿凯缝过一次，背面凿着你们学校的名字。']);
  ending='新乐裁缝铺';face='shen-smile';
  last='“帮我瞧瞧，门口这五个字歪不歪？”\n\n你隔着玻璃给她比了个正的手势。她往左挪了一点。又往右挪了一点。你们谁也没去关那扇门。';
 }else if(end==='zhu'){
  room(7,'backstage','剧场后门 · 末班车前','陪她把道具收好');
  yield* scene(['zhu',promised&&!flew?'你来得正好。跟我去音响师傅家里赔礼。毛豆把他的线啄破了。':'你知道昨天第七张票谁买的吗？上次结婚那个新娘。她点名要看我变鸡。'],
   ['zhu','你也带了个道具来？袖扣？借我看一眼。\n\n咦，我的名字怎么在里头？']);
  ending='第七张票';face='zhu';
  last='她把袖扣贴到眼前，笑得喘不上气。\n\n“这是我明年想租的场子。你看，连最后一排都坐满了。”\n\n她停了一下。“最后一排，靠门那个……你跑那么远干吗？'+(promised&&flew?'你得在后台给我放音乐呀。':'第一排给你留着呢。')+'”';
 }else{
  room(7,'hotel','住处 · 熄灯前','把明早空出来');
  ending='睡到自然醒';
  const morning=!keep?'':bet<0?'你给阿凯发了条消息。「明早我不打了。你自己定个闹钟。」\n\n他回得倒快。「六月十五，礼拜一。提前报了啊。」\n\n'
   :bet===0?'你给阿凯留了条消息。「明早不用打了。你三回，我三回，正好。」\n\n'
   :'你给阿凯留了条消息。「最后一通免了。明天咱俩都睡会儿。」\n\n';
  last=morning+'你把袖扣和零钱一块儿丢进抽屉。\n\n周一轮休，你睡到九点十七。窗外，卖豆花的还没走。';
 }
 if(!b.used)yield* scene(['',end==='zhu'?'你从旁边凑过去。刚才明明还是阿凯那晚洗到一半的牌，这会儿牌面上多了行金字。\n\n「祝铃个人魔术专场」。':'玻璃里还停着阿凯那晚洗到一半的牌。\n\n你没去看那张牌的正面。整整一周，一次也没有。',undefined,{art:'cufflinks',focus:'cuff'}]);
 else if(end==='alone')yield* scene(['','袖口里有人说：“皮鞋昨晚送下来擦了，记得……”\n\n你把手腕凑近耳朵，又听了一遍。原来那天早上，自己说到皮鞋就已经在笑了。',undefined,{art:'home'}]);
 note(b.used?'这一周用过 '+b.used+' 次暗手。':'这一周，没用过一次暗手。');
 b.goal='第一章完';b.lines.push(last);
 const choices:Choice[]=!revised?[]:
  end==='shen'?[['after-shen','番外 · 你把左手带来']]:
  end==='kai'?[['after-kai','番外 · 背面']]:
  end==='zhu'?[['after-zhu','番外 · 再来一个']]:[['after-alone','番外 · 趁热']];
 const cut:Direction=end==='alone'?{art:'home',focus:'window'}:
  end==='kai'&&called?{channel:'call',focus:'phone',hold:'kai'}:
  {pose:'quiet',focus:end==='zhu'?'console':'window'};
 const next=yield {kind:'scene',face,speaker:'',text:last,choices,end:ending,cut};
 // Extend only the former terminal pages. A save made on the last line of
 // any afterstory still lands on that same line, with its own original title.
 async function* withSeven(route:Stage):Stage{
  let step=await route.next();
  while(!step.done){
   const page=step.value;
   if(page.kind==='scene'&&page.end&&!page.choices.length){
    const key=yield {...page,choices:[['extra-seven','短篇《七》 · 去二楼发牌']]};
    if(key!=='extra-seven')throw Error('此处不能这样做');
    return yield* seven(b,seed,memo);
   }
   const key=yield page;
   step=await route.next(key);
  }
  return step.value;
 }
 if(revised&&end==='alone'&&next==='after-alone'){
  b.epilogue=ending;
  return yield* withSeven(afterAlone(b,{south:sat?south:null,parcel,missed,cardTalk:askedAboutCard(memo.get('kai')?.spoken)}));
 }
 if(revised&&end==='kai'&&next==='after-kai'){
  b.epilogue=ending;
  return yield* withSeven(afterKai(b,{called,bought,cardTalk:askedAboutCard(memo.get('kai')?.spoken),parcel,promoted}));
 }
 if(revised&&end==='zhu'&&next==='after-zhu'){
  b.epilogue=ending;
  return yield* withSeven(afterZhu(b,seed,memo,{accomplice,cue}));
 }
 if(revised&&end==='shen'&&next==='after-shen'){
  b.epilogue=ending;
  return yield* withSeven(afterShen(b,seed,memo,{won,favor,training,show}));
 }
 return 'end';
}
