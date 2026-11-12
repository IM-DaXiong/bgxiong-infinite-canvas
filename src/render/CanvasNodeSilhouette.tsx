/**
 * INV-IC-DETAIL: far-zoom kind-colored block. No hooks, no media, no ports.
 */

import type { CSSProperties } from "react";
import {
  CANVAS_NODE_BOX_SELECTED_BORDER_SCREEN_PX,
  CANVAS_NODE_KIND_STYLES,
  canvasBorderWidthPx,
  canvasScreenPx,
  canvasZoomCompensatedFontSize,
} from "../canvas-chrome/index";
import { CANVAS_NODE_SILHOUETTE_LABEL_MIN_CSS_PX, CANVAS_NODE_SILHOUETTE_MICRO_CSS_PX } from "./canvasNodeDetailTier";
import type { CanvasNodeSilhouetteVm } from "../types";

export type CanvasNodeSilhouetteProps = {
  vm: CanvasNodeSilhouetteVm;
  isSelected: boolean;
  scale: number;
  projectedCssMaxEdgePx: number;
};

export function CanvasNodeSilhouette({
  vm,
  isSelected,
  scale,
  projectedCssMaxEdgePx,
}: CanvasNodeSilhouetteProps) {
  const st = CANVAS_NODE_KIND_STYLES[vm.kind];
  const micro = projectedCssMaxEdgePx < CANVAS_NODE_SILHOUETTE_MICRO_CSS_PX;
  const railW = micro ? 0 : canvasScreenPx(3, scale);
  const borderW = isSelected
    ? Math.min(2, canvasBorderWidthPx(CANVAS_NODE_BOX_SELECTED_BORDER_SCREEN_PX, scale))
    : micro
      ? Math.min(1, canvasBorderWidthPx(1, scale))
      : canvasBorderWidthPx(1, scale);
  const showLabel = !micro && projectedCssMaxEdgePx >= CANVAS_NODE_SILHOUETTE_LABEL_MIN_CSS_PX;
  const fontPx = canvasZoomCompensatedFontSize(11, scale, 9);
  const dotSize = canvasScreenPx(6, scale);

  const style: CSSProperties = {
    width: "100%",
    height: "100%",
    boxSizing: "border-box",
    pointerEvents: "none",
    position: "relative",
    overflow: "hidden",
    background: st.accentSoft,
    border: `${borderW}px solid ${isSelected ? st.accent : st.chipBorder}`,
    boxShadow: isSelected ? st.accentGlow : undefined,
  };

  return (
    <div role="img" aria-label={vm.label} style={style} data-canvas-silhouette="">
      {micro ? null : (
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: railW,
          background: st.rail,
        }}
      />
      )}
      {showLabel ? (
        <div
          style={{
            position: "absolute",
            left: railW + canvasScreenPx(4, scale),
            right: canvasScreenPx(8, scale),
            top: "50%",
            transform: "translateY(-50%)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            fontSize: fontPx,
            color: st.chipColor,
            pointerEvents: "none",
          }}
        >
          {vm.label}
        </div>
      ) : null}
      {!micro && (vm.status === "busy" || vm.status === "failed") ? (
        <div
          aria-hidden
          style={{
            position: "absolute",
            top: canvasScreenPx(4, scale),
            right: canvasScreenPx(4, scale),
            width: dotSize,
            height: dotSize,
            borderRadius: "50%",
            background: vm.status === "failed" ? "var(--danger)" : st.accent,
          }}
        />
      ) : null}
    </div>
  );
}
