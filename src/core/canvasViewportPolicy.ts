/**
 * Shared viewport clamp (INV-DENSE-CANVAS-SCALE-01).
 */

import type { CanvasViewport } from '../types';

export function clampCanvasViewportToBounds(
  viewport: CanvasViewport,
  minScale: number,
  maxScale: number,
): CanvasViewport {
  const scaleRaw = viewport.scale;
  const scale =
    Number.isFinite(scaleRaw) && scaleRaw > 0
      ? Math.min(maxScale, Math.max(minScale, scaleRaw))
      : minScale;
  const panX = Number.isFinite(viewport.panX) ? viewport.panX : 0;
  const panY = Number.isFinite(viewport.panY) ? viewport.panY : 0;
  if (scale === viewport.scale && panX === viewport.panX && panY === viewport.panY) {
    return viewport;
  }
  return { panX, panY, scale };
}
