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
  vi.stubGlobal('window', { addEventListener, setTimeout: () => 1 });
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
  return { tap, warned, switchToB, workers, first, panel, input, status, lifecycle };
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
