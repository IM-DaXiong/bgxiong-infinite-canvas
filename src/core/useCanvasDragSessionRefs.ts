/**
 * Session Owner — drag/freeze/postCommit refs（§0.8 · K2/K4 壳层持有）
 */

import { useRef } from 'react';
import type { ContentBounds, DragState, PostCommitFreeze } from './types';
import type { DragLogContext } from '../interaction/canvasDragLog';

export type CanvasDragSessionRefs = {
  dragStateRef: React.MutableRefObject<DragState | null>;
  frozenPositionsRef: React.MutableRefObject<Map<string, { x: number; y: number }>>;
  frozenContentBoundsRef: React.MutableRefObject<ContentBounds | null>;
  rafRef: React.MutableRefObject<number | null>;
  pendingDeltaRef: React.MutableRefObject<{ dx: number; dy: number } | null>;
  dragCommitHandledRef: React.MutableRefObject<boolean>;
  postCommitFreezeRef: React.MutableRefObject<PostCommitFreeze | null>;
  nodeDragSessionCleanupRef: React.MutableRefObject<(() => void) | null>;
  dragLogSeqRef: React.MutableRefObject<number>;
  activeDragLogRef: React.MutableRefObject<DragLogContext | null>;
};

export function useCanvasDragSessionRefs(): CanvasDragSessionRefs {
  const dragStateRef = useRef<DragState | null>(null);
  const frozenPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const frozenContentBoundsRef = useRef<ContentBounds | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingDeltaRef = useRef<{ dx: number; dy: number } | null>(null);
  const dragCommitHandledRef = useRef(false);
  const postCommitFreezeRef = useRef<PostCommitFreeze | null>(null);
  const nodeDragSessionCleanupRef = useRef<(() => void) | null>(null);
  const dragLogSeqRef = useRef(0);
  const activeDragLogRef = useRef<DragLogContext | null>(null);

  return {
    dragStateRef,
    frozenPositionsRef,
    frozenContentBoundsRef,
    rafRef,
    pendingDeltaRef,
    dragCommitHandledRef,
    postCommitFreezeRef,
    nodeDragSessionCleanupRef,
    dragLogSeqRef,
    activeDragLogRef,
  };
}
