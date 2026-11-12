/**
 * INV-IC-MOUNT-GROW 单测：增长 keep / 收缩 prune / 替换 intersect。
 */
import { describe, expect, it } from "vitest";
import { reconcileCanvasMountedIds } from "./reconcileCanvasMountedIds";

describe("reconcileCanvasMountedIds (INV-IC-MOUNT-GROW)", () => {
  it("grow_keep: 旧 id 全部保留，不把 mounted 清空", () => {
    const prevIdSet = new Set(["a", "b"]);
    const nextIdSet = new Set(["a", "b", "c"]);
    const prevMounted = new Set(["a", "b"]);
    const out = reconcileCanvasMountedIds({ prevIdSet, nextIdSet, prevMounted });
    expect(out.kind).toBe("grow_keep");
    expect(out.mounted).toEqual(new Set(["a", "b"]));
  });

  it("shrink_prune: 仅丢掉已删 id", () => {
    const out = reconcileCanvasMountedIds({
      prevIdSet: new Set(["a", "b", "c"]),
      nextIdSet: new Set(["a", "c"]),
      prevMounted: new Set(["a", "b", "c"]),
    });
    expect(out.kind).toBe("shrink_prune");
    expect(out.mounted).toEqual(new Set(["a", "c"]));
  });

  it("first_fill_seed: prev 空则 seed 全部 next", () => {
    const out = reconcileCanvasMountedIds({
      prevIdSet: new Set(),
      nextIdSet: new Set(["a", "b"]),
      prevMounted: new Set(),
    });
    expect(out.kind).toBe("first_fill_seed");
    expect(out.mounted).toEqual(new Set(["a", "b"]));
  });

  it("intersect_prune: 整表替换不 seed，mounted 变空", () => {
    const out = reconcileCanvasMountedIds({
      prevIdSet: new Set(["a", "b", "c"]),
      nextIdSet: new Set(["d", "e", "f"]),
      prevMounted: new Set(["a", "b", "c"]),
    });
    expect(out.kind).toBe("intersect_prune");
    expect(out.mounted.size).toBe(0);
  });
});
