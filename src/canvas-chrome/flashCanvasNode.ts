/** Locate and pointer hover use the same highlight ring. */
export function flashCanvasNode(
  shell: HTMLElement,
  scale: number,
  source: "locate" | "hover" = "locate",
): () => void {
  const activeRing = shell.querySelector(":scope > .canvas-node-locate-flash");
  if (source === "hover" && activeRing) return () => {};
  activeRing?.remove();

  const ring = shell.ownerDocument.createElement("div");
  ring.className = "canvas-node-locate-flash";
  ring.setAttribute("aria-hidden", "true");
  ring.style.setProperty("--canvas-locate-stroke", `${2 / scale}px`);
  ring.style.setProperty("--canvas-locate-pulses", source === "hover" ? "1" : "3");
  const clear = () => ring.remove();
  ring.addEventListener("animationend", clear, { once: true });
  ring.addEventListener("animationcancel", clear, { once: true });
  shell.append(ring);
  return clear;
}
