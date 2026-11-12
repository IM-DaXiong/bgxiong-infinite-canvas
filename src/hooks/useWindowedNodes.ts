/**
 * Virtualized node query: geometry index + live node map (INV-IC-PERF-1000-01/02).
 */

import { useMemo, useRef } from 'react';
import type { CanvasNode, CanvasViewport } from '../types';
import { computeWorldViewportRect } from '../core/worldViewportRect';
import {
  buildCanvasSpatialIndex,
  geomsFromNodes,
  geometryRecordsEqual,
  type CanvasSpatialGeom,
  type CanvasSpatialIndex,
} from '../core/canvasSpatialIndex';
import { canvasPerfBump } from '../core/canvasPerfProbe';

interface WindowedResult<T> {
  visibleNodes: CanvasNode<T>[];
  visibleIds: Set<string>;
  strictVisibleNodes: CanvasNode<T>[];
  strictVisibleIds: Set<string>;
  totalCount: number;
  spatialIndex: CanvasSpatialIndex;
  liveNodeById: Map<string, CanvasNode<T>>;
}

interface WindowedOptions {
  baseBuffer?: number;
  dynamicBuffer?: boolean;
  worldLayerOriginX?: number;
  worldLayerOriginY?: number;
}

function materializeQuery<T>(
  ids: readonly string[],
  liveNodeById: Map<string, CanvasNode<T>>,
  prevNodes: CanvasNode<T>[] | null,
  prevIds: Set<string> | null,
): { nodes: CanvasNode<T>[]; ids: Set<string> } {
  if (prevIds && prevNodes && prevIds.size === ids.length) {
    let same = true;
    for (let i = 0; i < ids.length; i++) {
      if (!prevIds.has(ids[i])) {
        same = false;
        break;
      }
    }
    if (same) {
      let refsSame = true;
      for (const n of prevNodes) {
        if (liveNodeById.get(n.id) !== n) {
          refsSame = false;
          break;
        }
      }
      if (refsSame) return { nodes: prevNodes, ids: prevIds };
    }
  }
  const nodes: CanvasNode<T>[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    const node = liveNodeById.get(id);
    if (!node) continue;
    seen.add(id);
    nodes.push(node);
  }
  return { nodes, ids: seen };
}

export function useWindowedNodes<T>(
  allNodes: CanvasNode<T>[],
  viewport: CanvasViewport,
  hostSize: { width: number; height: number },
  bufferScreenPx: number = 200,
  opts?: WindowedOptions,
): WindowedResult<T> {
  const { panX, panY, scale } = viewport;
  const { width, height } = hostSize;
  const baseBuffer = opts?.baseBuffer ?? bufferScreenPx;
  const enableDynamic = opts?.dynamicBuffer !== false;
  const ox = opts?.worldLayerOriginX ?? 0;
  const oy = opts?.worldLayerOriginY ?? 0;

  const prevPanRef = useRef({ x: panX, y: panY });
  const velocityRef = useRef(0);
  const geomRef = useRef<CanvasSpatialGeom[] | null>(null);
  const indexRef = useRef<CanvasSpatialIndex | null>(null);
  const generationRef = useRef(0);
  const prevBufferedRef = useRef<{ nodes: CanvasNode<T>[]; ids: Set<string> } | null>(null);
  const prevStrictRef = useRef<{ nodes: CanvasNode<T>[]; ids: Set<string> } | null>(null);

  const liveNodeById = useMemo(() => {
    const m = new Map<string, CanvasNode<T>>();
    for (const n of allNodes) m.set(n.id, n);
    canvasPerfBump('liveMapRebuild');
    return m;
  }, [allNodes]);

  const spatialIndex = useMemo(() => {
    const geoms = geomsFromNodes(allNodes);
    if (indexRef.current && geometryRecordsEqual(geomRef.current, geoms)) {
      return indexRef.current;
    }
    generationRef.current += 1;
    const idx = buildCanvasSpatialIndex(geoms, generationRef.current);
    geomRef.current = geoms;
    indexRef.current = idx;
    canvasPerfBump('geometryRebuild');
    return idx;
  }, [allNodes]);

  return useMemo(() => {
    const dpdx = panX - prevPanRef.current.x;
    const dpdy = panY - prevPanRef.current.y;
    const speed = Math.sqrt(dpdx * dpdx + dpdy * dpdy);
    prevPanRef.current = { x: panX, y: panY };
    velocityRef.current = velocityRef.current * 0.6 + speed * 0.4;

    const dynamicBuf = enableDynamic
      ? Math.min(baseBuffer * 3, baseBuffer + velocityRef.current * 0.5)
      : baseBuffer;

    const bufferedBox = computeWorldViewportRect({
      viewport: { panX, panY, scale },
      hostWidth: width,
      hostHeight: height,
      worldLayerOriginX: ox,
      worldLayerOriginY: oy,
      bufferScreenPx: dynamicBuf,
    });
    const strictBox = computeWorldViewportRect({
      viewport: { panX, panY, scale },
      hostWidth: width,
      hostHeight: height,
      worldLayerOriginX: ox,
      worldLayerOriginY: oy,
      bufferScreenPx: 0,
    });

    const containsAll = spatialIndex.containsAll(bufferedBox);
    if (containsAll) canvasPerfBump('containsAllHits');
    else canvasPerfBump('queryWalk');

    const bufferedIds = spatialIndex.queryIds(bufferedBox);
    const strictIds = containsAll ? spatialIndex.allIds : spatialIndex.queryIds(strictBox);

    const buffered = materializeQuery(
      bufferedIds,
      liveNodeById,
      prevBufferedRef.current?.nodes ?? null,
      prevBufferedRef.current?.ids ?? null,
    );
    const strict = materializeQuery(
      strictIds,
      liveNodeById,
      prevStrictRef.current?.nodes ?? null,
      prevStrictRef.current?.ids ?? null,
    );
    prevBufferedRef.current = buffered;
    prevStrictRef.current = strict;

    return {
      visibleNodes: buffered.nodes,
      visibleIds: buffered.ids,
      strictVisibleNodes: strict.nodes,
      strictVisibleIds: strict.ids,
      totalCount: allNodes.length,
      spatialIndex,
      liveNodeById,
    };
  }, [
    allNodes.length,
    liveNodeById,
    spatialIndex,
    panX,
    panY,
    scale,
    width,
    height,
    baseBuffer,
    enableDynamic,
    ox,
    oy,
  ]);
}
