/**
 * 无限画布瓦片 chrome · 右下角 resize 手柄（ui/src/infinite-canvas/canvas-chrome/CanvasTileResizeHandle.tsx）
 */
import type { PointerEventHandler } from "react";

export function CanvasTileResizeHandle({
  onPointerDown,
  sizeScreenPx = 18,
  iconSizeScreenPx = 12,
  hidden = false,
  title = "拖动调整大小",
}: {
  onPointerDown: PointerEventHandler<HTMLDivElement>;
  sizeScreenPx?: number;
  iconSizeScreenPx?: number;
  hidden?: boolean;
  title?: string;
}) {
  if (hidden) return null;
  return (
    <div
      data-canvas-ui="true"
      data-canvas-resize-handle="true"
      onPointerDown={(e) => {
        e.stopPropagation();
        onPointerDown(e);
      }}
      title={title}
      style={{
        position: "absolute",
        right: 0,
        bottom: 0,
        width: sizeScreenPx,
        height: sizeScreenPx,
        cursor: "nwse-resize",
        zIndex: 30,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width={iconSizeScreenPx} height={iconSizeScreenPx} viewBox="0 0 12 12" style={{ pointerEvents: "none" }}>
        <line x1="9" y1="3" x2="3" y2="9" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="9" y1="7" x2="7" y2="9" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/** 分镜 aux 用小号手柄 */
export function CanvasTileResizeHandleCompact({
  onPointerDown,
  hidden = false,
  disabled = false,
}: {
  onPointerDown: PointerEventHandler<HTMLDivElement>;
  hidden?: boolean;
  disabled?: boolean;
}) {
  if (hidden) return null;
  return (
    <div
      data-canvas-ui="true"
      data-canvas-resize-handle="true"
      onPointerDown={(e) => {
        e.stopPropagation();
        onPointerDown(e);
      }}
      title="拖动调整大小"
      style={{
        position: "absolute",
        right: 0,
        bottom: 0,
        width: 16,
        height: 16,
        cursor: "nwse-resize",
        zIndex: 10,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "flex-end",
        padding: "2px",
        pointerEvents: disabled ? "none" : "auto",
        opacity: disabled ? 0.3 : 1,
      }}
    >
      <svg width="10" height="10" viewBox="0 0 10 10" style={{ display: "block" }}>
        <path
          d="M1 9 L9 1 M5 9 L9 5 M9 9 L9 9"
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
