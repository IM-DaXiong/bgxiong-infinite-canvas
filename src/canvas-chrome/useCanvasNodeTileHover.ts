/**
 * 无限画布瓦片 chrome · 瓦片 hover 状态 hook（ui/src/infinite-canvas/canvas-chrome/useCanvasNodeTileHover.ts）
 *
 * leave 时忽略「移入子节点（含顶边外 FloatingAction）」的冒泡 leave，避免 CTA 闪灭。
 */
import type { MouseEvent } from "react";
import { useCallback, useState } from "react";

export type CanvasNodeTileHoverHandlers = {
  onMouseEnter: () => void;
  onMouseLeave: (e: MouseEvent<HTMLElement>) => void;
};

/** 统一瓦片 hover 状态 + 事件处理器 */
export function useCanvasNodeTileHover(): {
  hovered: boolean;
  tileRootHandlers: CanvasNodeTileHoverHandlers;
} {
  const [hovered, setHovered] = useState(false);

  const onMouseEnter = useCallback(() => setHovered(true), []);
  const onMouseLeave = useCallback((e: MouseEvent<HTMLElement>) => {
    const next = e.relatedTarget;
    if (next instanceof Node && e.currentTarget.contains(next)) return;
    setHovered(false);
  }, []);

  return { hovered, tileRootHandlers: { onMouseEnter, onMouseLeave } };
}
