/**
 * 无限画布瓦片缩放几何纯函数（SSOT）
 *
 * 算法规格：项目文档/20260516T160000+0800-DATA-InfiniteCanvas瓦片右下角缩放-等效指针与投影算法.md
 * 编排层：InfiniteCanvas.startResize（会话 / DOM 采样 / commit）
 */
import type { CanvasTileResizeMode } from '../types';
import {
  CANVAS_TILE_RESIZE_MAX_DIMENSION,
  CANVAS_TILE_RESIZE_MIN_HEIGHT,
  CANVAS_TILE_RESIZE_MIN_WIDTH,
} from '../constants';

/** 按下瞬间快照（由 IC 从 pointerdown + getBoundingClientRect 组装） */
export interface CanvasTileResizePressSnapshot {
  mode: CanvasTileResizeMode;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  nodeScreenLeft: number;
  nodeScreenTop: number;
  scale: number;
}

export interface CanvasTileResizeConstraints {
  minWidth: number;
  minHeight: number;
  maxWidth: number;
  maxHeight: number;
}

export const DEFAULT_CANVAS_TILE_RESIZE_CONSTRAINTS: CanvasTileResizeConstraints = {
  minWidth: CANVAS_TILE_RESIZE_MIN_WIDTH,
  minHeight: CANVAS_TILE_RESIZE_MIN_HEIGHT,
  maxWidth: CANVAS_TILE_RESIZE_MAX_DIMENSION,
  maxHeight: CANVAS_TILE_RESIZE_MAX_DIMENSION,
};

function clampDimension(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** §4 DATA：按 mode 计算 pointerToCornerOffset */
export function computePointerToCornerOffset(
  press: CanvasTileResizePressSnapshot,
): { offsetX: number; offsetY: number } {
  const scale = press.scale > 0 ? press.scale : 1;
  const nodeCornerXAtStart = press.nodeScreenLeft + press.startWidth * scale;
  const nodeCornerYAtStart = press.nodeScreenTop + press.startHeight * scale;

  if (press.mode === 'e') {
    return {
      offsetX: press.startX - nodeCornerXAtStart,
      offsetY: 0,
    };
  }
  if (press.mode === 's') {
    return {
      offsetX: 0,
      offsetY: press.startY - nodeCornerYAtStart,
    };
  }
  return {
    offsetX: press.startX - nodeCornerXAtStart,
    offsetY: press.startY - nodeCornerYAtStart,
  };
}

/** §5 DATA：等效指针 */
export function computeEffectiveClientPointer(
  clientX: number,
  clientY: number,
  offsetX: number,
  offsetY: number,
): { effectiveClientX: number; effectiveClientY: number } {
  return {
    effectiveClientX: clientX - offsetX,
    effectiveClientY: clientY - offsetY,
  };
}

/** 欧氏距离 ≥ threshold 才进入 resize */
export function exceedsResizeActivationThreshold(
  startX: number,
  startY: number,
  clientX: number,
  clientY: number,
  thresholdPx: number,
): boolean {
  const dx = clientX - startX;
  const dy = clientY - startY;
  return Math.sqrt(dx * dx + dy * dy) >= thresholdPx;
}

export interface ComputeTileResizeDimensionsInput {
  mode: CanvasTileResizeMode;
  lockAspectRatio: boolean;
  scale: number;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  aspectRatio: number;
  nodeScreenLeft: number;
  nodeScreenTop: number;
  pointerToCornerOffsetX: number;
  pointerToCornerOffsetY: number;
  clientX: number;
  clientY: number;
  constraints?: CanvasTileResizeConstraints;
}

/** §6–§7 DATA：单帧尺寸（e / s / lockAspect se / free se） */
export function computeTileResizeDimensions(
  input: ComputeTileResizeDimensionsInput,
): { width: number; height: number } {
  const constraints = input.constraints ?? DEFAULT_CANVAS_TILE_RESIZE_CONSTRAINTS;
  const scale = input.scale > 0 ? input.scale : 1;

  const { effectiveClientX, effectiveClientY } = computeEffectiveClientPointer(
    input.clientX,
    input.clientY,
    input.pointerToCornerOffsetX,
    input.pointerToCornerOffsetY,
  );

  const dx = effectiveClientX - input.startX;
  const dy = effectiveClientY - input.startY;
  const worldDx = dx / scale;
  const worldDy = dy / scale;

  const widthFromPointer = (effectiveClientX - input.nodeScreenLeft) / scale;
  const heightFromPointer = (effectiveClientY - input.nodeScreenTop) / scale;

  let newWidth = input.startWidth;
  let newHeight = input.startHeight;

  if (input.mode === 'e') {
    newWidth = clampDimension(widthFromPointer, constraints.minWidth, constraints.maxWidth);
    newHeight = input.startHeight;
  } else if (input.mode === 's') {
    newWidth = input.startWidth;
    newHeight = clampDimension(heightFromPointer, constraints.minHeight, constraints.maxHeight);
  } else if (input.lockAspectRatio) {
    const ar = Math.max(0.001, input.aspectRatio);
    const vx = 1;
    const vy = 1 / ar;
    const denom = vx * vx + vy * vy;
    const projectedWidthDelta = denom > 1e-6 ? (worldDx * vx + worldDy * vy) / denom : worldDx;
    newWidth = clampDimension(
      input.startWidth + projectedWidthDelta,
      constraints.minWidth,
      constraints.maxWidth,
    );
    newHeight = newWidth / ar;
  } else {
    newWidth = clampDimension(widthFromPointer, constraints.minWidth, constraints.maxWidth);
    newHeight = clampDimension(heightFromPointer, constraints.minHeight, constraints.maxHeight);
  }

  return { width: newWidth, height: newHeight };
}
