/**
 * 无限画布浮动 CTA · 单钮样式 SSOT（与 resolveCanvasNodeChrome.floatingAction 同构，支持色调区分）
 */
import type { CanvasNodeKind } from "../components/canvas/canvasNodeKind";
import { CANVAS_NODE_KIND_STYLES } from "../components/canvas/canvasNodeKind";
import type { CanvasNodeChromeFloatingAction } from "./types";

/** 同布局不同色：主操作走 kind accent；次要操作走 neutral */
export type CanvasFloatingActionTone = "accent" | "neutral" | "workbench";

export function resolveCanvasFloatingActionButtonStyle(
  kind: CanvasNodeKind,
  tone: CanvasFloatingActionTone = "accent",
): CanvasNodeChromeFloatingAction {
  if (tone === "workbench") {
    return {
      border: "1px solid var(--accent)",
      background: "color-mix(in srgb, var(--surface2) 82%, var(--accent))",
      color: "var(--accent)",
    };
  }
  if (tone === "neutral") {
    return {
      border: "1px solid var(--border)",
      background: "color-mix(in srgb, var(--surface2) 88%, transparent)",
      color: "var(--text2)",
    };
  }
  const st = CANVAS_NODE_KIND_STYLES[kind];
  return {
    border: `1px solid ${st.accent}`,
    background: st.accentSoft,
    color: st.accent,
  };
}
