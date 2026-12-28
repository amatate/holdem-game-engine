import type { MemoryPage } from './journal.js';
import type { Who } from './model.js';

type Keepsake = {index:number; day:number; line:string};
type Scene = [day:number, faces:(Who|'')[], keys:string[], line:string];

// A caption belongs to the decision the reader can reopen. A face can be
// absent on a narrated page, or change with the route into the same scene.
const scenes:Record<Who,Scene[]>={
  kai:[
    [1,['kai'],['run'],'阿凯喊了声「鞋！」你拎着皮鞋抄近道追婚车。'],
    [1,['kai'],['ride'],'追婚车那回，你让阿凯骑小电驴，自己坐后头。'],
    [1,[''],['buy'],'你花八块钱，扛回了车行那个红色的「凯」。'],
    [5,[''],['keep'],'明早七点，你和阿凯的叫早电话照旧。'],
    [5,[''],['cut'],'你取消了七点的叫早，放下车钥匙。'],
    [7,['kai'],['seven'],'你让阿凯明早七点打来。再骗一句就挂。'],
    [7,['kai'],['hang'],'阿凯等你开口。你说，别再打来了。'],
    [8,['kai',''],['count'],'你让人把名片都带回去，背面那行也得划掉。'],
    [8,['kai',''],['number'],'名片带走。你只留车行的座机号。'],
  ],
  mo:[
    [1,['mo'],['learn','deal'],'莫叔炉子上炖着汤，筷子筒里放着红筹码。'],
    [7,[''],['kai','shen','zhu','alone'],'你吃完最后一口面，莫叔已经把旁边的椅子倒扣上桌了。'],
  ],
  shen:[
    [2,['shen'],['old','new','fix'],'沈霁叫你把帘子拉到底，隔壁麻将馆的镜子正照过来。'],
    [2,['shen'],['bid'],'你劝沈霁开价三百六，正好够换灯箱。'],
    [2,['shen'],['ask'],'有人出两百买录像。你问沈霁，她真想让人看吗？'],
    [2,['shen'],['veto'],'你劝沈霁别给录像，两百块你先付。'],
    [6,[''],['wait','call-ahead'],'沈霁递来头盔，你决定先留下帮她。'],
    [6,[''],['showtime'],'沈霁骑着小电驴来送你去剧场。'],
    [8,[''],['again','hand','home'],'沈霁在量衣单上划掉五十八，改成五十九。'],
  ],
  zhu:[
    [3,[''],['hat','bird','bride'],'祝铃的外套有七只口袋，门外新娘妈妈在喊人。'],
    [3,['zhu'],['kai','me'],'八张票退了两张，祝铃的妈妈一个人买了五张。'],
    [6,[''],['call-ahead'],'你先打给祝铃，说今晚去不了了。'],
    [6,[''],['bird'],'毛豆迈着小碎步。你的手停在播放键上，等它飞。'],
    [6,[''],['count'],'毛豆还在走，你就按下了播放键。'],
    [6,[''],['snap'],'毛豆往前排走，你弹了张响纸。'],
    [8,['zhu'],['plant','named','live','no'],'祝铃捏着瓶盖，想借你的声音演完最后半分钟。'],
  ],
  lin:[
    [4,['lin'],['shen'],'你问林岚，沈霁也让她把录像发群里了？'],
    [4,['lin'],['lin'],'你问林岚，原片还在她手里吗？'],
    [4,['lin'],['both'],'林岚说是沈霁让她拍的。你提议今天只拍手。'],
    [6,[''],['hide'],'交接簿上的事你没说，让林岚直接问妹妹。'],
    [6,[''],['hint'],'你跟林岚提起了那晚坐在大堂的姑娘。'],
    [6,[''],['meeting'],'你约林岚晚上来，把话当面说清楚。'],
    [9,[''],['seven-count'],'小冬递来蓝背牌。你喊「林岚，最后十秒。」'],
    [9,[''],['seven-wait'],'你收好小冬递来的蓝背牌。「我这把算了。」'],
  ],
  su:[
    [5,['su'],['in'],'南桥那桌，你自己出了三百。'],
    [5,['su'],['terms'],'你问苏蔓「你们为什么非得等我？」'],
    [5,['su'],['out'],'苏蔓等你入座，你给阿凯使了个眼色，先下楼。'],
    [5,[''],['buy'],'苏蔓把红筹码推到空位前，你兑了三百。'],
    [5,[''],['back'],'苏蔓把红筹码推过来，你又推了回去。'],
    [6,[''],['copy'],'你拍下苏蔓那张纸，发给了值班经理。'],
    [6,[''],['back'],'你把纸翻回去，跟苏蔓说「我不签。」'],
    [6,[''],['kai'],'你问苏蔓，阿凯知道她连你的名字都填好了吗？'],
  ],
};

export function keepsakes(w:Who,pages:readonly MemoryPage[],keys:readonly string[]):Keepsake[]{
  let first:Keepsake|undefined, last:Keepsake|undefined;
  for(const [index,page] of pages.entries()){
    if(page.type!=='choice')continue;
    const {at,day,who}=page;
    if(!Number.isSafeInteger(at)||at<0||at>=keys.length)continue;
    const key=keys[at];
    if(!key)continue;
    const scene=scenes[w].find(([d,faces,ids])=>d===day&&faces.includes(who)&&ids.includes(key));
    if(!scene)continue;
    last={index,day,line:scene[3]};
    first??=last;
  }
  if(!last||!first)return [];
  return first.line===last.line?[last]:[last,first];
}
