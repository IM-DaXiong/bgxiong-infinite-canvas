import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createWheelCoalescer } from '../wheelZoomCoalescer';

describe('createWheelCoalescer', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      queueMicrotask(() => cb(0));
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('merges multiple zoom factors into one zoomAt per frame', async () => {
    const zoomAt = vi.fn();
    const coalescer = createWheelCoalescer({
      zoomAt,
      panTo: vi.fn(),
      flushNotify: vi.fn(),
      getOrigin: () => ({ x: -96, y: 12 }),
      getPan: () => ({ x: 100, y: 200 }),
    });

    coalescer.feedZoom(50, 60, 1.08);
    coalescer.feedZoom(50, 60, 1.08);
    coalescer.feedZoom(50, 60, 1.08);

    await Promise.resolve();

    expect(zoomAt).toHaveBeenCalledTimes(1);
    expect(zoomAt.mock.calls[0][2]).toBeCloseTo(1.08 ** 3, 5);
    expect(zoomAt.mock.calls[0][3]).toEqual({ x: -96, y: 12 });
  });

  it('accumulates pan deltas in same frame', async () => {
    const panTo = vi.fn();
    const coalescer = createWheelCoalescer({
      zoomAt: vi.fn(),
      panTo,
      flushNotify: vi.fn(),
      getOrigin: () => ({ x: 0, y: 0 }),
      getPan: () => ({ x: 100, y: 200 }),
    });

    coalescer.feedPan(10, 5);
    coalescer.feedPan(3, 7);

    await Promise.resolve();

    expect(panTo).toHaveBeenCalledTimes(1);
    expect(panTo).toHaveBeenCalledWith(100 - 13, 200 - 12);
  });
});
