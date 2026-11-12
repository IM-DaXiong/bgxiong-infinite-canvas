/**
 * useCanvasCullEmptyWarn — L1 cull 空窗诊断（STORYBOARD_CANVAS_CULL_EMPTY）
 */

import { useEffect } from 'react';
import type { CanvasViewport } from '../types';
import type { ContentBounds } from './types';
import { computeWorldViewportRect } from './worldViewportRect';
import { flushFrontendLogs, logWarn } from './diagnostics';

export function useCanvasCullEmptyWarn(input: {
  scopeKey: string | undefined;
  bypassWindowing: boolean;
  spatialCount: number;
  windowedCount: number;
  viewport: CanvasViewport;
  hostWidth: number;
  hostHeight: number;
  renderContentBounds: ContentBounds;
  cullBuffer: number;
}): void {
  const {
    scopeKey,
    bypassWindowing,
    spatialCount,
    windowedCount,
    viewport,
    hostWidth,
    hostHeight,
    renderContentBounds,
    cullBuffer,
  } = input;

  useEffect(() => {
    if (scopeKey == null) return;
    if (bypassWindowing || spatialCount === 0 || windowedCount > 0) return;
    const rect = computeWorldViewportRect({
      viewport,
      hostWidth,
      hostHeight,
      worldLayerOriginX: renderContentBounds.minX,
      worldLayerOriginY: renderContentBounds.minY,
      bufferScreenPx: cullBuffer,
    });
    logWarn('STORYBOARD_CANVAS_CULL_EMPTY', 'L1 cull returned zero nodes', {
      viewportScopeKey: scopeKey,
      panX: viewport.panX,
      panY: viewport.panY,
      scale: viewport.scale,
      nodeCount: spatialCount,
      bypassWindowing,
      hostWidth,
      hostHeight,
      renderBoundsMinX: renderContentBounds.minX,
      renderBoundsMinY: renderContentBounds.minY,
      worldRect: rect,
    });
    void flushFrontendLogs();
  }, [
    scopeKey,
    bypassWindowing,
    spatialCount,
    windowedCount,
    viewport,
    hostWidth,
    hostHeight,
    renderContentBounds.minX,
    renderContentBounds.minY,
    cullBuffer,
  ]);
}
