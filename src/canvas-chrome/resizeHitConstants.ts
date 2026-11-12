/**
 * 模块：公共布局常量 — 命中厚度（common/layout/resizeHitConstants）
 *
 * 职责：全仓唯一命中厚度数字（px），供 Splitter 分割条与 UiEdgeResizeShell 多行框拖拽壳共用。
 *
 * 主要导出：
 * - RESIZE_EDGE_HIT_TOTAL_PX：边/角拖拽命中区总厚度（5px）。
 *   Splitter 视觉轨道为 1px 实线，命中透明层向两侧各扩展 2px 凑足 5px；
 *   Shell 的四边条与四角正方形边长亦统一使用此值，不再各自定义。
 *
 * 依赖：无。
 */

/** 拖拽命中区总厚度（px）—— Splitter 透明轨道 / Shell 四边条 / Shell 四角正方形共用 */
export const RESIZE_EDGE_HIT_TOTAL_PX = 5;
