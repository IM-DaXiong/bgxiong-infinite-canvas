/**
 * 无限画布主组件（ui/src/infinite-canvas/InfiniteCanvas.tsx）
 *
 * K7 薄壳：编排见 core/useInfiniteCanvasCompose · 渲染见 render/InfiniteCanvasViewport。
 */
import type { InfiniteCanvasProps } from './types';
import { CANVAS_ZOOM_STEP_FACTOR, CANVAS_MIN_SCALE } from './constants';
import { CanvasZoomHud } from './components/CanvasZoomHud';
import { CanvasNodeStatsHud } from './components/CanvasNodeStatsHud';
import { CanvasTileResizeSizeTip } from './components/CanvasTileResizeSizeTip';
import { useInfiniteCanvasCompose } from './core/useInfiniteCanvasCompose';
import { InfiniteCanvasViewport } from './render/InfiniteCanvasViewport';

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
    zoomHudFocusCanvasId,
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
    reset,
    resizeDimensions,
    isMiddlePanning,
    isMarqueeActive,
    viewportProps,
  } = useInfiniteCanvasCompose(props);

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
          focusCanvasId={zoomHudFocusCanvasId}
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
        />
      )}
    </div>
  );
}
