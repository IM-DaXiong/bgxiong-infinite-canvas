/**
 * 纯函数：根据 clickSelectMode 和当前状态计算新的选中集。
 *
 * SSOT：InfiniteCanvas.tsx 内联的 click 选中逻辑将在 K1 中替换为调用此函数。
 * INV-IC-CORE-07：四种 clickSelectMode + 250ms 单击延迟。
 */

export type ClickSelectMode = 'default' | 'toggle-single' | 'toggle-multi' | 'select-add';

export interface ClickSelectIntent {
  nodeId: string;
  ctrlKey: boolean;
  metaKey: boolean;
  wasSelected: boolean;
}

export interface ApplyClickSelectModeParams {
  mode: ClickSelectMode;
  intent: ClickSelectIntent;
  /** 当前选中集 */
  currentSelected: Set<string>;
}

/**
 * 计算单击后的选中集（纯函数，不修改输入）。
 *
 * @returns 新的选中集
 */
export function applyClickSelectMode({
  mode,
  intent,
  currentSelected,
}: ApplyClickSelectModeParams): Set<string> {
  const { nodeId, ctrlKey, metaKey, wasSelected } = intent;
  const cur = currentSelected;

  // select-add：始终累加
  if (mode === 'select-add') {
    const next = new Set(cur);
    next.add(nodeId);
    return next;
  }

  // toggle-multi：无条件切换当前节点，保留其余
  if (mode === 'toggle-multi') {
    const next = new Set(cur);
    if (next.has(nodeId)) {
      next.delete(nodeId);
    } else {
      next.add(nodeId);
    }
    return next;
  }

  // toggle-single：单击只在当前节点上开/关，再次单击直接取消
  if (mode === 'toggle-single') {
    return cur.has(nodeId) ? new Set() : new Set([nodeId]);
  }

  // default 模式
  if (ctrlKey || metaKey) {
    // Ctrl/Cmd + 点击：切换选中状态
    const next = new Set(cur);
    if (next.has(nodeId)) {
      next.delete(nodeId);
    } else {
      next.add(nodeId);
    }
    return next;
  }

  if (wasSelected && cur.size === 1) {
    // 点击已选中的节点且当前只有一个选中：取消选择
    return new Set();
  }

  // 点击未选中的节点，或点击已选中但有多选：单选该节点
  return new Set([nodeId]);
}
