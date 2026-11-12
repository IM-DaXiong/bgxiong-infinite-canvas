/** Derive the promoted edge layer from host edge and node selections. */
import { useMemo } from 'react';
import type { CanvasEdge } from '../types';
import { mergePromotedEdgeIds } from './mergePromotedEdgeIds';

export function useCanvasPromotedEdgeIds(
  edges: CanvasEdge[],
  selectedNodeIds: ReadonlySet<string>,
  promotedEdgeIds: ReadonlySet<string> | undefined,
): ReadonlySet<string> {
  return useMemo(
    () => mergePromotedEdgeIds(edges, selectedNodeIds, promotedEdgeIds),
    [edges, selectedNodeIds, promotedEdgeIds],
  );
}
