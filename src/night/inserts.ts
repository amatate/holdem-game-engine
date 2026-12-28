import type { Direction } from './model.js';

// The art is a close-up, not a second transcript. Illegible names and digits
// are ink shapes, never a guessed identity, phone number or account balance.
type Prop = NonNullable<Direction['prop']>;
const ink = '<i class="ws-scrawl" aria-hidden="true"></i>';
const letter = '<b class="ws-letter">凯</b>';
const back = '找不到门，请<strong>交</strong>小满酒店早班。';

function ticket({mark}: Direction): string {
 const boxes = ['接','扔','往上加'];
 const choice = mark === 'call' ? 0 : mark === 'fold' ? 1 : mark === 'raise' ? 2 : -1;
 return boxes.map((label, i) =>
  `<span class="ws-box${i === choice ? ' ws-' + mark : ''}">${label}</span>`
 ).join('');
}

const props: Record<Prop, (cut: Direction) => string> = {
 'red-river':()=>sisters(false),
 'red-show':()=>sisters(true),
 video: ({mark}) => {
  const played=mark==='call';
  const row=(list:string)=>list.split(' ').map(c=>'<i class="'+(/[♦♥]/.test(c)?'ws-hot':'')+'">'+c+'</i>').join('');
  return '<div><span>裁缝铺　›　河牌</span><b>'+(played?'▶ 00:19':'Ⅱ 00:16')+'</b></div>'+
   '<div class="ws-rail">'+row('K♦ 9♠ 5♣ 3♠ 2♥')+'</div>'+
   '<div>'+(played?'<span>沈霁 '+row('8♠ 7♠')+'</span><span>林岚 '+row('9♦ 8♦')+'</span>':'<span>沈霁　下注 20</span><span>底池 60</span>')+'</div>';
 },
 card: () => `<b>车行</b><span>阿凯</span><span class="ws-tel">${ink}${ink}</span>`,
 'card-back': () => `<span>${back}</span>`,
 shop: () => letter,
 sign: () => letter,
 signature: cut => `<span>签收</span><span>送达</span><span>${ink}</span><span>${cut.focus === 'hands' ? ink : ''}</span>`,
 map: cut => cut.focus === 'hands'
  ? '<span class="ws-address">找不到门，请交小满酒店<s>早班</s>。</span><b>厕 →</b>'
  : '<span class="ws-bend"></span><b>公厕</b>',
 cross: () => `<span><s>${back}</s></span>`,
 number: () => `<b>只给号码</b><span class="ws-tel">${ink}${ink}</span>`,
 ticket,
 'ticket-back': () => '<b>西裤熨烫</b>',
 sleeve: () => '<b>量衣单</b><span>左袖长</span><span class="ws-measure"><s>58</s> 59</span>',
 'call-slip': () => '<b>交接簿</b><span>房号</span><span>叫早</span><span>709</span><span></span>',
 order: () => '<b>行李托运</b><span>60 元</span>',
 memo: () => `<b>欠条</b><span class="ws-mistake">${ink}<s>${ink}</s></span>`,
 statement: () => '<b>情况说明</b><span>因工作疏忽，未按时提供叫醒服务。</span><i class="ws-line"></i>',
 case: () => '<b>16:53</b>',
 alarm: () => '<i class="ws-clock"></i><b>07:00</b>',
 music: () => '<b>等它离地</b>',
};

function sisters(shown:boolean){
 const row=(cards:string)=>cards.split(' ').map(c=>'<i class="'+(/[♦♥]/.test(c)?'ws-hot':'')+'">'+c+'</i>').join('');
 return '<div><span>红背　·　河牌</span><b>'+(shown?'底池 200':'底池 80 ＋ 60')+'</b></div>'+
  '<div class="ws-rail">'+row('K♠ 8♥ 6♠ 2♦ 4♣')+'</div>'+
  '<div>'+(shown?'<span>小冬 '+row('Q♠ J♠')+'</span><span>林岚 '+row('A♣ 3♣')+'</span>':'<span>小冬　全下 60</span><span>林岚　还差 60</span>')+'</div>';
}

export function insert(cut: Direction): string {
 const prop = cut.prop;
 if (!prop || (cut.mark === 'blank' && (prop === 'ticket' || prop === 'ticket-back'))) return '';
 const red=prop==='red-river'||prop==='red-show';
 return `<div class="ws-ins" aria-hidden="true"><div class="ws-paper ws-${prop}${red?' ws-video':''}">${props[prop](cut)}</div></div>`;
}
