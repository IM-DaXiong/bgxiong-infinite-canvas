/**
 * INV-CANVAS-TILE-RESET-02 · draggable header right hit pad (data-canvas-reset-size).
 * Like the title, press-drag moves the node; double-click restores its default size.
 * Listens CustomEvent from IC native/manual dblclick; must not wrap fold buttons.
 */
import { useEffect, useRef, type ReactNode } from "react";
import {
  CANVAS_TILE_RESET_SIZE_ATTR,
  CANVAS_TILE_RESET_SIZE_DBLCLICK,
} from "../../interaction/tileResetEvents";

export type CanvasNodeResetSizeHitProps = {
  nodeId: string;
  title: string;
  onResetSize: () => void;
  /** Status pill / label stacked above hit (pointer-events none) */
  children?: ReactNode;
};

export default function CanvasNodeResetSizeHit({
  nodeId,
  title,
  onResetSize,
  children,
}: CanvasNodeResetSizeHitProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const onResetSizeRef = useRef(onResetSize);
  onResetSizeRef.current = onResetSize;

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onEvt = () => {
      onResetSizeRef.current();
    };
    el.addEventListener(CANVAS_TILE_RESET_SIZE_DBLCLICK, onEvt);
    return () => el.removeEventListener(CANVAS_TILE_RESET_SIZE_DBLCLICK, onEvt);
  }, []);

  return (
    <div
      ref={rootRef}
      {...{ [CANVAS_TILE_RESET_SIZE_ATTR]: "true" }}
      data-reset-node-id={nodeId}
      title={title}
      style={{
        position: "relative",
        flexShrink: 0,
        alignSelf: "stretch",
        minWidth: 36,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "flex-end",
        cursor: "grab",
        marginLeft: "auto",
      }}
    >
      {children != null ? (
        <span style={{ pointerEvents: "none", display: "inline-flex", alignItems: "center" }}>
          {children}
        </span>
      ) : null}
    </div>
  );
}
