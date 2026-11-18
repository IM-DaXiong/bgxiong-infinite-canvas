import { describe, expect, it } from "vitest";
import { shouldDeferWheelToNativeScroll } from "../shouldDeferWheelToNativeScroll";

function makeScrollEl(opts: {
  clientHeight: number;
  scrollHeight: number;
  scrollTop: number;
}): HTMLElement {
  return {
    clientHeight: opts.clientHeight,
    scrollHeight: opts.scrollHeight,
    scrollTop: opts.scrollTop,
    clientWidth: 200,
    scrollWidth: 200,
    scrollLeft: 0,
  } as unknown as HTMLElement;
}

describe("shouldDeferWheelToNativeScroll", () => {
  it("does not defer when content does not overflow", () => {
    const el = makeScrollEl({ clientHeight: 200, scrollHeight: 200, scrollTop: 0 });
    const ev = { deltaX: 0, deltaY: 40, deltaMode: 0 } as WheelEvent;
    expect(shouldDeferWheelToNativeScroll(el, ev)).toBe(false);
  });

  it("defers when mid-scroll and delta can be consumed", () => {
    const el = makeScrollEl({ clientHeight: 100, scrollHeight: 300, scrollTop: 50 });
    const ev = { deltaX: 0, deltaY: 40, deltaMode: 0 } as WheelEvent;
    expect(shouldDeferWheelToNativeScroll(el, ev)).toBe(true);
  });

  it("does not defer at bottom when scrolling further down", () => {
    const el = makeScrollEl({ clientHeight: 100, scrollHeight: 300, scrollTop: 200 });
    const ev = { deltaX: 0, deltaY: 40, deltaMode: 0 } as WheelEvent;
    expect(shouldDeferWheelToNativeScroll(el, ev)).toBe(false);
  });
});
