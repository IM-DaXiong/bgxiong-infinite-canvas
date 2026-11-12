/**
 * useCanvasMountLayerPerfLog — P0 拖拽 mount 分层统计（InfiniteCanvasPerf）
 */

import { useEffect } from 'react';
import { CANVAS_PERF_LOG_MOUNT_STATS } from '../constants';
import { log } from './diagnostics';

export interface CanvasMountLayerPerfSnapshot {
  layeredDragMount: boolean;
  nodesWithPlaceholder: ReadonlyArray<{ placeholder: boolean }>;
  spatialCount: number;
  windowedCount: number;
  forceMountCount: number;
  participantCount: number;
}

export function useCanvasMountLayerPerfLog(snapshot: CanvasMountLayerPerfSnapshot): void {
  useEffect(() => {
    if (!CANVAS_PERF_LOG_MOUNT_STATS || !snapshot.layeredDragMount) return;
    let fullMountCount = 0;
    let placeholderCount = 0;
    for (const entry of snapshot.nodesWithPlaceholder) {
      if (entry.placeholder) placeholderCount += 1;
      else fullMountCount += 1;
    }
    log('InfiniteCanvasPerf', 'mount_layer_stats', {
      layeredDragMount: true,
      shellCount: snapshot.nodesWithPlaceholder.length,
      fullMountCount,
      placeholderCount,
      spatialCount: snapshot.spatialCount,
      windowedCount: snapshot.windowedCount,
      forceMountCount: snapshot.forceMountCount,
      participantCount: snapshot.participantCount,
    });
  }, [
    snapshot.layeredDragMount,
    snapshot.nodesWithPlaceholder,
    snapshot.spatialCount,
    snapshot.windowedCount,
    snapshot.forceMountCount,
    snapshot.participantCount,
  ]);
}
