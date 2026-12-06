/**
 * CanvasZoomHud — 全仓统一画布缩放 HUD（胶囊 pill）
 *
 * 双模式：
 *   模式 A（视口驱动）：canvasHostRef + viewport + onViewportChange + worldOrigin?
 *   模式 B（回调逃逸）：onZoomIn + onZoomOut
 * onReset 始终由宿主提供。
 *
 * 依赖策略：复用同层原生 <button> 样式（与旧 CanvasZoomControls 同层），
 * 不 import components/common/Btn，避免 infinite-canvas → components 环依赖。
 */

import React, { useCallback, useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { CanvasViewport, CanvasViewportChangeMeta } from "../types";
import { zoomViewportAtHostCenter } from "../utils/canvasMath";
import {
  animateViewportZoomToScale,
  cancelCanvasViewportZoomAnimation,
  CANVAS_ZOOM_SCALE_EPSILON,
  CANVAS_ZOOM_TO_100_SCALE,
} from "../utils/canvasViewportAnimate";
import { CANVAS_ZOOM_STEP_FACTOR } from "../constants";
import { typographyRefs } from "../canvas-chrome/typography";
import { registerCanvasZoomTo100Handler } from "../core/hostServices";

/** refresh-cw 图标 SVG path（lucide） */
const REFRESH_CW_PATH =
  "M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6M21 12a9 9 0 0 1-15 6.7L3 16";

export interface CanvasZoomHudProps {
  minScale: number;
  maxScale: number;

  /** 模式 A：视口驱动 — HUD 内调 zoomViewportAtHostCenter */
  canvasHostRef?: RefObject<HTMLElement | null>;
  viewport?: CanvasViewport;
  onViewportChange?: (
    vp: CanvasViewport,
    meta?: CanvasViewportChangeMeta,
  ) => void;
  /** 与 InfiniteCanvas 世界层 origin 一致；默认 {0,0}。场次/分镜按需传入 */
  worldOrigin?: { x: number; y: number };

  /** 模式 B：回调逃逸 — 完全由宿主处理 ± */
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  /** 模式 B：缩到 100%；与百分比按钮 / Shift+Z 同一入口 */
  onZoomTo100?: () => void;

  /** 登记焦点总线 zoomTo100（与 CANVAS_RESET_IDS 同 id） */
  focusCanvasId?: string;

  /** 必填：各画布 resetLayoutPersist / handleReset 等 */
  onReset: () => void;

  /** 展示用；缺省从 viewport.scale 推导 */
  scale?: number;

  /** 重置按钮文案；缺省为 i18n common.canvasResetLayout */
  resetLabel?: string;
  afterReset?: React.ReactNode;

  /** 可选：恢复初始化（修图工作台等破坏性重置，与 reset 并列） */
  onRestoreInitial?: () => void;
  restoreInitialLabel?: string;
  restoreInitialDisabled?: boolean;

  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  /** 撤销/重做按钮文案（片段画布等）；缺省 ↩ / ↪ */
  undoLabel?: string;
  redoLabel?: string;
  /**
   * 定位：默认 absolute 贴宿主右上/右下；
   * `inline` 时由外层 stack 定位（片段画布 ZoomHud + TTS 纵向叠放）。
   */
  position?: "top-right" | "bottom-right" | "inline";
}

/** 内联按钮样式（与旧 CanvasZoomControls 同层，避免环依赖） */
const btnStyle: React.CSSProperties = {
  border: "none",
  background: "transparent",
  color: "var(--text)",
  cursor: "pointer",
  fontSize: typographyRefs.textSm,
  padding: "2px 6px",
  lineHeight: 1,
};

const btnDisabledStyle: React.CSSProperties = {
  ...btnStyle,
  color: "var(--text3)",
  cursor: "not-allowed",
};

export function CanvasZoomHud({
  minScale,
  maxScale,
  canvasHostRef,
  viewport,
  onViewportChange,
  worldOrigin,
  onZoomIn,
  onZoomOut,
  onZoomTo100,
  focusCanvasId,
  onReset,
  scale: scaleProp,
  resetLabel,
  afterReset,
  onRestoreInitial,
  restoreInitialLabel,
  restoreInitialDisabled = false,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  undoLabel,
  redoLabel,
  position = "top-right",
}: CanvasZoomHudProps) {
  // 模式判定
  const isModeA =
    !!(canvasHostRef && viewport && onViewportChange) &&
    !onZoomIn &&
    !onZoomOut;
  const isModeB = !!(onZoomIn && onZoomOut);

  useEffect(() => {
    if (import.meta.env.DEV && !isModeA && !isModeB) {
      console.warn(
        "[CanvasZoomHud] 须满足模式 A（canvasHostRef+viewport+onViewportChange）或模式 B（onZoomIn+onZoomOut）",
      );
    }
  }, [isModeA, isModeB]);

  // scale 优先用 prop，其次从 viewport 推导
  const scale = scaleProp ?? viewport?.scale ?? 1;
  const scaleLabel = scale < 0.01 ? "<1%" : `${Math.round(scale * 100)}%`;

  // 模式 A：± 调用 zoomViewportAtHostCenter
  const handleZoomInA = useCallback(() => {
    if (!canvasHostRef?.current || !viewport || !onViewportChange) return;
    const host = canvasHostRef.current;
    const next = zoomViewportAtHostCenter(
      host.clientWidth,
      host.clientHeight,
      CANVAS_ZOOM_STEP_FACTOR,
      viewport,
      minScale,
      maxScale,
      worldOrigin,
    );
    onViewportChange(next);
  }, [
    canvasHostRef,
    viewport,
    onViewportChange,
    minScale,
    maxScale,
    worldOrigin,
  ]);

  const handleZoomOutA = useCallback(() => {
    if (!canvasHostRef?.current || !viewport || !onViewportChange) return;
    const host = canvasHostRef.current;
    const next = zoomViewportAtHostCenter(
      host.clientWidth,
      host.clientHeight,
      1 / CANVAS_ZOOM_STEP_FACTOR,
      viewport,
      minScale,
      maxScale,
      worldOrigin,
    );
    onViewportChange(next);
  }, [
    canvasHostRef,
    viewport,
    onViewportChange,
    minScale,
    maxScale,
    worldOrigin,
  ]);

  const handleZoomTo100A = useCallback(() => {
    if (!canvasHostRef || !onViewportChange || !viewport) return;
    const vpRef = { current: viewport };
    animateViewportZoomToScale({
      getHostSize: () => {
        const el = canvasHostRef.current;
        return el ? { width: el.clientWidth, height: el.clientHeight } : null;
      },
      getViewport: () => vpRef.current,
      applyViewport: (vp, phase) => {
        vpRef.current = vp;
        onViewportChange(vp, {
          source: "user",
          kind: "command",
          phase: phase === "frame" ? "preview" : "commit",
        });
      },
      targetScale: CANVAS_ZOOM_TO_100_SCALE,
      minScale,
      maxScale,
      worldOrigin,
    });
  }, [
    canvasHostRef,
    viewport,
    onViewportChange,
    minScale,
    maxScale,
    worldOrigin,
  ]);

  // 统一 ± / 100% handler
  const doZoomIn = isModeA ? handleZoomInA : onZoomIn;
  const doZoomOut = isModeA ? handleZoomOutA : onZoomOut;
  const doZoomTo100 = isModeA ? handleZoomTo100A : onZoomTo100;
  const zoomTo100Ref = useRef(doZoomTo100);
  zoomTo100Ref.current = doZoomTo100;

  useEffect(() => {
    if (!focusCanvasId) return;
    return registerCanvasZoomTo100Handler(focusCanvasId, () => {
      zoomTo100Ref.current?.();
    });
  }, [focusCanvasId]);

  const atMin = scale <= minScale + 1e-6;
  const atMax = scale >= maxScale - 1e-6;
  const at100 = Math.abs(scale - 1) < CANVAS_ZOOM_SCALE_EPSILON;

  const isInline = position === "inline";
  const positionStyle: React.CSSProperties = isInline
    ? {}
    : position === "top-right"
      ? { position: "absolute", top: 12, right: 12, zIndex: 100 }
      : { position: "absolute", bottom: 12, right: 12, zIndex: 100 };

  // resetLabel 默认用 i18n —— 但 infinite-canvas 不应依赖 i18n，
  // 所以由调用方传入；若未传入则用硬编码兜底
  const label = resetLabel ?? "重置画布";

  return (
    <div
      data-canvas-ui="true"
      data-canvas-zoom-hud="true"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        background: "var(--canvas-hud-bg)",
        border: "1px solid var(--border-light)",
        borderRadius: 999,
        padding: "4px 8px",
        backdropFilter: "blur(3px)",
        pointerEvents: "auto",
        ...positionStyle,
      }}
    >
      {/* undo/redo（可选，仅片段画布等） */}
      {onUndo && (
        <button
          onClick={onUndo}
          disabled={!canUndo}
          style={!canUndo ? btnDisabledStyle : btnStyle}
        >
          {undoLabel ?? "↩"}
        </button>
      )}
      {onRedo && (
        <button
          onClick={onRedo}
          disabled={!canRedo}
          style={!canRedo ? btnDisabledStyle : btnStyle}
        >
          {redoLabel ?? "↪"}
        </button>
      )}
      {/* − */}
      <button
        onClick={() => {
          cancelCanvasViewportZoomAnimation("hud_zoom_out");
          doZoomOut?.();
        }}
        disabled={atMin}
        style={atMin ? btnDisabledStyle : btnStyle}
      >
        −
      </button>
      {/* 百分比 → 100% */}
      <button
        type="button"
        onClick={() => doZoomTo100?.()}
        disabled={at100 || !doZoomTo100}
        title="100%"
        style={{
          ...(at100 || !doZoomTo100 ? btnDisabledStyle : btnStyle),
          minWidth: 38,
          textAlign: "center",
        }}
      >
        {scaleLabel}
      </button>
      {/* + */}
      <button
        onClick={() => {
          cancelCanvasViewportZoomAnimation("hud_zoom_in");
          doZoomIn?.();
        }}
        disabled={atMax}
        style={atMax ? btnDisabledStyle : btnStyle}
      >
        +
      </button>
      {/* 重置按钮：refresh 图标 + 文案 */}
      <button
        onClick={() => {
          cancelCanvasViewportZoomAnimation("hud_reset");
          onReset();
        }}
        style={{
          ...btnStyle,
          display: "flex",
          alignItems: "center",
          gap: 3,
          marginLeft: 4,
          color: "var(--text2)",
        }}
      >
        <svg
          width={12}
          height={12}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={REFRESH_CW_PATH} />
        </svg>
        {label}
      </button>
      {afterReset}
      {onRestoreInitial ? (
        <button
          type="button"
          onClick={() => {
            cancelCanvasViewportZoomAnimation("hud_restore");
            onRestoreInitial();
          }}
          disabled={restoreInitialDisabled}
          style={{
            ...btnStyle,
            display: "flex",
            alignItems: "center",
            gap: 3,
            marginLeft: 4,
            color: restoreInitialDisabled ? "var(--text3)" : "var(--danger)",
            cursor: restoreInitialDisabled ? "not-allowed" : "pointer",
          }}
        >
          {restoreInitialLabel ?? "恢复初始化"}
        </button>
      ) : null}
    </div>
  );
}
