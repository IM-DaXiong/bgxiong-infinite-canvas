/**
 * Selected-edge submit badge motion (INV-LINK-EDGE-BADGE).
 * JS clock + path projection — replaces SMIL so hover can pause and drag scrub.
 */

import {
  EDGE_SUBMIT_BADGE_CRAWL_LEN,
  EDGE_SUBMIT_BADGE_DURATION_SEC,
  EDGE_SUBMIT_BADGE_KEY_TIMES,
  EDGE_SUBMIT_BADGE_TRAVEL_END,
  EDGE_SUBMIT_BADGE_TRAVEL_START,
} from "./visual/tokens";

/** Ease segments matching prior SMIL keySplines (hold; ease; hold; ease; hold). */
const SEGMENT_SPLINES: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0, 1, 1],
  [0.42, 0, 0.58, 1],
  [0, 0, 1, 1],
  [0.42, 0, 0.58, 1],
  [0, 0, 1, 1],
];

export function parseSubmitBadgeKeyTimes(raw: string = EDGE_SUBMIT_BADGE_KEY_TIMES): number[] {
  const times = raw.split(";").map((s) => Number(s.trim()));
  if (times.length < 2 || times.some((n) => !Number.isFinite(n))) {
    throw new Error("EDGE_SUBMIT_BADGE_KEY_TIMES must be numeric keyTimes");
  }
  return times;
}

/** Unit cubic Bezier Y for parameter u in [0,1]. */
function bezierY(u: number, y1: number, y2: number): number {
  const mt = 1 - u;
  return 3 * mt * mt * u * y1 + 3 * mt * u * u * y2 + u * u * u;
}

/** Unit cubic Bezier X for parameter u in [0,1]. */
function bezierX(u: number, x1: number, x2: number): number {
  const mt = 1 - u;
  return 3 * mt * mt * u * x1 + 3 * mt * u * u * x2 + u * u * u;
}

/**
 * CSS/SMIL cubic-bezier(x1,y1,x2,y2) evaluated at time fraction t in [0,1].
 */
export function cubicBezierEase(
  t: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const clamped = Math.min(1, Math.max(0, t));
  if (clamped === 0 || clamped === 1) return clamped;
  if (x1 === y1 && x2 === y2) return clamped; // linear
  let lo = 0;
  let hi = 1;
  let u = clamped;
  for (let i = 0; i < 12; i++) {
    const x = bezierX(u, x1, x2);
    if (Math.abs(x - clamped) < 1e-5) break;
    if (x < clamped) lo = u;
    else hi = u;
    u = (lo + hi) / 2;
  }
  return bezierY(u, y1, y2);
}

/** Path progress keyPoints for one cycle (percent 0-100), matching prior SMIL. */
export function submitBadgeProgressKeyPoints(
  tStart: number = EDGE_SUBMIT_BADGE_TRAVEL_START,
  tEnd: number = EDGE_SUBMIT_BADGE_TRAVEL_END,
): number[] {
  return [tStart, tStart, tEnd, tEnd, tStart, tStart];
}

/**
 * Path progress (0-100) at elapsed time within a repeating cycle.
 */
export function tAtCycleElapsed(
  elapsedMs: number,
  durationSec: number = EDGE_SUBMIT_BADGE_DURATION_SEC,
  keyTimes: number[] = parseSubmitBadgeKeyTimes(),
  tStart: number = EDGE_SUBMIT_BADGE_TRAVEL_START,
  tEnd: number = EDGE_SUBMIT_BADGE_TRAVEL_END,
): number {
  const durationMs = Math.max(1, durationSec * 1000);
  const cycle = ((elapsedMs % durationMs) + durationMs) % durationMs;
  const u = cycle / durationMs;
  const points = submitBadgeProgressKeyPoints(tStart, tEnd);
  if (keyTimes.length !== points.length) {
    throw new Error("keyTimes length must match progress keyPoints");
  }
  if (u <= keyTimes[0]!) return points[0]!;
  for (let i = 0; i < keyTimes.length - 1; i++) {
    const a = keyTimes[i]!;
    const b = keyTimes[i + 1]!;
    if (u > b) continue;
    if (b <= a) return points[i + 1]!;
    const local = (u - a) / (b - a);
    const [sx1, sy1, sx2, sy2] = SEGMENT_SPLINES[i] ?? [0, 0, 1, 1];
    const eased = cubicBezierEase(local, sx1, sy1, sx2, sy2);
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    return p0 + (p1 - p0) * eased;
  }
  return points[points.length - 1]!;
}

/**
 * Find a cycle elapsed (ms) that yields approximately `progressPercent`.
 * Prefers the first matching segment in the cycle (outbound before return).
 */
export function cycleElapsedMsForProgress(
  progressPercent: number,
  durationSec: number = EDGE_SUBMIT_BADGE_DURATION_SEC,
  keyTimes: number[] = parseSubmitBadgeKeyTimes(),
  tStart: number = EDGE_SUBMIT_BADGE_TRAVEL_START,
  tEnd: number = EDGE_SUBMIT_BADGE_TRAVEL_END,
): number {
  const durationMs = Math.max(1, durationSec * 1000);
  const points = submitBadgeProgressKeyPoints(tStart, tEnd);
  const target = Math.min(tEnd, Math.max(tStart, progressPercent));
  const eps = 0.05;

  for (let i = 0; i < keyTimes.length - 1; i++) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const a = keyTimes[i]!;
    const b = keyTimes[i + 1]!;
    if (Math.abs(p0 - p1) < eps) {
      // Dwell: only match if target near this plateau
      if (Math.abs(target - p0) <= eps) {
        return a * durationMs;
      }
      continue;
    }
    const lo = Math.min(p0, p1);
    const hi = Math.max(p0, p1);
    if (target < lo - eps || target > hi + eps) continue;
    const linear = (target - p0) / (p1 - p0);
    // Invert ease approximately via binary search on local t
    const [sx1, sy1, sx2, sy2] = SEGMENT_SPLINES[i] ?? [0, 0, 1, 1];
    let loT = 0;
    let hiT = 1;
    let local = linear;
    for (let k = 0; k < 14; k++) {
      const mid = (loT + hiT) / 2;
      const y = cubicBezierEase(mid, sx1, sy1, sx2, sy2);
      if (y < linear) loT = mid;
      else hiT = mid;
      local = mid;
    }
    return (a + (b - a) * local) * durationMs;
  }
  return 0;
}

export type PathPointSampler = (pathT01: number) => { x: number; y: number };

/**
 * Project (x,y) onto path between tMin–tMax (percent 0-100). Returns clamped progress.
 */
export function nearestPathProgress(
  sample: PathPointSampler,
  x: number,
  y: number,
  tMin: number = EDGE_SUBMIT_BADGE_TRAVEL_START,
  tMax: number = EDGE_SUBMIT_BADGE_TRAVEL_END,
  coarseSamples: number = 48,
): number {
  const min01 = Math.min(tMin, tMax) / 100;
  const max01 = Math.max(tMin, tMax) / 100;
  let bestT = min01;
  let bestD = Number.POSITIVE_INFINITY;
  const n = Math.max(8, coarseSamples);
  for (let i = 0; i <= n; i++) {
    const t = min01 + ((max01 - min01) * i) / n;
    const p = sample(t);
    const dx = p.x - x;
    const dy = p.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      bestT = t;
    }
  }
  // Local refine
  let step = (max01 - min01) / n;
  for (let pass = 0; pass < 4; pass++) {
    step *= 0.5;
    for (const cand of [bestT - step, bestT + step]) {
      if (cand < min01 || cand > max01) continue;
      const p = sample(cand);
      const dx = p.x - x;
      const dy = p.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        bestT = cand;
      }
    }
  }
  return bestT * 100;
}

/** Client → SVG user space via path CTM (for drag scrub). */
export function clientToSvgPoint(
  pathEl: SVGGeometryElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } | null {
  const svg = pathEl.ownerSVGElement;
  if (!svg) return null;
  const ctm = pathEl.getScreenCTM();
  if (!ctm) return null;
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const local = pt.matrixTransform(ctm.inverse());
  return { x: local.x, y: local.y };
}

export function clampSubmitBadgeProgress(
  progressPercent: number,
  tStart: number = EDGE_SUBMIT_BADGE_TRAVEL_START,
  tEnd: number = EDGE_SUBMIT_BADGE_TRAVEL_END,
): number {
  return Math.min(tEnd, Math.max(tStart, progressPercent));
}

/** Crawl dashoffset for pathLength=100 so highlight tracks capsule at `t`. */
export function crawlDashOffsetForProgress(progressPercent: number): number {
  return -progressPercent;
}

/**
 * Tip of the thick crawl segment (toward receive end): capsule at `t` covers
 * [t, t+CRAWL_LEN] on pathLength=100. Arrow tip is placed at this progress then
 * led forward along the tangent so the front reads as a point (butt dash end).
 */
export function crawlTipProgress(
  progressPercent: number,
  crawlLen: number = EDGE_SUBMIT_BADGE_CRAWL_LEN,
): number {
  return Math.min(100, Math.max(0, progressPercent + crawlLen));
}

/**
 * Path tangent angle in degrees at path fraction t01 (0-1), increasing-t direction.
 */
export function pathTangentAngleDeg(
  sample: PathPointSampler,
  t01: number,
  epsilon = 0.002,
): number {
  const t0 = Math.min(1, Math.max(0, t01));
  const a = sample(Math.max(0, t0 - epsilon));
  const b = sample(Math.min(1, t0 + epsilon));
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}
