/**
 * 无限画布瓦片 chrome · 浮动 CTA 定位 SSOT（ui/src/infinite-canvas/canvas-chrome/resolveCanvasFloatingActionPlacement.ts）
 *
 * 统一「瓦片右上角 / 顶边外」浮动按钮的世界坐标与 viewport 反缩放。
 * 外层 translate 按 layout×inv 上移（与内层 scale 配套）；内层只做 scale(1/viewport)。
 */
import type { CSSProperties } from "react";
import { createCanvasChromeScale } from "./createCanvasChromeScale";

/** 按钮底边与瓦片可视顶边之间的屏幕像素间距（默认 4px） */
export const CANVAS_FLOATING_ACTION_GAP_SCREEN_PX = 4;

/** 距瓦片右缘的屏幕像素偏移（默认 9px） */
export const CANVAS_FLOATING_ACTION_RIGHT_SCREEN_PX = 9;

/** inset 模式：距瓦片内缘顶/右的屏幕像素（历史「设为默认」等） */
export const CANVAS_FLOATING_ACTION_INSET_SCREEN_PX = 6;

export type CanvasFloatingActionPlacement = "aboveTopRight" | "insetTopRight";

export type ResolveCanvasFloatingActionPlacementInput = {
  placement?: CanvasFloatingActionPlacement;
  /** aboveTopRight：瓦片根顶 → 可视顶边（如 scene band 高度）；默认 0 */
  anchorTopPx?: number;
  /** aboveTopRight：顶边外间距（屏幕 px） */
  gapScreenPx?: number;
  /** insetTopRight：距瓦片内顶（屏幕 px） */
  insetTopScreenPx?: number;
  /** 距右缘（屏幕 px） */
  rightScreenPx?: number;
  scale?: number;
  flushCorner?: boolean;
};

export type CanvasFloatingActionPlacementResolved = {
  outerStyle: CSSProperties;
  innerStyle: CSSProperties;
  /** aboveTopRight：按钮底 → 锚点顶之间的透明 hit 桥高度（世界 px） */
  hitBridgeHeightWorldPx?: number;
};

/**
 * 解析浮动 CTA 双层容器样式。
 * - aboveTopRight：按钮 entirely 在可视顶边之上（片段「生成视频」、分镜「编辑提示词」）
 * - insetTopRight：按钮在瓦片内右上角（分镜历史「设为默认」）
 */
export function resolveCanvasFloatingActionPlacement(
  input: ResolveCanvasFloatingActionPlacementInput,
): CanvasFloatingActionPlacementResolved {
  const placement = input.placement ?? "aboveTopRight";
  const gapScreenPx = input.flushCorner ? 0 : input.gapScreenPx ?? CANVAS_FLOATING_ACTION_GAP_SCREEN_PX;
  const rightScreenPx = input.flushCorner ? 0 : input.rightScreenPx ?? CANVAS_FLOATING_ACTION_RIGHT_SCREEN_PX;
  const anchorTopPx = input.anchorTopPx ?? 0;
  const insetTopScreenPx = input.insetTopScreenPx ?? CANVAS_FLOATING_ACTION_INSET_SCREEN_PX;

  const cs =
    input.scale != null && Number.isFinite(input.scale) && input.scale > 0
      ? createCanvasChromeScale(input.scale)
      : null;
  const rightWorld = cs ? cs.sp(rightScreenPx) : rightScreenPx;
  const factor = (cs?.inv ?? 1) * (input.flushCorner ? Math.min(1, 2 * (cs?.scale ?? 1)) : 1);

  const innerStyle: CSSProperties = {
    transformOrigin: "top right",
    ...(factor !== 1 ? { transform: `scale(${factor})` } : {}),
  };

  if (placement === "insetTopRight") {
    const topWorld = cs ? cs.sp(insetTopScreenPx) : insetTopScreenPx;
    return {
      outerStyle: {
        position: "absolute",
        top: topWorld,
        right: rightWorld,
        zIndex: 10,
      },
      innerStyle,
    };
  }

  const gapWorld = cs ? cs.sp(gapScreenPx) : gapScreenPx;

  return {
    outerStyle: {
      position: "absolute",
      top: anchorTopPx,
      right: rightWorld,
      zIndex: 10,
      transform: `translateY(calc(-100% * ${factor} - ${gapWorld}px))`,
      transformOrigin: "top right",
    },
    innerStyle,
    hitBridgeHeightWorldPx: gapWorld,
  };
}
