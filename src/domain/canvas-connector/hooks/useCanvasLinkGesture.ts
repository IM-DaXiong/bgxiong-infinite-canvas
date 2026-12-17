/**
 * 通用画布连线手势 hook（§4.4 · T5-01）
 *
 * 职责：pointerdown/move/up 路由、拖线阈值、DOM 端口命中、detach 重连。
 * 上游：portDomContract、resolvePortTargetFromPointer、linkDragMachine。
 * 下游：业务画布 adapter（storyboard / segment / clips）。
 *
 * 不职责：边持久化、SOURCE_PROMPTS、toast、undo（由 adapter 处理）。
 *
 * INV-LINK-UI-05：提交命中是入点圆点 DOM，或瓦片 `[data-canvas-node]`。
 * 空口序号来自宿主已发布布局与边表，禁止按世界坐标找最近圆点。
 * INV-LINK-UI-04：DOM 契约唯一（data-canvas-node-id / data-canvas-port-index）。
 * INV-LINK-DROP-NODE-01~07：圆点优先；否则整瓦片落到第一个空口或下一个新序号。
 */

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { createPortVisualStore, type PortVisualStore } from "../portVisualStore";
import type { PortEdgeDto } from "../types";
import { log } from "../../../core/diagnostics";
import { resolvePortTargetFromPointer } from "../interaction/resolvePortTargetFromPointer";
import {
  InputPortReservations,
  occupiedInputPortIndices,
  resolveNodeBodyInputPort,
  type PublishedNodeBodyPorts,
} from "../interaction/resolveNodeBodyInputPort";
import { DETACH_CANCEL_ARM_THRESHOLD_PX } from "../visual/tokens";

const DISCONNECT_DROP_DISTANCE_PX = 32;

/** 拖线状态 */
export type CanvasLinkDragState = {
  fromNodeId: string;
  pointerWorld: { x: number; y: number };
  detachedEdgeId?: string;
  dragStartWorld?: { x: number; y: number };
  detachedToNodeId?: string;
  detachedToPortIndex?: number;
  detachCancelArmed?: boolean;
  /** 输出拖线超过阈值；占口 detach 开始时即为 true */
  dragArmed?: boolean;
};

/** 画布坐标系交互参数 */
export type CanvasLinkGestureInteraction = {
  rootRef: React.RefObject<HTMLElement | null>;
  viewport: { panX: number; panY: number; scale: number };
  screenToWorld: (clientX: number, clientY: number) => { x: number; y: number };
  getWorldTransform: () => { offsetX: number; offsetY: number };
};

export interface CanvasLinkIntent {
  fromNodeId: string;
  toNodeId: string;
  portIndex: number;
  detachedEdgeId?: string;
}

export interface CanvasLinkGestureSession {
  edges: PortEdgeDto[];
  clear: () => void;
  clearDrag: () => void;
  flashEdges: (edges: PortEdgeDto[]) => void;
  reserveInputPort: (nodeId: string, portIndex: number) => void;
}

/** The host owns graph mutations and decides what a resolved pointer intent means. */
export interface CanvasLinkGestureAdapter {
  resolveExistingReference?: (from: string, to: string, detachedId?: string) => PortEdgeDto[];
  onConnect: (intent: CanvasLinkIntent, session: CanvasLinkGestureSession) => void;
  selectOutputEdges?: (edgeIds: readonly string[]) => void;
  selectEdgeById?: (edgeId: string) => void;
  onDisconnect: (edgeId: string, session: CanvasLinkGestureSession) => void;
  onBeginGesture?: () => void;
  isBlocked?: (nodeId: string) => boolean;
  onConnectEndBlank?: (payload: {
    fromNodeId: string;
    clientX: number;
    clientY: number;
    world: { x: number; y: number };
  }) => void;
  resolveBodyPortLayout: (nodeId: string) => PublishedNodeBodyPorts | null;
}

/** hook 选项 */
export type UseCanvasLinkGestureOptions = {
  canvasKind?: string;
  /** 全禁（connect + disconnect） */
  disabled?: boolean;
  /** 仅禁新建连线（输出拖线 / 空口接入）；占口 detach 仍可用 */
  connectDisabled?: boolean;
  /** 仅禁占口拖拽断连 */
  disconnectDisabled?: boolean;
  edges: PortEdgeDto[];
  adapter: CanvasLinkGestureAdapter;
  interaction: CanvasLinkGestureInteraction;
};

/** hook 返回值 */
export type UseCanvasLinkGestureReturn = {
  linkDrag: CanvasLinkDragState | null;
  connectFromNodeId: string | null;
  hoverInputPort: { nodeId: string; portIndex: number } | null;
  portVisualStore: PortVisualStore;
  setLinkDrag: React.Dispatch<React.SetStateAction<CanvasLinkDragState | null>>;
  setConnectFromNodeId: React.Dispatch<React.SetStateAction<string | null>>;
  handleOutputPortPointerDown: (e: React.PointerEvent, nodeId: string) => void;
  handleOutputPortClick: (e: React.MouseEvent, nodeId: string) => void;
  handleOccupiedInputPortPointerDown: (e: React.PointerEvent, occupied: PortEdgeDto) => void;
  handleInputPortClick: (e: React.MouseEvent, nodeId: string, portIndex: number) => void;
};

function canvasNodeIdAtPoint(clientX: number, clientY: number): string | null {
  const el = document.elementFromPoint(clientX, clientY);
  if (!el) return null;
  const nodeEl = el.closest("[data-canvas-node]");
  if (!(nodeEl instanceof HTMLElement)) return null;
  const id = (nodeEl.getAttribute("data-node-id") ?? "").trim();
  return id || null;
}

/**
 * 通用画布连线手势 hook。
 *
 * The host receives a single resolved connect or disconnect intent.
 * 交互层（rootRef / viewport / screenToWorld）通过 interaction 显式注入。
 */
export function useCanvasLinkGesture({
  canvasKind = "canvas",
  disabled = false,
  connectDisabled = false,
  disconnectDisabled = false,
  edges,
  adapter,
  interaction,
}: UseCanvasLinkGestureOptions): UseCanvasLinkGestureReturn {
  const { screenToWorld, viewport } = interaction;

  const [linkDrag, setLinkDrag] = useState<CanvasLinkDragState | null>(null);
  const [connectFromNodeId, setConnectFromNodeId] = useState<string | null>(null);
  const [hoverInputPort, setHoverInputPort] = useState<{ nodeId: string; portIndex: number } | null>(null);
  const duplicateResolverRef = useRef(adapter.resolveExistingReference);
  duplicateResolverRef.current = adapter.resolveExistingReference;
  const portVisualStore = useMemo(() => createPortVisualStore(), []);
  useEffect(() => () => portVisualStore.dispose(), [portVisualStore]);

  const linkDragRef = useRef(linkDrag);
  const connectFromNodeIdRef = useRef<string | null>(null);
  const hoverInputPortRef = useRef<{ nodeId: string; portIndex: number } | null>(null);
  const hoverNodeIdRef = useRef<string | null>(null);
  const occupiedPress = useRef<{
    pointerId: number; x: number; y: number; drag: CanvasLinkDragState;
  } | null>(null);
  const outputPress = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const draggedOutput = useRef<string | null>(null);
  const consumedPortClick = useRef<{ nodeId: string; portIndex: number } | null>(null);
  const beginGestureRef = useRef(adapter.onBeginGesture);
  beginGestureRef.current = adapter.onBeginGesture;
  const selectEdgeRef = useRef(adapter.selectEdgeById);
  selectEdgeRef.current = adapter.selectEdgeById;
  const edgesRef = useRef(edges);
  const viewportRef = useRef(viewport);

  useEffect(() => { linkDragRef.current = linkDrag; }, [linkDrag]);
  useEffect(() => { connectFromNodeIdRef.current = connectFromNodeId; }, [connectFromNodeId]);
  useEffect(() => { hoverInputPortRef.current = hoverInputPort; }, [hoverInputPort]);
  useEffect(() => { portVisualStore.setConnectFrom(connectFromNodeId); }, [connectFromNodeId, portVisualStore]);
  useEffect(() => { portVisualStore.setHover(hoverInputPort); }, [hoverInputPort, portVisualStore]);
  useEffect(() => {
    portVisualStore.setDetachedEdgeId(linkDrag?.detachedEdgeId ?? null);
    portVisualStore.setDetachedToNodeId?.(linkDrag?.detachedToNodeId ?? null);
  }, [linkDrag?.detachedEdgeId, linkDrag?.detachedToNodeId, portVisualStore]);
  /** SP042：提交中的落点占口；新边集到达即清空（后端 CAS 最终裁决） */
  const reservationsRef = useRef(new InputPortReservations());
  useEffect(() => {
    edgesRef.current = edges;
    reservationsRef.current.clear();
  }, [edges]);
  useEffect(() => { viewportRef.current = viewport; }, [viewport]);

  const screenToWorldRef = useRef(screenToWorld);
  screenToWorldRef.current = screenToWorld;
  const connectToInputPortRef = useRef<(from: string, to: string, port: number, detach?: string) => void>(() => {});
  const disconnectRef = useRef<(id: string) => void>(() => {});
  const onConnectEndBlankRef = useRef<CanvasLinkGestureAdapter["onConnectEndBlank"]>(undefined);
  onConnectEndBlankRef.current = adapter.onConnectEndBlank;
  const resolveBodyPortLayoutRef = useRef(adapter.resolveBodyPortLayout);
  resolveBodyPortLayoutRef.current = adapter.resolveBodyPortLayout;
  const canvasKindRef = useRef(canvasKind);
  canvasKindRef.current = canvasKind;

  const session = useCallback((): CanvasLinkGestureSession => ({
    edges: edgesRef.current,
    clear: () => {
      setConnectFromNodeId(null);
      setLinkDrag(null);
    },
    clearDrag: () => setLinkDrag(null),
    flashEdges: (duplicates) => portVisualStore.flashEdges(duplicates),
    reserveInputPort: (nodeId, portIndex) => reservationsRef.current.add(nodeId, portIndex),
  }), [portVisualStore]);

  const disconnect = useCallback((id: string) => adapter.onDisconnect(id, session()), [adapter, session]);

  const isConnectBlocked = useCallback(
    (nodeId: string): boolean => {
      if (disabled || connectDisabled) return true;
      return adapter.isBlocked?.(nodeId) ?? false;
    },
    [disabled, connectDisabled, adapter],
  );

  const isDisconnectBlocked = useCallback(
    (nodeId: string): boolean => {
      if (disabled || disconnectDisabled) return true;
      return adapter.isBlocked?.(nodeId) ?? false;
    },
    [disabled, disconnectDisabled, adapter],
  );

  const isConnectBlockedRef = useRef(isConnectBlocked);
  isConnectBlockedRef.current = isConnectBlocked;
  const isDisconnectBlockedRef = useRef(isDisconnectBlocked);
  isDisconnectBlockedRef.current = isDisconnectBlocked;

  const connectToInputPort = useCallback(
    (fromNodeId: string, toNodeId: string, portIndex: number, detachedEdgeId?: string) => {
      const detached = detachedEdgeId && edgesRef.current.some((edge) => edge.id === detachedEdgeId);
      const isBlocked = detached ? isDisconnectBlocked : isConnectBlocked;
      if (fromNodeId === toNodeId || isBlocked(fromNodeId) || isBlocked(toNodeId)) {
        session().clear();
        return;
      }
      adapter.onConnect({ fromNodeId, toNodeId, portIndex, detachedEdgeId }, session());
    },
    [isConnectBlocked, isDisconnectBlocked, adapter, session],
  );
  connectToInputPortRef.current = connectToInputPort;
  disconnectRef.current = disconnect;

  // ── 端口交互 handlers ──

  const handleOutputPortPointerDown = useCallback(
    (e: React.PointerEvent, nodeId: string) => {
      if (e.button !== 0 || occupiedPress.current || outputPress.current || isConnectBlocked(nodeId)) return;
      outputPress.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
      draggedOutput.current = null;
      consumedPortClick.current = null;
      e.preventDefault();
      e.stopPropagation();
      adapter.onBeginGesture?.();
      setConnectFromNodeId(nodeId);
      const w = screenToWorld(e.clientX, e.clientY);
      setLinkDrag({
        fromNodeId: nodeId,
        pointerWorld: w,
        dragStartWorld: w,
        dragArmed: false,
      });
      log(`[CANVAS_LINK]`, "gesture_start", {
        canvasKind,
        fromNodeId: nodeId,
        clientX: e.clientX,
        clientY: e.clientY,
      });
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    },
    [isConnectBlocked, adapter, screenToWorld, canvasKind],
  );

  const handleOutputPortClick = useCallback(
    (e: React.MouseEvent, nodeId: string) => {
      if (e.detail > 0 && draggedOutput.current === nodeId) {
        draggedOutput.current = null;
        return;
      }
      if (isConnectBlocked(nodeId)) return;
      const outgoing = edgesRef.current.filter(edge => edge.fromNodeId === nodeId);
      if (outgoing.length && adapter.selectOutputEdges) {
        setConnectFromNodeId(null);
        adapter.selectOutputEdges(outgoing.map(edge => edge.id));
        return;
      }
      if (outgoing.length === 1 && adapter.selectEdgeById) {
        setConnectFromNodeId(null);
        adapter.selectEdgeById(outgoing[0]!.id);
        return;
      }
      setConnectFromNodeId((prev) => (prev === nodeId ? null : nodeId));
    },
    [isConnectBlocked, adapter],
  );

  const handleOccupiedInputPortPointerDown = useCallback(
    (e: React.PointerEvent, occupied: PortEdgeDto) => {
      if (e.button !== 0 || occupiedPress.current || outputPress.current) return;
      if (isDisconnectBlocked(occupied.fromNodeId) || isDisconnectBlocked(occupied.toNodeId)) return;
      e.preventDefault();
      e.stopPropagation();
      const w = screenToWorld(e.clientX, e.clientY);
      consumedPortClick.current = { nodeId: occupied.toNodeId, portIndex: occupied.toPortIndex };
      const drag: CanvasLinkDragState = {
        fromNodeId: occupied.fromNodeId,
        pointerWorld: w,
        detachedEdgeId: occupied.id,
        dragStartWorld: w,
        detachedToNodeId: occupied.toNodeId,
        detachedToPortIndex: occupied.toPortIndex,
        detachCancelArmed: false,
        dragArmed: true,
      };
      occupiedPress.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, drag };
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    },
    [isDisconnectBlocked, screenToWorld],
  );

  const occupiedMap = useRef(new Map<string, PortEdgeDto>());
  useEffect(() => {
    const m = new Map<string, PortEdgeDto>();
    for (const e of edges) m.set(`${e.toNodeId}:${e.toPortIndex}`, e);
    occupiedMap.current = m;
  }, [edges]);

  const handleInputPortClick = useCallback(
    (e: React.MouseEvent, nodeId: string, portIndex: number) => {
      const consumed = consumedPortClick.current;
      consumedPortClick.current = null;
      if (e.detail > 0 && consumed?.nodeId === nodeId && consumed.portIndex === portIndex) return;
      if (isConnectBlocked(nodeId) && !occupiedMap.current.get(`${nodeId}:${portIndex}`)) return;
      const occupied = occupiedMap.current.get(`${nodeId}:${portIndex}`);
      const activeFrom = linkDragRef.current?.fromNodeId ?? connectFromNodeIdRef.current;
      if (!activeFrom) {
        if (occupied) {
          if (isDisconnectBlocked(nodeId)) return;
          adapter.selectEdgeById?.(occupied.id);
        }
        return;
      }
      if (activeFrom === nodeId) {
        setConnectFromNodeId(null);
        setLinkDrag(null);
        return;
      }
      connectToInputPort(
        activeFrom,
        nodeId,
        portIndex,
        linkDragRef.current?.detachedEdgeId,
      );
    },
    [isConnectBlocked, isDisconnectBlocked, connectToInputPort, adapter],
  );

  // ── 全局指针监听 ──

  useEffect(() => {
    const hoverTargetAt = (clientX: number, clientY: number, active: CanvasLinkDragState): {
      port: { nodeId: string; portIndex: number } | null;
      connectableNodeId: string | null;
    } => {
      const isDetach = !!active.detachedEdgeId;
      const blockedFor = (nodeId: string) =>
        isDetach ? isDisconnectBlockedRef.current(nodeId) : isConnectBlockedRef.current(nodeId);

      const port = resolvePortTargetFromPointer(clientX, clientY);
      if (port) {
        const connectableNodeId =
          port.nodeId !== active.fromNodeId && !blockedFor(port.nodeId) ? port.nodeId : null;
        return { port, connectableNodeId };
      }
      const nodeId = canvasNodeIdAtPoint(clientX, clientY);
      if (!nodeId) return { port: null, connectableNodeId: null };
      const published = resolveBodyPortLayoutRef.current(nodeId);
      const connectableNodeId =
        nodeId !== active.fromNodeId && !!published?.acceptsInput && !blockedFor(nodeId)
          ? nodeId
          : null;
      const occupied = [
        ...occupiedInputPortIndices(edgesRef.current, nodeId, active.detachedEdgeId),
        ...reservationsRef.current.of(nodeId),
      ];
      const drop = resolveNodeBodyInputPort(published, occupied);
      if (drop.status !== "port") return { port: null, connectableNodeId };
      return { port: { nodeId, portIndex: drop.portIndex }, connectableNodeId };
    };

    const onMove = (ev: PointerEvent) => {
      if (outputPress.current && outputPress.current.pointerId !== ev.pointerId) return;
      const press = occupiedPress.current;
      if (press) {
        if (press.pointerId !== ev.pointerId) return;
        if (!linkDragRef.current?.detachedEdgeId) {
          if (Math.hypot(ev.clientX - press.x, ev.clientY - press.y) < DETACH_CANCEL_ARM_THRESHOLD_PX) return;
          beginGestureRef.current?.();
          linkDragRef.current = press.drag;
          setLinkDrag(press.drag);
          setConnectFromNodeId(press.drag.fromNodeId);
        }
      }
      const active = linkDragRef.current;
      if (!active) return;
      const w = screenToWorldRef.current(ev.clientX, ev.clientY);

      // Hover the exact port, or the empty port a tile-body drop would use.
      // setState only when that identity changes (INV-LINK-DRAG-RENDER-02).
      try {
        const { port: next, connectableNodeId } = hoverTargetAt(ev.clientX, ev.clientY, active);
        const prev = hoverInputPortRef.current;
        if (!next) {
          if (prev) {
            hoverInputPortRef.current = null;
            setHoverInputPort(null);
          }
        } else if (!prev || prev.nodeId !== next.nodeId || prev.portIndex !== next.portIndex) {
          hoverInputPortRef.current = next;
          setHoverInputPort(next);
        }
        if (hoverNodeIdRef.current !== connectableNodeId) {
          hoverNodeIdRef.current = connectableNodeId;
          portVisualStore.setHoverNode?.(connectableNodeId);
        }
      } catch { /* ignore */ }

      // INV-LINK-DRAG-RENDER-01/02: pointer lives on the session object.
      // setState only when arm/detach-cancel flips, not on every move.
      active.pointerWorld = w;
      const start = active.dragStartWorld ?? w;
      const worldDist = Math.hypot(w.x - start.x, w.y - start.y);
      const pxDist = worldDist * Math.max(viewportRef.current.scale, 0.001);
      const pastArm = pxDist >= DETACH_CANCEL_ARM_THRESHOLD_PX;
      if (!active.detachedEdgeId) {
        if (!active.dragArmed && pastArm) {
          const next = { ...active, pointerWorld: w, dragArmed: true };
          linkDragRef.current = next;
          setLinkDrag(next);
        }
        return;
      }
      const canDisconnect = !!press && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) >= DISCONNECT_DROP_DISTANCE_PX;
      if (Boolean(active.detachCancelArmed) !== canDisconnect) {
        const next = { ...active, pointerWorld: w, detachCancelArmed: canDisconnect };
        linkDragRef.current = next;
        setLinkDrag(next);
      }
    };

    const onUp = (ev: PointerEvent) => {
      const output = outputPress.current;
      if (output && output.pointerId !== ev.pointerId) return;
      outputPress.current = null;
      const press = occupiedPress.current;
      if (press && press.pointerId !== ev.pointerId) return;
      occupiedPress.current = null;
      const active = linkDragRef.current ?? press?.drag;
      if (!active) return;
      linkDragRef.current = null;
      hoverInputPortRef.current = null;
      if (hoverNodeIdRef.current !== null) {
        hoverNodeIdRef.current = null;
        portVisualStore.setHoverNode?.(null);
      }
      setLinkDrag(null);
      setHoverInputPort(null);
      if (active.detachedEdgeId || ev.type === "pointercancel") {
        connectFromNodeIdRef.current = null;
        setConnectFromNodeId(null);
      }
      if (ev.type === "pointercancel") return;
      if (output) {
        const moved = Math.hypot(ev.clientX - output.x, ev.clientY - output.y);
        if (!active.dragArmed && moved < DETACH_CANCEL_ARM_THRESHOLD_PX) {
          setConnectFromNodeId(null);
          return; // The button click selects its wires or arms an empty output.
        }
        draggedOutput.current = active.fromNodeId;
      }
      const releaseDistance = press ? Math.hypot(ev.clientX - press.x, ev.clientY - press.y) : 0;
      if (press && active.detachedEdgeId && releaseDistance < DETACH_CANCEL_ARM_THRESHOLD_PX) {
        selectEdgeRef.current?.(active.detachedEdgeId);
        return;
      }
      const exactPort = resolvePortTargetFromPointer(ev.clientX, ev.clientY);
      const bodyNodeId = exactPort ? null : canvasNodeIdAtPoint(ev.clientX, ev.clientY);
      let hit: { nodeId: string; portIndex: number } | null = exactPort;
      let atCapacity: { nodeId: string; maxPorts: number } | null = null;
      if (!hit) {
        const nodeId = bodyNodeId;
        if (nodeId) {
          const published = resolveBodyPortLayoutRef.current(nodeId);
          const occupied = [
            ...occupiedInputPortIndices(edgesRef.current, nodeId, active.detachedEdgeId),
            ...reservationsRef.current.of(nodeId),
          ];
          const drop = resolveNodeBodyInputPort(published, occupied);
          if (drop.status === "port") hit = { nodeId, portIndex: drop.portIndex };
          else if (drop.status === "atCapacity") atCapacity = { nodeId, maxPorts: drop.maxPorts };
        }
      }

      log(`[CANVAS_LINK]`, "gesture_commit", {
        canvasKind: canvasKindRef.current,
        fromNodeId: active.fromNodeId,
        hitNodeId: hit?.nodeId ?? atCapacity?.nodeId ?? null,
        hitPortIndex: hit?.portIndex ?? null,
        atCapacity: atCapacity != null,
        isDetach: !!active.detachedEdgeId,
        detachCancelArmed: active.detachCancelArmed ?? false,
        dragArmed: active.dragArmed ?? false,
      });

      const rejectedBody = bodyNodeId !== null && hit === null;
      if (hit && active.detachedEdgeId &&
          hit.nodeId === active.detachedToNodeId && hit.portIndex === active.detachedToPortIndex) {
        selectEdgeRef.current?.(active.detachedEdgeId);
        return;
      }

      const world = screenToWorldRef.current(ev.clientX, ev.clientY);
      const fromNodeId = active.fromNodeId;
      const wasDetach = !!active.detachedEdgeId;
      const wasArmed = !!active.dragArmed;

      if (atCapacity && !hit) {
        // A duplicate does not need a spare port; let the same connection decision handle it.
        if (duplicateResolverRef.current?.(fromNodeId, atCapacity.nodeId, active.detachedEdgeId).length) {
          connectToInputPortRef.current(fromNodeId, atCapacity.nodeId, 0, active.detachedEdgeId);
          return;
        }
        log(`[CANVAS_LINK]`, "INPUT_PORTS_AT_CAPACITY", {
          canvasKind: canvasKindRef.current,
          nodeId: atCapacity.nodeId,
          maxPorts: atCapacity.maxPorts,
        });
        setConnectFromNodeId(null);
        return;
      }

      if (hit) {
        connectToInputPortRef.current(fromNodeId, hit.nodeId, hit.portIndex, active.detachedEdgeId);
        return;
      }
      if (rejectedBody) {
        setConnectFromNodeId(null);
        return;
      }
      if (wasDetach && active.detachedEdgeId) {
        if (releaseDistance >= DISCONNECT_DROP_DISTANCE_PX) disconnectRef.current(active.detachedEdgeId);
        else selectEdgeRef.current?.(active.detachedEdgeId);
        return;
      }
      if (wasArmed && onConnectEndBlankRef.current) {
        onConnectEndBlankRef.current({
          fromNodeId,
          clientX: ev.clientX,
          clientY: ev.clientY,
          world,
        });
        setConnectFromNodeId(null);
        return;
      }
      setConnectFromNodeId(null);
    };

    document.addEventListener("pointermove", onMove, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("pointercancel", onUp, true);
    return () => {
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onUp, true);
    };
  }, []);

  return {
    linkDrag,
    connectFromNodeId,
    hoverInputPort,
    portVisualStore,
    setLinkDrag,
    setConnectFromNodeId,
    handleOutputPortPointerDown,
    handleOutputPortClick,
    handleOccupiedInputPortPointerDown,
    handleInputPortClick,
  };
}
