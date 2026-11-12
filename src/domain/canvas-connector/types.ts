/**
 * 画布连线与端口 UI — 核心类型定义（§12.15 · 冻结）
 *
 * 职责：CanvasConnectorProfile / CanvasConnectorHostConfig / CanvasConnectorPortGeometry。
 * 上游：profiles/ 各画布 profile 文件。
 * 下游：geometry/、components/、hooks/。
 */

export interface PortEdgeDto {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  toPortIndex: number;
  edgeKind?: string | null;
}

/** 与 graph-core CanvasKind 对齐；T4 增 clips */
export type CanvasConnectorCanvasKind =
  | "storyboard"
  | "segment"
  | "clips"
  | "workflow_image"
  | "free_canvas";

/** 端口/边锚点几何（world/CSS 混合 · 字段名 SSOT） */
export type CanvasConnectorPortGeometry = {
  /** 输入圆点 CSS `left`（相对节点左缘，px，通常负数） */
  inputPortAnchorLeftPx: number;
  /** 输入圆点 CSS `top` 修正：inputPortWorldY(...) + 此值（通常 -5） */
  inputPortAnchorTopBiasPx: number;
  /** 输出圆点 CSS `right`（相对节点右缘，px，通常负数） */
  outputPortAnchorRightPx: number;
  /**
   * 边连到 **目标节点输入侧** 的世界 X 偏移（相对 toNode.x）
   * 例：分镜卡 -8；片段/Clips -1
   * 【命名 SSOT】禁止 inputSideExtraX / inputPortOffsetX 混用
   */
  inputEdgeAnchorOffsetX: number;
  /**
   * 边从 **来源节点输出侧** 出发的世界 X 额外偏移（加在 fromNode.x + fromNode.width 之后）
   * 例：分镜卡 0；aux 图 +6
   */
  outputEdgeAnchorExtraX: number;
};

/** 端口直径缩放策略 */
export type PortSizingMode = "nodeScaled" | "screenConstant";

/** 单节点形态 profile（纯数据） */
export type CanvasConnectorProfile = {
  /** 稳定 id，如 storyboard.shot / storyboard.aux_image / segment.video / clips.tile */
  profileId: string;
  /** 输入口 Y 分布；v1 冻结 centerSpan */
  distributionMode: "centerSpan";
  /**
   * 端口视觉基准边长（世界 px）：min(nodeW, nodeH) 等于此值时，
   * 圆点世界直径 = INPUT_PORT_SIZE_PX，与默认瓦片感官比例一致。
   */
  portReferenceMinDimensionPx: number;
  /**
   * 端口直径缩放：`nodeScaled`（默认，随 min(w,h) 同比）；
   * `screenConstant`（>=100% 屏幕恒定 token；<100% 世界直径封顶、屏幕随画布缩小）。
   */
  portSizingMode?: PortSizingMode;
  portGeometry: CanvasConnectorPortGeometry;
};

/** 拖线手势阶段 */
export type LinkDragPhase = "idle" | "pending" | "dragging" | "detached";

/** 端口视觉状态 */
export type PortVisualState = "idle" | "occupied" | "pending-hover" | "selected-hollow" | "disabled";

/** 边渲染输入（供 CanvasBezierEdge 使用） */
export type EdgeRenderInput = {
  /** 输出口圆心 */
  x0: number;
  y0: number;
  /** 输入口圆心 */
  x1: number;
  y1: number;
  /** 理想水平伸出锚 x0+reach（未中点夹紧） */
  sx0: number;
  /** 理想水平伸入锚 x1-reach（未中点夹紧） */
  sx1: number;
  /** 三次贝塞尔控制点（水平切线；夹紧后） */
  cx: number;
  cy: number;
  cx2: number;
  cy2: number;
  /** 单段 M-C path（无 L 硬折） */
  pathD: string;
};
