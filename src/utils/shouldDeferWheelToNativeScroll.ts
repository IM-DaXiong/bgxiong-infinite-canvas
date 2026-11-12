/**
 * 可滚动 UI（data-canvas-ui-scroll）是否应消费本次 wheel（C-WHEEL-01）。
 * 无可滚空间或已到边 → false，交给画布缩放/平移。
 */
import { wheelDeltaXY } from "./canvasWheel";

export function shouldDeferWheelToNativeScroll(
  scrollEl: HTMLElement,
  ev: WheelEvent,
): boolean {
  const host = { clientWidth: scrollEl.clientWidth, clientHeight: scrollEl.clientHeight };
  const { dx, dy } = wheelDeltaXY(ev, host);
  const canScrollY = scrollEl.scrollHeight > scrollEl.clientHeight + 1;
  const canScrollX = scrollEl.scrollWidth > scrollEl.clientWidth + 1;
  if (!canScrollY && !canScrollX) return false;

  if (canScrollY && Math.abs(dy) >= Math.abs(dx)) {
    if (Math.abs(dy) < 0.01) return false;
    const atTop = scrollEl.scrollTop <= 0;
    const atBottom =
      scrollEl.scrollTop + scrollEl.clientHeight >= scrollEl.scrollHeight - 1;
    if (dy > 0 && !atBottom) return true;
    if (dy < 0 && !atTop) return true;
    return false;
  }

  if (canScrollX && Math.abs(dx) > Math.abs(dy)) {
    if (Math.abs(dx) < 0.01) return false;
    const atLeft = scrollEl.scrollLeft <= 0;
    const atRight =
      scrollEl.scrollLeft + scrollEl.clientWidth >= scrollEl.scrollWidth - 1;
    if (dx > 0 && !atRight) return true;
    if (dx < 0 && !atLeft) return true;
    return false;
  }

  return false;
}
