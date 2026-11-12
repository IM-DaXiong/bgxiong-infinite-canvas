/**
 * InfiniteCanvas world-layer viewport scale (INV-CANVAS-BUSY-SCREEN-04).
 * Default 1 so workbench overlays (no Provider) stay uncompensated.
 */
import { createContext, useContext, type ReactNode } from "react";

export const CanvasViewportScaleContext = createContext(1);

export function CanvasViewportScaleProvider({
  scale,
  children,
}: {
  scale: number;
  children: ReactNode;
}) {
  const value = Number.isFinite(scale) && scale > 0 ? scale : 1;
  return (
    <CanvasViewportScaleContext.Provider value={value}>
      {children}
    </CanvasViewportScaleContext.Provider>
  );
}

export function useCanvasViewportScale(): number {
  return useContext(CanvasViewportScaleContext);
}
