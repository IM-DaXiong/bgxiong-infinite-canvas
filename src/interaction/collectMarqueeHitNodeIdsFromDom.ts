export type ScreenRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type MarqueeDomHitDiagnostics = {
  hitIds: Set<string>;
  candidates: Array<{
    nodeId: string;
    hit: boolean;
    rect: { left: number; top: number; right: number; bottom: number; w: number; h: number };
  }>;
};

export function screenRectsIntersect(a: ScreenRect, b: ScreenRect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/** 框选命中 SSOT：与 InfiniteCanvas 已挂载瓦片 getBoundingClientRect 对齐，避免 pan/bounds 公式偏差多选 */
export function collectMarqueeHitNodeIdsFromDom(
  root: ParentNode,
  boxScreen: ScreenRect,
): Set<string> {
  return collectMarqueeHitNodeIdsFromDomWithDiagnostics(root, boxScreen).hitIds;
}

export function collectMarqueeHitNodeIdsFromDomWithDiagnostics(
  root: ParentNode,
  boxScreen: ScreenRect,
): MarqueeDomHitDiagnostics {
  const hitIds = new Set<string>();
  const candidates: MarqueeDomHitDiagnostics["candidates"] = [];
  const nodes = root.querySelectorAll("[data-canvas-node][data-node-id]");
  for (const el of nodes) {
    if (!(el instanceof HTMLElement)) continue;
    const nodeId = el.getAttribute("data-node-id")?.trim();
    if (!nodeId) continue;
    const r = (el.querySelector("[data-canvas-group-drag-handle]") ?? el).getBoundingClientRect();
    const nodeScreen = {
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
    };
    const hit = screenRectsIntersect(boxScreen, nodeScreen);
    candidates.push({
      nodeId,
      hit,
      rect: {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        w: r.width,
        h: r.height,
      },
    });
    if (hit) {
      hitIds.add(nodeId);
    }
  }
  return { hitIds, candidates };
}

export type MarqueeDomSnapshot = {
  mountKey: string;
  host: ScreenRect;
  tiles: Array<{ nodeId: string; rect: ScreenRect }>;
};

const MARQUEE_CHROME_INFLATE_PX = 4;

export function captureMarqueeDomSnapshot(root: ParentNode, hostEl?: HTMLElement | null): MarqueeDomSnapshot {
  const hostRect = hostEl?.getBoundingClientRect();
  const host: ScreenRect = hostRect
    ? { left: hostRect.left, top: hostRect.top, right: hostRect.right, bottom: hostRect.bottom }
    : { left: 0, top: 0, right: 0, bottom: 0 };
  const tiles: MarqueeDomSnapshot["tiles"] = [];
  const ids: string[] = [];
  const nodes = root.querySelectorAll("[data-canvas-node][data-node-id]");
  for (const el of nodes) {
    if (!(el instanceof HTMLElement)) continue;
    const nodeId = el.getAttribute("data-node-id")?.trim();
    if (!nodeId) continue;
    const r = (el.querySelector("[data-canvas-group-drag-handle]") ?? el).getBoundingClientRect();
    tiles.push({
      nodeId,
      rect: {
        left: r.left - MARQUEE_CHROME_INFLATE_PX,
        top: r.top - MARQUEE_CHROME_INFLATE_PX,
        right: r.right + MARQUEE_CHROME_INFLATE_PX,
        bottom: r.bottom + MARQUEE_CHROME_INFLATE_PX,
      },
    });
    ids.push(nodeId);
  }
  ids.sort();
  return { mountKey: `${ids.length}:${ids.join(",")}`, host, tiles };
}

export function hitMarqueeFromSnapshot(
  snapshot: MarqueeDomSnapshot,
  boxScreen: ScreenRect,
): MarqueeDomHitDiagnostics {
  const hitIds = new Set<string>();
  const candidates: MarqueeDomHitDiagnostics["candidates"] = [];
  for (const tile of snapshot.tiles) {
    const hit = screenRectsIntersect(boxScreen, tile.rect);
    if (hit) hitIds.add(tile.nodeId);
  }
  return { hitIds, candidates };
}

export function marqueeSnapshotStale(
  snapshot: MarqueeDomSnapshot,
  hostEl: HTMLElement,
  liveMountKey: string,
): boolean {
  const r = hostEl.getBoundingClientRect();
  if (
    Math.abs(r.left - snapshot.host.left) > 0.5 ||
    Math.abs(r.top - snapshot.host.top) > 0.5 ||
    Math.abs(r.right - snapshot.host.right) > 0.5 ||
    Math.abs(r.bottom - snapshot.host.bottom) > 0.5
  ) {
    return true;
  }
  return snapshot.mountKey !== liveMountKey;
}

export function marqueeRectToScreenBox(rect: {
  left: number;
  top: number;
  width: number;
  height: number;
}): ScreenRect {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
  };
}
