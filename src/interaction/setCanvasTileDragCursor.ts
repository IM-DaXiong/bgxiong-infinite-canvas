/**
 * SSOT for canvas image-tile drag cursor (INV-CANVAS-XWIN-COPY-13).
 * Idle tiles use CSS grab; primary-button drag + COPY flight use grabbing.
 *
 * body.style.cursor alone is not enough: InfiniteCanvas sets inline cursor:default,
 * which wins while the pointer is over the canvas. The html class + CSS !important
 * is the visible grabbing contract.
 */

export const IC_CANVAS_TILE_GRABBING_HTML_CLASS = "ic-canvas-tile-grabbing";

let exportFlightGrabbing = false;

export function setCanvasExportFlightGrabbing(on: boolean): void {
  exportFlightGrabbing = on;
  setCanvasTileDragCursor(on);
}

export function isCanvasExportFlightGrabbing(): boolean {
  return exportFlightGrabbing;
}

export function setCanvasTileDragCursor(grabbing: boolean): void {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  if (grabbing) {
    html.classList.add(IC_CANVAS_TILE_GRABBING_HTML_CLASS);
    document.body.style.cursor = "grabbing";
  } else {
    html.classList.remove(IC_CANVAS_TILE_GRABBING_HTML_CLASS);
    document.body.style.cursor = "";
  }
}

/** Mouseup / abort must not steal grabbing while a COPY session is in flight. */
export function clearCanvasTileDragCursorUnlessExportFlight(): void {
  if (exportFlightGrabbing) {
    setCanvasTileDragCursor(true);
    return;
  }
  setCanvasTileDragCursor(false);
}
