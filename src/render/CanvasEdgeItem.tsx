/**
 * CanvasEdgeItem — 单条边渲染（INV-LINK-UI-02：renderEdge 闭包含 portYs，禁止 memo 挡重绘）
 */

import type { ReactNode } from 'react';
import type { CanvasEdge, CanvasNode, EdgeRenderProps } from '../types';

export interface CanvasEdgeItemProps<T> {
  edge: CanvasEdge;
  fromRel: { x: number; y: number };
  toRel: { x: number; y: number };
  scale: number;
  useViewportStrokeWidths?: boolean;
  fromNode?: CanvasNode<T>;
  toNode?: CanvasNode<T>;
  layerPromotedStroke: boolean;
  renderEdge: (props: EdgeRenderProps) => ReactNode;
}

export function CanvasEdgeItem<T>({
  edge,
  fromRel,
  toRel,
  scale,
  useViewportStrokeWidths,
  fromNode,
  toNode,
  layerPromotedStroke,
  renderEdge,
}: CanvasEdgeItemProps<T>) {
  return (
    <>
      {renderEdge({
        edge,
        isSelected: false,
        fromPosition: fromRel,
        toPosition: toRel,
        scale,
        useViewportStrokeWidths,
        fromNode,
        toNode,
        layerPromotedStroke,
      })}
    </>
  );
}
