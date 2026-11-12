/**
 * 画布端口 DOM 契约（§3.3 · 冻结）
 *
 * 职责：data 属性常量 + DOM 查询 helper。
 * 上游：无。
 * 下游：components/canvas-connector/、hooks/、业务画布。
 */

// ── data 属性名（SSOT） ──

/** 所有端口的标记 */
export const DATA_ATTR_PORT = "data-canvas-port";
/** 输入端口的标记 */
export const DATA_ATTR_INPUT_PORT = "data-canvas-input-port";
/** 输出端口的标记 */
export const DATA_ATTR_OUTPUT_PORT = "data-canvas-output-port";
/** 端口所属节点 id */
export const DATA_ATTR_NODE_ID = "data-canvas-node-id";
/** 输入端口索引（0-based 字符串） */
export const DATA_ATTR_PORT_INDEX = "data-canvas-port-index";
/** 端口是否启用（可选） */
export const DATA_ATTR_PORT_ENABLED = "data-canvas-port-enabled";
/** 边透明命中 path */
export const DATA_ATTR_EDGE_HIT = "data-edge-hit";
/** Selected-edge submit-ordinal capsule (INV-LINK-EDGE-BADGE). */
export const DATA_ATTR_EDGE_SUBMIT_BADGE = "data-edge-submit-badge";

// ── DOM 查询 helper ──

/**
 * 从 pointer 事件的 target 向上查找最近的输入端口元素。
 * 返回 { nodeId, portIndex } 或 null。
 */
export function queryInputPort(target: EventTarget | null): { nodeId: string; portIndex: number } | null {
  const el = target instanceof HTMLElement ? target : null;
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

/**
 * 从 pointer 事件的 target 向上查找最近的输出端口元素。
 * 返回 nodeId 或 null。
 */
export function queryOutputPort(target: EventTarget | null): string | null {
  const el = target instanceof HTMLElement ? target : null;
  if (!el) return null;
  const portEl = el.closest(`[${DATA_ATTR_OUTPUT_PORT}="true"]`);
  if (!(portEl instanceof HTMLElement)) return null;
  return portEl.getAttribute(DATA_ATTR_NODE_ID);
}
