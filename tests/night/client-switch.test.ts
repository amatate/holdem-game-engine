import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Shot } from '../../src/night/model.js';
import { commitSlot, readSlot, type Save } from '../../src/night/storage.js';

// Exercise the actual UI event handlers, Worker and storage in Node. Only
// delivery is manual so a tap, reload, error, or delayed write is reproducible.
type Listener = (event: { data: unknown }) => Promise<void>;

class Mailbox {
  requests: unknown[] = [];
  terminated = false;
  shot?: Shot;
  private receive?: Listener;
  onmessage?: Listener;
  onerror?: () => void;
  onmessageerror?: () => void;

  postMessage(data: unknown) { this.requests.push(structuredClone(data)); }
  terminate() { this.terminated = true; }

  async deliver(version?: string) {
    expect(this.requests.length).toBeGreaterThan(0);
    const replies: unknown[] = [];
    const port: { onmessage?: Listener; postMessage: (data: unknown) => void } = {
      postMessage: data => replies.push(structuredClone(data)),
    };
    vi.stubGlobal('self', port);
    if (!this.receive) {
      vi.resetModules(); // Every Worker owns an isolated session and journal.
      await import('../../src/night/worker.js');
      this.receive = port.onmessage!;
    }
    await this.receive({ data: this.requests.shift() });
    expect(replies.length).toBeGreaterThan(0);
    for (const data of replies) {
      const { shot } = data as { shot?: Shot };
      if (shot) this.shot = shot;
      await this.onmessage?.({ data: version === undefined ? data : { ...(data as object), version } });
    }
  }
}

async function boot(initial?: Save) {
  const workers: Mailbox[] = [];
  const data = new Map<string, string>();
  const app = { innerHTML: '', querySelector: () => null };
  const panel = {
    open: false, innerHTML: '', addEventListener() {},
    close() { this.open = false; }, showModal() { this.open = true; },
  };
  const input = { value: '' };
  const status = { textContent: '' };
  const nodes: Record<string, unknown> = { '#app': app, '#panel': panel, '#save-input': input };
  const listeners: Record<string, (event: unknown) => void> = {};
  const addEventListener = (event: string, callback: (e: unknown) => void) => { listeners[event] = callback; };
  const page = {
    addEventListener, visibilityState: 'visible', hidden: false,
    querySelector: (id: string) => nodes[id] ?? null,
    getElementById: (id: string) => id === 'import-status' ? status : {},
  };
  vi.stubGlobal('document', page);
  vi.stubGlobal('window', { addEventListener, setTimeout: (f:()=>void, ms:number) => setTimeout(f, ms) });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('Audio', class { async play() {} });
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  vi.stubGlobal('Worker', class extends Mailbox { constructor() { super(); workers.push(this); } });
  if (initial) expect((await commitSlot('A', null, initial)).ok).toBe(true);
  vi.resetModules();
  await import('../../src/night/client.js');

  const tap = (id: string, kind = 'ui', point?: { x: number; y: number; detail?: number }) => {
    expect(panel.open ? panel.innerHTML : app.innerHTML).toContain('data-' + kind + '="' + id + '"');
    const button = { dataset: { [kind]: id } };
    listeners.click!({
      target: { closest: () => button },
      detail: point ? point.detail ?? 1 : 0, clientX: point?.x, clientY: point?.y,
    });
  };
  const warned = () => {
    const event = { preventDefault: vi.fn(), returnValue: false };
    listeners.beforeunload!(event);
    return event.preventDefault.mock.calls.length > 0;
  };
  tap(initial ? 'resume' : 'new');
  const first = workers[0]!;
  await first.deliver();
  expect(readSlot('A').save?.keys).toEqual(initial?.keys ?? []);
  const switchToB = (confirmUnsaved = false) => {
    for (const id of ['settings', 'slots', 'slot:B', 'begin:B']) tap(id);
    if (confirmUnsaved) tap('proceed');
    return workers[1]!;
  };
  const lifecycle = (event: 'pageshow' | 'visibilitychange', hidden = false) => {
    page.hidden = hidden;
    page.visibilityState = hidden ? 'hidden' : 'visible';
    listeners[event]?.({ persisted: true });
  };
  const backdrop = ({ x, y }: { x: number; y: number }) => {
    // The native dialog itself receives clicks made outside its visible box.
    Object.assign(panel, { getBoundingClientRect: () => ({ left: 192, right: 652, top: 23, bottom: 367 }) });
    listeners.click!({ target: panel, detail: 1, clientX: x, clientY: y });
  };
  return { tap, warned, switchToB, workers, first, app, panel, input, status, lifecycle, backdrop };
}

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.resetModules(); });

// A real route up to the final line before the tailor offers the 200 advance.
// Let each Worker reply finish before the second click: busy is already false.
const atTailor: Save = {
  schema: 'white-shirt/2', seed: 'phone-solo', label: '周二',
  keys: [
    'go','go','go','run','go','go','go','go','go','fair','deal','fold','leave','go','bed',
    'go','go','go','go','go','go','old','go','go','go','offer','go','go','go','go',
    'tie','go','go','skip',
  ],
};
const bottom = { x: 187, y: 631 };

it('没跟沈霁打牌也能从人物页看当时的选择，回看与返回都不下指令',async()=>{
 const {tap,first,panel}=await boot(atTailor);
 tap('notes');
 tap('person:shen');
 expect(panel.innerHTML).toContain('牌桌外');
 const id=panel.innerHTML.match(/data-ui="(moment:\d+:shen)"/)?.[1];
 expect(id).toBeTruthy();
 tap(id!);
 expect(panel.innerHTML).toContain('当时选了');
 expect(panel.innerHTML).toContain('从这里开始另存');
 tap('person:shen');
 expect(panel.innerHTML).toContain('牌桌外');
 tap('close');
 expect(first.requests).toHaveLength(0);
 expect(readSlot('A').save?.keys).toEqual(atTailor.keys);
});

describe('周六 · 第四手的替班电话', () => {
  const choices: Record<number, string> = {
    3:'run',9:'fair',10:'deal',11:'fold',12:'leave',14:'eat',20:'buy',27:'old',31:'offer',
    36:'yes',39:'skip',41:'ask',49:'bird',55:'cover',58:'shift',61:'kai',64:'yes',73:'shen',
    77:'watch',78:'tape-fold',84:'why',90:'ride',96:'help',99:'call',106:'out',113:'show',
    120:'no',122:'keep',130:'hide',133:'promise',142:'copy',147:'duel',148:'fold',149:'next',
    150:'check',151:'check',152:'check',153:'check',154:'next',155:'fold',156:'next',157:'fold',
  };
  const fourth: Save = { schema:'white-shirt/2', seed:'probe-dec28-1', label:'周六',
    keys:Array.from({length:158},(_,i)=>choices[i]??'go') };
  it.each(['leave', 'next'])('已确认 %s 后才提交一次，取消不改变进度', async action => {
    const { first, panel, tap } = await boot(fourth);
    tap('room');
    expect(panel.innerHTML).toContain('每手算两分钟');
    tap('close');
    tap('next','do');
    expect(panel.innerHTML).toContain('18:42');
    expect(first.requests).toHaveLength(0);
    tap('close');
    expect(readSlot('A').save?.keys).toEqual(fourth.keys);
    tap('next','do');
    tap('ok:'+action);
    expect(first.requests).toHaveLength(1);
    await first.deliver();
    expect(readSlot('A').save?.keys).toEqual([...fourth.keys,action]);
    expect(first.shot?.page.kind).toBe(action==='next'?'table':'scene');
  });
});

describe('白衬衫 · 组件加载失败与重试', () => {
  it('首包前加载错误可以重试，仍然只写原先选中的 B', async () => {
    const { first, panel, switchToB, workers, tap } = await boot(atTailor);
    const a = readSlot('A');
    const failed = switchToB();
    failed.onerror?.();
    expect(panel.innerHTML).toContain('游戏组件没能载入');
    expect(first.terminated).toBe(false);
    expect(failed.terminated).toBe(true);
    tap('retry-load');
    const retry = workers[2]!;
    expect(readSlot('B').raw).toBeNull();
    await retry.deliver();
    expect(readSlot('B').save?.keys).toEqual([]);
    expect(readSlot('A')).toEqual(a);
    expect(first.terminated).toBe(true);
  });

  it('Worker 构造失败后，B 已被另一页写入，不再重试旧请求', async () => {
    const { first, panel, switchToB, workers, tap } = await boot();
    const real = Worker;
    vi.stubGlobal('Worker', class { constructor() { throw new Error('module unavailable'); } });
    switchToB();
    vi.stubGlobal('Worker', real);
    expect(panel.innerHTML).toContain('游戏组件没能载入');
    expect((await commitSlot('B', null, atTailor)).ok).toBe(true);
    tap('retry-load');
    expect(workers).toHaveLength(1);
    expect(first.terminated).toBe(false);
    expect(readSlot('B').save).toEqual(atTailor);
  });

  it('版本不同的 Worker 即使返回合法画面也不能覆盖存档', async () => {
    // Use the local build ID. A synthetic client ID would trip the URL check
    // before the Worker is created, masking a missing reply-version check.
    const { first, panel, switchToB } = await boot(atTailor);
    const a = readSlot('A');
    const other = switchToB();
    await other.deliver('unrelated-release');
    expect(other.shot).toBeDefined();
    expect(panel.innerHTML).toContain('版本');
    expect(first.terminated).toBe(false);
    expect(other.terminated).toBe(true);
    expect(readSlot('A')).toEqual(a);
    expect(readSlot('B').raw).toBeNull();
  });
});

const beforePayment = { ...atTailor, keys: [...atTailor.keys, 'go'] };
const paid = [...beforePayment.keys, 'veto'];
const flush = () => new Promise<void>(resolve => setImmediate(resolve));

async function paymentNotSaved() {
  const game = await boot(beforePayment);
  const blocked = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  game.tap('veto', 'do');
  await game.first.deliver();
  blocked.mockRestore();
  expect(game.first.shot!.book.cash).toBe(375);
  expect(readSlot('A').save!.keys).toEqual(beforePayment.keys);
  expect(game.warned()).toBe(true);
  return game;
}

describe('白衬衫 · 补存已确认的进度', () => {
  it('写入超时后切到前台才重试，原本超时的任务醒来也不能重复付款', async () => {
    const { first, lifecycle, tap, warned } = await boot(beforePayment);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let awake!: () => void;
    vi.stubGlobal('navigator', { locks: {
      request: (_: string, _opts: LockOptions, write: () => unknown) =>
        new Promise(resolve => { awake = () => resolve(write()); }),
    } });
    tap('veto', 'do');
    const reply = first.deliver();
    await vi.advanceTimersByTimeAsync(3001);
    await reply;
    expect(warned()).toBe(true);
    expect(first.shot!.book.cash).toBe(375);
    vi.stubGlobal('navigator', {});
    lifecycle('visibilitychange', true);
    await flush();
    expect(readSlot('A').save!.keys).toEqual(beforePayment.keys);
    lifecycle('visibilitychange');
    await flush();
    expect(readSlot('A').save!.keys).toEqual(paid);
    expect(warned()).toBe(false);
    awake();
    await flush();
    expect(first.requests).toEqual([]);
    expect(readSlot('A').save!.keys).toEqual(paid);
  });

  it.each(['pageshow', 'retry-save'])('%s 会补齐空间不足时漏掉的写入，不再执行扣款', async action => {
    const { first, workers, lifecycle, tap, warned } = await paymentNotSaved();
    const request = vi.fn(async (_name: string, _opts: LockOptions, write: () => unknown) => write());
    vi.stubGlobal('navigator', { locks: { request } });
    if (action === 'pageshow') lifecycle('pageshow');
    else { tap('settings'); tap('retry-save'); }
    expect(request).toHaveBeenCalledTimes(1);
    // A second foreground signal can arrive before the first promise resolves.
    lifecycle('visibilitychange');
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
    expect(warned()).toBe(false);
    expect(readSlot('A').save!.keys).toEqual(paid);
    expect(workers).toHaveLength(1);
    expect(first.requests).toEqual([]);
  });

  it('切回前台时另一页已经作出不同选择，不覆盖另一页的进度', async () => {
    const { first, lifecycle, warned, panel } = await paymentNotSaved();
    const other = { ...beforePayment, keys: [...beforePayment.keys, 'ask'] };
    expect((await commitSlot('A', readSlot('A').raw, other)).ok).toBe(true);
    lifecycle('pageshow');
    await flush();
    expect(readSlot('A').save).toEqual(other);
    expect(warned()).toBe(true);
    expect(first.requests).toEqual([]);
    expect(panel.innerHTML).toContain('另一页');
  });
});

describe('白衬衫 · 手机换页连点', () => {
  it('莫叔的算一算答错、重开、答对都不动牌，只有回桌后跟注才更新进度',async()=>{
    const practice={...atTailor,keys:[...atTailor.keys.slice(0,10),'learn','go','go','go']};
    const {tap,panel,first}=await boot(practice);
    const before=readSlot('A');
    tap('count');
    expect(panel.innerHTML).toContain('不会下注');
    tap('count:4');
    expect(panel.innerHTML).toContain('你选了 4，这里是 3');
    tap('close');tap('lesson');tap('count');
    tap('count:3');
    expect(panel.innerHTML).toContain('算对了');
    expect(first.requests).toEqual([]);
    expect(readSlot('A')).toEqual(before);
    tap('close');tap('call','do');
    await first.deliver();
    expect(readSlot('A').save?.keys).toEqual([...practice.keys,'call']);
  });

  it('录像里的 go 代表放弃猜牌，也受保护，回看按实际经过的日期分组',async()=>{
    const keys=atTailor.keys.concat(
      'go ask go go go go go go go bride go go go go go tell go go trick go go go save me go go no go go go go go go go go lin go go go'.split(' '));
    const {tap,first,panel}=await boot({...atTailor,seed:'reader11-2',keys});
    const clock=vi.spyOn(performance,'now').mockReturnValue(1000);
    tap('watch','do',bottom);
    await first.deliver();
    clock.mockReturnValue(1090);
    tap('go','do',bottom);
    expect(first.requests).toEqual([]);
    tap('history');
    expect(panel.innerHTML).toContain('给你看原片');
    expect(panel.innerHTML).not.toContain('抄近道');
    expect(panel.innerHTML).not.toContain('history:5');
    tap('history:1');
    expect(panel.innerHTML).toContain('抄近道');
    expect(panel.innerHTML).not.toContain('给你看原片');
    tap('close');
    clock.mockReturnValue(1800);
    tap('go','do',bottom);
    await first.deliver();
    expect(readSlot('A').save?.keys.slice(-2)).toEqual(['watch','go']);
  });
  it('切换前的确认不能被选档连点跳过，读入后同位置不能立刻弃牌', async () => {
    const hand={...atTailor,keys:atTailor.keys.slice(0,11)};
    const {tap,workers,panel}=await boot(hand);
    const clock=vi.spyOn(performance,'now').mockReturnValue(500);
    tap('settings');tap('slots');tap('slot:A');
    tap('replace:A','ui',bottom);
    for(const t of [590,745,986]){
      clock.mockReturnValue(t);
      tap('proceed','ui',bottom);
      expect(workers).toHaveLength(1);
      expect(panel.open).toBe(true);
    }
    tap('slots');tap('slot:A');
    tap('load:A','ui',bottom);
    const again=workers[1]!;
    await again.deliver();
    clock.mockReturnValue(1081);
    tap('fold','do',bottom);
    expect(again.requests).toEqual([]);
    expect(readSlot('A').save?.keys).toEqual(hand.keys);
    clock.mockReturnValue(1600);
    tap('fold','do',bottom);
    await again.deliver();
    expect(readSlot('A').save?.keys.at(-1)).toBe('fold');
  });

  it('自动阅读只发继续，停在送鞋选择，回看不写入未选的分支',async()=>{
    vi.useFakeTimers();
    const {tap,first,panel}=await boot();
    tap('auto');
    for (let count=0;count<3;count++){
      vi.advanceTimersByTime(30000);
      expect(first.requests).toEqual([{key:'go',count}]);
      await first.deliver();
    }
    vi.advanceTimersByTime(60000);
    expect(first.requests).toEqual([]);
    tap('history');
    expect(panel.innerHTML).toContain('早上好');
    expect(panel.innerHTML).toContain('新郎官');
    expect(panel.innerHTML).not.toContain('抄近道');
    tap('close');
    tap('run','do');
    await first.deliver();
    tap('history');
    expect(panel.innerHTML).toContain('抄近道');
    expect(panel.innerHTML).not.toContain('你骑，我坐后面');
    expect(readSlot('A').save?.keys).toEqual(['go','go','go','run']);
  });

  it.each(['background','settings','manual'])('自动阅读在 %s 时停止，回前台也不替读者翻页',async(reason)=>{
    vi.useFakeTimers();
    const {tap,first,lifecycle}=await boot();
    tap('auto');
    if(reason==='settings'){tap('settings');tap('close')}
    else if(reason==='background'){lifecycle('visibilitychange',true);lifecycle('visibilitychange')}
    else {tap('go','do');await first.deliver()}
    vi.advanceTimersByTime(60000);
    expect(first.requests).toEqual([]);
    expect(readSlot('A').save?.keys.length).toBe(reason==='manual'?1:0);
  });
  it('第 34 步继续，同位置第二触不能预付 200，停顿后确实能支付', async () => {
    const { first, tap } = await boot(atTailor);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    tap('go', 'do', bottom);
    await first.deliver();
    expect(readSlot('A').save!.keys).toHaveLength(35);
    expect(first.shot!.book.cash).toBe(575);
    clock.mockReturnValue(1150);
    tap('veto', 'do', { x: 190, y: 629, detail: 2 });
    expect(first.requests).toEqual([]);
    expect(readSlot('A').save!.keys).toHaveLength(35);
    clock.mockReturnValue(1500);
    tap('veto', 'do', bottom);
    await first.deliver();
    expect(readSlot('A').save!.keys).toEqual([...atTailor.keys, 'go', 'veto']);
    expect(first.shot!.book.cash).toBe(375);
  });

  it('同位置快速点击连续三页继续，仍按顺序阅读', async () => {
    const { first, tap } = await boot();
    const clock = vi.spyOn(performance, 'now');
    for (const at of [1000, 1080, 1160]) {
      clock.mockReturnValue(at);
      tap('go', 'do', bottom);
      await first.deliver();
    }
    expect(readSlot('A').save!.keys).toEqual(['go', 'go', 'go']);
  });

  it.each([
    { kind: '移到上一个选项', point: { x: 187, y: 581 }, key: 'bid' },
    { kind: '键盘或辅助技术激活', point: { ...bottom, detail: 0 }, key: 'ask' },
  ])('快速$kind仍能选择', async ({ point, key }) => {
    const { first, tap } = await boot(atTailor);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    tap('go', 'do', bottom);
    await first.deliver();
    clock.mockReturnValue(1100);
    tap(key, 'do', point);
    await first.deliver();
    expect(readSlot('A').save!.keys.at(-1)).toBe(key);
    expect(first.shot!.book.cash).toBe(575);
  });

  it('两页都有分支时，刚选纯德州不会误选教学', async () => {
    const { first, tap } = await boot({ ...atTailor, keys: atTailor.keys.slice(0, 9) });
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    tap('fair', 'do', bottom);
    await first.deliver();
    clock.mockReturnValue(1100);
    tap('learn', 'do', bottom);
    expect(first.requests).toEqual([]);
    expect(readSlot('A').save!.keys).toEqual(atTailor.keys.slice(0, 10));
  });

  it('从已结算的牌局点下一手，不会在第二手误跟注', async () => {
    const settled = atTailor.keys.slice(0, 12);
    const { first, tap } = await boot({ ...atTailor, keys: settled });
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1700);
    tap('next', 'do', bottom);
    await first.deliver();
    expect(first.shot!.page.kind).toBe('table');
    clock.mockReturnValue(1830);
    tap('call', 'do', bottom);
    expect(first.requests).toEqual([]);
    expect(readSlot('A').save!.keys).toEqual([...settled, 'next']);
  });
});

describe('白衬衫 · 点击到落盘之间', () => {
  it('双击只发一次指令，刷新保护一直持续到存储锁释放', async () => {
    const { tap, warned, first } = await boot();
    expect(warned()).toBe(false);
    tap('go', 'do');
    tap('go', 'do');
    expect(first.requests).toEqual([{ key: 'go', count: 0 }]);
    expect(warned()).toBe(true);
    let grant!: () => void;
    let queued!: () => void;
    const waiting = new Promise<void>(resolve => { queued = resolve; });
    vi.stubGlobal('navigator', { locks: {
      request: (_: string, _opts: LockOptions, write: () => unknown) => new Promise(resolve => {
        grant = () => resolve(write());
        queued();
      }),
    } });
    const reply = first.deliver();
    await Promise.race([waiting, reply]);
    expect(grant).toBeTypeOf('function');
    try {
      expect(warned()).toBe(true);
      expect(readSlot('A').save!.keys).toEqual([]);
    } finally { grant(); await reply; }
    expect(warned()).toBe(false);
    expect(readSlot('A').save!.keys).toEqual(['go']);
  });

  it('换到 B 后 A 的迟到异常不能暂停 B 或令它无法前进', async () => {
    const { tap, warned, first, switchToB, panel } = await boot();
    const next = switchToB();
    await next.deliver();
    expect(first.terminated).toBe(true);
    first.onerror?.();
    first.onmessageerror?.();
    expect(warned()).toBe(false);
    expect(panel.open).toBe(false);
    tap('go', 'do');
    await next.deliver();
    expect(readSlot('B').save!.keys).toEqual(['go']);
    expect(readSlot('A').save!.keys).toEqual([]);
  });

  it('中途取消切换，迟到的回包不应建立新档或中断原游戏', async () => {
    const { tap, first, switchToB } = await boot();
    const next = switchToB();
    tap('cancel-load');
    expect(next.terminated).toBe(true);
    await next.deliver();
    expect(readSlot('B').raw).toBeNull();
    expect(first.terminated).toBe(false);
    tap('go', 'do');
    await first.deliver();
    expect(readSlot('A').save!.keys).toEqual(['go']);
  });

  it('切换期间另一个页面占用了 B，保留对方的 B 和这里的 A', async () => {
    const { tap, first, switchToB } = await boot();
    const next = switchToB();
    const other: Save = { schema: 'white-shirt/1', seed: 'other-tab', keys: ['go'], label: '另一页' };
    expect((await commitSlot('B', null, other)).ok).toBe(true);
    await next.deliver();
    expect(next.terminated).toBe(true);
    expect(first.terminated).toBe(false);
    tap('close');
    tap('go', 'do');
    await first.deliver();
    expect(readSlot('B').save).toEqual(other);
    expect(readSlot('A').save!.keys).toEqual(['go']);
  });

  it('空间不足时切档失败保留 A 的内存进度，恢复写入后补齐两个动作', async () => {
    const { tap, first, switchToB, warned } = await boot();
    const storage = localStorage;
    vi.stubGlobal('localStorage', {
      getItem: storage.getItem,
      setItem() { throw new DOMException('full', 'QuotaExceededError'); },
    });
    tap('go', 'do');
    await first.deliver();
    expect(warned()).toBe(true);
    expect(readSlot('A').save!.keys).toEqual([]);
    const next = switchToB(true);
    await next.deliver();
    expect(first.terminated).toBe(false);
    expect(next.terminated).toBe(true);
    expect(warned()).toBe(true);
    vi.stubGlobal('localStorage', storage);
    tap('close');
    tap('go', 'do');
    await first.deliver();
    expect(readSlot('A').save!.keys).toEqual(['go', 'go']);
    expect(readSlot('B').raw).toBeNull();
    expect(warned()).toBe(false);
  });

  it('格式损坏和格式合法但无法回放的导入都不覆盖原档，旧 Worker 仍能继续', async () => {
    const { tap, first, workers, input, status, panel } = await boot();
    const prior = readSlot('A');
    for (const id of ['settings', 'slots', 'import']) tap(id);
    input.value = '{';
    tap('decode');
    expect(status.textContent).not.toBe('');
    expect(workers).toHaveLength(1);
    const bad: Save = { schema: 'white-shirt/2', seed: 'bad', keys: ['fold'], label: '旧手机' };
    input.value = JSON.stringify(bad);
    for (const id of ['decode', 'target:A', 'proceed']) tap(id);
    await workers[1]!.deliver();
    expect(panel.innerHTML).toContain('无法还原这段经历');
    expect(panel.innerHTML).not.toContain('data-ui="retry-load"');
    expect(workers[1]!.terminated).toBe(true);
    expect(first.terminated).toBe(false);
    expect(readSlot('A')).toEqual(prior);
    tap('close');
    tap('go', 'do');
    await first.deliver();
    expect(readSlot('A').save!.keys).toEqual(['go']);
  });
});

describe('白衬衫 · 阅读与返回前台', () => {
  it('自动翻页后 45ms 落下的继续不跳过新台词，停顿后可正常翻页', async () => {
    vi.useFakeTimers();
    const { first, tap } = await boot();
    tap('auto');
    vi.advanceTimersToNextTimer();
    await first.deliver();
    vi.advanceTimersByTime(45);
    tap('go', 'do', bottom);
    expect(first.requests).toEqual([]);
    expect(readSlot('A').save?.keys).toEqual(['go']);
    vi.advanceTimersByTime(500);
    tap('go', 'do', bottom);
    await first.deliver();
    expect(readSlot('A').save?.keys).toEqual(['go', 'go']);
  });

  it.each(['读档', '关闭说明'])('%s后同一点的第二触不跳过故事页', async reason => {
    const { first, workers, tap } = await boot();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(500);
    tap('settings');
    if (reason === '读档') {
      tap('slots'); tap('slot:A'); tap('load:A', 'ui', bottom);
      await workers[1]!.deliver();
    } else {
      tap('guide'); tap('close', 'ui', bottom);
    }
    const active = workers.at(-1)!;
    expect(first.terminated).toBe(reason === '读档');
    clock.mockReturnValue(600);
    tap('go', 'do', { ...bottom, detail: 2 });
    expect(active.requests).toEqual([]);
    clock.mockReturnValue(1200);
    tap('go', 'do', bottom);
    await active.deliver();
    expect(readSlot('A').save?.keys).toEqual(['go']);
  });

  it.each(['播完', '跳过'])('结算动画中返回前台，%s动画后补存一次，不重发弃牌', async end => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const hand = { ...atTailor, keys: atTailor.keys.slice(0, 11) };
    const { tap, first, app, lifecycle, warned } = await boot(hand);
    tap('settings'); tap('speed:1'); tap('close');
    const blocked = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    tap('fold', 'do');
    await first.deliver();
    expect(app.innerHTML).toContain('data-ui="skip"');
    expect(readSlot('A').save?.keys).toEqual(hand.keys);
    expect(warned()).toBe(true);
    blocked.mockRestore();
    const request = vi.fn(async (_name: string, _options: LockOptions, write: () => unknown) => write());
    vi.stubGlobal('navigator', { locks: { request } });
    lifecycle('visibilitychange', true);
    lifecycle('visibilitychange');
    lifecycle('pageshow');
    if (end === '跳过') tap('skip');
    await vi.advanceTimersByTimeAsync(30000);
    expect(app.innerHTML).not.toContain('data-ui="skip"');
    expect(request).toHaveBeenCalledTimes(1);
    expect(first.requests).toEqual([]);
    expect(readSlot('A').save?.keys).toEqual([...hand.keys, 'fold']);
    expect(warned()).toBe(false);
  });

  it('横屏点菜单外关闭，第二触不能穿过遮罩预付 200', async () => {
    const { first, tap, panel, backdrop } = await boot(beforePayment);
    const point = { x: 747, y: 328 };
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    tap('settings', 'ui', { x: 804, y: 25 });
    expect(panel.open).toBe(true);
    clock.mockReturnValue(2500);
    backdrop(point);
    expect(panel.open).toBe(false);
    clock.mockReturnValue(2610);
    tap('veto', 'do', { ...point, detail: 2 });
    expect(first.requests).toEqual([]);
    expect(readSlot('A').save?.keys).toEqual(beforePayment.keys);
    clock.mockReturnValue(3200);
    tap('veto', 'do', point);
    await first.deliver();
    expect(first.shot?.book.cash).toBe(375);
  });
});

describe('白衬衫 · 覆盖前保留能玩的备份', () => {
  it.each(['试读失败', '直接重开', '延后补存', '正常旧档'])('%s后能实际找回最近的有效进度', async mode => {
    const { first, workers, tap, warned, lifecycle, panel } =
      mode === '试读失败' ? await paymentNotSaved() : await boot();
    const prior: Save = { schema: 'white-shirt/1', seed: 'earlier', keys: ['go'], label: '上一次' };
    const current: Save = mode === '正常旧档' ? atTailor : { ...atTailor, keys: ['fold'] };
    const expected = mode === '正常旧档' ? current : prior;
    // Both logs parse. Only the Worker can tell that folding on page one fails.
    localStorage.setItem('nt:white-shirt:1:B', JSON.stringify({ ...current, previous: JSON.stringify(prior) }));
    const original = readSlot('B');
    expect(original).toMatchObject({ save: current, backup: prior });
    tap('settings'); tap('slots'); tap('slot:B');
    if (mode === '试读失败') {
      tap('load:B'); tap('proceed');
      await workers.at(-1)!.deliver();
      expect(panel.innerHTML).toContain('无法还原这段经历');
      expect(first.terminated).toBe(false);
      expect(readSlot('B')).toEqual(original);
      expect(warned()).toBe(true);
      lifecycle('pageshow');
      await flush();
      expect(readSlot('A').save?.keys).toEqual(paid);
      expect(warned()).toBe(false);
      tap('slots'); tap('slot:B');
    }
    const a = readSlot('A');
    tap('replace:B'); tap('proceed');
    const fresh = workers.at(-1)!;
    const blocked = mode === '延后补存' ? vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    }) : undefined;
    await fresh.deliver();
    if (blocked) {
      expect(readSlot('B')).toEqual(original);
      expect(warned()).toBe(true);
      blocked.mockRestore();
      lifecycle('pageshow');
      await flush();
    }
    expect(first.terminated).toBe(true);
    expect(warned()).toBe(false);
    expect(readSlot('B').save?.keys).toEqual([]);
    expect(readSlot('B').backup).toEqual(expected);
    tap('go', 'do');
    await fresh.deliver();
    const progressed = readSlot('B').save;
    expect(progressed?.keys).toEqual(['go']);
    for (const id of ['settings', 'slots', 'slot:B', 'restore:B', 'proceed']) tap(id);
    await workers.at(-1)!.deliver();
    expect(fresh.terminated).toBe(true);
    expect(readSlot('B').save).toMatchObject({ schema: expected.schema, seed: expected.seed, keys: expected.keys });
    expect(readSlot('B').backup).toEqual(progressed);
    expect(readSlot('A')).toEqual(a);
  });
});

describe('白衬衫 · 暂停只回看本次行动后的公开过程',()=>{
  async function animated(){
    vi.useFakeTimers({toFake:['setTimeout','clearTimeout']});
    const ui=await boot({...atTailor,keys:atTailor.keys.slice(0,11)});
    for(const id of ['settings','speed:1','close'])ui.tap(id);
    ui.tap('fold','do');
    await ui.first.deliver();
    expect(ui.app.innerHTML).toContain('data-ui="pause"');
    return ui;
  }
  it('上一帧、下一帧、暂停和播完都不会再次行动，停止时隐藏结算控制',async()=>{
    const {tap,app,first,lifecycle}=await animated();
    const save=readSlot('A');
    const result=first.shot!.page;
    if(result.kind!=='table')throw Error('牌桌未就绪');
    expect(result.frames.length).toBeGreaterThanOrEqual(2);
    tap('pause');
    const opening=app.innerHTML;
    expect(opening).toContain('data-ui="back-frame" disabled');
    expect(opening).not.toContain('data-do=');
    expect(opening).not.toContain('data-ui="review"');
    await vi.advanceTimersByTimeAsync(5000);
    expect(app.innerHTML).toBe(opening);
    tap('next-frame');
    expect(app.innerHTML).not.toBe(opening);
    tap('back-frame');
    expect(app.innerHTML).toBe(opening);
    lifecycle('visibilitychange',true);lifecycle('visibilitychange');
    await vi.advanceTimersByTimeAsync(5000);
    expect(app.innerHTML).toBe(opening);
    for(let i=0;i<result.frames.length;i++)tap('next-frame');
    expect(app.innerHTML).toContain('data-do="leave"');
    expect(first.requests).toEqual([]);
    expect(readSlot('A')).toEqual(save);
  });
  it('切后台停在同一帧，回前台只续播一次，已暂停时保持手动',async()=>{
    const {tap,app,first,lifecycle}=await animated();
    const entry=app.innerHTML;
    lifecycle('visibilitychange',true);
    await vi.advanceTimersByTimeAsync(9000);
    expect(app.innerHTML).toBe(entry);
    lifecycle('visibilitychange');lifecycle('pageshow');
    await vi.advanceTimersByTimeAsync(571);
    tap('pause');
    expect(app.innerHTML).toContain('data-ui="back-frame">');
    tap('pause');
    expect(app.innerHTML).not.toContain('data-ui="back-frame"');
    await vi.advanceTimersByTimeAsync(9000);
    expect(app.innerHTML).toContain('data-do="leave"');
    expect(first.requests).toEqual([]);
  });
});

describe('玻璃袖扣 · 出手前先看代价',()=>{
  const friday:Save={schema:'white-shirt/2',seed:'audit-5',label:'周五',keys:[
    'go go go run go go go go go power deal deal fold leave go eat go go go go go buy',
    'go go go go go go old go go go offer go go go go tie go go sit fold leave go ask',
    'go go go go go go go hat go go go go go cover go go trick go go go test fold leave',
    'go kai go go yes go go go go go go go go shen go go go sit hide:swap:0 fold leave',
    'go go go why go go go go go ride go go go go go help go go call go go go go go go in',
  ].join(' ').split(' ')};
  it('参加过周四那一桌，响纸只剩一张，不替玩家提前决定周六演出',async()=>{
    const {tap,first,panel}=await boot(friday);
    tap('ability');
    expect(panel.innerHTML).toContain('没拿你的牌来比');
    expect(panel.innerHTML).toContain('下回可能得摘袖扣');
    expect(panel.innerHTML).toContain('最后一张');
    tap('swap:0','do');
    expect(panel.innerHTML).toContain('下回同桌');
    tap('close');tap('ability');tap('cover');tap('hide:swap:0','do');
    expect(panel.innerHTML).not.toContain('下回同桌');
    expect(panel.innerHTML).toContain('消耗一张响纸');
    expect(first.requests).toEqual([]);
    expect(readSlot('A').save?.keys).toEqual(friday.keys);
    tap('ok:hide:swap:0');await first.deliver();
    expect(first.shot?.book.gifts).toBe(0);
    expect(first.shot?.book.watched.su).toBeUndefined();
    tap('ability');
    expect(panel.innerHTML).toContain('换牌　已用');
    expect(panel.innerHTML).toContain('先照常行动');
  });
  it('收盒子动作前后都能查零钱，只有离桌才把余筹计回手头',async()=>{
    const {tap,panel,first}=await boot(friday);
    tap('notes');tap('wallet');
    expect(panel.innerHTML).toContain('南桥 · 换筹码');
    expect(panel.innerHTML).toContain('南桥还没散桌');
    expect(panel.innerHTML).not.toContain('南桥 · 收回余筹');
    tap('close');tap('fold','do');await first.deliver();
    tap('notes');tap('wallet');
    expect(panel.innerHTML).toContain('南桥还没散桌');
    tap('close');tap('leave','do');await first.deliver();
    tap('notes');tap('wallet');
    expect(panel.innerHTML).toContain('南桥 · 收回余筹');
    expect(panel.innerHTML).not.toContain('南桥还没散桌');
    expect(first.requests).toEqual([]);
  });
});
