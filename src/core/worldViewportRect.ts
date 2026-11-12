/**
 * worldViewportRect — IC 视口 world 矩形 SSOT（LOD inViewport · useWindowedNodes 共用）
 */

import type { CanvasViewport } from '../types';

export type WorldViewportRect = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export function computeWorldViewportRect(input: {
  viewport: CanvasViewport;
  hostWidth: number;
  hostHeight: number;
  worldLayerOriginX?: number;
  worldLayerOriginY?: number;
  bufferScreenPx?: number;
}): WorldViewportRect {
  const { panX, panY, scale } = input.viewport;
  const { hostWidth: width, hostHeight: height } = input;
  const ox = input.worldLayerOriginX ?? 0;
  const oy = input.worldLayerOriginY ?? 0;
  const bufferPx = input.bufferScreenPx ?? 0;
  /** Numeric floor only; must stay strictly below product min 0.01. */
  const WORLD_VIEWPORT_SAFE_SCALE_EPSILON = 1e-3;
  const safeScale =
    Number.isFinite(scale) && scale > WORLD_VIEWPORT_SAFE_SCALE_EPSILON
      ? scale
      : WORLD_VIEWPORT_SAFE_SCALE_EPSILON;

  const worldLeft = ox + (-ox - panX) / safeScale;
  const worldTop = oy + (-oy - panY) / safeScale;
  const worldRight = ox + (width - ox - panX) / safeScale;
  const worldBottom = oy + (height - oy - panY) / safeScale;

  const bufX = bufferPx / safeScale;
  const bufY = bufferPx / safeScale;

  return {
    minX: worldLeft - bufX,
    minY: worldTop - bufY,
    maxX: worldRight + bufX,
    maxY: worldBottom + bufY,
  };
}

export function isCanvasNodeInViewport(
  node: { x: number; y: number; width: number; height: number },
  rect: WorldViewportRect,
): boolean {
  const nodeMaxX = node.x + node.width;
  const nodeMaxY = node.y + node.height;
  return nodeMaxX > rect.minX && node.x < rect.maxX && nodeMaxY > rect.minY && node.y < rect.maxY;
}
