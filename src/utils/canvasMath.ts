/**
 * 无限画布坐标变换（ui/src/infinite-canvas/utils/canvasMath.ts）
 *
 * 职责：screen↔world、锚点缩放；须与 InfiniteCanvas 世界层 `left/top = contentBounds.min` 一致。
 * 下游：useCanvasPanZoom、InfiniteCanvas 滚轮/捏合、业务侧落点换算。
 */

import type { WorldPosition, CanvasViewport } from '../types';

export type CanvasWorldOrigin = { x: number; y: number };

/**
 * 与 InfiniteCanvas 世界层 `left/top = origin` + `translate(pan) scale(s)` 一致：
 * screen = pan + origin * (1 - scale) + world * scale
 */
export function screenToWorld(
  clientX: number,
  clientY: number,
  hostRect: DOMRect,
  clientLeft: number,
  clientTop: number,
  viewport: CanvasViewport,
  worldOrigin: CanvasWorldOrigin = { x: 0, y: 0 },
): WorldPosition {
  const anchorX = clientX - hostRect.left - clientLeft;
  const anchorY = clientY - hostRect.top - clientTop;
  const { panX, panY, scale } = viewport;
  const k = 1 - scale;
  return {
    x: (anchorX - panX - worldOrigin.x * k) / scale,
    y: (anchorY - panY - worldOrigin.y * k) / scale,
  };
}

/**
 * INV-CANVAS-XWIN-COPY-11: contentBounds.min 外扩/回缩时补偿 pan，
 * 使既有 world 点的 screen 位置不变。scale===1 时 k=0，不改 pan。
 */
export function compensatePanForContentOriginShift(args: {
  prevMinX: number;
  prevMinY: number;
  nextMinX: number;
  nextMinY: number;
  scale: number;
  panX: number;
  panY: number;
}): { panX: number; panY: number; dx: number; dy: number; applied: boolean } {
  const dx = args.nextMinX - args.prevMinX;
  const dy = args.nextMinY - args.prevMinY;
  const k = 1 - args.scale;
  const originMoved = Math.abs(dx) >= 1e-6 || Math.abs(dy) >= 1e-6;
  const applied = originMoved && Math.abs(k) > 1e-9;
  if (!applied) {
    return { panX: args.panX, panY: args.panY, dx, dy, applied: false };
  }
  return {
    panX: args.panX - dx * k,
    panY: args.panY - dy * k,
    dx,
    dy,
    applied: true,
  };
}

/** 世界坐标 → 屏幕坐标（相对于画布宿主内容区左上角） */
export function worldToScreen(
  worldX: number,
  worldY: number,
  viewport: CanvasViewport,
  worldOrigin: CanvasWorldOrigin = { x: 0, y: 0 },
): { x: number; y: number } {
  const k = 1 - viewport.scale;
  return {
    x: viewport.panX + worldOrigin.x * k + worldX * viewport.scale,
    y: viewport.panY + worldOrigin.y * k + worldY * viewport.scale,
  };
}

/** 锚点缩放：同一帧原子更新 pan + scale（须传入与 InfiniteCanvas 世界层一致的 origin） */
export function zoomAt(
  anchorX: number,
  anchorY: number,
  zoomFactor: number,
  currentPan: { x: number; y: number },
  currentScale: number,
  minScale: number,
  maxScale: number,
  worldOrigin: CanvasWorldOrigin = { x: 0, y: 0 },
): { panX: number; panY: number; scale: number } {
  if (!Number.isFinite(zoomFactor) || zoomFactor <= 0) {
    return { panX: currentPan.x, panY: currentPan.y, scale: currentScale };
  }
  const k0 = 1 - currentScale;
  const worldX = (anchorX - currentPan.x - worldOrigin.x * k0) / currentScale;
  const worldY = (anchorY - currentPan.y - worldOrigin.y * k0) / currentScale;
  const nextScale = Math.min(maxScale, Math.max(minScale, currentScale * zoomFactor));
  if (Math.abs(nextScale - currentScale) < 1e-9) {
    return { panX: currentPan.x, panY: currentPan.y, scale: currentScale };
  }
  const k1 = 1 - nextScale;
  return {
    panX: anchorX - worldOrigin.x * k1 - worldX * nextScale,
    panY: anchorY - worldOrigin.y * k1 - worldY * nextScale,
    scale: nextScale,
  };
}

/**
 * 以宿主容器中心为锚点缩放视口（HUD ± 按钮统一入口）。
 * 内部调用 zoomAt，anchorX/Y 为宿主中心。
 * worldOrigin 默认 {0,0}；场次/分镜等有 contentBounds 偏移的画布按需传入。
 */
export function zoomViewportAtHostCenter(
  hostWidth: number,
  hostHeight: number,
  factor: number,
  viewport: CanvasViewport,
  minScale: number,
  maxScale: number,
  worldOrigin: CanvasWorldOrigin = { x: 0, y: 0 },
): CanvasViewport {
  const anchorX = hostWidth / 2;
  const anchorY = hostHeight / 2;
  const result = zoomAt(
    anchorX,
    anchorY,
    factor,
    { x: viewport.panX, y: viewport.panY },
    viewport.scale,
    minScale,
    maxScale,
    worldOrigin,
  );
  return { panX: result.panX, panY: result.panY, scale: result.scale };
}

/**
 * 将世界坐标点平移至宿主锚点（保持 scale）。
 * 默认锚点为宿主中心；与 `worldToScreen` 互逆。
 */
export function viewportToCenterWorldPoint(
  hostW: number,
  hostH: number,
  worldX: number,
  worldY: number,
  scale: number,
  worldOrigin: CanvasWorldOrigin = { x: 0, y: 0 },
  anchor: { x?: number; y?: number } = {},
): CanvasViewport {
  const k = 1 - scale;
  const ax = Number.isFinite(anchor.x) ? (anchor.x as number) : 0.5;
  const ay = Number.isFinite(anchor.y) ? (anchor.y as number) : 0.5;
  return {
    panX: hostW * ax - worldOrigin.x * k - worldX * scale,
    panY: hostH * ay - worldOrigin.y * k - worldY * scale,
    scale,
  };
}

/**
 * Center the axis-aligned bbox of tile positions in the host (keep scale).
 * Shared by segment canvas reset and free-canvas reset (INV-FC-RESET-04).
 */
export function viewportToCenterTileBounds(
  hostW: number,
  hostH: number,
  positions: Record<string, { x: number; y: number }>,
  scale: number,
  sizes: Record<string, { w: number; h: number }>,
  worldOrigin: CanvasWorldOrigin = { x: 0, y: 0 },
  fallbackSize: { w: number; h: number } = { w: 220, h: 160 },
): CanvasViewport {
  const ids = Object.keys(positions);
  if (ids.length === 0) {
    return { panX: 20, panY: 20, scale };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const id of ids) {
    const p = positions[id]!;
    const sz = sizes[id] ?? fallbackSize;
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x + sz.w);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y + sz.h);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return viewportToCenterWorldPoint(hostW, hostH, cx, cy, scale, worldOrigin);
}

/**
 * INV-ENTITY-PICKER-VP-02: scale bbox into host (padding).
 * Default worldOrigin = fit bbox min (masonry contentBounds.min when fitting the full set).
 * When fitting a subset, pass the live canvas contentBounds.min so pan matches IC world layer.
 * Clamp to [minScale, maxScale]; when raw scale is below minScale, top-left align (caller may pan).
 */
export function viewportToFitNodes(
  nodes: Array<{ x: number; y: number; width: number; height: number }>,
  hostW: number,
  hostH: number,
  opts: { minScale: number; maxScale: number; padding?: number; worldOrigin?: CanvasWorldOrigin },
): { viewport: CanvasViewport; clamped: boolean } {
  const padding = opts.padding ?? 12;
  if (!(hostW > 0) || !(hostH > 0) || nodes.length === 0) {
    return { viewport: { panX: padding, panY: padding, scale: 1 }, clamped: false };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + n.height);
  }
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const innerW = Math.max(1, hostW - 2 * padding);
  const innerH = Math.max(1, hostH - 2 * padding);
  const raw = Math.min(innerW / bw, innerH / bh, opts.maxScale);
  const clamped = raw < opts.minScale - 1e-9;
  const scale = Math.min(opts.maxScale, Math.max(opts.minScale, raw));
  const origin: CanvasWorldOrigin = opts.worldOrigin ?? { x: minX, y: minY };
  if (clamped) {
    return {
      viewport: { panX: padding - minX, panY: padding - minY, scale },
      clamped: true,
    };
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    viewport: viewportToCenterWorldPoint(hostW, hostH, cx, cy, scale, origin),
    clamped: false,
  };
}
