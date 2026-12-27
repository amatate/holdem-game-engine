import { transcript } from './direction.js';
import { accepts, type Book, type Face, type Scene, type Stage } from './model.js';

// This is the hand immediately BEFORE the seven-deuce bluff Shen described on
// Tuesday. A guess changes the conversation, never the recorded play.
const guesses=[
 ['tape-fold','“手都伸过去了。她会弃牌。”'],
 ['tape-call','“硬币还压着牌呢。跟 20。”'],
 ['tape-raise','“你碰计算器了。她要加到 40。”'],
 ['go','不猜了，早点回家'],
] as const;

export async function* tape(b:Book):Stage{
 async function* shot(face:Face,parts:string[],text:string,paused=false):Stage{
  const page:Scene={
   kind:'scene',face,speaker:'',text,choices:paused?[...guesses]:[['go','继续']],
   cut:{focus:'phone',prop:'video',mark:paused?'blank':'call',parts},
  };
  b.lines.push(transcript(page));
  const key=yield page;
  if(!accepts(page,key))throw Error('此处不能这样做');
  return key;
 }

 // The old one-page "watch" route ended with go. Keep that exact exit for
 // old command logs as well as players who want to leave without guessing.
 const pick=yield* shot('shen',['沈霁','','沈霁'],
  '给你看原片。林岚帮我拍的，咱俩就搁这儿看啊。红桃七往前倒一把。\n\n沈霁按下暂停。林岚伸手去够弃牌堆，硬币还压在两张底牌上。沈霁的小指碰着计算器。\n\n翻牌、转牌都是她下我跟。河牌池里四十，我先下了二十。你猜她呢？',true);
 if(pick==='go')return pick;
 const guessed=pick==='tape-call'?'跟注':pick==='tape-fold'?'弃牌':'加注';
 b.notes.push('裁缝铺原片 · 我猜林岚会'+guessed+'，她跟了 20。');

 yield* shot('lin',['','林岚 · 录像','','林岚'],
  '沈霁点了播放。林岚从弃牌堆旁边捡了根皮筋。\n\n跟二十。\n\n沈霁翻开 8♠ 7♠。林岚亮出 9♦ 8♦，一对九收走八十。\n\n我怕她有张 K。可她跟了两轮，桌上第三张黑桃没来，倒突然大方了。我就想逮她一回。');

 if(pick==='tape-call'){
  yield* shot('shen',['沈霁','','沈霁'],
   '你也看那枚硬币？\n\n沈霁把进度条往后拉了一点，又松开。\n\n下一把她还这么压着。七和二，愣把我那对九吓跑了。你早来一礼拜多好，咱俩一块儿上当。');
 }else if(pick==='tape-fold'){
  yield* shot('shen',['沈霁','','沈霁'],
   '往回倒一点儿。看我这只手。\n\n画面里，沈霁伸出去拢筹码的手拐了个弯，掸了掸桌布。\n\n不许笑！刚才谁说她要扔的？我还得装模作样捏根线头起来呢。');
 }else{
  yield* shot('shen',['沈霁','你','沈霁'],
   '怎么你也盯着我的计算器？我拿它压桌布呢，底下那台缝纫机滑。\n\n那你后来按的什么？\n\n……那是下一把。下一把我真得算。');
 }

 yield* shot('shen-smile',['你','沈霁',''],
  '这把你笑，下一把拿着一对九你也笑。到底乐什么呢？\n\n她嫌手机架不稳，往后头垫了张广告纸，字冲着我。上面写着“林女士，包治脱发”。她还偏挑这时候扎头发。\n\n坐在你旁边的林岚，慢慢把头发放了下来。');
 return pick;
}
