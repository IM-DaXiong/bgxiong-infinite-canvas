/**
 * Grid/dot pattern background that scales with canvas zoom level.
 */

import React, { useMemo } from 'react';

interface CanvasGridBackgroundProps {
  panX: number;
  panY: number;
  scale: number;
  gridSize?: number;
  dotPattern?: boolean;
}

export const CanvasGridBackground: React.FC<CanvasGridBackgroundProps> = ({
  panX,
  panY,
  scale,
  gridSize = 24,
  dotPattern = true,
}) => {
  const style = useMemo((): React.CSSProperties => {
    if (dotPattern) {
      return {
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 0,
        background: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.11) 1px, transparent 0)`,
        // 修复 #10: 点阵也要随 scale 变化，保持缩放时视觉间距一致
        backgroundSize: `${gridSize * scale}px ${gridSize * scale}px`,
        backgroundPosition: `${panX}px ${panY}px`,
      };
    }
    return {
      position: 'absolute',
      inset: 0,
      pointerEvents: 'none',
      zIndex: 0,
      backgroundImage: `
        linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)
      `,
      backgroundSize: `${gridSize * scale}px ${gridSize * scale}px`,
      backgroundPosition: `${panX}px ${panY}px`,
    };
  }, [panX, panY, scale, gridSize, dotPattern]);

  return <div style={style} />;
};
