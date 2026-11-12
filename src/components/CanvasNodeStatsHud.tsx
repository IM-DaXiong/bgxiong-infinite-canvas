/**
 * CanvasNodeStatsHud — 画布左上角只读存量胶囊（INV-CANVAS-STATS-02/04/06）。
 * 视觉对齐 CanvasZoomHud；整颗 pointer-events:none。
 */
import { useMemo } from "react";
import type { CanvasEdge, CanvasNode, CanvasNodeSilhouetteKind } from "../types";
import { typographyRefs } from "../canvas-chrome/typography";
export type CanvasNodeStatsHudProps<T = unknown> = {
  nodes: readonly CanvasNode<T>[];
  edges: readonly CanvasEdge[];
  format?: (kinds: (CanvasNodeSilhouetteKind | undefined)[], edgeCount: number) => string | null;
  resolveKind?: (node: CanvasNode<T>) => CanvasNodeSilhouetteKind | undefined;
};

export function CanvasNodeStatsHud<T = unknown>({
  nodes,
  edges,
  resolveKind,
  format,
}: CanvasNodeStatsHudProps<T>) {
  const text = useMemo(() => {
    if (!nodes.length) return null;
    return format
      ? format(nodes.map((node) => resolveKind?.(node)), edges.length)
      : `${nodes.length} nodes · ${edges.length} links`;
  }, [nodes, edges, resolveKind, format]);

  if (!text) return null;

  return (
    <div
      data-canvas-ui="true"
      data-canvas-node-stats-hud="true"
      style={{
        position: "absolute",
        top: 12,
        left: 12,
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        gap: 4,
        background: "var(--canvas-hud-bg)",
        border: "1px solid var(--border-light)",
        borderRadius: 999,
        padding: "4px 8px",
        backdropFilter: "blur(3px)",
        pointerEvents: "none",
        color: "var(--text)",
        fontSize: typographyRefs.textSm,
        whiteSpace: "nowrap",
        userSelect: "none",
        lineHeight: 1.2,
      }}
    >
      {text}
    </div>
  );
}
