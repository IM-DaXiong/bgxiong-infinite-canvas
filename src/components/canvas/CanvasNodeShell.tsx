/**
 * 画布节点外壳组件
 *
 * 【模块职责】
 *   为无限画布节点卡片提供统一视觉外壳（左侧色条、头部、底部）。
 *   在片段、分镜及未来媒体图中保持一致的样式风格。
 *
 * 【主要导出】
 *   - CanvasNodeShell: 节点外壳组件
 */

import { useEffect, useRef, type ReactNode } from "react";
import type { CanvasNodeKind } from "./canvasNodeKind";
import { CANVAS_NODE_KIND_STYLES } from "./canvasNodeKind";
import CanvasNodeKindIcon from "./CanvasNodeKindIcon";
import CanvasNodeResetSizeHit from "./CanvasNodeResetSizeHit";
import { resolveCanvasNodeChrome } from "../../canvas-chrome/resolveCanvasNodeChrome";
import { CANVAS_NODE_EMPHASIZED_BORDER_SCREEN_PX, CANVAS_NODE_SUBTLE_BORDER_SCREEN_PX } from "../../canvas-chrome/chromeBorderTokens";
import { CANVAS_TILE_RESET_SIZE_POP } from "../../interaction/tileResetEvents";
import { typographyRefs } from "../../canvas-chrome/typography";

function renderTitleSlot(title: ReactNode) {
  if (typeof title === "string" || typeof title === "number") {
    return (
      <span
        style={{
          display: "block",
          width: "100%",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {title}
      </span>
    );
  }
  return title;
}


export type CanvasNodeShellProps = {
  kind: CanvasNodeKind;
  /** Localized short label for the kind chip (accessibility + skim) */
  kindLabel: string;
  kindIconOnly?: boolean;
  title: ReactNode;
  /** Right side of header row (e.g. binding state) */
  trailing?: ReactNode;
  /** Secondary strip under header (e.g. upstream inputs) */
  metaStrip?: ReactNode;
  /** Main body */
  children: ReactNode;
  /** Bottom strip (duration, counts, etc.) */
  footer?: ReactNode;
  isSelected: boolean;
  /** hover 态（v4 新增，驱动 kind accent 边框） */
  isHovered?: boolean;
  /** Tighter padding for small canvas tiles (e.g. segment canvas) */
  density?: "default" | "compact";
  /**
   * INV-CANVAS-TILE-RESET：header 最右侧独立热区。
   * 未传则不渲染热区（零 DOM）。trailing 仍在热区左侧。
   * overlay：status pill 等展示层（pointer-events none，叠在热区上）。
   */
  resetSize?: {
    nodeId: string;
    title: string;
    onResetSize: () => void;
    overlay?: ReactNode;
  } | null;
};

/**
 * Shared card chrome for infinite-canvas nodes: left rail + kind chip + slots.
 * Does not render ports — keep those on the parent wrapper with `position:absolute`.
 * v4: border/boxShadow 由 resolveCanvasNodeChrome 驱动（kind accent）。
 */
export default function CanvasNodeShell({
  kind,
  kindLabel,
  kindIconOnly = false,
  title,
  trailing,
  metaStrip,
  children,
  footer,
  isSelected,
  isHovered = false,
  density = "default",
  resetSize = null,
}: CanvasNodeShellProps) {
  const st = CANVAS_NODE_KIND_STYLES[kind];
  const chrome = resolveCanvasNodeChrome({
    kind,
    layout: "card",
    interaction: { isSelected, isHovered },
  });
  const compact = density === "compact";
  const flushBody = kind === "image" || kind === "video";
  const railWidth = CANVAS_NODE_EMPHASIZED_BORDER_SCREEN_PX;
  const borderWidth = CANVAS_NODE_SUBTLE_BORDER_SCREEN_PX;
  const selectedInset = railWidth - borderWidth;
  const borderColor = chrome.overlay.borderColor;
  const headerPad = compact ? "5px 8px 5px 5px" : "7px 10px 7px 6px";
  const metaPad = compact ? "4px 8px" : "6px 10px";
  const bodyPad = flushBody ? 0 : compact ? "4px 6px" : "8px 10px";
  const footerPad = compact ? "4px 8px" : "6px 10px";
  const popRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!resetSize) return;
    const el = popRootRef.current;
    if (!el) return;
    const onPop = () => {
      el.classList.remove("canvas-node-shell--size-pop");
      // force reflow so re-trigger works
      void el.offsetWidth;
      el.classList.add("canvas-node-shell--size-pop");
      window.setTimeout(() => el.classList.remove("canvas-node-shell--size-pop"), 180);
    };
    el.addEventListener(CANVAS_TILE_RESET_SIZE_POP, onPop);
    return () => el.removeEventListener(CANVAS_TILE_RESET_SIZE_POP, onPop);
  }, [resetSize]);

  return (
    <div
      ref={popRootRef}
      data-canvas-size-pop-root={resetSize ? "true" : undefined}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        borderRadius: 0,
        borderWidth: `${borderWidth}px ${borderWidth}px ${borderWidth}px ${railWidth}px`,
        borderStyle: "solid",
        borderColor: `${borderColor} ${borderColor} ${borderColor} ${st.rail}`,
        backgroundColor: "var(--surface1)",
        boxSizing: "border-box",
        boxShadow: isSelected ? "0 6px 18px var(--shadow-sm)" : chrome.shell.boxShadow,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        userSelect: "none",
        transformOrigin: "top left",
      }}
    >
        <div
          style={{
            borderRadius: 0,
            overflow: "hidden",
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            boxSizing: "border-box",
            paddingRight: 3,
          }}
        >
        <div
          style={{
            padding: headerPad,
            borderBottom: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            gap: 6,
            minWidth: 0,
            overflow: "hidden",
            background: st.headerBg,
          }}
        >
          <span
            title={kindLabel}
            role="img"
            aria-label={kindLabel}
            style={kindIconOnly ? { flexShrink: 0 } : {
              flexShrink: 0,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "2px 6px",
              borderRadius: 6,
              fontSize: typographyRefs.textSm,
              fontWeight: 700,
              letterSpacing: "0.02em",
              background: st.chipBg,
              border: `1px solid ${st.chipBorder}`,
              color: st.chipColor,
            }}
          >
            <CanvasNodeKindIcon kind={kind} size={kindIconOnly ? 24 : 11} color={st.chipColor} />
            {!kindIconOnly && <span style={{ maxWidth: 52, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{kindLabel}</span>}
          </span>
          <div
            style={{
              flex: 1,
              minWidth: 0,
              position: "relative",
              overflow: "visible",
              display: "flex",
              alignItems: "center",
              fontSize: typographyRefs.textSm,
              fontWeight: 700,
              color: "var(--text1)",
            }}
          >
            {renderTitleSlot(title)}
          </div>
          {resetSize != null ? (
            <>
              {trailing != null ? <span style={{ flexShrink: 0 }}>{trailing}</span> : null}
              <CanvasNodeResetSizeHit
                nodeId={resetSize.nodeId}
                title={resetSize.title}
                onResetSize={resetSize.onResetSize}
              >
                {resetSize.overlay}
              </CanvasNodeResetSizeHit>
            </>
          ) : trailing != null ? (
            <span style={{ marginLeft: "auto", flexShrink: 0 }}>{trailing}</span>
          ) : null}
        </div>
        {metaStrip != null ? (
          <div
            style={{
              padding: metaPad,
              fontSize: typographyRefs.textSm,
              lineHeight: 1.4,
              color: "var(--text3)",
              borderBottom: "1px solid var(--border)",
              backgroundColor: "var(--surface2)",
            }}
          >
            {metaStrip}
          </div>
        ) : null}
        <div
          style={{
            padding: bodyPad,
            fontSize: typographyRefs.textSm,
            lineHeight: 1.5,
            color: "var(--text2)",
            flex: 1,
            flexShrink: 1,
            minHeight: 0,
            position: "relative",
            zIndex: 1,
            overflow: "hidden",
            isolation: "isolate",
            backgroundColor: "var(--surface1)",
          }}
        >
          {children}
        </div>
        {footer != null ? (
          <div
            style={{
              padding: footerPad,
              borderTop: "1px solid var(--border)",
              fontSize: typographyRefs.textSm,
              color: "var(--text3)",
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              flexShrink: 0,
              position: "relative",
              zIndex: 2,
              backgroundColor: "var(--surface2)",
            }}
          >
            {footer}
          </div>
        ) : null}
      </div>
      {isSelected ? (
        <div
          aria-hidden
          data-canvas-selected-outline
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 2,
            pointerEvents: "none",
            borderWidth: `${selectedInset}px ${selectedInset}px ${selectedInset}px 0`,
            borderStyle: "solid",
            borderColor,
          }}
        />
      ) : null}
    </div>
  );
}
