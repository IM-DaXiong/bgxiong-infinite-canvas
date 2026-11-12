import { describe, expect, it } from "vitest";
import {
  clampSubmitBadgeProgress,
  crawlDashOffsetForProgress,
  crawlTipProgress,
  cycleElapsedMsForProgress,
  cubicBezierEase,
  nearestPathProgress,
  parseSubmitBadgeKeyTimes,
  pathTangentAngleDeg,
  tAtCycleElapsed,
} from "./submitBadgeMotion";
import {
  EDGE_SUBMIT_BADGE_CRAWL_LEN,
  EDGE_SUBMIT_BADGE_DURATION_SEC,
  EDGE_SUBMIT_BADGE_KEY_TIMES,
  EDGE_SUBMIT_BADGE_TRAVEL_END,
  EDGE_SUBMIT_BADGE_TRAVEL_START,
} from "./visual/tokens";

describe("submitBadgeMotion clock", () => {
  const times = parseSubmitBadgeKeyTimes();

  it("parses six keyTimes", () => {
    expect(times).toHaveLength(6);
    expect(EDGE_SUBMIT_BADGE_KEY_TIMES.split(";")).toHaveLength(6);
  });

  it("dwells about 1s at both ends", () => {
    const startDwellSec =
      (times[1]! - times[0]! + times[5]! - times[4]!) * EDGE_SUBMIT_BADGE_DURATION_SEC;
    const endDwellSec = (times[3]! - times[2]!) * EDGE_SUBMIT_BADGE_DURATION_SEC;
    expect(startDwellSec).toBeGreaterThanOrEqual(0.9);
    expect(startDwellSec).toBeLessThanOrEqual(1.2);
    expect(endDwellSec).toBeGreaterThanOrEqual(0.9);
    expect(endDwellSec).toBeLessThanOrEqual(1.2);
  });

  it("keeps progress in travel range", () => {
    const durationMs = EDGE_SUBMIT_BADGE_DURATION_SEC * 1000;
    for (let ms = 0; ms <= durationMs; ms += 50) {
      const t = tAtCycleElapsed(ms);
      expect(t).toBeGreaterThanOrEqual(EDGE_SUBMIT_BADGE_TRAVEL_START - 0.01);
      expect(t).toBeLessThanOrEqual(EDGE_SUBMIT_BADGE_TRAVEL_END + 0.01);
    }
  });

  it("starts and ends dwell at travel start", () => {
    expect(tAtCycleElapsed(0)).toBeCloseTo(EDGE_SUBMIT_BADGE_TRAVEL_START, 1);
    expect(tAtCycleElapsed(times[1]! * EDGE_SUBMIT_BADGE_DURATION_SEC * 1000)).toBeCloseTo(
      EDGE_SUBMIT_BADGE_TRAVEL_START,
      1,
    );
    const midEnd = ((times[2]! + times[3]!) / 2) * EDGE_SUBMIT_BADGE_DURATION_SEC * 1000;
    expect(tAtCycleElapsed(midEnd)).toBeCloseTo(EDGE_SUBMIT_BADGE_TRAVEL_END, 1);
  });

  it("round-trips progress via cycleElapsedMsForProgress", () => {
    for (const target of [EDGE_SUBMIT_BADGE_TRAVEL_START, 40, 50, EDGE_SUBMIT_BADGE_TRAVEL_END]) {
      const elapsed = cycleElapsedMsForProgress(target);
      const got = tAtCycleElapsed(elapsed);
      expect(got).toBeCloseTo(target, 0);
    }
  });

  it("cubicBezierEase is identity for linear spline", () => {
    expect(cubicBezierEase(0.25, 0, 0, 1, 1)).toBeCloseTo(0.25, 5);
    expect(cubicBezierEase(0.5, 0, 0, 1, 1)).toBeCloseTo(0.5, 5);
  });
});

describe("nearestPathProgress", () => {
  it("projects onto a horizontal line and clamps", () => {
    const sample = (t01: number) => ({ x: t01 * 400, y: 0 });
    // Mid of travel band: 50% of full path = 200
    expect(nearestPathProgress(sample, 200, 5)).toBeCloseTo(50, 0);
    expect(nearestPathProgress(sample, 0, 0)).toBeCloseTo(EDGE_SUBMIT_BADGE_TRAVEL_START, 0);
    expect(nearestPathProgress(sample, 400, 0)).toBeCloseTo(EDGE_SUBMIT_BADGE_TRAVEL_END, 0);
  });

  it("clampSubmitBadgeProgress clamps", () => {
    expect(clampSubmitBadgeProgress(0)).toBe(EDGE_SUBMIT_BADGE_TRAVEL_START);
    expect(clampSubmitBadgeProgress(100)).toBe(EDGE_SUBMIT_BADGE_TRAVEL_END);
    expect(clampSubmitBadgeProgress(50)).toBe(50);
  });

  it("crawlDashOffsetForProgress tracks t", () => {
    expect(crawlDashOffsetForProgress(22)).toBe(-22);
    expect(crawlDashOffsetForProgress(78)).toBe(-78);
  });

  it("crawlTipProgress is t + crawlLen capped at 100", () => {
    expect(crawlTipProgress(22)).toBe(22 + EDGE_SUBMIT_BADGE_CRAWL_LEN);
    expect(crawlTipProgress(22)).toBe(32);
    expect(crawlTipProgress(95)).toBe(100);
  });

  it("pathTangentAngleDeg is 0 on horizontal increasing-x path", () => {
    const sample = (t01: number) => ({ x: t01 * 400, y: 0 });
    expect(pathTangentAngleDeg(sample, 0.5)).toBeCloseTo(0, 5);
  });

  it("pathTangentAngleDeg is 90 on vertical increasing-y path", () => {
    const sample = (t01: number) => ({ x: 0, y: t01 * 400 });
    expect(pathTangentAngleDeg(sample, 0.5)).toBeCloseTo(90, 5);
  });
});
