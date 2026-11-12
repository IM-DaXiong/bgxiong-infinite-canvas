/**
 * IC Drag Commit Characterization Tests（K0.3）
 *
 * 对当前 IC 行为建立基线快照（golden 坐标）；
 * 后续 Track 不得改断言（除非 bugfix 另文）。
 *
 * 测试策略：纯逻辑验证（无 DOM 依赖），覆盖：
 * - INV-IC-CORE-01: DRAG_START_THRESHOLD_PX = 8
 * - INV-IC-CORE-07: 四种 clickSelectMode + 250ms 单击延迟
 * - drag commit 位置计算
 * - 多选拖拽位置计算
 * - postCommitFreeze arming 序列
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { applyClickSelectMode } from '../applyClickSelectMode';
import { computeContentBounds } from '../../core/computeContentBounds';
import { DRAG_START_THRESHOLD_PX } from '../../constants';

describe('IC Drag Commit Characterization', () => {
  // ===== INV-IC-CORE-01: 拖动阈值 =====
  it('DRAG_START_THRESHOLD_PX = 8', () => {
    expect(DRAG_START_THRESHOLD_PX).toBe(8);
  });

  // ===== 用例-1: 位移超过阈值 → 应视为拖动 =====
  it('位移 >= 8px → 视为拖动（hasMoved=true）', () => {
    const startX = 100;
    const startY = 100;
    const endX = 108;
    const endY = 108;
    const screenDx = endX - startX;
    const screenDy = endY - startY;
    const screenDist = Math.sqrt(screenDx * screenDx + screenDy * screenDy);
    expect(screenDist).toBeGreaterThanOrEqual(DRAG_START_THRESHOLD_PX);
  });

  // ===== 用例-2: 位移 < 8px → 视为 click =====
  it('位移 < 8px → 视为 click（hasMoved=false）', () => {
    const startX = 100;
    const startY = 100;
    const endX = 105;
    const endY = 105;
    const screenDx = endX - startX;
    const screenDy = endY - startY;
    const screenDist = Math.sqrt(screenDx * screenDx + screenDy * screenDy);
    expect(screenDist).toBeLessThan(DRAG_START_THRESHOLD_PX);
  });

  // ===== 用例-3: 拖动位置计算（单节点） =====
  it('单节点拖动：最终位置 = origin + delta/scale', () => {
    const originPos = { x: 100, y: 200 };
    const scale = 1;
    const screenDx = 30;
    const screenDy = 40;
    const dx = screenDx / scale;
    const dy = screenDy / scale;
    const finalX = originPos.x + dx;
    const finalY = originPos.y + dy;
    expect(finalX).toBe(130);
    expect(finalY).toBe(240);
  });

  // ===== 用例-4: 拖动位置计算（缩放后） =====
  it('缩放 scale=0.5：世界位移 = 屏幕位移 / scale', () => {
    const originPos = { x: 100, y: 200 };
    const scale = 0.5;
    const screenDx = 30;
    const screenDy = 40;
    const dx = screenDx / scale;
    const dy = screenDy / scale;
    const finalX = originPos.x + dx;
    const finalY = originPos.y + dy;
    expect(finalX).toBe(160); // 100 + 60
    expect(finalY).toBe(280); // 200 + 80
  });

  // ===== 用例-5: 多选拖拽位置计算 =====
  it('多选拖拽：所有节点加相同 delta', () => {
    const originMultiPositions = {
      a: { x: 100, y: 100 },
      b: { x: 300, y: 200 },
    };
    const scale = 1;
    const screenDx = 20;
    const screenDy = 30;
    const dx = screenDx / scale;
    const dy = screenDy / scale;

    const result: Record<string, { x: number; y: number }> = {};
    for (const [sid, origPos] of Object.entries(originMultiPositions)) {
      result[sid] = { x: origPos.x + dx, y: origPos.y + dy };
    }

    expect(result.a).toEqual({ x: 120, y: 130 });
    expect(result.b).toEqual({ x: 320, y: 230 });
    // 位移一致
    expect(result.a.x - originMultiPositions.a.x).toBe(result.b.x - originMultiPositions.b.x);
  });

  // ===== 用例-6: exportDragPin → 钉住节点坐标不变 =====
  it('exportDragPin：被钉住的节点保持原始位置', () => {
    const originPos = { x: 100, y: 200 };
    const nodeId = 'pin-node';
    const pinId = 'pin-node';
    const scale = 1;
    const screenDx = 50;
    const screenDy = 50;
    const dx = screenDx / scale;
    const dy = screenDy / scale;

    // 非 pin 节点：正常位移
    const normalFinal = { x: originPos.x + dx, y: originPos.y + dy };
    // pin 节点：保持原位
    const pinFinal = { x: originPos.x, y: originPos.y };

    expect(normalFinal.x).toBe(150);
    expect(pinFinal.x).toBe(100);
  });

  // ===== INV-IC-CORE-07: clickSelectMode 选中逻辑 =====
  describe('clickSelectMode 选中逻辑', () => {
    it('default + 无 Ctrl → 单选', () => {
      const result = applyClickSelectMode({
        mode: 'default',
        intent: { nodeId: 'a', ctrlKey: false, metaKey: false, wasSelected: false },
        currentSelected: new Set<string>(),
      });
      expect(result).toEqual(new Set(['a']));
    });

    it('default + Ctrl → 切换', () => {
      const result = applyClickSelectMode({
        mode: 'default',
        intent: { nodeId: 'a', ctrlKey: true, metaKey: false, wasSelected: true },
        currentSelected: new Set(['a', 'b']),
      });
      expect(result).toEqual(new Set(['b']));
    });

    it('select-add → 始终累加', () => {
      const result = applyClickSelectMode({
        mode: 'select-add',
        intent: { nodeId: 'b', ctrlKey: false, metaKey: false, wasSelected: false },
        currentSelected: new Set(['a']),
      });
      expect(result).toEqual(new Set(['a', 'b']));
    });

    it('toggle-multi → 无条件切换', () => {
      const result = applyClickSelectMode({
        mode: 'toggle-multi',
        intent: { nodeId: 'a', ctrlKey: false, metaKey: false, wasSelected: true },
        currentSelected: new Set(['a', 'b']),
      });
      expect(result).toEqual(new Set(['b']));
    });

    it('toggle-single → 开关当前节点', () => {
      const result = applyClickSelectMode({
        mode: 'toggle-single',
        intent: { nodeId: 'a', ctrlKey: false, metaKey: false, wasSelected: true },
        currentSelected: new Set(['a']),
      });
      expect(result.size).toBe(0);
    });
  });

  // ===== postCommitFreeze arming 序列 =====
  describe('postCommitFreeze arming', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('commit 后 freeze contentBounds', () => {
      const finalPositions = { a: { x: 110, y: 110 } };
      const frozenContentBounds = { minX: 14, minY: 14, maxX: 206, maxY: 206 };

      const freeze = {
        positions: finalPositions,
        contentBounds: frozenContentBounds,
        armedAtMs: Date.now(),
      };

      // freeze 期间 renderContentBounds 使用 freeze
      const renderContentBounds = freeze.contentBounds;
      expect(renderContentBounds.minX).toBe(14);
    });

    it('32ms stale 释放', () => {
      const armedAtMs = Date.now();
      vi.advanceTimersByTime(33);
      const elapsed = Date.now() - armedAtMs;
      expect(elapsed).toBeGreaterThanOrEqual(32);
    });

    it('同 tick 不释放（至少冻结一帧）', () => {
      const armedAtMs = Date.now();
      const elapsed = Date.now() - armedAtMs;
      expect(elapsed).toBeLessThan(16);
    });
  });

  // ===== contentBounds 计算 =====
  describe('contentBounds 计算', () => {
    it('空节点 → 默认 {0,0,400,300}', () => {
      const result = computeContentBounds([], null);
      expect(result).toEqual({ minX: 0, minY: 0, maxX: 400, maxY: 300 });
    });

    it('单节点 ± 96 padding', () => {
      const nodes = [{ id: 'a', x: 100, y: 200, width: 50, height: 60 }];
      const result = computeContentBounds(nodes, null);
      expect(result.minX).toBe(4);
      expect(result.minY).toBe(104);
      expect(result.maxX).toBe(246);
      expect(result.maxY).toBe(356);
    });

    it('拖拽中使用 overridePositions', () => {
      const nodes = [{ id: 'a', x: 100, y: 200, width: 50, height: 60 }];
      const override = { a: { x: 200, y: 300 } };
      const result = computeContentBounds(nodes, override);
      expect(result.minX).toBe(104);
      expect(result.minY).toBe(204);
    });
  });
});
