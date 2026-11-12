/**
 * Geometry-only spatial index (INV-IC-PERF-1000-01/02).
 * Stores id+bbox only. Live node data stays in a separate map.
 */

import { createQuadtree, type BBox } from '../utils/quadtree';

export type CanvasSpatialBounds = BBox;

export type CanvasSpatialGeom = {
  id: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export type CanvasSpatialIndex = {
  generation: number;
  /** Tight union of inserted node boxes (no quadtree padding). */
  tightBounds: CanvasSpatialBounds;
  allIds: readonly string[];
  queryIds: (searchBox: BBox) => string[];
  containsAll: (searchBox: BBox) => boolean;
};

const EMPTY_BOUNDS: CanvasSpatialBounds = { minX: 0, minY: 0, maxX: 400, maxY: 300 };

export function geometryRecordsEqual(
  prev: readonly CanvasSpatialGeom[] | null,
  next: readonly CanvasSpatialGeom[],
): boolean {
  if (!prev || prev.length !== next.length) return false;
  for (let i = 0; i < next.length; i++) {
    const a = prev[i];
    const b = next[i];
    if (
      a.id !== b.id ||
      a.minX !== b.minX ||
      a.minY !== b.minY ||
      a.maxX !== b.maxX ||
      a.maxY !== b.maxY
    ) {
      return false;
    }
  }
  return true;
}

export function geomsFromNodes(
  nodes: ReadonlyArray<{ id: string; x: number; y: number; width: number; height: number }>,
): CanvasSpatialGeom[] {
  const out: CanvasSpatialGeom[] = new Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    out[i] = {
      id: n.id,
      minX: n.x,
      minY: n.y,
      maxX: n.x + n.width,
      maxY: n.y + n.height,
    };
  }
  return out;
}

export function buildCanvasSpatialIndex(
  geoms: readonly CanvasSpatialGeom[],
  generation: number,
): CanvasSpatialIndex {
  const allIds: string[] = geoms.map((g) => g.id);
  if (geoms.length === 0) {
    return {
      generation,
      tightBounds: EMPTY_BOUNDS,
      allIds,
      queryIds: () => [],
      containsAll: () => true,
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const g of geoms) {
    minX = Math.min(minX, g.minX);
    minY = Math.min(minY, g.minY);
    maxX = Math.max(maxX, g.maxX);
    maxY = Math.max(maxY, g.maxY);
  }
  const tightBounds: CanvasSpatialBounds = { minX, minY, maxX, maxY };
  const padding = Math.max(500, (maxX - minX) * 0.1);
  const qt = createQuadtree<string>({
    minX: minX - padding,
    minY: minY - padding,
    maxX: maxX + padding,
    maxY: maxY + padding,
  });
  for (const g of geoms) {
    qt.insert(g.id, g, g.id);
  }

  const containsAll = (searchBox: BBox): boolean =>
    searchBox.minX <= tightBounds.minX &&
    searchBox.minY <= tightBounds.minY &&
    searchBox.maxX >= tightBounds.maxX &&
    searchBox.maxY >= tightBounds.maxY;

  const queryIds = (searchBox: BBox): string[] => {
    if (containsAll(searchBox)) return allIds;
    const raw = qt.query(searchBox);
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const r of raw) {
      if (!seen.has(r.id)) {
        seen.add(r.id);
        ids.push(r.id);
      }
    }
    return ids;
  };

  return { generation, tightBounds, allIds, queryIds, containsAll };
}
