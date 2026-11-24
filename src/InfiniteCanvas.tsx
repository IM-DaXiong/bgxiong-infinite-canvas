/**
 * 无限画布主组件（ui/src/infinite-canvas/InfiniteCanvas.tsx）
 *
 * K7 薄壳：编排见 core/useInfiniteCanvasCompose · 渲染见 render/InfiniteCanvasViewport。
 */
import { useEffect, useRef } from 'react';
import type { InfiniteCanvasProps } from './types';
import { CANVAS_ZOOM_STEP_FACTOR, CANVAS_MIN_SCALE } from './constants';
import { CanvasZoomHud } from './components/CanvasZoomHud';
import { CanvasNodeStatsHud } from './components/CanvasNodeStatsHud';
import { CanvasTileResizeSizeTip } from './components/CanvasTileResizeSizeTip';
import { useInfiniteCanvasCompose } from './core/useInfiniteCanvasCompose';
import { InfiniteCanvasViewport } from './render/InfiniteCanvasViewport';
import {
  registerCanvasFitAllNodesHandler,
  registerCanvasZoomInHandler,
  registerCanvasZoomOutHandler,
  registerCanvasZoomTo100Handler,
} from './core/hostServices';
import {
  keyboardZoomStepFactor,
  resolveKeyboardZoomAnchor,
} from './utils/keyboardZoomStep';

export function InfiniteCanvas<T = unknown>(props: InfiniteCanvasProps<T>) {
  const {
    className,
    useDefaultTheme = true,
    formatNodeStats,
    minScale = CANVAS_MIN_SCALE,
    maxScale = 5.0,
    showZoomControls = true,
    showNodeStatsHud = true,
    onReset: onResetOverride,
    resetLabel,
    zoomHudAfterReset,
    zoomHudFocusCanvasId,
    keyboardZoomStepEnabled = false,
    nodes,
    edges = [],
    resolveNodeSilhouetteVm,
  } = props;

  const {
    rootRef,
    viewport,
    renderContentBoundsRef,
    zoomAt,
    zoomTo100,
    fitAllNodes,
    reset,
    resizeDimensions,
    isMiddlePanning,
    isMarqueeActive,
    isResizeBlockingDrag,
    disabled,
    viewportProps,
  } = useInfiniteCanvasCompose(props);

  const pointerClientRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const zoomAtRef = useRef(zoomAt);
  zoomAtRef.current = zoomAt;
  const zoomTo100Ref = useRef(zoomTo100);
  zoomTo100Ref.current = zoomTo100;
  const isResizeBlockingDragRef = useRef(isResizeBlockingDrag);
  isResizeBlockingDragRef.current = isResizeBlockingDrag;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const fitAllNodesRef = useRef<() => void>(() => {});
  fitAllNodesRef.current = () => {
    if (disabled || isMiddlePanning || viewportProps.isNodeDragActive || isMarqueeActive || isResizeBlockingDrag()) return;
    fitAllNodes();
  };

  useEffect(() => {
    if (!zoomHudFocusCanvasId) return;
    const unregisterFit = registerCanvasFitAllNodesHandler(zoomHudFocusCanvasId, () => fitAllNodesRef.current());
    const unregisterZoomTo100 = showZoomControls
      ? registerCanvasZoomTo100Handler(zoomHudFocusCanvasId, () => zoomTo100Ref.current(pointerClientRef.current ?? undefined))
      : undefined;
    return () => {
      unregisterFit?.();
      unregisterZoomTo100?.();
    };
  }, [showZoomControls, zoomHudFocusCanvasId]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const recordPointer = (ev: PointerEvent) => {
      pointerClientRef.current = { clientX: ev.clientX, clientY: ev.clientY };
    };
    const onLeave = () => {
      pointerClientRef.current = null;
    };
    el.addEventListener('pointerenter', recordPointer);
    el.addEventListener('pointermove', recordPointer, true);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointerenter', recordPointer);
      el.removeEventListener('pointermove', recordPointer, true);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, [rootRef]);

  useEffect(() => {
    if (!keyboardZoomStepEnabled || !zoomHudFocusCanvasId) return;
    const step = (direction: 'in' | 'out') => {
      if (disabledRef.current || isResizeBlockingDragRef.current()) return;
      const el = rootRef.current;
      if (!el) return;
      const point = pointerClientRef.current;
      const rect = el.getBoundingClientRect();
      const { anchorX, anchorY } = resolveKeyboardZoomAnchor({
        hostWidth: el.clientWidth,
        hostHeight: el.clientHeight,
        pointerHost: point && {
          x: point.clientX - rect.left - el.clientLeft,
          y: point.clientY - rect.top - el.clientTop,
        },
      });
      const origin = renderContentBoundsRef.current;
      zoomAtRef.current(
        anchorX,
        anchorY,
        keyboardZoomStepFactor(direction),
        { x: origin.minX, y: origin.minY },
        { source: 'user', kind: 'wheel' },
      );
    };
    const unIn = registerCanvasZoomInHandler(zoomHudFocusCanvasId, () => step('in'));
    const unOut = registerCanvasZoomOutHandler(zoomHudFocusCanvasId, () => step('out'));
    return () => {
      unIn?.();
      unOut?.();
    };
  }, [keyboardZoomStepEnabled, zoomHudFocusCanvasId, rootRef, renderContentBoundsRef]);

  return (
    <div
      ref={rootRef}
      className={[useDefaultTheme && "bgx-canvas-theme", className].filter(Boolean).join(" ")}
      data-bgx-canvas="true"
      data-ic-canvas-root="true"
      tabIndex={-1}
      style={{
        flex: 1,
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        outline: 'none',
        cursor: isMiddlePanning || viewportProps.isNodeDragActive
          ? 'grabbing'
          : isMarqueeActive
            ? 'crosshair'
            : 'default',
        background: 'var(--surface)',
        touchAction: 'none',
      }}
    >
      <InfiniteCanvasViewport {...viewportProps} />

      <CanvasTileResizeSizeTip dimensions={resizeDimensions} />

      {showNodeStatsHud && (
        <CanvasNodeStatsHud
          nodes={nodes}
          edges={edges}
          format={formatNodeStats}
          resolveKind={(node) => resolveNodeSilhouetteVm?.(node)?.kind}
        />
      )}

      {showZoomControls && (
        <CanvasZoomHud
          minScale={minScale}
          maxScale={maxScale}
          position="top-right"
          scale={viewport.scale}
          onZoomIn={() => {
            const el = rootRef.current;
            if (!el) return;
            const origin = renderContentBoundsRef.current;
            zoomAt(el.clientWidth / 2, el.clientHeight / 2, CANVAS_ZOOM_STEP_FACTOR, { x: origin.minX, y: origin.minY }, { source: "user", kind: "command" });
          }}
          onZoomOut={() => {
            const el = rootRef.current;
            if (!el) return;
            const origin = renderContentBoundsRef.current;
            zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1 / CANVAS_ZOOM_STEP_FACTOR, { x: origin.minX, y: origin.minY }, { source: "user", kind: "command" });
          }}
          onZoomTo100={zoomTo100}
          onReset={() => {
            if (onResetOverride) {
              onResetOverride();
              return;
            }
            const el = rootRef.current;
            if (!el) return;
            reset(el.clientWidth / 2, el.clientHeight / 2);
          }}
          resetLabel={resetLabel}
          afterReset={zoomHudAfterReset}
        />
      )}
    </div>
  );
}
