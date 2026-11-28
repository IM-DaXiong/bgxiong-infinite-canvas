/**
 * 无限画布瓦片 · 多浮动 CTA 组合（顶边外/内嵌右上角，横/纵排列）
 *
 * 供故事板分镜「改镜号 + 生分镜图」、片段画布「改镜号 + 生成视频」等复用；
 * 定位 SSOT 仍走 resolveCanvasFloatingActionPlacement，组内用 flex 排布多钮。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { CanvasNodeKind } from "../components/canvas/canvasNodeKind";
import { typographyScreenPx } from "./typographyScreenPx";
import {
  resolveCanvasFloatingActionPlacement,
  type CanvasFloatingActionPlacement,
} from "./resolveCanvasFloatingActionPlacement";
import {
  resolveCanvasFloatingActionButtonStyle,
  type CanvasFloatingActionTone,
} from "./resolveCanvasFloatingActionButtonStyle";

const CTA_ARM_DISMISS_MS = 220;

export type CanvasFloatingActionGroupItem = {
  id: string;
  label: string;
  kind: CanvasNodeKind;
  tone?: CanvasFloatingActionTone;
  enabled?: boolean;
  variant?: "pill" | "compact";
  onClick: (e: React.MouseEvent) => void;
  "aria-label"?: string;
  corner?: {
    icon: ReactNode;
    sideAction?: { label: string; icon: ReactNode; feedback?: { label: string; icon: ReactNode }; onClick: (event: React.MouseEvent) => void };
  };
};

export type CanvasNodeFloatingActionGroupProps = {
  tileHovered: boolean;
  /** 整组门禁 */
  enabled?: boolean;
  items: CanvasFloatingActionGroupItem[];
  anchorTopPx?: number;
  scale?: number;
  placement?: CanvasFloatingActionPlacement;
  /** 组内排列：row = 靠右横排（左→右为 items 顺序）；column = 纵排 */
  flow?: "row" | "column";
  gapBetweenScreenPx?: number;
  gapFromTileScreenPx?: number;
  rightScreenPx?: number;
};

export function CanvasNodeFloatingActionGroup({
  tileHovered,
  enabled = true,
  items,
  anchorTopPx = 0,
  scale,
  placement = "aboveTopRight",
  flow = "row",
  gapBetweenScreenPx = 6,
  gapFromTileScreenPx,
  rightScreenPx,
}: CanvasNodeFloatingActionGroupProps) {
  const gateOpen = enabled && items.some((it) => it.enabled !== false);
  const hot = tileHovered;
  const cornerItem = items.find((it) => it.corner && it.enabled !== false);

  const [feedback, setFeedback] = useState<{ id: string; label: string; icon: ReactNode } | null>(null);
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
    dismissTimerRef.current = window.setTimeout(() => setArmed(false), CTA_ARM_DISMISS_MS);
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

  if (!show && (!enabled || !cornerItem)) return null;

  const { outerStyle, innerStyle, hitBridgeHeightWorldPx } = resolveCanvasFloatingActionPlacement({
    placement,
    anchorTopPx,
    gapScreenPx: gapFromTileScreenPx,
    rightScreenPx,
    scale,
    flushCorner: Boolean(cornerItem),
  });

  const gapStyle: CSSProperties =
    flow === "column"
      ? { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: gapBetweenScreenPx }
      : {
          display: "flex",
          flexDirection: "row",
          flexWrap: "nowrap",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: gapBetweenScreenPx,
        };

  return (
    <div
      data-canvas-ui="true"
      data-canvas-floating-action-group="true"
      data-canvas-corner-actions={cornerItem ? (show || feedback ? "visible" : "idle") : undefined}
      data-canvas-corner-icons={cornerItem && (scale ?? 1) <= 0.3 ? "" : undefined}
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
      {/* ═══════════════ 画布节点浮动操作按钮组 ═══════════════
          样式：innerStyle + gapStyle 控制布局和间距 */}
      <div style={{ ...innerStyle, ...gapStyle }}>
        {(cornerItem ? [...items.filter((it) => it !== cornerItem), cornerItem] : items).map((it) => {
          /* 跳过禁用的按钮项 */
          if (it.enabled === false) return null;
          /* 根据按钮类型（kind）和色调（tone）解析样式 */
          const fa = resolveCanvasFloatingActionButtonStyle(it.kind, it.corner ? "workbench" : it.tone ?? "accent");
          /* 紧凑模式：更小的字号和内边距 */
          const isCompact = it.variant === "compact";
          const fontSize = isCompact
            ? typographyScreenPx.floatingActionCompact
            : typographyScreenPx.floatingAction;
          const padding = isCompact ? "2px 8px" : "3px 10px";
          const button = (
            /* 浮动操作按钮：原生 button
               功能：执行画布节点的快捷操作（如改镜号、生成视频、添加对话等）
               样式：由 resolveCanvasFloatingActionButtonStyle 动态解析
                     fontWeight:600 加粗、borderRadius:2、whiteSpace:nowrap 不换行
               事件：onPointerDown 阻止冒泡避免触发画布拖拽/选中 */
            <button
              key={it.id}
              type="button"
              data-canvas-floating-action-item={it.id}
              aria-label={it["aria-label"] ?? it.label}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                it.onClick(e);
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
                flexShrink: 0,
              }}
            >
              <span data-canvas-corner-label={it.corner ? "" : undefined}>{it.label}</span>
              {it.corner && <span data-canvas-corner-icon aria-hidden>{it.corner.icon}</span>}
            </button>
          );
          if (!it.corner) return button;
          const side = it.corner.sideAction;
          return (
            <div key={it.id} data-canvas-corner-trigger>
              {button}
              {feedback?.id === it.id ? (
                <div data-canvas-corner-side data-canvas-corner-feedback>
                  <span role="status" aria-label={feedback.label} onAnimationEnd={() => setFeedback(null)}>
                    <span data-canvas-corner-label>{feedback.label}</span>
                    <span data-canvas-corner-icon aria-hidden>{feedback.icon}</span>
                  </span>
                </div>
              ) : side && (
                <div data-canvas-corner-side>
                  <button
                    type="button"
                    aria-label={side.label}
                    data-canvas-floating-action-item={`${it.id}:side`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (side.feedback) {
                        setFeedback({ id: it.id, ...side.feedback });
                        if (event.detail === 0) {
                          event.currentTarget.closest("[data-canvas-corner-trigger]")?.querySelector("button")?.focus();
                        }
                      }
                      side.onClick(event);
                    }}
                  >
                    <span data-canvas-corner-label>{side.label}</span>
                    <span data-canvas-corner-icon aria-hidden>{side.icon}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
