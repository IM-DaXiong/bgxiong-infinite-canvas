export function isComposingEvent(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229;
}

/** INV-SEG-DEL-SEL-06 / INV-TVH-EDIT-HIST-16: same predicate for key skip and marquee blur. */
export function isEditableHtmlElement(el: EventTarget | null | undefined): boolean {
  if (!(el instanceof HTMLElement)) return false;
  // INV-TVH-EDIT-HIST-16: syntax/cite children may not report isContentEditable.
  if (el.closest('[data-rich-plain="1"]')) return true;
  if (el.isContentEditable) return true;
  if (el.tagName === "TEXTAREA") return true;
  if (el.tagName !== "INPUT") return false;
  const input = el as HTMLInputElement;
  const type = (input.type || "text").toLowerCase();
  // range/color: brush [] / +/- must still fire (slider often keeps focus)
  return !["checkbox", "radio", "submit", "button", "range", "color"].includes(type);
}

export function isEditableTarget(event: KeyboardEvent): boolean {
  return isEditableHtmlElement(event.target);
}
