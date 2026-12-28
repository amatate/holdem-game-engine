// The portable format is a command log. Never import balances, cards, or
// checkpoints. The Worker still has to replay the commands before any write.
export type SaveSchema = 'white-shirt/1' | 'white-shirt/2';
export interface Save { schema: SaveSchema; seed: string; keys: string[]; label: string }
export const MAX_SAVE_BYTES = 256 * 1024;
// This is the storage layout version, not the story version. Both editions
// share the same three slots, and both current and backup carry their own schema.
const prefix = 'nt:white-shirt:1:';
const slotId = (id: string) => id === 'A' || id === 'B' || id === 'C';

export function valid(value: unknown): value is Save {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Partial<Save>;
  return Object.keys(v).length === 4 && ['schema', 'seed', 'keys', 'label'].every(k => Object.hasOwn(v, k))
    && (v.schema === 'white-shirt/1' || v.schema === 'white-shirt/2')
    && typeof v.seed === 'string' && /^[a-zA-Z0-9-]{1,72}$/.test(v.seed)
    && Array.isArray(v.keys) && v.keys.length <= 5000
    && Array.from(v.keys).every(k => typeof k === 'string' && /^[a-zA-Z0-9:-]{1,42}$/.test(k))
    && typeof v.label === 'string' && v.label.length < 160;
}

function bounded(text: unknown): text is string {
  return typeof text === 'string' && text.length <= MAX_SAVE_BYTES
    && new TextEncoder().encode(text).length <= MAX_SAVE_BYTES;
}

function copy(s: Save): Save {
  return { schema: s.schema, seed: s.seed, keys: [...s.keys], label: s.label };
}

export function decodeSave(text: string): Save | null {
  if (!bounded(text)) return null;
  try {
    const value: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
    return valid(value) ? copy(value) : null;
  } catch { return null; }
}

export function encodeSave(save: Save): string {
  if (!valid(save)) throw new TypeError('无效的白衬衫存档');
  return JSON.stringify(copy(save));
}

type StorageFailure = 'unavailable' | 'quota';
type Commit = { ok: true; raw: string; lastError?: StorageFailure }
  | { ok: false; error: StorageFailure | 'conflict' | 'invalid' };
type Slot = {
  raw: string | null; save: Save | null; backup: Save | null;
  error: 'invalid' | 'unavailable' | null;
};

function failure(e: unknown): StorageFailure {
  const { name, code } = (e ?? {}) as { name?: string; code?: number };
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED'
    || code === 22 || code === 1014 ? 'quota' : 'unavailable';
}

export function lastSlot(): string {
  try {
    const id = localStorage.getItem(prefix + 'last');
    if (id && slotId(id)) return id;
  } catch { /* Storage can be denied even for reads. */ }
  return 'A';
}

// Legacy readers still see the four original fields. The previous command log
// shares one localStorage item with the current one, so quota failure cannot
// leave the old backup overwritten while the foreground save remains unchanged.
function unpack(raw: string | null) {
  if (raw === null) return { save: null, previous: null };
  try {
    const data = JSON.parse(raw);
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const { previous, ...value } = data;
      return { save: valid(value) ? copy(value) : null,
        previous: bounded(previous) ? previous : null };
    }
  } catch { /* Keep the original bytes for explicit recovery. */ }
  return { save: null, previous: null };
}

export function readSlot(id: string): Slot {
  const empty = { raw: null, save: null, backup: null };
  if (!slotId(id)) return { ...empty, error: 'invalid' };
  try {
    const raw = localStorage.getItem(prefix + id);
    const { save, previous } = unpack(raw);
    return { raw, save, backup: previous === null ? null : decodeSave(previous),
      error: raw !== null && !save ? 'invalid' : null };
  } catch { return { ...empty, error: 'unavailable' }; }
}

// replace=true only for a confirmed restart/import/restore after Worker replay.
// All subsequent autosaves extend the current log and keep that rollback point.
export async function commitSlot(id: string, expected: string | null, save: Save, replace = false, keepBackup = false): Promise<Commit> {
  if (!slotId(id) || !valid(save)) return { ok: false, error: 'invalid' };
  const key = prefix + id;
  const next = copy(save); // The caller may continue editing while a lock is queued.
  const write = (): Commit => {
    const storage = localStorage;
    const raw = storage.getItem(key);
    if (raw !== expected) return { ok: false, error: 'conflict' };
    const { save: old, previous } = unpack(raw);
    // An identical command prefix can mean something different in another
    // edition. Changing editions needs an explicit replace, including at step 0.
    const extendsOld = old && next.schema === old.schema && next.seed === old.seed
      && old.keys.every((k, i) => next.keys[i] === k);
    if (raw !== null && !replace && !extendsOld) return { ok: false, error: 'invalid' };
    const samePoint = extendsOld && old.keys.length === next.keys.length;
    let backup = previous;
    if (replace && !samePoint && raw !== null) {
      if (old && !(keepBackup && previous && decodeSave(previous))) backup = encodeSave(old);
      else if (!previous || !decodeSave(previous)) backup = bounded(raw) ? raw : null;
    }
    // Opening a perfectly good legacy save must not change its byte ordering
    // and invalidate an otherwise identical tab that is also resuming it.
    const updated = raw !== null && samePoint && old.label === next.label
      ? raw : JSON.stringify(backup === null ? next : { ...next, previous: backup });
    if (raw !== updated) storage.setItem(key, updated);
    const after = storage.getItem(key);
    if (after !== updated) return { ok: false, error: after === raw ? 'unavailable' : 'conflict' };
    // The selected slot is a convenience hint, never a second commit point.
    try { storage.setItem(prefix + 'last', id); }
    catch (e) { return { ok: true, raw: updated, lastError: failure(e) }; }
    return { ok: true, raw: updated };
  };
  try {
    // Web Locks serialize participating tabs. On older browsers the synchronous
    // comparison plus readback detects stale saves but cannot provide a mutex.
    const locks = globalThis.navigator?.locks;
    if (!locks) return write();
    // A suspended tab can hold a lock indefinitely. Do not leave the game
    // frozen or write an out-of-date save if an expired request later wakes up.
    const controller = new AbortController();
    const expired: Commit = { ok: false, error: 'unavailable' };
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<Commit>(resolve => {
        timer = setTimeout(() => { controller.abort(); resolve(expired); }, 3000);
      });
      const result = locks.request(key, { signal: controller.signal },
        () => controller.signal.aborted ? expired : write());
      return await Promise.race([result, timeout]);
    } finally { clearTimeout(timer); }
  } catch (e) { return { ok: false, error: failure(e) }; }
}
