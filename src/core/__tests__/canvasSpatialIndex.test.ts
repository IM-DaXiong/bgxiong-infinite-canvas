import { describe, expect, it } from 'vitest';
import { buildCanvasSpatialIndex, geomsFromNodes } from '../canvasSpatialIndex';
import { clampCanvasViewportToBounds } from '../canvasViewportPolicy';

function n(id: string, x: number, y: number, w = 10, h = 10) {
  return { id, x, y, width: w, height: h };
}

describe('canvasSpatialIndex', () => {
  it('contains-all returns stable allIds without inventing extras', () => {
    const geoms = geomsFromNodes([n('a', 0, 0), n('b', 50, 0), n('c', 100, 50)]);
    const idx = buildCanvasSpatialIndex(geoms, 1);
    const huge = { minX: -1e6, minY: -1e6, maxX: 1e6, maxY: 1e6 };
    expect(idx.containsAll(huge)).toBe(true);
    expect(idx.queryIds(huge)).toBe(idx.allIds);
    expect([...idx.allIds]).toEqual(['a', 'b', 'c']);
  });

  it('partial query does not return far nodes', () => {
    const geoms = geomsFromNodes([n('a', 0, 0), n('far', 5000, 0)]);
    const idx = buildCanvasSpatialIndex(geoms, 1);
    const ids = idx.queryIds({ minX: -10, minY: -10, maxX: 40, maxY: 40 });
    expect(ids).toContain('a');
    expect(ids).not.toContain('far');
  });
});

describe('clampCanvasViewportToBounds', () => {
  it('clamps hydrate table for dense 1% contract', () => {
    const max = 10;
    const min = 0.01;
    expect(clampCanvasViewportToBounds({ panX: 0, panY: 0, scale: 0 }, min, max).scale).toBe(0.01);
    expect(clampCanvasViewportToBounds({ panX: 0, panY: 0, scale: 0.005 }, min, max).scale).toBe(0.01);
    expect(clampCanvasViewportToBounds({ panX: 0, panY: 0, scale: 0.01 }, min, max).scale).toBe(0.01);
    expect(clampCanvasViewportToBounds({ panX: 0, panY: 0, scale: 0.1 }, min, max).scale).toBe(0.1);
    expect(clampCanvasViewportToBounds({ panX: 0, panY: 0, scale: 99 }, min, max).scale).toBe(10);
  });
});
