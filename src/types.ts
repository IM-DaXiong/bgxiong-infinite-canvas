/**
 * Type definitions for the infinite canvas system, including node, viewport,
 * and position interfaces.
 */
import type { Context, ReactNode } from "react";

/** 节点尺寸调整提交 */
export interface NodeResizeCommit {
  id: string;
  width: number;
  height: number;
}

/** 瓦片 resize 拖拽方向（固定左上角锚点，向右/下扩展） */
export type CanvasTileResizeMode = "se" | "e" | "s";

/** 世界坐标系中的位置 */
export interface WorldPosition {
  x: number;
  y: number;
}

/** 画布节点（业务无关的最小接口） */
export interface CanvasNode<T = unknown> {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** A frame can join a selection drag only when the gesture starts on a frame. */
  isGroupFrame?: boolean;
  /** 业务数据，由外部传入和消费 */
  data: T;
}

/** 画布视口状态 */
export interface CanvasViewport {
  panX: number;
  panY: number;
  scale: number;
}

export interface CanvasViewportChangeMeta {
  source: "user" | "undo" | "redo" | "hydrate" | "system";
  kind: "wheel" | "pan" | "command" | "correction";
  phase?: "preview" | "commit";
}
export interface CanvasHistoryGesture {
  kind: "node" | "resize" | "pan";
  phase: "start" | "end" | "cancel";
  nodeId?: string;
  cancel?: () => boolean;
}

/** INV-IC-DETAIL：远距色块 vs 完整业务树 */
export type CanvasNodeDetailTier = "content" | "silhouette";

/** 与 `components/canvas/canvasNodeKind` 对齐的内联 union，禁止 types.ts 倒引业务模块 */
export type CanvasNodeSilhouetteKind =
  | "image"
  | "video"
  | "audio"
  | "dialogue"
  | "text"
  | "other";

export type CanvasNodeSilhouetteVm = {
  kind: CanvasNodeSilhouetteKind;
  label: string;
  status?: "idle" | "busy" | "failed";
};

export type CanvasNodeSilhouetteContextMenuEvent = {
  nodeId: string;
  clientX: number;
  clientY: number;
  nativeEvent: MouseEvent;
};

/** 连线 */
export interface CanvasEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  fromPortIndex?: number;
  toPortIndex?: number;
  /** Optional hover/accessibility label (e.g. group bundle member count). */
  label?: string;
}

/** 画布交互策略（修图工具等 Consumer 注入；默认全允许） */
export interface CanvasInteractionPolicy {
  allowNodeDrag: boolean;
  allowMarquee: boolean;
  allowLinkGesture: boolean;
  allowOsFileDrop: boolean;
}

export const DEFAULT_CANVAS_INTERACTION_POLICY: CanvasInteractionPolicy = {
  allowNodeDrag: true,
  allowMarquee: true,
  allowLinkGesture: true,
  allowOsFileDrop: true,
};

/** Overlay tools (crop / refine brush): pan+wheel stay; node drag / marquee / link off. */
export const OVERLAY_EDIT_POLICY: CanvasInteractionPolicy = {
  allowNodeDrag: false,
  allowMarquee: false,
  allowLinkGesture: false,
  allowOsFileDrop: false,
};

/** 框选结果 */
export interface CanvasSelection {
  nodeIds: Set<string>;
  /** 屏幕坐标框选矩形；未框选时为 null */
  marqueeRect?: {
    left: number;
    top: number;
    width: number;
    height: number;
  } | null;
}

/** InfiniteCanvas 挂载后暴露的同步交互 API（Delete / 外部读选中 SSOT） */
export interface CanvasInteractionApi {
  /** Read the live kernel transform, including its frozen render origin. */
  clientToWorld: (clientX: number, clientY: number) => WorldPosition | null;
  flushPendingClickSelection: () => void;
  getSelectedNodeIds: () => Set<string>;
  /** 外部驱动选中（写入 IC store，触发 onSelectionChange） */
  applyBoxSelection: (
    updater: Set<string> | ((prev: Set<string>) => Set<string>),
  ) => void;
  /** Minimap / ZoomHud 等外部驱动视口（写入 IC store，触发 onViewportChange） */
  applyViewport?: (
    viewport: CanvasViewport,
    meta?: CanvasViewportChangeMeta,
  ) => void;
  /** Cancel an uncommitted pointer preview; returns whether this consumed the action. */
  cancelActiveGesture?: () => boolean;
  /** INV-CANVAS-TILE-RESET：双击热区还原默认尺寸（动画 + 一次 resize commit） */
  requestTileResetSize?: (nodeId: string) => void;
  /** INV-CANVAS-ZOOM-100：宿主中心平滑缩到 100% */
  zoomTo100?: () => void;
}

/** 渲染回调参数 */
export interface NodeRenderProps<T = unknown> {
  node: CanvasNode<T>;
  isSelected: boolean;
  isDragging: boolean;
  isMiddlePanning: boolean;
  isMarqueeActive: boolean;
  scale: number;
  /** IC kernel SSOT：节点 world AABB 与 strict 视口相交（margin=0） */
  inViewport: boolean;
  /** 是否正在调整大小（此时应隐藏手柄、禁用其它交互） */
  isResizing: boolean;
  /**
   * 启动节点尺寸调整（固定左上角锚点）。
   * 业务方在 tile 边/角渲染命中区，onPointerDown 时调用此函数。
   * @param mode `se` 右下角、`e` 右边、`s` 底边
   */
  startResize: (
    nodeId: string,
    e: React.PointerEvent,
    mode?: CanvasTileResizeMode,
  ) => void;
}

/** 渲染回调参数（连线） */
export interface EdgeRenderProps {
  edge: CanvasEdge;
  isSelected: boolean;
  fromPosition: WorldPosition;
  toPosition: WorldPosition;
  scale: number;
  /** When true, scale is a far-zoom geometry representative. Pass this flag to CanvasBezierEdge. */
  useViewportStrokeWidths?: boolean;
  fromNode?: CanvasNode<unknown>;
  toNode?: CanvasNode<unknown>;
  /** over 层渲染时为 true；Consumer 用于与 selected 合并高亮 */
  layerPromotedStroke?: boolean;
}

/** 瀑布流 masonry 输入 */
export interface MasonryInputItem {
  id: string;
  /** 宽 / 高 */
  aspectRatio: number;
}

/** 瀑布流 masonry 输出位置 */
export interface MasonryPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 瀑布流 masonry 结果 */
export interface MasonryResult {
  positions: Map<string, MasonryPosition>;
  totalHeight: number;
  columnCount: number;
  columnWidth: number;
}

/** 主组件 Props */
export interface InfiniteCanvasProps<T = unknown> {
  useDefaultTheme?: boolean;
  /** Supplies the world-layer scale to existing host content through its own context. */
  worldLayerScaleContext?: Context<number>;
  formatNodeStats?: (kinds: (CanvasNodeSilhouetteKind | undefined)[], edgeCount: number) => string | null;
  onHistoryGesture?: (gesture: CanvasHistoryGesture) => void;
  /** 全部节点数据 */
  nodes: CanvasNode<T>[];
  /** 连线数据 */
  edges: CanvasEdge[];
  /** 边选中 promoted（Host）；IC compose 内与节点 incident 边 merge 为 effective */
  promotedEdgeIds?: ReadonlySet<string>;
  /** INV-LINK-EDGE-BADGE-25: edges that should draw submit capsules; EdgeLayer memo key */
  submitBadgeEdgeIds?: ReadonlySet<string>;
  /** Semantic key for host-rendered capsule labels on the selected edges. */
  submitBadgeContentKey?: string;
  /** 当前视口状态（受控模式，可选；故事板请用 initialViewport + viewportScopeKey） */
  viewport?: CanvasViewport | null;
  /**
   * scope 切换时 IC remount 的初始视口（与 viewportScopeKey 联用；运行时 SSOT = store）。
   */
  initialViewport?: CanvasViewport;
  /**
   * scope 稳定 key；传入且配合 initialViewport 时，交互中禁止 controlled viewport hydrate store。
   */
  viewportScopeKey?: string;
  /**
   * @deprecated 使用 viewportScopeKey
   */
  viewportHydrateKey?: string;
  /** 视口变化回调 */
  onViewportChange?: (
    viewport: CanvasViewport,
    meta?: CanvasViewportChangeMeta,
  ) => void;
  /** 节点位置提交回调（拖拽结束） */
  onNodePositionCommit?: (nodeId: string, x: number, y: number) => void;
  /**
   * 拖拽结束一次性提交**当前画布上全部节点**的世界坐标（未拖动的为按下瞬间的冻结坐标，拖过的为松手坐标）。
   * 瀑布流场景必须用它，否则只更新被拖节点时其它瓦片仍跟 masonry 走，松手后重算会「复位」。
   */
  onAllNodePositionsCommit?: (positions: Record<string, WorldPosition>) => void;
  /**
   * 节点尺寸调整提交回调（拖拽右下角手柄结束）。
   * 固定左上角锚点，右下方向放大/缩小。
   */
  onNodeResizeCommit?: (commit: NodeResizeCommit) => void;
  /**
   * INV-CANVAS-TILE-RESET：解析单瓦片默认新建尺寸；返回 null = 不支持。
   * 未传则不启用还原手势（热区由宿主 opt-in 渲染）。
   */
  resolveTileResetSize?: (
    nodeId: string,
  ) => { width: number; height: number } | null;
  /**
   * 节点 mousedown 时回调（尚未超过拖动阈值）。
   * 瀑布流父级应在此冻结 nodes 快照，与 InfiniteCanvas 内部 frozenPositions 对齐，避免首帧 masonry 重算导致不跟手。
   * @param activeNodeId 本次按下准备拖动的节点 id
   */
  onNodeDragPrepare?: (activeNodeId: string) => void;
  /**
   * Optional companion node ids to include in the same drag session (live multi-drag).
   * Used by segment canvas groups: dragging `grp:` also moves members without changing selection.
   * Does not introduce parent transforms (INV-SEG-GROUP-07 / no IC L0 parent).
   */
  resolveDragCompanionIds?: (
    primaryNodeId: string,
  ) => readonly string[] | null | undefined;
  /**
   * 拖拽状态变化回调（真正开始拖动 / 节点交互结束）。
   * `activeNodeId`：超过拖动阈值时正在拖动的节点 id（仅 isDragging=true 时传入）。
   */
  onDragStateChange?: (isDragging: boolean, activeNodeId?: string) => void;
  /**
   * 节点拖动中屏幕坐标更新（InfiniteCanvas 内部 capture 会话每帧调用）。
   * 用于分镜历史「拖出至工作流」等场景；勿依赖 window mousemove（指针捕获下可能收不到）。
   */
  onNodeDragScreenMove?: (payload: {
    clientX: number;
    clientY: number;
    nodeId: string;
    isMulti: boolean;
    /** 被拖瓦片中心点的屏幕 X（用于与分栏线比较） */
    nodeScreenCenterX?: number;
    nodeScreenCenterY?: number;
    /** move=拖动中；release=松手瞬间（落点 SSOT，勿被末帧 mousemove 覆盖） */
    phase?: "move" | "release";
  }) => void;
  /**
   * 导出拖曳时钉住该节点绘制位置（仍触发 onNodeDragScreenMove；用于分镜历史→工作流幽灵跟指针、源瓦片不动）。
   */
  exportDragPinNodeIdRef?: React.MutableRefObject<string | null>;
  /**
   * INV-IC-DRAG-LEAVE: node drag left the canvas host (already aborted/reverted).
   * Hosts that can export an image begin the Rust COPY session here.
   */
  onNodeDragLeaveHost?: (payload: {
    nodeId: string;
    hasMoved: boolean;
    exportNodeIds: string[];
  }) => void;
  /** 框选变化回调 */
  onSelectionChange?: (selection: CanvasSelection) => void;
  /** 初始选中节点ID集合（可选，用于设置初始选中状态） */
  initialSelectedIds?: Set<string> | null;
  /**
   * 与 InfiniteCanvas 内部框选同步更新的 ref（供键盘 Delete 等同步读取，避免 React state 滞后）。
   */
  selectionMirrorRef?: React.MutableRefObject<Set<string>>;
  /** 递增时强制清空画布框选（如删除分镜后） */
  selectionClearNonce?: number;
  /**
   * 挂载后写入画布交互 API：Delete 前 flush 延迟单击；`getSelectedNodeIds` 读 IC 框选 SSOT。
   */
  canvasInteractionRef?: React.MutableRefObject<CanvasInteractionApi | null>;
  onInteractionApiReady?: (api: CanvasInteractionApi | null) => void;
  /**
   * 单击节点时的选中行为：
   * - `default`：单击单选，`Ctrl/Cmd` 加减选；空白/Ctrl+节点拖动框选多选（INV-CANVAS-CLICK-SEL · PLAN `20260819T235200`）
   * - `toggle-single`：单击当前节点开/关（再次单击取消）
   * - `toggle-multi` / `select-add`：**内核保留、生产宿主禁止**（单测锁 INV-IC-CORE-07）
   */
  clickSelectMode?: "default" | "toggle-single" | "toggle-multi" | "select-add";
  /** 单个节点渲染器（业务方实现） */
  renderNode: (props: NodeRenderProps<T>) => React.ReactNode;
  /** Set false when renderNode does not consume isMarqueeActive. Defaults to true. */
  nodeRendererUsesMarqueeState?: boolean;
  /** 占位节点渲染器（新节点进入视口但尚未挂载时显示） */
  renderPlaceholder?: (node: CanvasNode<T>, isNew: boolean) => React.ReactNode;
  /**
   * 远距色块 VM。未传则永不进入 silhouette（INV-IC-DETAIL-08）。
   * 生产宿主由门禁强制接线。
   */
  resolveNodeSilhouetteVm?: (node: CanvasNode<T>) => CanvasNodeSilhouetteVm;
  /** 默认 true；无 resolver 时仍不生效 */
  detailLodEnabled?: boolean;
  /** 连线等跨节点手势期间冻结 detail tier */
  detailLodFrozen?: boolean;
  /** 仅 silhouette 壳层右键；content 仍走业务瓦片 onContextMenu */
  onSilhouetteNodeContextMenu?: (
    event: CanvasNodeSilhouetteContextMenuEvent,
  ) => void;
  /** 连线渲染器（可选） */
  renderEdge?: (props: EdgeRenderProps) => React.ReactNode;
  /** Opt in when renderEdge uses CanvasBezierEdge with screenConstant port profiles on both ends. */
  useViewportEdgeStrokeWidths?: boolean;
  /**
   * 入边口几何指纹（INV-IC-EDGE-PORT-GEO）。连线宿主必传 `buildCanvasEdgePortGeometryKey`。
   * 未传视为 undefined===undefined（masonry 合法）。
   */
  edgePortGeometryKey?: string;
  /** 画布是否禁用交互 */
  disabled?: boolean;
  /** 细粒度交互策略（与 disabled 独立；中键平移/滚轮缩放恒有效） */
  interactionPolicy?: CanvasInteractionPolicy;
  /** 缩放边界 */
  minScale?: number; // 默认 0.1（10%）
  maxScale?: number; // 默认 5.0（演员/场次/资产）或 10.0（分镜/片段）
  /** 节点 resize 时是否锁定原始宽高比（默认 true） */
  resizeLockAspectRatio?: boolean;
  /** 虚拟渲染缓冲区（屏幕像素） */
  cullBuffer?: number; // 默认 200
  /** Keep an active overlay's owner mounted when its image moves outside the viewport. */
  pinnedNodeIds?: ReadonlySet<string>;
  /** 启用动态缓冲区（根据平移速度自动扩展，减少快速拖拽时空白） */
  dynamicCullBuffer?: boolean; // 默认 true
  /** 显示网格背景 */
  showGrid?: boolean; // 默认 false（瀑布流模式通常不需要网格）
  /** 显示缩放控件 */
  showZoomControls?: boolean; // 默认 true
  /** 内置 ZoomHud 登记 Shift+Z → 100% 的焦点 id（CANVAS_RESET_IDS） */
  zoomHudFocusCanvasId?: string;
  /**
   * When true with zoomHudFocusCanvasId, register host keyboard zoom-in/out
   * (Alt+/-) via hostServices. Pointer-at-host when known; else viewport center.
   */
  keyboardZoomStepEnabled?: boolean;
  /**
   * 左上角节点/连线统计 HUD。默认 true；与 showZoomControls 解耦。
   * 选图器 / 分镜历史等非主图工作面传 false（INV-CANVAS-STATS-04）。
   */
  showNodeStatsHud?: boolean;
  /**
   * ZoomHud「重置画布」覆盖。未传时保持 pan=hostCenter + scale=1。
   * 自由画布等须传入布局重置（INV-FC-RESET-01）。
   */
  onReset?: () => void;
  /** ZoomHud 重置按钮文案（可选） */
  resetLabel?: string;

  /** Optional host controls rendered immediately after the zoom HUD reset button. */
  zoomHudAfterReset?: ReactNode;
  /** 网格间距 */
  gridSize?: number; // 默认 24
  /** 画布背景色 / 点阵样式 */
  dotPattern?: boolean; // 默认 true，启用点阵背景
  /** 类名 */
  className?: string;
  /**
   * 右键画布空白处回调（点击位置未命中任何 tile / canvas-ui 元素时触发）。
   * 业务方可在此展示「重置画布」等菜单。
   */
  onBlankContextMenu?: (e: MouseEvent) => void;
  /** 点击画布空白处（未命中任何 tile / canvas-ui 元素） */
  onBlankClick?: () => void;
  /**
   * 节点双击回调（原生 dblclick 事件，绕过 React 合成事件机制，避免因 state 变化导致重新渲染而丢失双击）。
   * @param nodeId 被双击的节点 ID
   */
  onNodeDoubleClick?: (nodeId: string) => void;
  /**
   * 初始节点拖拽堆叠时间戳（用于切页后恢复 z-index 顺序）。
   * 数值越大渲染越靠上；由 `commitDrag` 内更新后通过 `onNodeDragStackAtCommit` 回写。
   */
  initialNodeDragStackAt?: Record<string, number> | null;
  /**
   * 节点拖拽堆叠时间戳提交回调（拖拽结束时触发）。
   * 参数为完整的堆叠时间戳映射，由父组件落盘。
   */
  onNodeDragStackAtCommit?: (stackAt: Record<string, number>) => void;
}
