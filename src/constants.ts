/**
 * 模块：无限画布（InfiniteCanvas）
 * 作用：拖拽日志节流、拖动阈值、裁剪缓冲区等与画布交互相关的数值常量。
 *
 * 导出：DRAG_MOVE_LOG_INTERVAL_MS、DRAG_START_THRESHOLD_PX、DEFAULT_CULL_BUFFER、CONTENT_BOUNDS_PADDING
 * 依赖：无
 * 消费者：`InfiniteCanvas.tsx`、后续拆出的 hooks。
 */

/** 拖拽位移日志最小间隔（毫秒），避免刷屏 */
export const DRAG_MOVE_LOG_INTERVAL_MS = 80;

/** 超过该屏幕像素位移才视为「已开始拖动」 */
export const DRAG_START_THRESHOLD_PX = 8;

/** 缩放手势激活阈值（屏幕 px，欧氏）— 小于该值不进入 resize，保护单击/双击 */
export const CANVAS_TILE_RESIZE_ACTIVATION_THRESHOLD_PX = 4;

export const CANVAS_TILE_RESIZE_MIN_WIDTH = 40;
export const CANVAS_TILE_RESIZE_MIN_HEIGHT = 30;
export const CANVAS_TILE_RESIZE_MAX_DIMENSION = 2000;

/** 视口裁剪默认外包矩形增量（世界坐标） */
export const DEFAULT_CULL_BUFFER = 200;

/** 内容包围盒额外留白（世界坐标），用于平移补偿等 */
export const CONTENT_BOUNDS_PADDING = 96;

/** 全产品无限画布最小缩放比例（10%） */
export const CANVAS_MIN_SCALE = 0.1;

/** Dense-graph hosts only: FC / Segment / Storyboard (INV-DENSE-CANVAS-SCALE-01) */
export const DENSE_GRAPH_CANVAS_MIN_SCALE = 0.01;

/** 全产品无限画布最大缩放比例（1000%） */
export const CANVAS_MAX_SCALE = 10;

/** HUD ± 按钮缩放步进系数（与滚轮一致） */
export const CANVAS_ZOOM_STEP_FACTOR = 1.08;

/** 默认连线层：在节点瓦片下方（INV-LINK-LAYER-02） */
export const CANVAS_EDGE_LAYER_Z_UNDER = 0;

/** 选中/框选连线层：高于整个节点堆叠层（INV-LINK-LAYER-03） */
export const CANVAS_EDGE_LAYER_Z_PROMOTED = 11;

/** P1：严格视口外 shell 使用 content-visibility:auto（PLAN 画布性能 v2.1） */
export const CANVAS_PERF_CONTENT_VISIBILITY = true;

/**
 * P1：世界层 CSS contain（PLAN 画布性能 v2.1）
 * INV-IC-WORLD-LAYER-CONTAIN-01：仅 layout+style；**禁止 paint**（与 INV-MASONRY-DRAG-04 冻结 bounds 冲突，拖至边缘会裁切）
 */
export const CANVAS_PERF_WORLD_LAYER_CONTAIN = true;
/** P1：多选/多节点拖动时对参与者设置 will-change:transform */
export const CANVAS_PERF_MULTI_DRAG_WILL_CHANGE = true;

/**
 * P3 方案 D：拖拽中仍 windowed，参与者+邻居 full mount，其余 placeholder。
 * false =  legacy 全量 bypassWindowing（回退开关）
 */
export const CANVAS_PERF_LAYERED_DRAG_MOUNT = true;

/** P0：拖拽会话内 mount 分层统计落盘（InfiniteCanvasPerf） */
export const CANVAS_PERF_LOG_MOUNT_STATS = true;

/** P3：邻居判定 — seed 包围盒外扩（世界坐标 px） */
export const CANVAS_LAYERED_DRAG_NEIGHBOR_MARGIN_PX = DEFAULT_CULL_BUFFER;
