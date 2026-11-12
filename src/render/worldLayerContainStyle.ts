import { CANVAS_PERF_WORLD_LAYER_CONTAIN } from '../constants';

/** INV-IC-WORLD-LAYER-CONTAIN-01：世界层 contain 值 SSOT（单测 + InfiniteCanvasViewport 共用） */
export function resolveWorldLayerContainStyle(): { contain: 'layout style' } | Record<string, never> {
  if (!CANVAS_PERF_WORLD_LAYER_CONTAIN) return {};
  return { contain: 'layout style' };
}
