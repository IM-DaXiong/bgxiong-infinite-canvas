/**
 * jsdom 用例的 Web Storage 供给。
 *
 * Node 22+ 自带 `globalThis.localStorage` / `sessionStorage`。未传 `--localstorage-file`
 * 时它只是个**未启用的桩**：属性在、方法全无，`localStorage.clear()` 直接抛
 * `TypeError: localStorage.clear is not a function`。该全局先于 jsdom 环境存在，
 * jsdom window 上取到的也是同一个对象，于是 `npm test` 开箱即红。
 *
 * 这里在**探测到桩不可用时**装一套 Map 支撑的 Storage。属于测试环境供给，
 * 不是运行时兜底：浏览器 / WebView 里本来就只有一个可用的 Storage 实现。
 * 探测通过（宿主已提供可用实现）时原样保留，故该文件会随 Node/jsdom 修复自动退场。
 *
 * 方法必须挂在原型上：既有用例用 `vi.spyOn(Storage.prototype, "setItem")` 断言写入次数，
 * 用对象字面量替身会让这类 spy 永不触发（断言静默失真）。
 */

function isUsableStorage(candidate: unknown): boolean {
  if (!candidate || typeof candidate !== "object") return false;
  const s = candidate as Partial<Storage>;
  return (
    typeof s.getItem === "function" &&
    typeof s.setItem === "function" &&
    typeof s.removeItem === "function" &&
    typeof s.clear === "function" &&
    typeof s.key === "function"
  );
}

const backing = new WeakMap<object, Map<string, string>>();

class MemoryStorage {
  constructor() {
    backing.set(this, new Map());
  }

  private get map(): Map<string, string> {
    const m = backing.get(this);
    if (!m) throw new TypeError("Illegal invocation");
    return m;
  }

  get length(): number {
    return this.map.size;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    const k = String(key);
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.map.set(String(key), String(value));
  }

  removeItem(key: string): void {
    this.map.delete(String(key));
  }

  clear(): void {
    this.map.clear();
  }
}

function define(target: object, key: string, value: unknown): void {
  Object.defineProperty(target, key, { value, configurable: true, writable: true });
}

const needsShim = (["localStorage", "sessionStorage"] as const).some(
  (key) => !isUsableStorage(globalThis[key]),
);

if (needsShim) {
  const targets = [globalThis, globalThis.window].filter(Boolean) as object[];
  for (const target of targets) {
    define(target, "Storage", MemoryStorage);
  }
  for (const key of ["localStorage", "sessionStorage"] as const) {
    const storage = new MemoryStorage();
    for (const target of targets) {
      define(target, key, storage);
    }
  }
}
