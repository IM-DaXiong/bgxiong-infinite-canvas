/**
 * Per-node port visual store (INV-IC-PERF-1000-04).
 * Pointermove only notifies previous/next source and hover nodes.
 */

export type PortHoverPort = { nodeId: string; portIndex: number };

export type PortVisualSnapshot = {
  connectFromNodeId: string | null;
  hoverPort: PortHoverPort | null;
  /** Active link-drag hovering a connectable target node (body or port, incl. atCapacity). */
  hoverNodeId?: string | null;
  /** Detach-reconnect: suppress fromActive highlight; edges subscribe via fromNodeId. */
  detachedEdgeId: string | null;
  /** Detach-reconnect source target node — keep its input port cluster expanded while reordering. */
  detachedToNodeId?: string | null;
  duplicateEdgeIds?: readonly string[];
};

export type PortVisualStore = {
  getSnapshot: () => PortVisualSnapshot;
  subscribeNode: (nodeId: string, onChange: () => void) => () => void;
  setConnectFrom: (nodeId: string | null) => void;
  setHover: (port: PortHoverPort | null) => void;
  setHoverNode?: (nodeId: string | null) => void;
  setDetachedEdgeId: (edgeId: string | null) => void;
  setDetachedToNodeId?: (nodeId: string | null) => void;
  flashEdges: (edges: readonly { id: string; fromNodeId: string }[]) => void;
  dispose: () => void;
};

function sameHover(a: PortHoverPort | null, b: PortHoverPort | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.nodeId === b.nodeId && a.portIndex === b.portIndex;
}

export function createPortVisualStore(): PortVisualStore {
  let snapshot: PortVisualSnapshot = {
    connectFromNodeId: null,
    hoverPort: null,
    hoverNodeId: null,
    detachedEdgeId: null,
    detachedToNodeId: null,
  };
  const listeners = new Map<string, Set<() => void>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let flashSources: string[] = [];
  const clearFlash = () => {
    clearTimeout(timer);
    snapshot = { ...snapshot, duplicateEdgeIds: [] };
    for (const id of flashSources) notify(id);
    flashSources = [];
  };

  const notify = (nodeId: string | null | undefined) => {
    if (!nodeId) return;
    const set = listeners.get(nodeId);
    if (!set) return;
    for (const fn of set) fn();
  };

  return {
    dispose: clearFlash,
    flashEdges: (edges) => {
      clearFlash();
      flashSources = [...new Set(edges.map((edge) => edge.fromNodeId))];
      snapshot = { ...snapshot, duplicateEdgeIds: edges.map((edge) => edge.id) };
      for (const id of flashSources) notify(id);
      timer = setTimeout(clearFlash, 650);
    },
    getSnapshot: () => snapshot,
    subscribeNode: (nodeId, onChange) => {
      let set = listeners.get(nodeId);
      if (!set) {
        set = new Set();
        listeners.set(nodeId, set);
      }
      set.add(onChange);
      return () => {
        set!.delete(onChange);
        if (set!.size === 0) listeners.delete(nodeId);
      };
    },
    setConnectFrom: (nodeId) => {
      const prev = snapshot.connectFromNodeId;
      if (prev === nodeId) return;
      snapshot = { ...snapshot, connectFromNodeId: nodeId };
      notify(prev);
      notify(nodeId);
    },
    setHover: (port) => {
      const prev = snapshot.hoverPort;
      if (sameHover(prev, port)) return;
      snapshot = { ...snapshot, hoverPort: port };
      const ids = new Set<string>();
      if (prev?.nodeId) ids.add(prev.nodeId);
      if (port?.nodeId) ids.add(port.nodeId);
      for (const id of ids) notify(id);
    },
    setHoverNode: (nodeId) => {
      const prev = snapshot.hoverNodeId ?? null;
      if (prev === nodeId) return;
      snapshot = { ...snapshot, hoverNodeId: nodeId };
      notify(prev);
      notify(nodeId);
    },
    setDetachedEdgeId: (edgeId) => {
      if (snapshot.detachedEdgeId === edgeId) return;
      snapshot = { ...snapshot, detachedEdgeId: edgeId };
      notify(snapshot.connectFromNodeId);
    },
    setDetachedToNodeId: (nodeId) => {
      const prev = snapshot.detachedToNodeId ?? null;
      if (prev === nodeId) return;
      snapshot = { ...snapshot, detachedToNodeId: nodeId };
      notify(prev);
      notify(nodeId);
    },
  };
}
