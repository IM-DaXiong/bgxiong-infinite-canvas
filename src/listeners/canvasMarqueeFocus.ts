/**
 * Marquee gesture focus SSOT (INV-SEG-DEL-SEL-04 / SEL-08).
 */
import { log } from "../core/diagnostics";
import { isEditableHtmlElement } from "../interaction/editableTarget";

/** Steal keyboard focus from prompt/TVH while the canvas owns the gesture. */
export function blurActiveEditableForMarquee(): void {
  const ae = document.activeElement;
  if (!isEditableHtmlElement(ae) || !(ae instanceof HTMLElement)) return;
  ae.blur();
  log("IC_MARQUEE_DOM_HIT", "blur_active_editable", { tag: ae.tagName });
}

/** After marquee commit, park focus on the IC root so Delete is not an editor key. */
export function parkMarqueeFocusOnCanvasRoot(canvasRootEl: HTMLElement): void {
  blurActiveEditableForMarquee();
  canvasRootEl.focus({ preventScroll: true });
  log("IC_MARQUEE_DOM_HIT", "focus_canvas_root", { tag: canvasRootEl.tagName });
}
