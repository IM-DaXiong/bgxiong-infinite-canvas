import { clearCanvasTileDragCursorUnlessExportFlight } from '../interaction/setCanvasTileDragCursor';
import type { CanvasRootListenerRuntime } from './canvasRootListenerTypes';

/** Media controls keep short clicks. Their body shares the image node drag session. */
export function bindMediaNodeHold(root: HTMLElement, runtime: () => CanvasRootListenerRuntime) {
  let suppressClick = false;
  function down(e: PointerEvent) {
    suppressClick = false;
    if (e.pointerType !== 'mouse' || (e.button !== 0 && e.button !== 2) || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (!(target instanceof Element) || target.closest('[data-ic-canvas-root]') !== root) return;
    const tile = target.closest<HTMLElement>('[data-canvas-media-tile]');
    const nodeId = tile?.dataset.nodeId;
    if (!tile || !nodeId || target.closest('button,input,select,[role=slider],[data-canvas-menu],[data-canvas-port],[data-canvas-resize-handle]')) return;
    // Unadorned left presses already use the ordinary node mousedown path.
    if (!target.closest('[data-canvas-hold-surface]') && (e.button === 0 || target.closest('[data-canvas-ui]'))) return;
    const rt = runtime();
    if (rt.disabled || !rt.interactionPolicyRef.current.allowNodeDrag || rt.isResizeBlockingDrag() ||
        rt.panStateRef.current || rt.marqueeStateRef.current || rt.dragStateRef.current) return;
    rt.handleNodeMouseDown?.(e, tile, nodeId);
  }

  function up() {
    const drag = runtime().dragStateRef.current;
    suppressClick = Boolean(drag?.mediaBodyPress && drag.hasMoved);
  }

  function cancel() {
    if (!runtime().dragStateRef.current?.mediaBodyPress) return;
    runtime().abortNodeDragForResizeRef.current('media_press_cancel');
    clearCanvasTileDragCursorUnlessExportFlight();
    document.body.style.userSelect = '';
  }

  function click(e: MouseEvent) {
    if (!suppressClick || e.detail === 0) return;
    suppressClick = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function preventNativeDrag(e: DragEvent) {
    if (runtime().dragStateRef.current?.mediaBodyPress) e.preventDefault();
  }

  root.addEventListener('pointerdown', down, true);
  root.addEventListener('click', click, true);
  root.addEventListener('dragstart', preventNativeDrag, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', cancel, true);
  window.addEventListener('blur', cancel);
  return () => {
    cancel();
    root.removeEventListener('pointerdown', down, true);
    root.removeEventListener('click', click, true);
    root.removeEventListener('dragstart', preventNativeDrag, true);
    window.removeEventListener('pointerup', up, true);
    window.removeEventListener('pointercancel', cancel, true);
    window.removeEventListener('blur', cancel);
  };
}
