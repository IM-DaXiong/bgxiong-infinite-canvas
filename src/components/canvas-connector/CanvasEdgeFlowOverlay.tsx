/** 共享连线运动层：方向箭头与游走轨迹；媒体输入可附加序号胶囊。 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  DATA_ATTR_EDGE_SUBMIT_BADGE,
  EDGE_SUBMIT_BADGE_CRAWL_WIDTH_PX,
  edgeStrokeWorldPx,
  EDGE_SUBMIT_BADGE_CRAWL_LEN,
  EDGE_SUBMIT_BADGE_TRAVEL_START,
  EDGE_SUBMIT_BADGE_TRAVEL_END,
  EDGE_SUBMIT_BADGE_PAD_X_PX,
  EDGE_SUBMIT_BADGE_PAD_Y_PX,
  EDGE_SUBMIT_BADGE_ARROW_SIZE_PX,
  EDGE_SUBMIT_BADGE_LABEL_MAX_CHARS,
  EDGE_COLORS,
  PORT_HIT_SLOP_PX, INPUT_PORT_SIZE_PX, OUTPUT_PORT_SIZE_PX,
  type EdgeRenderInput,
  screenConstantViewportDivisor,
  tAtCycleElapsed,
  cycleElapsedMsForProgress,
  nearestPathProgress,
  clientToSvgPoint,
  clampSubmitBadgeProgress,
  crawlDashOffsetForProgress,
  crawlTipProgress,
  pathTangentAngleDeg,
} from "../../domain/canvas-connector/index";
import {
  clipCanvasEdgeSubmitBadgeDisplayLabel,
  svgSafeEdgeSubmitPathId,
} from "../../domain/canvas-connector/edgeSubmitBadge";
import { typographyScreenPx } from "../../canvas-chrome/typographyScreenPx";
import { log, logError } from "../../core/diagnostics";

import { resolveCanvasEdgeChromeTier, type CanvasEdgeChromeTier } from "../../render/canvasNodeDetailTier";

const EDGE_CHROME_TIER_LOG_THROTTLE_MS = 500;
const edgeChromeTierLogAt = new Map<string, number>();

function maybeLogEdgeChromeTier(
  edgeId: string,
  prev: CanvasEdgeChromeTier | undefined,
  next: CanvasEdgeChromeTier,
  scale: number,
  nowMs = Date.now(),
): void {
  if (prev === next || (prev == null && next === "full")) return;
  const dir = next === "strokeOnly" ? "hide" : "show";
  const key = `${edgeId}:${dir}`;
  const last = edgeChromeTierLogAt.get(key) ?? 0;
  if (nowMs - last < EDGE_CHROME_TIER_LOG_THROTTLE_MS) return;
  edgeChromeTierLogAt.set(key, nowMs);
  if (edgeChromeTierLogAt.size > 512) {
    for (const [k, at] of [...edgeChromeTierLogAt]) {
      if (nowMs - at > 60_000) edgeChromeTierLogAt.delete(k);
    }
  }
  log("EDGE_SUBMIT_BADGE", "chrome_tier", { edgeId, scale, tier: next });
}

type Endpoints = Pick<EdgeRenderInput, "x0" | "y0" | "x1" | "y1" | "cx" | "cx2">;

// Keep the animated label visible, but let pointer events reach its two ports.
function badgeHitClipPath(edge: Endpoints, padX: number, padY: number, radius: number): string {
  const { x0, x1, y0, y1, cx, cx2 } = edge;
  const left = Math.min(x0, x1, cx, cx2) - padX - radius;
  const right = Math.max(x0, x1, cx, cx2) + padX + radius;
  const top = Math.min(y0, y1) - padY - radius;
  const bottom = Math.max(y0, y1) + padY + radius;
  const bounds = `M${left} ${top} H${right} V${bottom} H${left} Z`;
  const circle = (x: number, y: number, r: number) =>
    `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
  const distance = Math.hypot(x1 - x0, y1 - y0);
  if (distance < 2 * radius) return bounds + circle((x0 + x1) / 2, (y0 + y1) / 2, radius + distance / 2);
  return bounds + circle(x0, y0, radius) + circle(x1, y1, radius);
}

/** 所有连线共用显示策略；远距和取消选中时卸载运动时钟。 */
export function CanvasEdgeFlowOverlay(props: {
  pathD: string; edgeId: string; scale: number;
  endpoints?: Endpoints;
  active: boolean; badgeLabel?: string | null;
}) {
  const tierRef = useRef<CanvasEdgeChromeTier | undefined>(undefined);
  const tier = resolveCanvasEdgeChromeTier({ previousTier: tierRef.current, scale: props.scale });
  maybeLogEdgeChromeTier(props.edgeId, tierRef.current, tier, props.scale);
  tierRef.current = tier;
  return props.active && tier === "full" ? <EdgeFlowMotion {...props} /> : null;
}

/** 标识缺省时仍展示方向与轨迹；运动时钟不依赖几何或缩放重启。 */
function EdgeFlowMotion({
  pathD,
  endpoints,
  edgeId,
  scale,
  badgeLabel,
}: {
  pathD: string;
  endpoints?: Endpoints;
  edgeId: string;
  scale: number;
  badgeLabel?: string | null;
}) {
  const pathId = svgSafeEdgeSubmitPathId(edgeId);
  const measurePathRef = useRef<SVGPathElement | null>(null);
  const crawlPathRef = useRef<SVGPathElement | null>(null);
  const capsuleRef = useRef<SVGGElement | null>(null);
  const hitClipRef = useRef<SVGClipPathElement | null>(null);
  const hitClipId = React.useId();
  const arrowRef = useRef<SVGGElement | null>(null);
  const pausedRef = useRef(false);
  const draggingRef = useRef(false);
  const hoverRef = useRef(false);
  const baseElapsedRef = useRef(0);
  const wallOriginRef = useRef(0);
  const progressRef = useRef(EDGE_SUBMIT_BADGE_TRAVEL_START);
  const loggedFailCodesRef = useRef(new Set<string>());
  const hadPlaceFailRef = useRef(false);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  const [dragging, setDragging] = useState(false);

  const crawlLen = EDGE_SUBMIT_BADGE_CRAWL_LEN;
  const gap = 100 - crawlLen;
  const crawlWidth = edgeStrokeWorldPx(EDGE_SUBMIT_BADGE_CRAWL_WIDTH_PX, scale);
  const divisor = screenConstantViewportDivisor(scale);
  const fontPx = typographyScreenPx.edgeSubmitBadge / divisor;
  const padX = EDGE_SUBMIT_BADGE_PAD_X_PX / divisor;
  const padY = EDGE_SUBMIT_BADGE_PAD_Y_PX / divisor;
  const label = badgeLabel
    ? clipCanvasEdgeSubmitBadgeDisplayLabel(badgeLabel, EDGE_SUBMIT_BADGE_LABEL_MAX_CHARS)
    : "";
  const height = fontPx + padY * 2;
  const width = Math.max(height * 2, label.length * fontPx * 1.2 + padX * 2);
  const rx = height / 2;
  const hitPad = 4 / divisor;
  const arrowLen = EDGE_SUBMIT_BADGE_ARROW_SIZE_PX / divisor;
  // Base wider than crawl stroke so the tip reads as an arrowhead, not a nub.
  const arrowHalf = Math.max(arrowLen * 0.7, crawlWidth * 1.5);
  const arrowPoints = `0,0 ${-arrowLen},${-arrowHalf} ${-arrowLen},${arrowHalf}`;

  const placeAtProgress = useCallback((p: number) => {
    const pathEl = measurePathRef.current;
    const failPathLen = () => {
      if (!loggedFailCodesRef.current.has("PATH_LEN_ZERO")) {
        loggedFailCodesRef.current.add("PATH_LEN_ZERO");
        logError("EDGE_SUBMIT_BADGE", "place_fail", { edgeId, code: "PATH_LEN_ZERO" });
      }
      hadPlaceFailRef.current = true;
    };
    if (
      !pathEl ||
      typeof pathEl.getTotalLength !== "function" ||
      typeof pathEl.getPointAtLength !== "function"
    ) {
      return;
    }
    const len = pathEl.getTotalLength();
    if (!(len > 0)) {
      failPathLen();
      return;
    }
    const clamped = clampSubmitBadgeProgress(p);
    progressRef.current = clamped;
    const pt = pathEl.getPointAtLength((clamped / 100) * len);
    if (capsuleRef.current) {
      capsuleRef.current.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
      // The label moves along the wire. Keep the two holes in its hit area fixed at the ports.
      hitClipRef.current?.setAttribute("transform", `translate(${-pt.x} ${-pt.y})`);
    }
    if (crawlPathRef.current) {
      crawlPathRef.current.setAttribute(
        "stroke-dashoffset",
        String(crawlDashOffsetForProgress(clamped)),
      );
    }
    if (arrowRef.current) {
      // Dash ends at tipPct (butt). Lead the tip past that end so the front reads pointed.
      const tipPct = crawlTipProgress(clamped);
      const tip01 = tipPct / 100;
      const tipPt = pathEl.getPointAtLength(tip01 * len);
      const sample = (t01: number) => {
        const s = pathEl.getPointAtLength(t01 * len);
        return { x: s.x, y: s.y };
      };
      const angle = pathTangentAngleDeg(sample, tip01);
      const rad = (angle * Math.PI) / 180;
      const lead = arrowLen * 0.45;
      arrowRef.current.setAttribute(
        "transform",
        `translate(${tipPt.x + Math.cos(rad) * lead} ${tipPt.y + Math.sin(rad) * lead}) rotate(${angle})`,
      );
    }
    if (hadPlaceFailRef.current) {
      hadPlaceFailRef.current = false;
      log("EDGE_SUBMIT_BADGE", "place_ok_after_fail", { edgeId });
    }
  }, [arrowLen, edgeId]);

  const placeRef = useRef(placeAtProgress);
  placeRef.current = placeAtProgress;

  // Re-project at current progress when geometry changes; do not restart the wall clock.
  useEffect(() => {
    placeAtProgress(progressRef.current);
  }, [pathD, placeAtProgress]);

  // INV-13: rAF lifetime = overlay mount (deps edgeId only). Do not list pathD / scale / placeAtProgress.
  useEffect(() => {
    if (!draggingRef.current) {
      pausedRef.current = false;
    }
    wallOriginRef.current = performance.now();
    baseElapsedRef.current = cycleElapsedMsForProgress(progressRef.current);
    log("EDGE_SUBMIT_BADGE", "clock_start", {
      edgeId,
      scale: scaleRef.current,
    });
    let raf = 0;
    const tick = (now: number) => {
      try {
        if (!pausedRef.current && !draggingRef.current) {
          const elapsed = baseElapsedRef.current + (now - wallOriginRef.current);
          placeRef.current(tAtCycleElapsed(elapsed));
        }
      } catch (err) {
        hadPlaceFailRef.current = true;
        if (!loggedFailCodesRef.current.has("PLACE_THROW")) {
          loggedFailCodesRef.current.add("PLACE_THROW");
          logError("EDGE_SUBMIT_BADGE", "place_fail", {
            edgeId,
            code: "PLACE_THROW",
            err: String(err),
          });
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      log("EDGE_SUBMIT_BADGE", "clock_stop", { edgeId });
    };
  }, [edgeId]);

  const pauseClock = useCallback((reason: "hover" | "drag") => {
    if (pausedRef.current) {
      pausedRef.current = true;
      return;
    }
    pausedRef.current = true;
    log("EDGE_SUBMIT_BADGE", "clock_pause", { edgeId, reason, scale });
  }, [edgeId, scale]);

  const resumeClockIfAllowed = useCallback(() => {
    if (draggingRef.current || hoverRef.current) return;
    if (!pausedRef.current) return;
    pausedRef.current = false;
    wallOriginRef.current = performance.now();
    baseElapsedRef.current = cycleElapsedMsForProgress(progressRef.current);
    log("EDGE_SUBMIT_BADGE", "clock_resume", { edgeId, scale, progress: progressRef.current });
  }, [edgeId, scale]);

  const scrubToClient = useCallback(
    (clientX: number, clientY: number) => {
      const pathEl = measurePathRef.current;
      if (!pathEl) return;
      const local = clientToSvgPoint(pathEl, clientX, clientY);
      if (!local) return;
      const len = pathEl.getTotalLength();
      if (!(len > 0)) return;
      const next = nearestPathProgress(
        (t01) => {
          const pt = pathEl.getPointAtLength(t01 * len);
          return { x: pt.x, y: pt.y };
        },
        local.x,
        local.y,
        EDGE_SUBMIT_BADGE_TRAVEL_START,
        EDGE_SUBMIT_BADGE_TRAVEL_END,
      );
      placeAtProgress(next);
    },
    [placeAtProgress],
  );

  const onPointerLeave = useCallback(() => {
    hoverRef.current = false;
    if (!draggingRef.current) resumeClockIfAllowed();
  }, [resumeClockIfAllowed]);

  const onPointerDown = useCallback(
    (ev: React.PointerEvent) => {
      if (ev.button !== 0) return;
      ev.stopPropagation();
      ev.preventDefault();
      hoverRef.current = true;
      draggingRef.current = true;
      setDragging(true);
      pauseClock("drag");
      capsuleRef.current?.setPointerCapture(ev.pointerId);
      scrubToClient(ev.clientX, ev.clientY);
    },
    [pauseClock, scrubToClient],
  );

  const onPointerMove = useCallback(
    (ev: React.PointerEvent) => {
      if (draggingRef.current) {
        ev.stopPropagation();
        scrubToClient(ev.clientX, ev.clientY);
        return;
      }
      hoverRef.current = true;
      pauseClock("hover");
    },
    [pauseClock, scrubToClient],
  );

  const onPointerUp = useCallback(
    (ev: React.PointerEvent) => {
      if (!draggingRef.current) return;
      ev.stopPropagation();
      draggingRef.current = false;
      setDragging(false);
      try {
        capsuleRef.current?.releasePointerCapture(ev.pointerId);
      } catch {
        /* already released */
      }
      if (!hoverRef.current) resumeClockIfAllowed();
    },
    [resumeClockIfAllowed],
  );

  const onPointerCancel = useCallback(
    (ev: React.PointerEvent) => {
      hoverRef.current = false;
      if (draggingRef.current) {
        draggingRef.current = false;
        setDragging(false);
        try {
          capsuleRef.current?.releasePointerCapture(ev.pointerId);
        } catch {
          /* already released */
        }
      }
      resumeClockIfAllowed();
    },
    [resumeClockIfAllowed],
  );

  const hitClip = endpoints && badgeLabel ? badgeHitClipPath(endpoints, width / 2 + hitPad,
    height / 2 + hitPad, (Math.max(INPUT_PORT_SIZE_PX, OUTPUT_PORT_SIZE_PX) + PORT_HIT_SLOP_PX) / divisor) : null;
  const initialDash = crawlDashOffsetForProgress(progressRef.current);

  return (
    <g data-edge-flow-overlay="true" {...(badgeLabel ? { [DATA_ATTR_EDGE_SUBMIT_BADGE]: "true" } : {})} aria-hidden="true">
      <path
        ref={measurePathRef}
        id={pathId}
        d={pathD}
        fill="none"
        stroke="transparent"
        strokeWidth={crawlWidth}
        style={{ pointerEvents: "none" }}
      />
      <path
        ref={crawlPathRef}
        d={pathD}
        fill="none"
        stroke={EDGE_COLORS.strokeSelected}
        strokeWidth={crawlWidth}
        strokeLinecap="butt"
        pathLength={100}
        strokeDasharray={`${crawlLen} ${gap}`}
        strokeDashoffset={initialDash}
        style={{ pointerEvents: "none" }}
      />
      <g
        ref={arrowRef}
        transform="translate(0 0)"
        data-edge-submit-badge-arrow="1"
        style={{ pointerEvents: "none" }}
      >
        <polygon points={arrowPoints} fill={EDGE_COLORS.strokeSelected} />
      </g>
      {hitClip && <defs><clipPath id={hitClipId} ref={hitClipRef}><path d={hitClip} clipRule="evenodd" /></clipPath></defs>}
      {badgeLabel ? <g
        ref={capsuleRef}
        transform="translate(0 0)"
        data-edge-submit-badge-hit="1"
        style={{
          pointerEvents: "none",
          cursor: dragging ? "grabbing" : "grab",
        }}
        onPointerLeave={onPointerLeave}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        {badgeLabel ? <title>{badgeLabel}</title> : null}
        <rect
          x={-width / 2 - hitPad}
          y={-height / 2 - hitPad}
          width={width + hitPad * 2}
          height={height + hitPad * 2}
          fill="transparent"
          pointerEvents="all"
          clipPath={hitClip ? `url(#${hitClipId})` : undefined}
        />
        <rect
          x={-width / 2}
          y={-height / 2}
          width={width}
          height={height}
          rx={rx}
          ry={rx}
          fill="var(--surface1)"
          stroke={EDGE_COLORS.strokeSelected}
          strokeWidth={1 / divisor}
        />
        <text
          x={0}
          y={0}
          textAnchor="middle"
          dominantBaseline="central"
          fill="var(--text1)"
          fontSize={fontPx}
          fontWeight={700}
          style={{ userSelect: "none", pointerEvents: "none" }}
        >
          {label}
        </text>
      </g> : null}
    </g>
  );
}
