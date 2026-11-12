/**
 * 无限画布瓦片 chrome · 三边 resize 命中区（右 / 下 / 右下角）
 *
 * 固定左上角锚点，与 InfiniteCanvas.startResize(mode) 配合。
 */
import type { PointerEventHandler } from "react";
import type { CanvasTileResizeMode } from "../types";
import { RESIZE_EDGE_HIT_TOTAL_PX } from "./resizeHitConstants";
import { CanvasTileResizeHandle } from "./CanvasTileResizeHandle";

const EDGE_HIT_PX = RESIZE_EDGE_HIT_TOTAL_PX;

export function CanvasTileBorderResizeHandles({
  onPointerDown,
  hidden = false,
}: {
  onPointerDown: (mode: CanvasTileResizeMode, e: React.PointerEvent<HTMLElement>) => void;
  hidden?: boolean;
}) {
  if (hidden) return null;

  const stopAndResize =
    (mode: CanvasTileResizeMode): PointerEventHandler<HTMLElement> =>
    (e) => {
      e.stopPropagation();
      onPointerDown(mode, e);
    };

  return (
    <>
      <div
        data-canvas-ui="true"
        data-canvas-resize-handle="true"
        onPointerDown={stopAndResize("e")}
        title="拖动调整宽度"
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          width: EDGE_HIT_PX,
          cursor: "ew-resize",
          zIndex: 24,
          pointerEvents: "auto",
        }}
      />
      <div
        data-canvas-ui="true"
        data-canvas-resize-handle="true"
        onPointerDown={stopAndResize("s")}
        title="拖动调整高度"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: EDGE_HIT_PX,
          cursor: "ns-resize",
          zIndex: 24,
          pointerEvents: "auto",
        }}
      />
      <div data-canvas-ui="true" style={{ position: "absolute", right: 0, bottom: 0, zIndex: 25 }}>
        <CanvasTileResizeHandle
          onPointerDown={(e) => {
            e.stopPropagation();
            onPointerDown("se", e);
          }}
        />
      </div>
    </>
  );
}
