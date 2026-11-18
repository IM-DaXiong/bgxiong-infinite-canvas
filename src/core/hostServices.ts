export interface HostPinchOwner {
  zoomAtViewportCenter: (ratio: number) => void;
  isDisabled: () => boolean;
}

export interface CanvasHostServices {
  claimHostPinchOwner?: (owner: HostPinchOwner) => void;
  releaseHostPinchOwner?: (owner: HostPinchOwner) => void;
  markCtrlWheelZoomThisFrame?: () => void;
  markWheelPanSessionLock?: (untilMs: number) => void;
  clearWheelPanSessionLock?: () => void;
  /** Pixel wheel events can report horizontal finger motion instead of scroll motion. */
  reportsHorizontalWheelGestureDelta?: boolean;
  registerCanvasZoomTo100Handler?: (id: string, zoom: () => void) => () => void;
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

export function reportsHorizontalWheelGestureDelta(): boolean {
  return services.reportsHorizontalWheelGestureDelta ?? false;
}

export function registerCanvasZoomTo100Handler(id: string, zoom: () => void): (() => void) | undefined {
  return services.registerCanvasZoomTo100Handler?.(id, zoom);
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
