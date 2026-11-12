/**
 * 无限画布瓦片 chrome · 浮动 CTA 按钮（ui/src/infinite-canvas/canvas-chrome/CanvasNodeFloatingAction.tsx）
 *
 * 样式由 resolveCanvasNodeChrome().floatingAction 驱动；
 * 定位由 resolveCanvasFloatingActionPlacement 统一（aboveTopRight / insetTopRight）。
 * 显隐 SSOT：`tileHovered` + `enabled`；移向顶边外 CTA 时 `armed` 宽限期，避免 hover 断档闪灭。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CanvasNodeKind } from "../components/canvas/canvasNodeKind";
import { typographyScreenPx } from "./typographyScreenPx";
import {
  resolveCanvasFloatingActionPlacement,
  type CanvasFloatingActionPlacement,
} from "./resolveCanvasFloatingActionPlacement";
import { resolveCanvasNodeChrome } from "./resolveCanvasNodeChrome";

/** 瓦片 leave 后仍保留 CTA 的宽限（ms），供指针移入顶边外按钮 */
const CTA_ARM_DISMISS_MS = 220;

export type CanvasNodeFloatingActionProps = {
  kind: CanvasNodeKind;
  /** 瓦片根 hover（useCanvasNodeTileHover） */
  tileHovered: boolean;
  /** 业务门禁；false 时永不展示 */
  enabled?: boolean;
  label: string;
  onClick: (e: React.MouseEvent) => void;
  /** @deprecated 使用 tileHovered + enabled */
  visible?: boolean;
  /** @deprecated 使用 anchorTopPx */
  offsetTop?: number;
  /** 瓦片根顶 → 可视顶边（scene band 等）；仅 aboveTopRight */
  anchorTopPx?: number;
  placement?: CanvasFloatingActionPlacement;
  gapScreenPx?: number;
  insetTopScreenPx?: number;
  rightScreenPx?: number;
  scale?: number;
  variant?: "pill" | "compact";
  "aria-label"?: string;
};

export function CanvasNodeFloatingAction({
  kind,
  tileHovered,
  enabled = true,
  label,
  onClick,
  visible: _visibleDeprecated,
  offsetTop,
  anchorTopPx,
  placement = "aboveTopRight",
  gapScreenPx,
  insetTopScreenPx,
  rightScreenPx,
  scale,
  variant = "pill",
  "aria-label": ariaLabel,
}: CanvasNodeFloatingActionProps) {
  const gateOpen = enabled;
  const hot = tileHovered;

  const [armed, setArmed] = useState(false);
  const dismissTimerRef = useRef<number | undefined>(undefined);

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current != null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = undefined;
    }
  }, []);

  useEffect(() => {
    if (!gateOpen) {
      setArmed(false);
      clearDismissTimer();
      return;
    }
    if (hot) {
      setArmed(true);
      clearDismissTimer();
      return;
    }
    if (!armed) return;
    clearDismissTimer();
    dismissTimerRef.current = window.setTimeout(() => {
      setArmed(false);
    }, CTA_ARM_DISMISS_MS);
    return clearDismissTimer;
  }, [gateOpen, hot, armed, clearDismissTimer]);

  const show = gateOpen && (hot || armed);

  const handleCtaPointerEnter = useCallback(() => {
    clearDismissTimer();
    setArmed(true);
  }, [clearDismissTimer]);

  const handleCtaPointerLeave = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const next = e.relatedTarget;
      if (next instanceof Node && e.currentTarget.contains(next)) return;
      if (hot) return;
      clearDismissTimer();
      setArmed(false);
    },
    [hot, clearDismissTimer],
  );

  if (!show) return null;

  const chrome = resolveCanvasNodeChrome({
    kind,
    layout: "card",
    interaction: { isSelected: false, isHovered: true },
  });
  const fa = chrome.floatingAction;

  const isCompact = variant === "compact";
  const fontSize = isCompact
    ? typographyScreenPx.floatingActionCompact
    : typographyScreenPx.floatingAction;
  const padding = isCompact ? "2px 8px" : "3px 10px";

  const { outerStyle, innerStyle, hitBridgeHeightWorldPx } = resolveCanvasFloatingActionPlacement({
    placement,
    anchorTopPx: anchorTopPx ?? offsetTop ?? 0,
    gapScreenPx,
    insetTopScreenPx,
    rightScreenPx,
    scale,
  });

  return (
    <div
      data-canvas-ui="true"
      data-canvas-floating-action="true"
      style={outerStyle}
      onPointerEnter={handleCtaPointerEnter}
      onPointerLeave={handleCtaPointerLeave}
    >
      {placement === "aboveTopRight" && hitBridgeHeightWorldPx != null && hitBridgeHeightWorldPx > 0 ? (
        <div
          aria-hidden
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "100%",
            height: hitBridgeHeightWorldPx,
            pointerEvents: "auto",
          }}
        />
      ) : null}
      <div style={innerStyle}>
        <button
          type="button"
          aria-label={ariaLabel ?? label}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onClick(e);
          }}
          style={{
            fontSize,
            fontWeight: 600,
            padding,
            borderRadius: 2,
            border: fa.border,
            background: fa.background,
            color: fa.color,
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </button>
      </div>
    </div>
  );
}
