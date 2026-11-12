/**
 * 画布屏幕恒定字号常量（ui/src/theme/typographyScreenPx.ts）
 *
 * 职责：为 InfiniteCanvas `sp()` 提供语义屏幕 px 常量。
 * 上游：index.css :root --text-*（通过 typographyContract.test.ts 锁定数值一致）。
 * 下游：resolveBadgeChrome.ts / CanvasNodeFloatingAction*.tsx / CanvasZoomHud.tsx。
 *
 * INV-TYPE-11：常量唯一定义在此文件；禁止业务文件散落魔法数字。
 *
 * 映射关系（SCREEN_TO_CSS_VAR in typographyContract.test.ts）：
 *   badgeDefault       → --text-sm   (13px)  原 12
 *   badgeCompact       → --text-xs   (12px)  原 11
 *   badgeMicro         → --text-2xs  (11px)  原 10
 *   placeholder        → --text-xs   (12px)  原 11
 *   zoomHud            → --text-sm   (13px)  原 12
 *   floatingAction     → --text-sm   (13px)  原 12
 *   floatingActionCompact → --text-xs (12px) 原 11
 *   edgeSubmitBadge    → --text-xl   (16px)  选中连线游走胶囊
 */

export const typographyScreenPx = {
  badgeDefault: 13,
  badgeCompact: 12,
  badgeMicro: 11,
  placeholder: 12,
  zoomHud: 13,
  floatingAction: 13,
  floatingActionCompact: 12,
  edgeSubmitBadge: 16,
  /** 画布 overlay 标签最小屏幕 px（zoom 补偿下限；原 8 → +1） */
  badgeFloor: 9,
} as const;
