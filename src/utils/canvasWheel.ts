/**
 * 模块：`infinite-canvas` 滚轮事件解析（macOS 触摸板语义对齐）
 * 职责：区分捏合缩放、机械滚轮缩放与二维平移；将 `WheelEvent` 规范为 `zoom` 或 `pan` 像素增量。
 *
 * 产品契约（INV-CANVAS-WHEEL-PAN-01 · 永久）：
 * **双指往哪划，节点往哪走（推纸）**，与中键 `pan += clientΔ` 同向。
 *
 * macOS / Figma 对齐约定：
 * - **双指拖动（无修饰键）** → 画布平移（含斜向；`DOM_DELTA_PIXEL` 一律平移，避免 pan/zoom 跳变）
 * - **双指捏合** → 浏览器上报 `Ctrl/Meta + wheel`（非机械滚轮齿距）→ 锚点缩放
 * - **机械滚轮无修饰键** → `DOM_DELTA_LINE` / `DOM_DELTA_PAGE` 纯纵向 → 缩放；WebView2 PIXEL 纯纵向且 |dy|≥48 → **分类为 zoom**（应用须经 INV-CANVAS-WHEEL-SESSION，禁止单事件直接 feedZoom）
 * - **机械滚轮 + Ctrl/Meta** → 轴锁定水平平移（纵向齿距映射为 dx，dy=0）
 * - **机械滚轮 + Alt** → 轴锁定纵向平移（dx=0）；Ctrl+Alt 同时按下时 Ctrl 优先水平
 * - 平移分支（INV-CANVAS-WHEEL-PAN-02）：横纵 **同号透传** `{ dx: rawDx, dy: rawDy }`，
 *   再经唯一 `panTo(x - dx, y - dy)`。Wheel 已是 scroll 符号；`p - d` 后与中键推纸同向。
 *   **禁止**仅取反 X（`-rawDx`）——会左右反向而上下仍对。
 *
 * 契约：INV-CANVAS-WHEEL-PAN-01~03 · FIX-BUG-20260731（v2 同号 + 中键对齐）
 * 废止：仅取反 X / 「Win 必须 -dx」（0614/0731-v1 误判）
 */

export type ParsedCanvasWheelAction =
  | { action: 'zoom'; zoomDeltaPx: number }
  | { action: 'pan'; dx: number; dy: number };

const EPS = 0.01;

/** 与 DOM WheelEvent.deltaMode 一致，避免单测环境无 WheelEvent 全局 */
const DOM_DELTA_PIXEL = 0;
const DOM_DELTA_LINE = 1;
const DOM_DELTA_PAGE = 2;

/** 常见鼠标滚轮 PIXEL 步长（WebView2）；触摸板大步长通常非这些整数倍 */
const MOUSE_WHEEL_PIXEL_NOTCHES = [100, 120, 200, 240, 300, 360] as const;
const MOUSE_NOTCH_TOLERANCE = 8;

/**
 * Wheel raw 像素 → pan 增量（SSOT · INV-CANVAS-WHEEL-PAN-02）。
 * 横纵同号透传；下游唯一应用 `panTo(p.x - dx, p.y - dy)`（与中键推纸同向）。
 * 禁止在 coalescer / 宿主再改符号；禁止仅取反 X（会横反纵正）。
 */
export function mapWheelRawToPanDelta(rawDx: number, rawDy: number): { dx: number; dy: number } {
  return { dx: rawDx, dy: rawDy };
}

/** 按 deltaMode 将 deltaX / deltaY 转为像素级位移 */
export function wheelDeltaXY(
  ev: WheelEvent,
  host: { clientWidth: number; clientHeight: number },
): { dx: number; dy: number } {
  let dx = ev.deltaX;
  let dy = ev.deltaY;
  if (ev.deltaMode === DOM_DELTA_LINE) {
    dx *= 16;
    dy *= 16;
  } else if (ev.deltaMode === DOM_DELTA_PAGE) {
    dx *= host.clientWidth;
    dy *= host.clientHeight;
  }
  return { dx, dy };
}

function zoomDeltaFromWheel(ev: WheelEvent, hostClientHeight: number): number | null {
  let deltaPx = ev.deltaY;
  if (ev.deltaMode === DOM_DELTA_LINE) deltaPx *= 16;
  else if (ev.deltaMode === DOM_DELTA_PAGE) deltaPx *= hostClientHeight;
  if (!Number.isFinite(deltaPx) || Math.abs(deltaPx) < EPS) return null;
  return deltaPx;
}

/**
 * INV-CANVAS-WHEEL-SESSION-08：鼠标纵向齿距的横轴噪声（`wheelDeltaXY` 之后的绝对像素）。
 * 禁止改成 `|dx|/|dy|` 比例，否则大斜向会被吃成缩放。
 */
export const WHEEL_MOUSE_DX_NOISE_PX = 2;

export function isWheelDeltaXNoise(dx: number): boolean {
  return Number.isFinite(dx) && Math.abs(dx) <= WHEEL_MOUSE_DX_NOISE_PX;
}

/** 鼠标纵向分支：有纵向分量，且横轴落在噪声内（含 dx=0） */
function isMouseWheelVerticalAxis(dx: number, dy: number): boolean {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
  if (Math.abs(dy) < EPS) return false;
  return isWheelDeltaXNoise(dx);
}

/** 机械滚轮 PIXEL 模式最小纵向步长（WebView2 快速滚动常为非标准齿距） */
export const MOUSE_WHEEL_VERTICAL_PIXEL_MIN = 48;

/**
 * WebView2 下部分鼠标仅报 PIXEL；若步长接近标准齿距则视为滚轮缩放。
 * @deprecated 优先用 isLikelyMouseWheelVerticalScroll（覆盖快速非齿距 dy）
 */
export function isLikelyMouseWheelPixelStep(dy: number): boolean {
  const absDy = Math.abs(dy);
  if (absDy < MOUSE_WHEEL_VERTICAL_PIXEL_MIN) return false;
  return MOUSE_WHEEL_PIXEL_NOTCHES.some((n) => Math.abs(absDy - n) <= MOUSE_NOTCH_TOLERANCE);
}

/**
 * 机械滚轮纯纵向滚动（含 WebView2 快速滚动的非标准齿距 88/150/250）。
 * 触摸板纯纵向快滑也可 |dy|≥48；分类器仍标 zoom，应用层 session 再锁 pan。
 * `|dx|<=WHEEL_MOUSE_DX_NOISE_PX` 仍算纵向（瓦片合成层常带 1px 横切）。
 */
export function isLikelyMouseWheelVerticalScroll(
  ev: WheelEvent,
  dx: number,
  dy: number,
): boolean {
  if (!isMouseWheelVerticalAxis(dx, dy)) return false;
  if (ev.deltaMode === DOM_DELTA_LINE || ev.deltaMode === DOM_DELTA_PAGE) return true;
  if (ev.deltaMode === DOM_DELTA_PIXEL) {
    return Math.abs(dy) >= MOUSE_WHEEL_VERTICAL_PIXEL_MIN;
  }
  return false;
}

export function parseCanvasWheelForPanZoom(
  ev: WheelEvent,
  host: { clientWidth: number; clientHeight: number },
): ParsedCanvasWheelAction | null {
  const { dx, dy } = wheelDeltaXY(ev, host);
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  if (Math.abs(dx) < EPS && Math.abs(dy) < EPS) return null;

  // 机械滚轮：先判定，再按修饰键分流（轴锁定 pan vs 无修饰 zoom）
  if (isLikelyMouseWheelVerticalScroll(ev, dx, dy)) {
    // Ctrl/Meta 优先于 Alt（Ctrl+Alt 同时按下 → 水平）
    if (ev.ctrlKey || ev.metaKey) {
      const pan = mapWheelRawToPanDelta(dy, 0);
      return { action: 'pan', dx: pan.dx, dy: pan.dy };
    }
    if (ev.altKey) {
      const pan = mapWheelRawToPanDelta(0, dy);
      return { action: 'pan', dx: pan.dx, dy: pan.dy };
    }
    const zoomDeltaPx = zoomDeltaFromWheel(ev, host.clientHeight);
    if (zoomDeltaPx == null) return null;
    return { action: 'zoom', zoomDeltaPx };
  }

  // 触控板捏合 / 浏览器缩放手势：Ctrl（Win/Linux）或 Meta（macOS 部分环境）
  // 非机械滚轮齿距，避免抢走鼠标 Ctrl+滚轮水平平移
  if (ev.ctrlKey || ev.metaKey) {
    const zoomDeltaPx = zoomDeltaFromWheel(ev, host.clientHeight);
    if (zoomDeltaPx == null) return null;
    return { action: 'zoom', zoomDeltaPx };
  }

  // 双指平移：同号透传（推纸=中键同向），配合 panTo(x - dx, y - dy)
  const pan = mapWheelRawToPanDelta(dx, dy);
  return { action: 'pan', dx: pan.dx, dy: pan.dy };
}
