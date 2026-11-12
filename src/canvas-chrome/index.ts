/**
 * 无限画布瓦片 chrome · 模块入口（ui/src/infinite-canvas/canvas-chrome/index.ts）
 *
 * SSOT：图片瓦片 viewport 反缩放 + overlay 边框/角标/resize 手柄。
 * 消费方：SceneCanvas、CastPortrait、PadPicker、StoryboardShotCanvas aux_image 等。
 */
export {
  canvasViewportInv,
  canvasScreenPx,
  canvasBorderRadiusPx,
  canvasBorderWidthPx,
  canvasZoomCompensatedFontSize,
} from "./math";
export { CANVAS_NODE_KIND_STYLES } from "../components/canvas/canvasNodeKind";
export {
  CANVAS_NODE_BOX_SELECTED_BORDER_SCREEN_PX,
  CANVAS_NODE_EMPHASIZED_BORDER_SCREEN_PX,
  CANVAS_NODE_SUBTLE_BORDER_SCREEN_PX,
} from "./chromeBorderTokens";

export type {
  CanvasChromeScale,
  CanvasImageTileBorderOverlay,
  CanvasTileBadgeCorner,
  CanvasNodeChromeLayout,
  CanvasNodeChromeInteraction,
  CanvasNodeChromeResolved,
  CanvasNodeChromeShell,
  CanvasNodeChromeOverlay,
  CanvasNodeChromeFloatingAction,
} from "./types";
export type { ResolveCanvasNodeChromeInput } from "./types";

export { createCanvasChromeScale } from "./createCanvasChromeScale";
export {
  CanvasViewportScaleContext,
  CanvasViewportScaleProvider,
  useCanvasViewportScale,
} from "./CanvasViewportScaleContext";

// ─── 语义 SSOT resolver ───
export { resolveCanvasNodeChrome } from "./resolveCanvasNodeChrome";

// ─── 新增组件/hook ───
export { useCanvasNodeTileHover } from "./useCanvasNodeTileHover";
export { CanvasNodeTileRoot } from "./CanvasNodeTileRoot";
export type { CanvasNodeTileRootProps } from "./CanvasNodeTileRoot";
export { CanvasNodeFloatingAction } from "./CanvasNodeFloatingAction";
export type { CanvasNodeFloatingActionProps } from "./CanvasNodeFloatingAction";
export { CanvasNodeFloatingActionGroup } from "./CanvasNodeFloatingActionGroup";
export type {
  CanvasNodeFloatingActionGroupProps,
  CanvasFloatingActionGroupItem,
} from "./CanvasNodeFloatingActionGroup";
export {
  resolveCanvasFloatingActionButtonStyle,
  type CanvasFloatingActionTone,
} from "./resolveCanvasFloatingActionButtonStyle";
export {
  resolveCanvasFloatingActionPlacement,
  CANVAS_FLOATING_ACTION_GAP_SCREEN_PX,
  CANVAS_FLOATING_ACTION_RIGHT_SCREEN_PX,
  CANVAS_FLOATING_ACTION_INSET_SCREEN_PX,
} from "./resolveCanvasFloatingActionPlacement";
export type {
  CanvasFloatingActionPlacement,
  ResolveCanvasFloatingActionPlacementInput,
  CanvasFloatingActionPlacementResolved,
} from "./resolveCanvasFloatingActionPlacement";

export { CanvasTileResizeHandle, CanvasTileResizeHandleCompact } from "./CanvasTileResizeHandle";
export { CanvasTileBorderResizeHandles } from "./CanvasTileBorderResizeHandles";
