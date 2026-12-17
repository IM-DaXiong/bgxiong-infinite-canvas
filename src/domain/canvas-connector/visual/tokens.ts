/**
 * 画布连线与端口 UI — 视觉 SSOT（§3.4 · 冻结）
 *
 * 职责：端口尺寸、边线宽、颜色 token。
 * 上游：无。
 * 下游：components/canvas-connector/、profiles/。
 */

// ── 端口尺寸（world px） ──

/**
 * 输入/输出端口圆点宽高（screenConstant 参考屏幕 px · 同源）。
 * >=100% 视口：屏幕直径约等于此值；<100%：随画布缩小（见 screenConstantViewportDivisor）。
 */
export const INPUT_PORT_SIZE_PX = 8;
export const OUTPUT_PORT_SIZE_PX = 8;

/** pointer hover 视觉放大（不改世界直径 / 边锚点） */
export const PORT_HOVER_SCALE = 1.35;
/** hover scale 过渡 */
export const PORT_HOVER_TRANSITION = "transform 120ms ease";
/**
 * 端口透明命中扩展（screen px · 与直径同用 screenConstantViewportDivisor 换世界 slop）。
 * 视觉圆点直径仍为 INPUT/OUTPUT_PORT_SIZE_PX；仅扩大 pointer 命中以便「附近」触发 hover。
 */
export const PORT_HIT_SLOP_PX = 4;

/** 超过 2 个输入端口（即 >= 3）时，闲置态聚合为左侧中心集合圆，按需展开 */
export const INPUT_PORT_CLUSTER_MIN_COUNT = 3;
/** 输入端口收拢/展开动画过渡 */
export const INPUT_PORT_CLUSTER_DURATION_MS = 360;
export const INPUT_PORT_CLUSTER_TRANSITION =
  `transform ${INPUT_PORT_CLUSTER_DURATION_MS}ms ease-in-out`;
/** 鼠标离开已展开输入端口竖条热区后的收拢防抖延时（ms） */
export const INPUT_PORT_CLUSTER_LEAVE_DELAY_MS = 90;
/** screenConstant 且 viewportScale < 1：收拢集合圆触发器最小屏幕命中直径（px） */
export const INPUT_PORT_CLUSTER_ZOOM_OUT_HIT_SCREEN_PX = 28;
/** 同上：收拢集合圆触发器世界命中直径上限（px） */
export const INPUT_PORT_CLUSTER_ZOOM_OUT_HIT_WORLD_MAX_PX = 64;

// ── 端口定位（scale=1 时的参考值；运行时须用 portWorldDiameter/2，见 portAnchor.ts） ──

/**
 * @deprecated 运行时定位使用 `portWorldDiameter(scale, SIZE) / 2`，勿直接作 CSS left/right。
 * scale=1 时等于 -SIZE/2。
 */
export const INPUT_PORT_LEFT_PX = -INPUT_PORT_SIZE_PX / 2;
/** @deprecated 同 INPUT_PORT_LEFT_PX */
export const OUTPUT_PORT_RIGHT_PX = -OUTPUT_PORT_SIZE_PX / 2;
/** 输入圆点 CSS `top` 修正（与 inputPortWorldY 叠加） */
export const INPUT_PORT_TOP_BIAS_PX = -5;

// ── 边线宽 ──
// 可见线：100% 屏幕 px。换算只走 edgeStrokeWorldPx / edgeStrokeScreenPx
// （放大不超过此值，缩小变细，最细 EDGE_STROKE_MIN_SCREEN_PX）。
// 命中层 EDGE_HIT_WIDTH_PX 仍除以 scale，屏幕恒定（INV-LINK-HIT-02）。

/** 边透明命中层线宽（screen px，全程 / scale） */
export const EDGE_HIT_WIDTH_PX = 16;
/** 可见连线缩小时的屏幕最细下限（px） */
export const EDGE_STROKE_MIN_SCREEN_PX = 0.5;
/** 边可见线宽（默认） */
export const EDGE_VISIBLE_WIDTH_PX = 1.2;
/** 边可见线宽（选中） */
export const EDGE_SELECTED_WIDTH_PX = 1.8;
/** Selected-edge submit-ordinal crawl: extra stroke width (screen px). */
export const EDGE_SUBMIT_BADGE_CRAWL_WIDTH_PX = 5.5;
/** Crawl dash length as a fraction of pathLength=100. */
export const EDGE_SUBMIT_BADGE_CRAWL_LEN = 10;
/**
 * Travel start as percent of pathLength=100.
 * Capsule sits here; the arrow tip is this plus EDGE_SUBMIT_BADGE_CRAWL_LEN.
 */
export const EDGE_SUBMIT_BADGE_TRAVEL_START = 6;
/**
 * Travel end as percent of pathLength=100.
 * Arrow tip lands at end + crawl length (98), near the input port.
 */
export const EDGE_SUBMIT_BADGE_TRAVEL_END = 88;
/**
 * Capsule + crawl shared duration (seconds). Round-trip includes ~1s dwell at
 * both ends (see EDGE_SUBMIT_BADGE_KEY_TIMES). Driven by JS clock (not SMIL).
 */
export const EDGE_SUBMIT_BADGE_DURATION_SEC = 7;
/**
 * Cycle keyTimes for crawl + capsule (H-08 same JS progress).
 * ~1s dwell at start (loop wrap), travel, ~1s dwell at end, return.
 */
export const EDGE_SUBMIT_BADGE_KEY_TIMES = "0;0.10;0.45;0.60;0.95;1";
/** Capsule horizontal padding (screen px, via screenConstantViewportDivisor). */
export const EDGE_SUBMIT_BADGE_PAD_X_PX = 10;
/** Capsule vertical padding (screen px). */
export const EDGE_SUBMIT_BADGE_PAD_Y_PX = 6;
/** Crawl tip arrow length along path (screen px). Must read larger than crawl stroke. */
export const EDGE_SUBMIT_BADGE_ARROW_SIZE_PX = 16;
/**
 * Max visible characters on the sliding capsule (INV-LINK-EDGE-BADGE).
 * Ordinal stays intact; source title is clipped with an ellipsis when over budget.
 */
export const EDGE_SUBMIT_BADGE_LABEL_MAX_CHARS = 16;

// ── 控制点偏移（world px） ──

/** 贝塞尔控制点最小 X 偏移 */
export const CONTROL_OFFSET_MIN = 160;

/**
 * 端口水平伸出分量（world px）：与 CONTROL_OFFSET_MIN 相加为贝塞尔手柄 reach 上限，
 * 表达「先沿端口朝向平伸再圆滑变弯」（单段 C，无 L 硬折）。正向短距时 stub 按间距缩小。
 * 大 |dy| 时 reach 再乘 horizK（INV-LINK-BEZIER-ADAPT）。反向不夹到 mid 穿节点（INV-LINK-BEZIER-DIR）。
 */
export const EDGE_PORT_STUB_PX = 200;

/**
 * minReach / maxReach（INV-LINK-BEZIER-ADAPT-03）。
 * 24 world px at default stub+offset=180; scales with caller tokens (screen preview).
 */
export const EDGE_PORT_REACH_MIN_PX = 100;
export const EDGE_PORT_REACH_MIN_RATIO =
  EDGE_PORT_REACH_MIN_PX / (EDGE_PORT_STUB_PX + CONTROL_OFFSET_MIN);

// ── 拖线预览 ──

/** 虚线 dash 模式 */
export const LINK_PREVIEW_DASH = "6 4";

// ── detach 重连取消阈值 ──

/** detach 后拖拽距离超过此值取消重连（screen px） */
export const DETACH_CANCEL_ARM_THRESHOLD_PX = 10;

/**
 * 视觉颜色 token（CSS 变量引用）
 *
 * 占口/空闲/选中/hover-pending/输出激活 全画布一致。
 * 组件内禁止硬编码颜色值；必须引用此常量或对应 CSS 变量。
 */
export const PORT_COLORS = {
  /** 默认空闲口 */
  fillIdle: "var(--surface1)",
  /** 占口、选中、拖线激活、占口 hover */
  fillAccent: "var(--accent)",
  /** 待连线拖入 hover */
  fillPendingHover: "color-mix(in srgb, var(--accent) 70%, var(--surface1))",
  /** 默认边框（灰白） */
  borderIdle: "1px solid color-mix(in srgb, var(--text2) 45%, transparent)",
  /** 选中 / 激活边框（橙黄） */
  borderAccent: "1px solid var(--accent)",
  /** 选中空心高亮边框 */
  borderSelectedHollow: "2px solid var(--accent)",
  /** @deprecated 使用 fillAccent */
  fillOccupied: "var(--accent)",
  /** @deprecated 使用 borderAccent */
  borderOccupied: "1px solid var(--accent)",
} as const;

export const EDGE_COLORS = {
  /** 默认边色（灰白，略提亮便于辨认） */
  strokeDefault: "color-mix(in srgb, var(--text2) 68%, var(--border))",
  /** 选中边色（橙黄） */
  strokeSelected: "var(--accent)",
  /** connectFrom 激活边色 */
  strokeActiveFrom: "var(--accent)",
} as const;
