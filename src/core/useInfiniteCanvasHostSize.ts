/**
 * IC 宿主尺寸同步（INV-CANVAS-REVEAL / R1）
 * 首帧 useLayoutEffect 同步测宽；ResizeObserver 跟踪后续变化。
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export function useInfiniteCanvasHostSize(rootRef: RefObject<HTMLDivElement | null>) {
  const [hostSize, setHostSize] = useState({ width: 0, height: 0 });
  const hostRectRef = useRef<DOMRect | null>(null);

  const syncHostSizeFromRoot = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const width = el.clientWidth;
    const height = el.clientHeight;
    hostRectRef.current = el.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;
    setHostSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, [rootRef]);

  useLayoutEffect(() => {
    syncHostSizeFromRoot();
  }, [syncHostSizeFromRoot]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const updateRect = () => {
      hostRectRef.current = el.getBoundingClientRect();
    };
    const ro = new ResizeObserver(() => {
      syncHostSizeFromRoot();
    });
    ro.observe(el);
    syncHostSizeFromRoot();
    window.addEventListener('resize', updateRect);
    const scheduleHostRectFlush = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (rootRef.current) {
            hostRectRef.current = rootRef.current.getBoundingClientRect();
          }
        });
      });
    };
    const onFocus = () => scheduleHostRectFlush();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') scheduleHostRectFlush();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [rootRef, syncHostSizeFromRoot]);

  return { hostSize, hostRectRef };
}
