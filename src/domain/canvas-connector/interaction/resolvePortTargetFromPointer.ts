/**
 * 端口命中解析（§3.1 resolvePortTargetFromPointer）
 *
 * 职责：从 pointer 事件通过 DOM elementFromPoint 解析目标端口。
 * 上游：portDomContract。
 * 下游：useCanvasLinkGesture。
 *
 * INV-LINK-UI-05：仅 DOM 命中；禁止几何估算兜底。
 */

import { DATA_ATTR_INPUT_PORT, DATA_ATTR_NODE_ID, DATA_ATTR_PORT_INDEX } from "./portDomContract";

/**
 * 从 pointer 事件解析目标输入端口。
 * 使用 document.elementFromPoint + closest 命中 DOM。
 * 返回 { nodeId, portIndex } 或 null。
 */
export function resolvePortTargetFromPointer(
  clientX: number,
  clientY: number,
): { nodeId: string; portIndex: number } | null {
  const el = document.elementFromPoint(clientX, clientY);
  if (!el) return null;

  const portEl = el.closest(`[${DATA_ATTR_INPUT_PORT}="true"]`);
  if (!(portEl instanceof HTMLElement)) return null;

  const nodeId = portEl.getAttribute(DATA_ATTR_NODE_ID);
  const portIndexStr = portEl.getAttribute(DATA_ATTR_PORT_INDEX);
  if (!nodeId || portIndexStr === null) return null;

  const portIndex = parseInt(portIndexStr, 10);
  if (isNaN(portIndex)) return null;

  return { nodeId, portIndex };
}
