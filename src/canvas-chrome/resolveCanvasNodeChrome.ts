/**
 * 无限画布瓦片 chrome · 语义 SSOT resolver（ui/src/infinite-canvas/canvas-chrome/resolveCanvasNodeChrome.ts）
 *
 * 由 CanvasNodeKind + layout + interaction 派生边框/阴影/CTA 样式。
 * - **定妆/资产瓦片**（`image_overlay` / `ring_only`）：默认图 `var(--accent)` 橙黄，主选中 `var(--primary)` 蓝。
 * - **工作流卡片**（`card`）：仍用 `CANVAS_NODE_KIND_STYLES` 按介质 kind 着色。
 */
import { CANVAS_NODE_KIND_STYLES } from "../components/canvas/canvasNodeKind";
import type { CanvasNodeKind, CanvasNodeKindStyle } from "../components/canvas/canvasNodeKind";
import {
  CANVAS_NODE_BOX_SELECTED_BORDER_SCREEN_PX,
  CANVAS_NODE_EMPHASIZED_BORDER_SCREEN_PX,
  CANVAS_NODE_SUBTLE_BORDER_SCREEN_PX,
} from "./chromeBorderTokens";
import type {
  CanvasNodeChromeLayout,
  CanvasNodeChromeInteraction,
  CanvasNodeChromeResolved,
  ResolveCanvasNodeChromeInput,
} from "./types";

type BorderState = "defaultMarked" | "selected" | "boxSelected" | "hovered" | "idle";

type ChromeAccentPair = { accent: string; glow: string };

/** 定妆/场景/演员/角色画布：默认图橙黄 */
const PORTRAIT_DEFAULT_CHROME: ChromeAccentPair = {
  accent: "var(--accent)",
  glow: "var(--accent-glow)",
};

/** 定妆/场景/演员/角色画布：主选中蓝 */
const PORTRAIT_SELECTED_CHROME: ChromeAccentPair = {
  accent: "var(--primary)",
  glow: "var(--primary-glow)",
};

/**
 * 交互态优先级（边框）：isDefaultMarked → isSelected → isBoxSelected → isHovered → idle
 */
function resolveBorderState(interaction: CanvasNodeChromeInteraction): BorderState {
  if (interaction.isDefaultMarked) return "defaultMarked";
  if (interaction.isSelected) return "selected";
  if (interaction.isBoxSelected) return "boxSelected";
  if (interaction.isHovered) return "hovered";
  return "idle";
}

function usesPortraitSemanticChrome(layout: CanvasNodeChromeLayout): boolean {
  return layout === "image_overlay" || layout === "ring_only";
}

/** 按 layout 与交互态解析边框主色（定妆瓦片 vs 工作流卡片） */
function resolveChromeAccent(
  state: BorderState,
  layout: CanvasNodeChromeLayout,
  kindStyle: CanvasNodeKindStyle,
): ChromeAccentPair {
  if (state === "defaultMarked") return PORTRAIT_DEFAULT_CHROME;

  if (usesPortraitSemanticChrome(layout)) {
    if (state === "selected") return PORTRAIT_SELECTED_CHROME;
    if (state === "boxSelected") return PORTRAIT_DEFAULT_CHROME;
    if (state === "hovered") {
      return { accent: "var(--primary)", glow: "none" };
    }
  }

  return { accent: kindStyle.accent, glow: kindStyle.accentGlow };
}

/**
 * 纯函数：kind + layout + interaction → chrome 样式。
 */
export function resolveCanvasNodeChrome(input: ResolveCanvasNodeChromeInput): CanvasNodeChromeResolved {
  const { kind, layout, interaction, scale: _scale } = input;
  const st = CANVAS_NODE_KIND_STYLES[kind];
  const state = resolveBorderState(interaction);
  const isDragging = interaction.isDragging ?? false;
  const { accent, glow } = resolveChromeAccent(state, layout, st);

  const shell = resolveCardShell(state, accent, glow, isDragging);
  const overlay = resolveOverlay(state, accent, glow, layout);
  const floatingAction = resolveFloatingAction(st.accent, st.accentSoft);

  return { accent, shell, overlay, floatingAction };
}

function resolveCardShell(
  state: BorderState,
  accent: string,
  accentGlow: string,
  isDragging: boolean,
): CanvasNodeChromeResolved["shell"] {
  const baseShadow = "0 1px 3px rgba(0, 0, 0, 0.12)";
  const dragShadow = "0 8px 24px rgba(0,0,0,0.28)";

  switch (state) {
    case "defaultMarked":
    case "selected":
      return {
        border: `${CANVAS_NODE_EMPHASIZED_BORDER_SCREEN_PX}px solid ${accent}`,
        boxShadow: accentGlow,
      };
    case "boxSelected":
      return {
        border: `${CANVAS_NODE_BOX_SELECTED_BORDER_SCREEN_PX}px solid ${accent}`,
        boxShadow: isDragging ? dragShadow : baseShadow,
      };
    case "hovered":
      return {
        border: `${CANVAS_NODE_SUBTLE_BORDER_SCREEN_PX}px solid ${accent}`,
        boxShadow: isDragging ? dragShadow : baseShadow,
      };
    case "idle":
    default:
      return {
        border: `${CANVAS_NODE_SUBTLE_BORDER_SCREEN_PX}px solid var(--border)`,
        boxShadow: isDragging ? dragShadow : baseShadow,
      };
  }
}

function resolveOverlay(
  state: BorderState,
  accent: string,
  accentGlow: string,
  layout: CanvasNodeChromeLayout,
): CanvasNodeChromeResolved["overlay"] {
  if (layout === "ring_only") {
    // PadPicker: ring_only 无描边 overlay，仅 shadow ring
    return { borderColor: "transparent", borderPx: 0, boxShadow: "none" };
  }

  switch (state) {
    case "defaultMarked":
    case "selected":
      return {
        borderColor: accent,
        borderPx: CANVAS_NODE_EMPHASIZED_BORDER_SCREEN_PX,
        boxShadow: accentGlow,
      };
    case "boxSelected":
      return {
        borderColor: accent,
        borderPx: CANVAS_NODE_BOX_SELECTED_BORDER_SCREEN_PX,
        boxShadow: accentGlow,
      };
    case "hovered":
      return {
        borderColor: accent,
        borderPx: CANVAS_NODE_SUBTLE_BORDER_SCREEN_PX,
        boxShadow: "none",
      };
    case "idle":
    default:
      return {
        borderColor: "var(--border)",
        borderPx: CANVAS_NODE_SUBTLE_BORDER_SCREEN_PX,
        boxShadow: "none",
      };
  }
}

function resolveFloatingAction(
  accent: string,
  accentSoft: string,
): CanvasNodeChromeResolved["floatingAction"] {
  return {
    border: `1px solid ${accent}`,
    background: accentSoft,
    color: accent,
  };
}
