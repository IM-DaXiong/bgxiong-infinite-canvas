/**
 * Fallback bezier when InfiniteCanvas has no renderEdge (INV-LINK-BEZIER-ADAPT-01).
 * Path formula SSOT = buildPortStubBezierPath (horizontal tangents + adaptive reach).
 */
/** 默认贝塞尔曲线连线渲染 */

import React, { useMemo } from 'react';
import { CanvasEdgeFlowOverlay } from './canvas-connector/CanvasEdgeFlowOverlay';
import { buildPortStubBezierPath } from '../domain/canvas-connector/geometry/edgePortStubBezier';
import { edgeStrokeWorldPx } from '../domain/canvas-connector/geometry/edgeStrokeWidth';
import type { CanvasEdge, WorldPosition } from '../types';

/** Fallback stroke cap at 100% (screen px). Production edges use EDGE_VISIBLE_WIDTH_PX. */
export const DEFAULT_EDGE_STROKE_PX = 2;

interface DefaultEdgeProps {
  edge: CanvasEdge;
  from: WorldPosition;
  to: WorldPosition;
  scale: number;
  showFlow?: boolean;
}

export const DefaultEdge: React.FC<DefaultEdgeProps> = ({ edge, from, to, scale, showFlow = false }) => {
  const path = useMemo(() => {
    return buildPortStubBezierPath(from.x, from.y, to.x, to.y).pathD;
  }, [from, to]);

  return (
    <g>
      <path
        d={path}
        fill="none"
        stroke="var(--border)"
        strokeWidth={edgeStrokeWorldPx(DEFAULT_EDGE_STROKE_PX, scale)}
        strokeLinecap="round"
      />
      <CanvasEdgeFlowOverlay pathD={path} edgeId={edge.id} scale={scale} active={showFlow} />
    </g>
  );
};
