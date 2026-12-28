import { transcript } from './direction.js';
import { accepts, changeCash, type Book, type Choice, type Direction, type Face, type Scene, type Stage } from './model.js';

type Context={
 // Zero is a played session with no gain or loss. Null is the empty chair.
 south:number|null;
 parcel:string;
 missed:boolean;
 cardTalk:boolean;
};

export async function* afterAlone(b:Book,{south,parcel,missed,cardTalk}:Context):Stage{
 b.place='home';
 b.where='周一轮休 · 九点十七 · 出租屋';
 b.goal='赶在收摊前，给自己弄点早饭';
 async function* say(cut:Direction,text:string,choices:Choice[]=[['go','继续']],face:Face=''):Stage{
  const page:Scene={kind:'scene',cut:{art:'monday',...cut},face,speaker:'',text,choices};
  b.lines.push(transcript(page));
  const key=yield page;
  if(!accepts(page,key))throw Error('此处不能这样做');
  return key;
 }
 async function* end(text:string):Stage{
  b.goal='番外完';
  b.lines.push(text);
  yield {kind:'scene',face:'',speaker:'',cut:{art:'monday',focus:'window'},text,end:'趁热',choices:[]};
  return 'end';
 }

 yield* say({focus:'window',parts:['你','','卖豆花的']},
  '“大姐，还有吗？”\n\n她掀开桶盖，舀了一勺，又倒回去。\n\n“够一碗。四块！你拿个能盛汤的下来，别又拿你那个漏的！”');
 const food:Choice[]=[];
 if(b.cash>=4)food.push(['bowl','拿右手那只跑下楼　−4']);
 food.push(['noodles','“您收吧！”回屋煮把面']);
 const bowl=(yield* say({focus:'hands'},'你把两个缸子都举到眼前。左边那只，缸底漏进来一点太阳。',food))==='bowl';
 if(bowl){
  changeCash(b,'豆花一碗',-4);
  b.notes.push('轮休早饭 · 豆花一碗　−4');
  yield* say({focus:'hands',parts:['','卖豆花的','']},'你把四枚硬币摞齐，食指压在最上面，往前推。\n\n“你们酒店收钱还练这个？”\n\n你把手缩了回去。');
 }else{
  yield* say({focus:'window'},'你磕了个鸡蛋，蛋黄一落锅就散了。\n\n楼下传来两声刮桶的动静。你探头去看。大姐坐在车后座上，自己吃了。');
 }

 b.where='周一轮休 · 窗边的小桌';
 b.goal='这顿早饭，坐下来吃';
 const actions:Choice[]=[['eat','把手机翻过去，趁热吃']];
 if(missed)actions.push(['ring','给祝铃回个电话']);
 actions.push(['write','翻开小账本，补上周五那一行']);
 const pick=yield* say({focus:'table'},(bowl?'缸子烫手。':'面锅烫手。')+'你顺手扯过一本硬皮本垫在底下，又赶紧抽出来。\n\n记账的。周五那一页多了个水印，圆得像拿圆规画的。'+
  (missed?'\n\n你往上翻了两下通话记录，找到周六。点一下「祝铃」，一行展开成七行。':''),actions);
 if(pick==='eat')return yield* end(bowl
  ?'第一勺就烫了舌头。\n\n你把缸子挪到窗台上，跟楼下的大姐抱怨，怎么又没给放糖。\n\n她从车把上摘下一个小袋子，往楼上比了个扔的手势。\n\n你把窗户推到底。'
  :'你捞出一筷子面，绕啊绕，把筷子绕成了个毛线团。\n\n小时候这么吃，挨过一筷子。\n\n你又绕了一圈。');

 const cold=bowl?'豆花凉了。':'锅里的面已经能切着吃了。';
 if(pick==='ring'){
  b.goal='这回，先开口';
  const phone:Direction={focus:'phone',channel:'call',contact:'祝铃'};
  yield* say({...phone,parts:['','你']},'响到第六声，祝铃接起来。你抢在她前头开了口。\n\n“我周六跟沈霁搬桌子去了。走的时候就该跟你说的。对不起。”');
  yield* say({...phone,parts:['祝铃','','祝铃']},'你等一下啊。\n\n听筒里刮过一阵风。\n\n妈！他没摔！他搬桌子去了！',undefined,'zhu');
  const mother=yield* say({...phone,parts:['你','祝铃']},'“阿姨以为我摔了？”\n\n我以为的。她说你肯定是给忘了。我还跟她吵了一架。',
   [['mum','“阿姨在吗？我自己跟她讲。”'],['offer','“下一场我早点过去，行吗？”']],'zhu-hurt');
  if(mother==='mum'){
   yield* say({...phone,contact:'祝铃妈妈',parts:['祝铃妈妈','你','祝铃妈妈']},'“你看，我就说你忘了吧。”\n\n“阿姨，我没忘。”\n\n“哦。”');
   yield* say({...phone,contact:'祝铃妈妈'},'电话搁在桌上，半天没人拿。那头的抽油烟机停了。\n\n你还举着手机，等阿姨骂你。');
   return yield* end('隔了好一会儿，你听见她叫女儿。\n\n“小铃，我也猜错了。”\n\n'+cold);
  }
  yield* say({...phone,parts:['祝铃','','祝铃']},'不用。我妈会了。\n\n她像是把手机拿开了一点。\n\n妈，你别给他放，电话里听不清。',undefined,'zhu');
  return yield* end('钢琴声贴着你的耳朵响了一下。停了。隔了两秒，又响了一下。\n\n'+cold+'\n\n你听着她妈妈从头放到尾。');
 }

 b.goal='周五那笔，怎么记？';
 if(south===null){
  yield* say({focus:'ledger'},'你在周五那一栏写下「南桥」。金额，零。\n\n你把零涂黑了。一本账记了快两年，还没记过没花的钱。');
 }else{
  const payout=south===-300?'空手下楼':south===0?'原数拿回':'拿回 '+(300+south)+' 块';
  yield* say({focus:'ledger'},'你写了个三千。写完才发现，写在「支出」那一栏了。\n\n你拿尺子划掉，照实记。三百换了筹码，'+payout+'。');
  if(b.debt)yield* say({focus:'hands',prop:'memo'},'砂锅店的点菜单夹在里头。翻过来，阿凯欠你的那一笔，'+
   (b.debt===2850?'已经收了一百五，还差两千八百五。':'三千块，还没收。')+'\n\n你拿指甲刮了刮他补上去的那一横。背面都能摸着。');
  if(cardTalk)yield* say({focus:'hands'},'你把阿凯坐的那把椅子画在纸边上，椅脚下面垫了两张名片。\n\n那晚你还特地问了他。他说去年的，背面还是老地址。');
 }
 const detail=yield* say({focus:'ledger'},'数写完了。「事由」那格，你下笔写了个「帮」字。笔尖洇出一小团蓝。',
  [['night','划掉。写他叫我去南桥那件事'],['afternoon','从下午四点，十七号箱子写起']]);
 if(detail==='night'){
  yield* say({focus:'hands'},south===null?'「他带我去抵三千块。我没坐。」\n\n你又补了一行。\n\n「楼道里他说，人都上来了啊，姐。」'
   :'「我刚拿起第一手牌，她就把阿凯那张借条撕了。」\n\n你在下面另起一行，字写得大了点。\n\n「我是吃砂锅的时候才知道的。」');
  return yield* end(cold+'\n\n你拿起本子吹了吹。翻到下一页，那个「帮」字透了过来。');
 }
 yield* say({focus:'hands'},parcel==='pay'?'「六十块已经赔给客人了。他还是来了，拎着两根绳子。」\n\n「把前台柜子底下的轮子修好了。」'
  :parcel==='ride'?'「四点五十三，送到了。他骑车，我在后面扶着箱子。」\n\n「四点五十四，他替我挨了一顿骂。」'
  :'「四点五十三，他一个人把箱子送到了。我在电话里认的人。」\n\n「他再打回来的时候，嗓子都哑了。」');
 return yield* end('你在「帮」字前面挤了个「他」。\n\n写到晚上那件事，格子不够了。你翻过一页，还是星期五。\n\n'+cold);
}
