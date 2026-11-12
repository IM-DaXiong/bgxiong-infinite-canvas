/**
 * 输入端口 Y 坐标镜像（§2.6 · Rust geometry.rs SSOT）
 *
 * 禁止独立修改公式；须与 `derive_geometry_golden` 导出值一致（V14）。
 *
 * T6-03：uniformGap 生产分支已删除；仅 centerSpan。
 * Rust uniformGap 单测保留但不经 IPC 暴露。
 */

/** CenterSpan：原 dynamicStoryboardInputPortY */
function centerSpanY(portIndex: number, visibleCount: number, rawNodeHeight: number): number {
  const count = Math.max(1, visibleCount);
  const i = Math.min(count - 1, Math.max(0, portIndex));
  // SP039：与 Rust effective_port_height_world 一致——高度不足时撑开到最小高度，不压缩间距
  const nodeHeight = Math.max(rawNodeHeight, 24 + (count - 1) * 16);

  if (count <= 1) return nodeHeight / 2;

  const maxSpan = nodeHeight - 24;
  const span = Math.min(maxSpan, (count - 1) * 16);
  const start = nodeHeight / 2 - span / 2;
  return start + (i / (count - 1)) * span;
}

/** 计算输入端口 Y（世界坐标，相对节点左上角）· 仅 centerSpan */
export function inputPortWorldY(
  portIndex: number,
  visibleCount: number,
  nodeHeight: number,
): number {
  return centerSpanY(portIndex, visibleCount, nodeHeight);
}

/** clamp port index 到合法范围（原 portOffsetY 语义） */
export function clampPortIndex(portIndex: number, visibleCount: number): number {
  const count = Math.max(1, visibleCount);
  return Math.max(0, Math.min(count - 1, Math.trunc(portIndex)));
}
