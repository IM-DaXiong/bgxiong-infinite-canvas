/**
 * 热路径 INFO 节流（INV-FE-LOG-HOT-01~05）
 *
 * 画布 wheel / 瓦片 resolve 这类「每指针事件」级别的 INFO，未节流时可把单个
 * frontend-*.log 刷到 400MB（BUG 报告 4b427df6 实测），进而拖垮 WebView。
 *
 * 节流后必须报出窗口内被丢弃的条数，否则排障会误判「这条路径没走过」，
 * 等于用限流制造新的定责盲区。
 */
import { log } from "./diagnostics";

const DEFAULT_MIN_INTERVAL_MS = 250;

const lastLoggedAtByKey = new Map<string, number>();
/** 节流窗口内被丢弃的条数，随下一条真实落盘一起报出 */
const droppedSinceByKey = new Map<string, number>();

/**
 * `topic:event` 键理论上有限，但含动态片段的 event 名会让这两张表无界增长
 * （INV-MEM-RETAIN-01）。超过阈值时丢掉长时间未再出现的键：
 * 它们要么不再触发，要么下次触发按「首条」立即落盘（不丢诊断信息）。
 */
const MAX_TRACKED_KEYS = 512;
const STALE_KEY_AGE_MS = 60_000;

function pruneStaleKeys(now: number): void {
  if (lastLoggedAtByKey.size <= MAX_TRACKED_KEYS) return;
  for (const [key, at] of [...lastLoggedAtByKey]) {
    if (now - at < STALE_KEY_AGE_MS) continue;
    if ((droppedSinceByKey.get(key) ?? 0) > 0) continue;
    lastLoggedAtByKey.delete(key);
    droppedSinceByKey.delete(key);
  }
}

export interface ThrottledTopicLogOptions {
  minIntervalMs?: number;
}

/**
 * 同一 `topic:event` 在 `minIntervalMs` 内只落盘一条，并带上期间丢弃条数。
 *
 * 禁止用于错误日志：失败必须即时、无损落盘（`logError`）。
 */
export function throttledTopicLog(
  topic: string,
  event: string,
  data: Record<string, unknown>,
  opts?: ThrottledTopicLogOptions,
): void {
  const key = `${topic}:${event}`;
  const minInterval = opts?.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS;
  const now = Date.now();
  const last = lastLoggedAtByKey.get(key);

  if (last !== undefined && now - last < minInterval) {
    droppedSinceByKey.set(key, (droppedSinceByKey.get(key) ?? 0) + 1);
    return;
  }

  lastLoggedAtByKey.set(key, now);
  pruneStaleKeys(now);
  const dropped = droppedSinceByKey.get(key) ?? 0;
  if (dropped > 0) {
    droppedSinceByKey.set(key, 0);
    log(topic, event, { ...data, throttledDropped: dropped });
    return;
  }
  log(topic, event, data);
}

/** INV-FE-LOG-HOT-06: skip INFO when topic:event digest is unchanged. */
const lastDigestByKey = new Map<string, string>();

export function logWhenDigestChanges(
  topic: string,
  event: string,
  digest: string,
  data: Record<string, unknown>,
): void {
  const key = `${topic}:${event}`;
  if (lastDigestByKey.get(key) === digest) return;
  lastDigestByKey.set(key, digest);
  const now = Date.now();
  lastLoggedAtByKey.set(key, now);
  pruneStaleKeys(now);
  if (lastDigestByKey.size > MAX_TRACKED_KEYS) {
    for (const [k, at] of [...lastLoggedAtByKey]) {
      if (now - at < STALE_KEY_AGE_MS) continue;
      lastLoggedAtByKey.delete(k);
      lastDigestByKey.delete(k);
    }
  }
  log(topic, event, data);
}

/** 测试专用 */
export function _resetThrottledTopicLogForTests(): void {
  lastLoggedAtByKey.clear();
  droppedSinceByKey.clear();
  lastDigestByKey.clear();
}
