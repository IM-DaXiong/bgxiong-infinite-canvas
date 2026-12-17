import { type RefObject, createContext, useCallback, useContext, useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import type { PortVisualStore } from "../../domain/canvas-connector/portVisualStore";
import { INPUT_PORT_CLUSTER_DURATION_MS, INPUT_PORT_CLUSTER_MIN_COUNT } from "../../domain/canvas-connector/visual/tokens";

// Standalone connector pairs share their visualStore. The viewport also scopes
// renderers that don't use link gestures, even if two canvases reuse node IDs.
export const InputClusterScope = createContext<object | null>(null);
type Motion = { expansion?: number; listeners: Set<() => void> };
const scopes = new WeakMap<object, Map<string, Motion>>();

function motionFor(scope: object, nodeId: string) {
  let nodes = scopes.get(scope);
  if (!nodes) {
    nodes = new Map();
    scopes.set(scope, nodes);
  }
  let motion = nodes.get(nodeId);
  if (!motion) {
    motion = { listeners: new Set() };
    nodes.set(nodeId, motion);
  }
  return motion;
}

function readExpansion(scope: object | null, nodeId: string, count: number) {
  const current = scope && scopes.get(scope)?.get(nodeId)?.expansion;
  return current ?? (count >= INPUT_PORT_CLUSTER_MIN_COUNT ? 0 : 1);
}

/** Read at marquee hit-test time so the screen-space curve follows the rendered edge. */
export function getInputPortExpansion(store: PortVisualStore | null, nodeId: string, count: number) {
  return readExpansion(store, nodeId, count);
}

/** Only the input group drives the clock. Incoming edges subscribe to this target alone. */
export function useInputPortExpansion(
  store: PortVisualStore | undefined,
  nodeId: string,
  count: number,
  mode?: "single" | "collapsed" | "expanded",
  clusterRef?: RefObject<HTMLDivElement | null>,
) {
  const viewport = useContext(InputClusterScope);
  const scope = useMemo(() => store ?? viewport ?? {}, [store, viewport]);
  const subscribe = useCallback((listener: () => void) => {
    const motion = motionFor(scope, nodeId);
    motion.listeners.add(listener);
    return () => {
      motion.listeners.delete(listener);
      if (!motion.listeners.size && motion.expansion === undefined) scopes.get(scope)?.delete(nodeId);
    };
  }, [scope, nodeId]);
  const read = () => readExpansion(scope, nodeId, count);
  const expansion = useSyncExternalStore(subscribe, read, read);

  const drivesMotion = mode !== undefined;
  useLayoutEffect(() => {
    if (!drivesMotion) return;
    const motion = motionFor(scope, nodeId);
    return () => {
      motion.expansion = undefined;
      motion.listeners.forEach((notify) => notify());
      if (!motion.listeners.size) scopes.get(scope)?.delete(nodeId);
    };
  }, [scope, nodeId, drivesMotion]);

  useLayoutEffect(() => {
    if (!mode) return;
    const motion = motionFor(scope, nodeId);
    const target = mode === "collapsed" ? 0 : 1;
    const start = motion.expansion ?? target;
    const publish = (value: number) => {
      if (motion.expansion === value) return;
      motion.expansion = value;
      motion.listeners.forEach((notify) => notify());
    };
    if (mode === "single" || start === target || typeof requestAnimationFrame === "undefined") {
      publish(target);
      return;
    }

    // CSS owns timing and reversal. Sample once per target so buttons, SVG paths
    // and marquee geometry all use the same frame, with no second transition.
    const element = clusterRef?.current;
    const style = element && typeof globalThis.CSS?.registerProperty === "function" ? getComputedStyle(element) : null;
    const cssMotion = style?.getPropertyValue("--ic-input-expansion") ? style : null;
    // Fallback for renderers without the stylesheet or typed CSS properties.
    const duration = INPUT_PORT_CLUSTER_DURATION_MS * Math.sqrt(Math.abs(target - start));
    const began = performance.now();
    let frame: number;
    const tick = (now: number) => {
      if (cssMotion) {
        const value = parseFloat(cssMotion.getPropertyValue("--ic-input-expansion"));
        if (Number.isFinite(value) && Math.abs(value - target) > 0.00001 && now - began < INPUT_PORT_CLUSTER_DURATION_MS + 100) {
          publish(value);
          frame = requestAnimationFrame(tick);
        } else {
          publish(target);
        }
        return;
      }
      const t = Math.max(0, Math.min(1, (now - began) / duration));
      const eased = t * t * (3 - 2 * t);
      publish(t === 1 ? target : start + (target - start) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [scope, nodeId, mode, clusterRef]);

  return expansion;
}
