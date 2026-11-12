/**
 * Live SE/e/s resize HUD: world width x height under the pointer (INV-CANVAS-RESIZE-TIP-01).
 * Self-styled; infinite-canvas must not import components/common.
 */
import { useLayoutEffect, useRef, useState } from "react";
import { typographyRefs } from "../canvas-chrome/typography";
import type { CanvasResizeLiveDimensions } from "../interaction/useCanvasNodeResize";

export type CanvasTileResizeLiveDimensions = CanvasResizeLiveDimensions;
import {
  formatCanvasTileResizeSizeLabel,
  placeCanvasTileResizeSizeTip,
} from "../utils/canvasTileResizeSizeTip";

export function CanvasTileResizeSizeTip(props: {
  dimensions: CanvasResizeLiveDimensions | null;
}) {
  const { dimensions } = props;
  const elRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ w: 96, h: 28 });

  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el || !dimensions) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setBox((prev) =>
        Math.abs(prev.w - rect.width) < 0.5 && Math.abs(prev.h - rect.height) < 0.5
          ? prev
          : { w: rect.width, h: rect.height },
      );
    }
  }, [dimensions]);

  if (!dimensions) return null;

  const pos = placeCanvasTileResizeSizeTip({
    pointerClientX: dimensions.pointerClientX,
    pointerClientY: dimensions.pointerClientY,
    viewportWidth: typeof window !== "undefined" ? window.innerWidth : 0,
    viewportHeight: typeof window !== "undefined" ? window.innerHeight : 0,
    tipWidth: box.w,
    tipHeight: box.h,
  });

  return (
    <div
      ref={elRef}
      data-canvas-ui="true"
      data-canvas-resize-size-tip="true"
      style={{
        position: "fixed",
        left: pos.left,
        top: pos.top,
        zIndex: 10050,
        pointerEvents: "none",
        userSelect: "none",
        background: "var(--canvas-hud-bg)",
        border: "1px solid var(--border-light)",
        borderRadius: 999,
        padding: "4px 10px",
        backdropFilter: "blur(3px)",
        color: "var(--text)",
        fontSize: typographyRefs.textSm,
        lineHeight: 1.2,
        whiteSpace: "nowrap",
      }}
    >
      {formatCanvasTileResizeSizeLabel(dimensions.width, dimensions.height)}
    </div>
  );
}
