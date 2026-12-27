import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { open, valid, type Save } from '../../src/night/session.js';
import { commitSlot, decodeSave, encodeSave, lastSlot, MAX_SAVE_BYTES, readSlot } from '../../src/night/storage.js';

const prefix = 'nt:white-shirt:1:';
const a = prefix + 'A';
const make = (seed: string, ...keys: string[]): Save => ({ schema: 'white-shirt/1', seed, keys, label: '小满酒店' });
const live = JSON.parse(readFileSync(new URL('../fixtures/white-shirt-v1.json', import.meta.url), 'utf8')).cases[0].save as Save;
const data = new Map<string, string>();
const storage = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, text: string) => { data.set(key, text); },
};

beforeEach(() => {
  data.clear();
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('白衬衫 · 便携指令档', () => {
  it('旧档、带 BOM 文件及协议允许的最长存档都能往返', () => {
    const max = make('a'.repeat(72), ...Array(5000).fill('k'.repeat(42)));
    max.label = '衬'.repeat(159);
    for (const save of [live, max]) {
      const text = encodeSave(save);
      expect(Buffer.byteLength(text)).toBeLessThanOrEqual(MAX_SAVE_BYTES);
      expect(decodeSave('\uFEFF' + text + '\n')).toEqual(save);
    }
  });

  it('拒绝超字节数、伪造快照、额外属性、坏指令和稀疏数组', () => {
    const text = encodeSave(make('a'));
    const chinese = text.replace('小满酒店', '衫'.repeat(100));
    const tooManyBytes = chinese.padEnd(MAX_SAVE_BYTES - 1);
    expect(tooManyBytes.length).toBeLessThan(MAX_SAVE_BYTES);
    expect(Buffer.byteLength(tooManyBytes)).toBeGreaterThan(MAX_SAVE_BYTES);
    for (const invalid of [
      '', '[]', 'null', '{', tooManyBytes, text.padEnd(MAX_SAVE_BYTES + 1),
      text.replace('{', '{"__proto__": {},'),
      ...[{ schema: 'white-shirt/3' }, { schema: 'white-shirt/02' }, { schema: 'white-shirt/2 ' },
        { schema: 'white-shirt/0' }, { schema: null }, { keys: ['../save'] }, { keys: [null] },
        { keys: ['x'.repeat(43)] }, { keys: Array(5001).fill('go') },
        { seed: '' }, { seed: 'a'.repeat(73) }, { label: '字'.repeat(160) },
        { cash: 100000 }, { shot: {} }, { previous: text },
      ].map(extras => JSON.stringify({ ...make('seed'), ...extras })),
    ]) expect(decodeSave(invalid)).toBeNull();
    expect(valid({ ...make('a'), keys: Array(3) })).toBe(false);
    expect(() => encodeSave(make('a', '<script>'))).toThrow();
  });

  it('伪造动作即使通过格式检查，也必须回放成功才能提交', async () => {
    const fake = decodeSave(encodeSave(make('a', 'peek:1')))!;
    await expect(open(fake)).rejects.toThrow();
    expect(readSlot('A').raw).toBeNull();
  });
});

describe('白衬衫 · 剧情版本隔离', () => {
  const old = make('same-seed', 'go');
  const revised: Save = { ...old, schema: 'white-shirt/2' };

  it('两版只传递各自的四个字段，不接受伪造牌局、额外版本字段或无版本指令', () => {
    for (const save of [old, revised]) {
      expect(decodeSave(encodeSave(save))).toEqual(save);
      for (const extras of [{ schema: undefined }, { edition: 2 }, { previous: 'x' }, { cash: 99 }]) {
        expect(decodeSave(JSON.stringify({ ...save, ...extras }))).toBeNull();
      }
    }
  });

  it('即使种子、指令、标签完全相同或只前进了一步，两版也不能互相自动覆盖', async () => {
    for (const [from, to] of [[old, revised], [revised, old]] as const) {
      const raw = encodeSave(from);
      data.set(a, raw);
      for (const keys of [to.keys, [...to.keys, 'go']]) {
        expect(await commitSlot('A', raw, { ...to, keys })).toEqual({ ok: false, error: 'invalid' });
        expect(data.get(a)).toBe(raw);
      }
      expect((await commitSlot('A', raw, to, true)).ok).toBe(true);
      expect(readSlot('A')).toMatchObject({ save: to, backup: from });
      const progressed = { ...to, keys: [...to.keys, 'go'] };
      expect((await commitSlot('A', readSlot('A').raw, progressed)).ok).toBe(true);
      const state = readSlot('A');
      expect(state.backup).toEqual(from);
      expect((await commitSlot('A', state.raw, state.backup!, true)).ok).toBe(true);
      expect(readSlot('A')).toMatchObject({ save: from, backup: progressed });
    }
  });

  it('同种子同指令偷走盲注后提前离桌，旧版仍免租，新版须满足摊牌条件', async () => {
    // Both editions reach the same hand. The meaning of its outcome differs.
    // Pick the tailor's route so the next location proves the actual branch.
    const at = live.keys.indexOf('showtime');
    expect(at).toBeGreaterThan(0);
    const route = { ...live, keys: [...live.keys.slice(0, at), 'wait'] };
    const next: Save = { ...route, schema: 'white-shirt/2' };
    data.set(a, encodeSave(route));
    expect((await commitSlot('A', data.get(a)!, next, true)).ok).toBe(true);
    const { save, backup } = readSlot('A');
    const original = (await open(backup!)).snapshot().book;
    const updated = (await open(save!)).snapshot().book;
    expect(original.games.at(-1)).toMatchObject({ hands: 1, net: 3 });
    expect(updated.games.at(-1)).toMatchObject({ hands: 1, net: 3, roomWon: false });
    expect(original.place).toBe('bridge');
    expect(updated.place).toBe('tailor');
  }, 15_000);

  it('旧版、新版的开场都可回放，读取期间外部修改指令列表不会改变已验证的进度', async () => {
    for (const save of [old, revised]) {
      const input = structuredClone(save);
      const seen: string[] = [];
      const opening = open(input, undefined, (_shot, key) => seen.push(key));
      input.keys.push('unvalidated');
      await opening;
      expect(seen).toEqual(['go']);
    }
  });
});

describe('白衬衫 · 三个独立存档', () => {
  it('读取线上原始格式，保持 A/B/C 及 last 和其他设置隔离', async () => {
    data.set(a, JSON.stringify(live));
    data.set(prefix + 'sound', 'off');
    data.set(prefix + 'last', 'D');
    expect(lastSlot()).toBe('A');
    expect(readSlot('A').save).toEqual(live);
    for (const id of ['B', 'C']) {
      expect(readSlot(id)).toEqual({ raw: null, save: null, backup: null, error: null });
      expect((await commitSlot(id, null, make(id))).ok).toBe(true);
      expect(lastSlot()).toBe(id);
    }
    for (const id of ['D', 'last', 'sound', '__proto__']) {
      expect(readSlot(id).error).toBe('invalid');
      expect(await commitSlot(id, null, make('a'))).toEqual({ ok: false, error: 'invalid' });
    }
    expect(data.get(prefix + 'sound')).toBe('off');
    expect(readSlot('A').save).toEqual(live);
    expect(readSlot('B').save?.seed).toBe('B');
  });

  it('重开只保留一版；连续自动保存不挤掉备份，恢复后可撤销且导出不带备份', async () => {
    data.set(a, JSON.stringify(live));
    async function write(save: Save, replace = false) {
      const result = await commitSlot('A', readSlot('A').raw, save, replace);
      expect(result).toEqual({ ok: true, raw: data.get(a) });
      expect(readSlot('A').save).toEqual(save);
    }
    const fresh = make('new');
    const progressed = make('new', 'go', 'go');
    await write(fresh, true);
    await write(make('new', 'go'));
    await write(progressed);
    await write(progressed, true); // Importing the same slot is a no-op for undo.
    expect(readSlot('A').backup).toEqual(live);
    expect(decodeSave(encodeSave(readSlot('A').save!))).toEqual(progressed);
    expect(JSON.parse(encodeSave(readSlot('A').save!))).toEqual(progressed);
    await write(readSlot('A').backup!, true);
    expect(readSlot('A').backup).toEqual(progressed);
    await write(readSlot('A').backup!, true);
    expect(readSlot('A').backup).toEqual(live);
    await write(make('other'), true);
    expect(readSlot('A').backup).toEqual(progressed);
    expect(data.get(a)).not.toContain(live.seed);
  });

  it('拒绝把换种子、改历史或截断伪装为自动保存', async () => {
    const prior = encodeSave(make('a', 'go', 'go'));
    data.set(a, prior);
    for (const next of [make('b'), make('a', 'go'), make('a', 'run', 'go')]) {
      expect(await commitSlot('A', prior, next)).toEqual({ ok: false, error: 'invalid' });
      expect(data.get(a)).toBe(prior);
    }
    expect((await commitSlot('A', prior, make('a', 'go'), true)).ok).toBe(true);
    expect(readSlot('A').backup).toEqual(make('a', 'go', 'go'));
  });

  it('坏档不等同空位，显式重开前保留原文；前台损坏时仍能取回备份', async () => {
    data.set(a, '{');
    expect(readSlot('A')).toMatchObject({ raw: '{', save: null, error: 'invalid' });
    expect(await commitSlot('A', null, live, true)).toEqual({ ok: false, error: 'conflict' });
    expect(await commitSlot('A', '{', live)).toEqual({ ok: false, error: 'invalid' });
    expect(data.get(a)).toBe('{');
    expect((await commitSlot('A', '{', live, true)).ok).toBe(true);
    expect((await commitSlot('A', readSlot('A').raw, make('second'), true)).ok).toBe(true);
    const broken = JSON.stringify({ ...JSON.parse(data.get(a)!), keys: [null] });
    data.set(a, broken);
    expect(readSlot('A')).toEqual({ raw: broken, save: null, backup: live, error: 'invalid' });
    expect((await commitSlot('A', broken, readSlot('A').backup!, true)).ok).toBe(true);
    expect(readSlot('A').save).toEqual(live);
  });
});

describe('白衬衫 · 写入冲突与浏览器限制', () => {
  it('只认预览时的原文字节，相同内容重新格式化也要重新确认', async () => {
    const old = encodeSave(live);
    data.set(a, old + ' ');
    expect(await commitSlot('A', old, make('b'), true)).toEqual({ ok: false, error: 'conflict' });
    expect(data.get(a)).toBe(old + ' ');
  });

  it('两页只读同一旧档时，不因 JSON 字段顺序差异产生伪冲突', async () => {
    const raw = JSON.stringify(live, null, 2);
    data.set(a, raw);
    for (const commit of await Promise.all([commitSlot('A', raw, live), commitSlot('A', raw, live)])) {
      expect(commit).toEqual({ ok: true, raw });
    }
    expect(data.get(a)).toBe(raw);
  });

  it('浏览器静默忽略写入时，报告存储失败，不能误报有别的页面', async () => {
    vi.stubGlobal('localStorage', { ...storage, setItem: () => {} });
    expect(await commitSlot('A', null, live)).toEqual({ ok: false, error: 'unavailable' });
  });

  it('两页争抢同一位置，在获得锁后复核预期值，排队时保存输入快照', async () => {
    let queue = Promise.resolve<unknown>(undefined);
    const request = vi.fn((_name: string, _options: LockOptions, write: () => unknown) => queue = queue.then(write));
    vi.stubGlobal('navigator', { locks: { request } });
    const next = make('new', 'go');
    const first = commitSlot('A', null, next);
    const late = commitSlot('A', null, make('late'), true);
    next.keys.push('go');
    expect((await first).ok).toBe(true);
    expect(await late).toEqual({ ok: false, error: 'conflict' });
    expect(request.mock.calls.map(c => c[0])).toEqual([a, a]);
    expect(readSlot('A').save).toEqual(make('new', 'go'));
  });

  it('挂起的锁请求会超时，之后被唤醒也不能迟写进度', async () => {
    let delayed!: () => void;
    let signal!: AbortSignal;
    vi.stubGlobal('navigator', { locks: {
      request: (_: string, options: LockOptions, write: () => unknown) => new Promise(resolve => {
        signal = options.signal!;
        delayed = () => resolve(write());
      }),
    } });
    vi.useFakeTimers();
    try {
      const write = commitSlot('A', null, make('late'));
      await vi.advanceTimersByTimeAsync(3100);
      expect(await write).toEqual({ ok: false, error: 'unavailable' });
      expect(signal.aborted).toBe(true);
      delayed();
      expect(data.size).toBe(0);
    } finally { vi.useRealTimers(); }
  });

  it('无 Web Locks 的旧浏览器写后若被覆盖也报告冲突', async () => {
    vi.stubGlobal('localStorage', { ...storage, setItem: () => data.set(a, encodeSave(live)) });
    expect(await commitSlot('A', null, make('b'))).toEqual({ ok: false, error: 'conflict' });
    expect(readSlot('A').save).toEqual(live);
  });

  it('拒绝访问与空间不足分开报告；失败前后原版和备份都还在', async () => {
    data.set(a, encodeSave(live));
    await commitSlot('A', readSlot('A').raw, make('second'), true);
    const before = readSlot('A');
    vi.stubGlobal('localStorage', { ...storage, getItem: () => { throw new DOMException('', 'SecurityError'); } });
    expect(readSlot('A').error).toBe('unavailable');
    expect(await commitSlot('A', null, make('new'))).toEqual({ ok: false, error: 'unavailable' });
    for (const name of ['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED', 'SecurityError']) {
      vi.stubGlobal('localStorage', { ...storage, setItem: () => { throw new DOMException('', name); } });
      expect(await commitSlot('A', before.raw, make('new'), true)).toEqual({
        ok: false, error: name === 'SecurityError' ? 'unavailable' : 'quota',
      });
      expect(readSlot('A')).toEqual(before);
    }
  });

  it('只在 last 更新时额度耗尽，仍然承认主档已提交', async () => {
    vi.stubGlobal('localStorage', { ...storage, setItem(key: string, value: string) {
      if (key === prefix + 'last') throw new DOMException('', 'QuotaExceededError');
      storage.setItem(key, value);
    } });
    expect(await commitSlot('C', null, live)).toEqual({ ok: true, raw: encodeSave(live), lastError: 'quota' });
    expect(readSlot('C').save).toEqual(live);
  });
});

describe('白衬衫 · 回放观察钩子', () => {
  it('每 20 步报告已成功的旧档回放，现场操作和不合法指令不多算', async () => {
    const progress: number[] = [];
    const seen: string[] = [];
    const session = await open({ ...live, keys: live.keys.slice(0, 40) },
      count => progress.push(count), ({ page }, key) => {
        // Save covers story, a practice table, a chat and an in-hand swap.
        seen.push(key);
        expect(page.kind === 'table' || page.choices.some(c => c[0] === key)).toBe(true);
      });
    expect(progress).toEqual([20, 40]);
    expect(seen).toEqual(live.keys.slice(0, 40));
    await expect(session.step('not-legal')).rejects.toThrow();
    expect(seen).toHaveLength(40);
    await session.step(live.keys[40]!);
    expect(seen).toEqual(live.keys.slice(0, 41));
    expect(progress).toEqual([20, 40]);
  });

  it('30 步以内不提示，损坏的第 40 步只报告先前完成的 20 步', async () => {
    const progress: number[] = [];
    await open({ ...live, keys: live.keys.slice(0, 30) }, count => progress.push(count));
    expect(progress).toEqual([]);
    const keys = [...live.keys.slice(0, 39), 'invalid'];
    await expect(open({ ...live, keys }, count => progress.push(count))).rejects.toThrow();
    expect(progress).toEqual([20]);
  });
});
