export interface HostPinchOwner {
  zoomAtViewportCenter: (ratio: number) => void;
  isDisabled: () => boolean;
}

export interface TrackpadPanDirection {
  reverseX: boolean;
  reverseY: boolean;
}

export interface CanvasHostServices {
  claimHostPinchOwner?: (owner: HostPinchOwner) => void;
  releaseHostPinchOwner?: (owner: HostPinchOwner) => void;
  markCtrlWheelZoomThisFrame?: () => void;
  markWheelPanSessionLock?: (untilMs: number) => void;
  clearWheelPanSessionLock?: () => void;
  getTrackpadPanDirection?: () => TrackpadPanDirection;
  registerCanvasZoomTo100Handler?: (id: string, zoom: () => void) => () => void;
  registerCanvasFitAllNodesHandler?: (id: string, fit: () => void) => () => void;
  registerCanvasZoomInHandler?: (id: string, zoom: () => void) => () => void;
  registerCanvasZoomOutHandler?: (id: string, zoom: () => void) => () => void;
  isCanvasTileDeleteWindow?: () => boolean;
}

let services: CanvasHostServices = {};

/** Connects optional desktop services for this package instance in the current WebView. */
export function setCanvasHostServices(next: CanvasHostServices): void {
  services = next;
}

export function claimHostPinchOwner(owner: HostPinchOwner): void {
  services.claimHostPinchOwner?.(owner);
}

export function releaseHostPinchOwner(owner: HostPinchOwner): void {
  services.releaseHostPinchOwner?.(owner);
}

export function markCtrlWheelZoomThisFrame(): void {
  services.markCtrlWheelZoomThisFrame?.();
}

export function markWheelPanSessionLock(untilMs: number): void {
  services.markWheelPanSessionLock?.(untilMs);
}

export function clearWheelPanSessionLock(): void {
  services.clearWheelPanSessionLock?.();
}

export function getTrackpadPanDirection(): TrackpadPanDirection | undefined {
  return services.getTrackpadPanDirection?.();
}

export function registerCanvasZoomTo100Handler(id: string, zoom: () => void): (() => void) | undefined {
  return services.registerCanvasZoomTo100Handler?.(id, zoom);
}

export function registerCanvasFitAllNodesHandler(id: string, fit: () => void): (() => void) | undefined {
  return services.registerCanvasFitAllNodesHandler?.(id, fit);
}

export function registerCanvasZoomInHandler(id: string, zoom: () => void): (() => void) | undefined {
  return services.registerCanvasZoomInHandler?.(id, zoom);
}

export function registerCanvasZoomOutHandler(id: string, zoom: () => void): (() => void) | undefined {
  return services.registerCanvasZoomOutHandler?.(id, zoom);
}

export function isCanvasTileDeleteWindow(): boolean {
  return services.isCanvasTileDeleteWindow?.() ?? false;
}
