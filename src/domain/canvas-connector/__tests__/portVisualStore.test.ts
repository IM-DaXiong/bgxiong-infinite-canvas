import { describe, expect, it, vi } from "vitest";
import { createPortVisualStore } from "../portVisualStore";

describe("createPortVisualStore", () => {
  it("notifies only old/new source and hover nodes", () => {
    const store = createPortVisualStore();
    const hits: string[] = [];
    const sub = (id: string) =>
      store.subscribeNode(id, () => {
        hits.push(id);
      });
    const uA = sub("a");
    const uB = sub("b");
    const uC = sub("c");
    store.setConnectFrom("a");
    expect(hits).toEqual(["a"]);
    hits.length = 0;
    store.setConnectFrom("b");
    expect(hits.sort()).toEqual(["a", "b"]);
    hits.length = 0;
    store.setHover({ nodeId: "c", portIndex: 0 });
    expect(hits).toEqual(["c"]);
    hits.length = 0;
    store.setHover({ nodeId: "c", portIndex: 1 });
    expect(hits).toEqual(["c"]);
    hits.length = 0;
    store.setHover({ nodeId: "a", portIndex: 0 });
    expect(hits.sort()).toEqual(["a", "c"]);
    hits.length = 0;
    store.setHoverNode?.("b");
    expect(hits).toEqual(["b"]);
    hits.length = 0;
    store.setHoverNode?.("b");
    expect(hits).toEqual([]);
    store.setHoverNode?.("c");
    expect(hits.sort()).toEqual(["b", "c"]);
    hits.length = 0;
    store.setHoverNode?.(null);
    expect(hits).toEqual(["c"]);
    hits.length = 0;
    store.setDetachedToNodeId?.("a");
    expect(hits).toEqual(["a"]);
    hits.length = 0;
    store.setDetachedToNodeId?.(null);
    expect(hits).toEqual(["a"]);
    uA();
    uB();
    uC();
  });
});

it("restarts duplicate feedback and restores visual state without selection mutation", () => {
  vi.useFakeTimers();
  const store = createPortVisualStore();
  store.setConnectFrom("other");
  store.flashEdges([{ id: "ab", fromNodeId: "a" }]);
  vi.advanceTimersByTime(500);
  store.flashEdges([{ id: "ab", fromNodeId: "a" }]);
  vi.advanceTimersByTime(500);
  expect(store.getSnapshot().duplicateEdgeIds).toEqual(["ab"]);
  vi.advanceTimersByTime(150);
  expect(store.getSnapshot().duplicateEdgeIds).toEqual([]);
  expect(store.getSnapshot().connectFromNodeId).toBe("other");
  store.flashEdges([{ id: "ab", fromNodeId: "a" }]);
  store.dispose();
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});
