/**
 * canvasRootListenerDragGeometry — 拖拽 commit 位置与屏幕中心投影（K6 拆分）
 */
import type { DragState } from '../core/types';
import type { CanvasRootListenerRuntime } from './canvasRootListenerTypes';

export function resolveNodeDragCommitPositions(
  getRuntime: () => CanvasRootListenerRuntime,
  d: DragState,
  dx: number,
  dy: number,
): Record<string, { x: number; y: number }> {
  const pinId = getRuntime().exportDragPinNodeIdRef?.current;
  if (!d.isMulti && pinId && pinId === d.nodeId) {
    return { [d.nodeId]: { x: d.originPos.x, y: d.originPos.y } };
  }
  if (d.isMulti) {
    const out: Record<string, { x: number; y: number }> = {};
    for (const [sid, origPos] of Object.entries(d.originMultiPositions)) {
      out[sid] = { x: origPos.x + dx, y: origPos.y + dy };
    }
    return out;
  }
  return { [d.nodeId]: { x: d.originPos.x + dx, y: d.originPos.y + dy } };
}

export function nodeScreenCenterFromDrag(
  getRuntime: () => CanvasRootListenerRuntime,
  nodeId: string,
  pointerClientX: number,
  pointerClientY: number,
) {
  const hostR = getRuntime().hostRectRef.current;
  if (!hostR) return null;
  const bounds = getRuntime().frozenContentBoundsRef.current ?? getRuntime().contentBoundsRef.current;
  const scale = getRuntime().scaleRef.current > 0 ? getRuntime().scaleRef.current : 1;
  const panX = getRuntime().panRef.current.x;
  const panY = getRuntime().panRef.current.y;
  const n = getRuntime().nodesRef.current.find((item) => item.id === nodeId);
  const d = getRuntime().dragStateRef.current;
  if (!n || !d || d.nodeId !== nodeId) return null;
  const worldDx = (pointerClientX - d.startX) / scale;
  const worldDy = (pointerClientY - d.startY) / scale;
  const cx = d.originPos.x + n.width / 2 + worldDx;
  const cy = d.originPos.y + n.height / 2 + worldDy;
  return {
    x: hostR.left + bounds.minX + panX + (cx - bounds.minX) * scale,
    y: hostR.top + bounds.minY + panY + (cy - bounds.minY) * scale,
  };
}
