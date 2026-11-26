import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CanvasBezierEdge,
  CanvasLinkDragPreview,
  CanvasNodeEditableTitle,
  CanvasNodeInputPorts,
  CanvasNodeOutputPort,
  CanvasTileBorderResizeHandles,
  DENSE_GRAPH_CANVAS_MIN_SCALE,
  InfiniteCanvas,
  MediaNodeTileShell,
  buildCanvasEdgePortGeometryKey,
  useCanvasLinkGesture,
  type CanvasConnectorProfile,
  type CanvasInteractionApi,
  type CanvasNode,
  type CanvasViewport,
  type NodeRenderProps,
} from "@bgxiong/infinite-canvas";
import { createFixture, initialViewport, type FixtureName, type Tile } from "./fixture";
import fixtureImage from "./fixture.png";

const profile: CanvasConnectorProfile = {
  profileId: "example",
  distributionMode: "centerSpan",
  portReferenceMinDimensionPx: 140,
  portSizingMode: "screenConstant",
  portGeometry: {
    inputPortAnchorLeftPx: -8,
    inputPortAnchorTopBiasPx: -8,
    outputPortAnchorRightPx: -8,
    inputEdgeAnchorOffsetX: 0,
    outputEdgeAnchorExtraX: 0,
  },
};

const MAX_PORTS = 4;
const DEFAULT_NODE_SIZE = { width: 280, height: 160 };

export function App() {
  const [fixture, setFixture] = useState<FixtureName>("small");
  const [reset, setReset] = useState(0);
  return (
    <Graph
      key={fixture + reset}
      fixture={fixture}
      selectFixture={setFixture}
      reset={() => setReset((count) => count + 1)}
    />
  );
}

function Graph({ fixture, selectFixture, reset }: {
  fixture: FixtureName;
  selectFixture: (fixture: FixtureName) => void;
  reset: () => void;
}) {
  const defaults = useMemo(() => createFixture(fixture), [fixture]);
  const [nodes, setNodes] = useState(defaults.nodes);
  const [edges, setEdges] = useState(defaults.edges);
  const [viewport, setViewport] = useState<CanvasViewport>(initialViewport);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [selectedEdges, setSelectedEdges] = useState<readonly string[]>([]);
  const selectEdge = (id: string) => setSelectedEdges([id]);
  const [commits, setCommits] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const interaction = useRef<CanvasInteractionApi | null>(null);
  const dragging = useRef(false);

  const nodesById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const incoming = useMemo(() => {
    const byTarget = new Map<string, typeof edges>();
    for (const edge of edges) {
      const list = byTarget.get(edge.toNodeId);
      if (list) list.push(edge);
      else byTarget.set(edge.toNodeId, [edge]);
    }
    return byTarget;
  }, [edges]);
  const visibleCount = useCallback((id: string) =>
    Math.min(MAX_PORTS, Math.max(0, ...(incoming.get(id) ?? []).map((edge) => edge.toPortIndex + 1)) + 1), [incoming]);
  const screenToWorld = useCallback((x: number, y: number) =>
    interaction.current?.clientToWorld(x, y) ?? { x, y }, []);
  const getWorldTransform = useCallback(() => {
    const origin = screenToWorld(0, 0);
    return { offsetX: -origin.x * viewport.scale, offsetY: -origin.y * viewport.scale };
  }, [screenToWorld, viewport.scale]);

  const bump = useCallback(() => setCommits((value) => value + 1), []);
  const worldAtHostCenter = useCallback(() => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return { x: 96, y: 74 };
    return interaction.current?.clientToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2)
      ?? { x: 96, y: 74 };
  }, []);

  const addTextNode = useCallback((at?: { x: number; y: number }) => {
    const origin = at ?? worldAtHostCenter();
    const node: CanvasNode<Tile> = {
      id: `added:${crypto.randomUUID()}`,
      x: origin.x,
      y: origin.y - DEFAULT_NODE_SIZE.height / 2,
      width: DEFAULT_NODE_SIZE.width,
      height: DEFAULT_NODE_SIZE.height,
      data: { kind: "text", title: "Note", body: "A host-owned text node." },
    };
    setNodes((previous) => [...previous, node]);
    setSelected(new Set([node.id]));
    setSelectedEdges([]);
    bump();
    return node;
  }, [bump, worldAtHostCenter]);

  const deleteSelected = useCallback(() => {
    setSelected((current) => {
      if (current.size === 0) return current;
      setNodes((previous) => previous.filter((node) => !current.has(node.id)));
      setEdges((previous) => previous.filter((edge) => !current.has(edge.fromNodeId) && !current.has(edge.toNodeId)));
      setSelectedEdges([]);
      bump();
      return new Set();
    });
  }, [bump]);

  const link = useCanvasLinkGesture({
    edges,
    interaction: { rootRef, viewport, screenToWorld, getWorldTransform },
    adapter: {
      resolveBodyPortLayout: (id) => nodesById.has(id)
        ? { acceptsInput: true, visibleCount: visibleCount(id), maxPorts: MAX_PORTS }
        : null,
      selectEdgeById: selectEdge,
      selectOutputEdges: setSelectedEdges,
      onConnect(intent, session) {
        const { fromNodeId, toNodeId, portIndex, detachedEdgeId } = intent;
        if (fromNodeId !== toNodeId && !session.edges.some((edge) =>
          edge.id !== detachedEdgeId && edge.fromNodeId === fromNodeId && edge.toNodeId === toNodeId)) {
          const id = detachedEdgeId ?? crypto.randomUUID();
          setEdges((previous) => [
            ...previous.filter((edge) => edge.id !== id && !(edge.toNodeId === toNodeId && edge.toPortIndex === portIndex)),
            { id, fromNodeId, toNodeId, toPortIndex: portIndex },
          ]);
          bump();
          requestAnimationFrame(session.clear);
        }
        session.clear();
      },
      onDisconnect(id, session) {
        setEdges((previous) => previous.filter((edge) => edge.id !== id));
        setSelectedEdges([]);
        bump();
        session.clear();
      },
      onConnectEndBlank({ fromNodeId, world }) {
        const node = addTextNode(world);
        setEdges((previous) => [...previous, {
          id: crypto.randomUUID(),
          fromNodeId,
          toNodeId: node.id,
          toPortIndex: 0,
        }]);
      },
    },
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Delete" && event.key !== "Backspace") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.closest("input, textarea, select") || target.isContentEditable)) return;
      if (selected.size === 0) return;
      event.preventDefault();
      deleteSelected();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteSelected, selected]);

  const update = (id: string, change: (node: CanvasNode<Tile>) => CanvasNode<Tile>) => {
    setNodes((previous) => previous.map((node) => node.id === id ? change(node) : node));
    bump();
  };
  const badgeIds = useMemo(() => new Set(selectedEdges), [selectedEdges]);
  const portKey = useMemo(() => buildCanvasEdgePortGeometryKey(
    edges,
    new Map(nodes.map((node) => [node.id, { visibleCount: visibleCount(node.id) }])),
  ), [edges, nodes, visibleCount]);

  function renderNode({ node, scale, isSelected, isResizing, startResize }: NodeRenderProps<Tile>) {
    const { kind, title, body } = node.data;
    const occupied = incoming.get(node.id) ?? [];
    return (
      <div className="example-node">
        <MediaNodeTileShell
          nodeId={node.id}
          kind={kind}
          kindLabel={kind}
          title={<CanvasNodeEditableTitle
            nodeId={node.id}
            value={title}
            isSelected={isSelected}
            isCanvasDraggingRef={dragging}
            onCommit={(next) => update(node.id, (old) => ({ ...old, data: { ...old.data, title: next } }))}
          />}
          isSelected={isSelected}
          scale={scale}
          actions={[]}
          resetSize={{
            nodeId: node.id,
            title: "Restore node size",
            onResetSize: () => interaction.current?.requestTileResetSize?.(node.id),
          }}
        >
          <div className="example-content">
            {kind === "image" ? <img src={fixtureImage} alt="Reference fixture" draggable={false} /> : body}
          </div>
        </MediaNodeTileShell>
        <CanvasNodeInputPorts
          nodeId={node.id}
          nodeWidth={node.width}
          nodeHeight={node.height}
          portReferenceMinDimensionPx={profile.portReferenceMinDimensionPx}
          portSizingMode={profile.portSizingMode}
          viewportScale={scale}
          visibleCount={visibleCount(node.id)}
          occupiedPortIndices={new Set(occupied.map((edge) => edge.toPortIndex))}
          visual={{}}
          visualStore={link.portVisualStore}
          isNodeSelected={isSelected}
          onPortPointerDown={(event, index) => {
            const edge = occupied.find((item) => item.toPortIndex === index);
            if (edge) link.handleOccupiedInputPortPointerDown(event, edge);
          }}
          onPortClick={(event, index) => link.handleInputPortClick(event, node.id, index)}
        />
        <CanvasNodeOutputPort
          nodeId={node.id}
          nodeWidth={node.width}
          nodeHeight={node.height}
          portReferenceMinDimensionPx={profile.portReferenceMinDimensionPx}
          portSizingMode={profile.portSizingMode}
          viewportScale={scale}
          visualStore={link.portVisualStore}
          isNodeSelected={isSelected}
          enabled
          onPointerDown={(event) => link.handleOutputPortPointerDown(event, node.id)}
          onClick={(event) => link.handleOutputPortClick(event, node.id)}
        />
        <CanvasTileBorderResizeHandles hidden={isResizing} onPointerDown={(mode, event) => startResize(node.id, event, mode)} />
      </div>
    );
  }

  return (
    <main className="example bgx-canvas-theme">
      <header className="example-toolbar">
        <h1>BGXiong Infinite Canvas</h1>
        <button aria-pressed={fixture === "small"} onClick={() => selectFixture("small")}>Small graph</button>
        <button aria-pressed={fixture === "dense"} onClick={() => selectFixture("dense")}>Dense graph</button>
        <button onClick={reset}>Reset graph</button>
        <button type="button" onClick={() => addTextNode()}>Add text node</button>
        <button type="button" onClick={deleteSelected} disabled={selected.size === 0}>Delete selected</button>
        <details className="example-help">
          <summary>How to use</summary>
          <div>
            <ul>
              <li>Drag a card to move it. Drag a rectangle on empty canvas to box-select. Ctrl/Cmd-click adds or removes a card from the selection.</li>
              <li>Use the on-canvas zoom buttons, or scroll / pinch to zoom. Middle-drag or a trackpad pan moves the view. Reset view restores 100% at the host center.</li>
              <li>Drag an output port to an unused input port to connect. Drag an occupied input to disconnect or reconnect. Drop a new link on empty canvas to create and connect a text node.</li>
              <li>Select a card to edit its title. Drag a border handle to resize. Use the tile control to restore the default size.</li>
              <li>Delete or Backspace removes selected cards. Edits stay in memory and reset on reload or Reset graph.</li>
            </ul>
          </div>
        </details>
        <output>{nodes.length} nodes · {edges.length} links · {selected.size} selected · {commits} commits</output>
      </header>
      <div ref={rootRef} className="example-host">
        <InfiniteCanvas
          nodes={nodes}
          edges={edges}
          viewport={viewport}
          canvasInteractionRef={interaction}
          onViewportChange={setViewport}
          onDragStateChange={(active) => { dragging.current = active; }}
          onSelectionChange={(selection) => setSelected(selection.nodeIds)}
          onBlankClick={() => {
            setSelectedEdges([]);
            link.setConnectFromNodeId(null);
            link.setLinkDrag(null);
          }}
          onAllNodePositionsCommit={(positions) => {
            setNodes((previous) => previous.map((node) => positions[node.id] ? { ...node, ...positions[node.id] } : node));
            bump();
          }}
          onNodeResizeCommit={({ id, width, height }) => update(id, (node) => ({ ...node, width, height }))}
          resolveTileResetSize={(id) => {
            const original = defaults.nodes.find((node) => node.id === id);
            return original ?? DEFAULT_NODE_SIZE;
          }}
          edgePortGeometryKey={portKey}
          useViewportEdgeStrokeWidths
          promotedEdgeIds={badgeIds}
          submitBadgeEdgeIds={badgeIds}
          renderNode={renderNode}
          renderEdge={(props) => (
            <CanvasBezierEdge
              {...props}
              selected={badgeIds.has(props.edge.id)}
              toPortIndex={props.edge.toPortIndex ?? 0}
              visibleInputPortCount={visibleCount(props.edge.toNodeId)}
              fromProfile={profile}
              toProfile={profile}
              visualStore={link.portVisualStore}
              blockTargetHit
              onSelect={selectEdge}
              showSubmitBadge={badgeIds.has(props.edge.id)}
              badgeLabel={badgeIds.has(props.edge.id) ? nodesById.get(props.edge.fromNodeId)?.data.title : undefined}
            />
          )}
          resolveNodeSilhouetteVm={(node) => ({ kind: node.data.kind, label: node.data.title })}
          minScale={DENSE_GRAPH_CANVAS_MIN_SCALE}
          showGrid
          dotPattern
          resetLabel="Reset view"
        />
        <CanvasLinkDragPreview
          rootRef={rootRef}
          linkDrag={link.linkDrag}
          viewport={viewport}
          getWorldTransform={getWorldTransform}
          positionById={nodesById}
          fromProfile={profile}
          fromNodeFallback={link.linkDrag ? nodesById.get(link.linkDrag.fromNodeId) : undefined}
        />
      </div>
    </main>
  );
}
