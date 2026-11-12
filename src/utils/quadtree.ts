/**
 * Quadtree spatial index for efficient canvas viewport culling queries.
 */
/** 四叉树空间索引：加速视口裁剪的 AABB 查询 */

/** 二维矩形边界 */
export interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** 四叉树节点 */
interface QuadTreeNode<T> {
  /** 该节点内存储的条目（当超过 capacity 时会被下推） */
  items: Array<{ id: string; bbox: BBox; data: T }>;
  children: QuadTreeNode<T>[] | null;
  bounds: BBox;
}

const DEFAULT_CAPACITY = 8;
const DEFAULT_MAX_DEPTH = 6;

/**
 * 创建四叉树
 * @param bounds 世界坐标系下的总边界
 */
export function createQuadtree<T>(
  bounds: BBox,
  capacity = DEFAULT_CAPACITY,
  maxDepth = DEFAULT_MAX_DEPTH,
) {
  const root: QuadTreeNode<T> = {
    items: [],
    children: null,
    bounds,
  };

  return {
    /** 插入一个条目 */
    insert(id: string, bbox: BBox, data: T) {
      quadtreeInsert(root, id, bbox, data, capacity, maxDepth, 0);
    },
    /** 查询与给定矩形相交的所有条目 */
    query(searchBox: BBox): Array<{ id: string; bbox: BBox; data: T }> {
      const results: Array<{ id: string; bbox: BBox; data: T }> = [];
      quadtreeQuery(root, searchBox, results);
      return results;
    },
    /** 清空 */
    clear() {
      root.items = [];
      root.children = null;
    },
  };
}

function quadtreeInsert<T>(
  node: QuadTreeNode<T>,
  id: string,
  bbox: BBox,
  item: T,
  capacity: number,
  maxDepth: number,
  depth: number,
) {
  // 有子节点：递归下推
  if (node.children !== null) {
    for (const child of node.children) {
      if (bboxIntersects(child.bounds, bbox)) {
        quadtreeInsert(child, id, bbox, item, capacity, maxDepth, depth + 1);
      }
    }
    return;
  }

  node.items.push({ id, bbox, data: item });

  // 超过容量且未到最大深度：分裂
  if (node.items.length > capacity && depth < maxDepth) {
    splitNode(node, capacity, maxDepth, depth);
  }
}

function splitNode<T>(
  node: QuadTreeNode<T>,
  capacity: number,
  maxDepth: number,
  depth: number,
) {
  const { minX, minY, maxX, maxY } = node.bounds;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  node.children = [
    { // NW
      items: [],
      children: null,
      bounds: { minX, minY, maxX: midX, maxY: midY },
    },
    { // NE
      items: [],
      children: null,
      bounds: { minX: midX, minY, maxX, maxY: midY },
    },
    { // SW
      items: [],
      children: null,
      bounds: { minX, minY: midY, maxX: midX, maxY },
    },
    { // SE
      items: [],
      children: null,
      bounds: { minX: midX, minY: midY, maxX, maxY },
    },
  ];

  // 将现有条目分配到子节点
  const items = node.items;
  node.items = [];
  for (const entry of items) {
    quadtreeInsert(node, entry.id, entry.bbox, entry.data, capacity, maxDepth, depth + 1);
  }
}

function quadtreeQuery<T>(
  node: QuadTreeNode<T>,
  searchBox: BBox,
  results: Array<{ id: string; bbox: BBox; data: T }>,
) {
  // 当前节点边界与搜索框不相交
  if (!bboxIntersects(node.bounds, searchBox)) return;

  // 检查当前节点内的条目
  for (const entry of node.items) {
    if (bboxIntersects(entry.bbox, searchBox)) {
      results.push(entry);
    }
  }

  // 递归查询子节点
  if (node.children !== null) {
    for (const child of node.children) {
      quadtreeQuery(child, searchBox, results);
    }
  }
}

function bboxIntersects(a: BBox, b: BBox): boolean {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY);
}
