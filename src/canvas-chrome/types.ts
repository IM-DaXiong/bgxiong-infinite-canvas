/**
 * 无限画布瓦片 chrome · 类型（ui/src/infinite-canvas/canvas-chrome/types.ts）
 */
import type { CSSProperties } from "react";
import type { CanvasNodeKind } from "../components/canvas/canvasNodeKind";

/** 绑定 viewport.scale 的 chrome 换算上下文 */
export type CanvasChromeScale = {
  scale: number;
  /** 1 / scale */
  inv: number;
  /** screen px → world css px */
  sp: (screenPx: number) => number;
};

/** 图片瓦片边框 overlay 解析结果 */
export type CanvasImageTileBorderOverlay = {
  radiusPx: number;
  borderPx: number;
  borderColor: string;
  boxShadow: string;
};

/** 角标位置 */
export type CanvasTileBadgeCorner = "top-left" | "top-right";

/** 角标 preset */
export type CanvasTileBadgePreset = "defaultPortrait" | "missingPortrait" | "custom";

export type CanvasTileBadgeStyle = CSSProperties;

// ─── canvas-node-chrome 统一 resolver 类型 ───

/** chrome 布局模式 */
export type CanvasNodeChromeLayout = "card" | "image_overlay" | "ring_only";

/** 交互态 */
export type CanvasNodeChromeInteraction = {
  isSelected: boolean;
  isHovered: boolean;
  isBoxSelected?: boolean;
  isDefaultMarked?: boolean;
  isDragging?: boolean;
};

/** resolver 输入 */
export type ResolveCanvasNodeChromeInput = {
  kind: CanvasNodeKind;
  layout: CanvasNodeChromeLayout;
  interaction: CanvasNodeChromeInteraction;
  scale?: number;
};

/** card shell 输出 */
export type CanvasNodeChromeShell = {
  border: string;
  boxShadow: string;
};

/** overlay 输出 */
export type CanvasNodeChromeOverlay = {
  borderColor: string;
  borderPx: number;
  boxShadow: string;
  radiusPx?: number;
};

/** 浮动 CTA 输出 */
export type CanvasNodeChromeFloatingAction = {
  border: string;
  background: string;
  color: string;
};

/** resolver 完整输出 */
export type CanvasNodeChromeResolved = {
  accent: string;
  shell: CanvasNodeChromeShell;
  overlay: CanvasNodeChromeOverlay;
  floatingAction: CanvasNodeChromeFloatingAction;
};
