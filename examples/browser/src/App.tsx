import { useCallback, useMemo, useRef, useState } from "react";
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
  type CanvasConnectorProfile,
  type CanvasInteractionApi,
  type CanvasNode,
  type CanvasViewport,
  type NodeRenderProps,
} from "@bgxiong/infinite-canvas";
import { useCanvasLinkGesture } from "@bgxiong/infinite-canvas";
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
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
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
    Math.min(4, Math.max(0, ...(incoming.get(id) ?? []).map((edge) => edge.toPortIndex + 1)) + 1), [incoming]);
  const screenToWorld = useCallback((x: number, y: number) =>
    interaction.current?.clientToWorld(x, y) ?? { x, y }, []);
  const getWorldTransform = useCallback(() => {
    const origin = screenToWorld(0, 0);
    return { offsetX: -origin.x * viewport.scale, offsetY: -origin.y * viewport.scale };
  }, [screenToWorld, viewport.scale]);
  const link = useCanvasLinkGesture({
    edges,
    interaction: { rootRef, viewport, screenToWorld, getWorldTransform },
    adapter: {
      resolveBodyPortLayout: (id) => nodesById.has(id)
        ? { acceptsInput: true, visibleCount: visibleCount(id), maxPorts: 4 }
        : null,
      onInputPortsAtCapacity: () => {},
      onConnect(intent, session) {
        const { fromNodeId, toNodeId, portIndex, detachedEdgeId } = intent;
        if (fromNodeId !== toNodeId && !session.edges.some((edge) =>
          edge.id !== detachedEdgeId && edge.fromNodeId === fromNodeId && edge.toNodeId === toNodeId)) {
          const id = detachedEdgeId ?? crypto.randomUUID();
          setEdges((previous) => [
            ...previous.filter((edge) => edge.id !== id && !(edge.toNodeId === toNodeId && edge.toPortIndex === portIndex)),
            { id, fromNodeId, toNodeId, toPortIndex: portIndex },
          ]);
          setCommits((value) => value + 1);
          requestAnimationFrame(session.clear);
        }
        session.clear();
      },
      onDisconnect(id, session) {
        setEdges((previous) => previous.filter((edge) => edge.id !== id));
        setSelectedEdge(null);
        setCommits((value) => value + 1);
        session.clear();
      },
    },
  });

  const update = (id: string, change: (node: CanvasNode<Tile>) => CanvasNode<Tile>) => {
    setNodes((previous) => previous.map((node) => node.id === id ? change(node) : node));
    setCommits((value) => value + 1);
  };
  const badgeIds = useMemo(() => selectedEdge ? new Set([selectedEdge]) : new Set<string>(), [selectedEdge]);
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
        <h1>Infinite Canvas</h1>
        <button aria-pressed={fixture === "small"} onClick={() => selectFixture("small")}>Small graph</button>
        <button aria-pressed={fixture === "dense"} onClick={() => selectFixture("dense")}>Dense graph</button>
        <button onClick={reset}>Reset graph</button>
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
            setSelectedEdge(null);
            link.setConnectFromNodeId(null);
            link.setLinkDrag(null);
          }}
          onAllNodePositionsCommit={(positions) => {
            setNodes((previous) => previous.map((node) => positions[node.id] ? { ...node, ...positions[node.id] } : node));
            setCommits((value) => value + 1);
          }}
          onNodeResizeCommit={({ id, width, height }) => update(id, (node) => ({ ...node, width, height }))}
          resolveTileResetSize={(id) => defaults.nodes.find((node) => node.id === id) ?? null}
          edgePortGeometryKey={portKey}
          useViewportEdgeStrokeWidths
          submitBadgeEdgeIds={badgeIds}
          renderNode={renderNode}
          renderEdge={(props) => (
            <CanvasBezierEdge
              {...props}
              selected={selectedEdge === props.edge.id}
              toPortIndex={props.edge.toPortIndex ?? 0}
              visibleInputPortCount={visibleCount(props.edge.toNodeId)}
              fromProfile={profile}
              toProfile={profile}
              visualStore={link.portVisualStore}
              onSelect={setSelectedEdge}
              showSubmitBadge={selectedEdge === props.edge.id}
              badgeLabel={selectedEdge === props.edge.id ? nodesById.get(props.edge.fromNodeId)?.data.title : undefined}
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
