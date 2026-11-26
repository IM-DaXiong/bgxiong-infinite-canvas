/** Play the locate animation on the shared node highlight. */
export function flashCanvasNode(shell: HTMLElement, scale: number): () => void {
  shell.querySelector(":scope > .canvas-node-locate-flash")?.remove();

  const ring = shell.ownerDocument.createElement("div");
  ring.className = "canvas-node-locate-flash";
  ring.setAttribute("aria-hidden", "true");
  ring.style.setProperty("--canvas-node-highlight-scale", String(scale));
  const clear = () => ring.remove();
  ring.addEventListener("animationend", clear, { once: true });
  ring.addEventListener("animationcancel", clear, { once: true });
  shell.append(ring);
  return clear;
}
