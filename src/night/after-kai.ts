import { accepts, nameOf, type Book, type Choice, type Direction, type Face, type Scene, type Stage } from './model.js';

type Context={
 // Sunday's invitation to make one last call, independent of who lost the wager.
 called:boolean;
 bought:boolean;
 cardTalk:boolean;
 parcel:string;
 promoted:boolean;
};

export async function* afterKai(b:Book,{called,bought,cardTalk,parcel,promoted}:Context):Stage{
 b.night=7;
 b.place='hotel';
 b.where='下周二 · 小满酒店 · 下午四点';
 b.goal='交班前半小时';
 async function* say(cut:Direction,face:Face,text:string,choices:Choice[]=[['go','继续']],speaker=nameOf(face)):Stage{
  b.lines.push((speaker?speaker+'　':'')+text);
  const page:Scene={kind:'scene',cut,face,text,speaker,choices};
  const key=yield page;
  if(!accepts(page,key))throw Error('此处不能这样做');
  return key;
 }
 async function* end(cut:Direction,text:string):Stage{
  b.goal='番外完';
  b.lines.push(text);
  yield {kind:'scene',cut,face:'',speaker:'',text,choices:[],end:'背面'};
  return 'end';
 }

 yield* say({focus:'phone'},'',called
  ?'昨天早上七点，阿凯照你们在馄饨店里说好的，打了最后一通电话。\n\n九秒。够他把你的名字好好念一遍。'
  :'昨天你把手机忘在枕头底下。下午出去买双袜子，排到你付钱才发现。\n\n等你回去拿，屏幕上只有一条取件码。');
 yield* say({focus:'counter',prop:'card'},'','一个穿了两层雨披的女人，把一顶小头盔搁在柜台上。头盔上长着两只塑料鹿角。\n\n“麻烦交给阿凯。下巴底下那个扣给换个大的，小孩自己掰不开。”');
 yield* say({focus:'counter',prop:'card-back'},'','“我们这儿只给住客存东西。”\n\n“那这个呢？”\n\n她把一张车行名片翻过来。背面印着一行小字。\n「找不到门，请交小满酒店早班。」');
 if(cardTalk||bought){
  const card=cardTalk?'你问过阿凯，干吗拿名片垫椅脚。他说南桥那两张是去年的，背面还有老地址。':'';
  const photo=bought?'你看了眼时间。手机壁纸上，阿凯还举着那个八块钱买回来的「凯」。':'';
  yield* say(bought?{focus:'phone',prop:'sign'}:{focus:'hands',prop:'card'},'',[card,photo].filter(Boolean).join('\n\n'));
 }
 b.goal='车行的活儿，接不接？';
 const friday=parcel==='pay'?'上周五，六十块已经赔给客人了。阿凯还是来了，手里拎着两根捆行李的绳子。'
  :parcel==='stay'?'上周五，他一个人去送箱子。你隔着手机替他认人。客人抱着箱子冲进站，四点五十三。'
  :'上周五，他骑三轮，你扶着箱子，一路从鱼市里穿过去。到车站，四点五十三。';
 const take=(yield* say({focus:'street'},'','“我还得去接小孩。车行说四点半以前准有人来拿。”\n\n'+friday,
  [['take','“只收这一顶。您留个姓。”'],['map','给她画张去车行的图']]))==='take';

 const paper=promoted?'你拿试岗领的那串钥匙压住便签。':'你抽出一张便签。';
 if(take){
  yield* say({focus:'ledger',prop:'signature'},'','“姓许。许愿的许。”\n\n'+paper+'照着周日那本交接簿，画了两列。左边签收，右边签送达。你在左边签了自己的字。');
  yield* say({focus:'counter'},'','她弯腰去拎脚边的袋子。你们俩一块儿往里看。还有两顶。\n\n“那这俩我先拿回去。”\n\n她把袋口重新扎紧了。');
 }else{
  yield* say({focus:'ledger',prop:'map'},'',paper+'第一道弯画得太大，拐到纸外面去了。你换了一张。\n\n她探过半个身子。\n“公厕后头？”\n“隔壁。”');
  yield* say({focus:'hands',prop:'map'},'','“早这么说呀。笔借我。”\n\n她在名片上写了个「厕」字，在「早班」上头重重划了两道。你在公厕旁边补了个往右的箭头。');
 }

 b.where='下周二 · 小满酒店 · 四点二十五';
 b.goal='名片背面那一行';
 if(called){
  yield* say({focus:take?'hands':'door',pose:'quiet'},'kai',take?'阿凯进来了，伸手就要拿头盔。你把便签转过去。\n\n“签这边。自己写。”\n\n他拿笔在手心里划了两下，划出一道蓝印子。'
   :'阿凯收了伞，站在门口抖裤脚。\n\n“那个穿两件雨披的，找着我们店了。她说你脾气真好，给画了两遍。”',undefined,'');
  yield* say({focus:'hands',prop:'card-back'},'','“名片是你印的？”\n\n“嗯。门脸退了，老客找不着地方，我叫他们到你这儿问一声。”\n\n“你印的是问？”\n\n他从口袋里摸出一沓名片，翻过来。');
  yield* say({focus:'counter',pose:'quiet'},'kai','……是交。我本来写的问，后来改了。有俩人问完嫌远，掉头就把车搁隔壁店了。');
  yield* say({focus:'counter',hold:'kai',pose:'quiet'},'','改的时候，你没想起来问我一声？',undefined,'你');
  yield* say({focus:'counter',pose:'close'},'kai-shame','你那阵忙啊，连饭都……\n\n嗐。我问了你肯定不让。');
 }else{
  yield* say({focus:'door'},'','来的是车行另一位老板。雨还没停，他把伞套在一只印着面包店名字的塑料袋里。');
  yield* say(take?{focus:'hands',prop:'signature'}:{focus:'street'},'',take?'他报了许女士的姓，又说了一遍扣子的毛病。你把便签转过去，看着他签完右边那一栏。'
   :'你问他，穿两件雨披的那位找着地方没有。\n\n“找着了。她还教了我一招，往后给人指路，报公厕就行。”');
 }
 // Keep the journal's speaker identity, but show the cards, not a second portrait.
 b.goal='下回再有人来';
 const offer=called?'他把名片往柜台上磕了磕，理齐了。正面朝上。':'柜台上多了一沓名片。\n\n“这几张能摆你这儿吗？就挨着旅游图。”';
 const count=(yield* say({focus:'counter',prop:'card',hold:''},called?'kai-shame':'',offer,
  [['count','“都带回去。背面那行也得划掉。”'],['number','“名片带走。我只留个座机，往后不代收。”']],''))==='count';
 if(count){
  yield* say({focus:'hands',prop:'cross'},'','“全划？”\n“你们印了几张？”\n“五百。还剩这么厚。”\n\n两根手指比了条小缝。想了想，又撑大了一点。');
 }else{
  yield* say({focus:'phone'},'','你把那沓名片推回去，抄下车行的号码，贴在电话旁边。');
 }

 // The night clerk only writes the four words after today's shift.
 b.where='下周三 · 小满酒店 · 早班';
 if(count)return yield* end({focus:take?'window':'counter'},take
  ?'许女士领着孩子从门口经过。隔着玻璃，她朝你指了指。\n\n小孩两只手一碰，啪嗒一声，头盔开了。她赶紧又给扣上。'
  :'昨天那位特地进来纠正你。过了公厕往左。\n\n她把便签翻过来给你看，背面是她自己画的。车行门口，蹲着一条狗。');
 yield* say({focus:'phone',prop:'number'},'','夜班同事在号码前面添了四个字。\n\n「只给号码」。');
 return yield* end({focus:'phone',prop:'number'},take
  ?'许女士来电道谢，问另外两顶能不能也搁你这儿。\n\n你念起车行的号码。她说慢点，我拿手背记。\n\n等她写完，你才把听筒搁回去。'
  :'第一通电话就问车行。你念到第五位，对面已经接了下去。\n\n“就是这个号。占线我才打给你们的。”\n\n你把听筒换到另一边。\n\n“那就等他们空下来吧。”');
}
