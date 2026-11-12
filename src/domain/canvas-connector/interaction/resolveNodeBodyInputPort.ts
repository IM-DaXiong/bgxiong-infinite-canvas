/**
 * 瓦片松手落点（INV-LINK-DROP-NODE-02~04）
 *
 * 不读 DOM、不按坐标猜最近圆点。visibleCount / maxPorts / acceptsInput
 * 由宿主传入，必须是它渲染入点圆点时用的那份已发布 Rust 布局（SP042：maxPorts
 * 取自 Rust host policy，视频目标为 "unbounded"）。
 */

/** Rust `PortLimit` 线上形态：有界整数或 "unbounded"。 */
export type PublishedPortLimit = number | "unbounded";

export type PublishedNodeBodyPorts = {
  acceptsInput: boolean;
  visibleCount: number;
  maxPorts: PublishedPortLimit;
};

export type NodeBodyDropResolution =
  | { status: "port"; portIndex: number }
  | { status: "atCapacity"; maxPorts: number }
  | { status: "none" };

type PortEdgeOccupancy = {
  id: string;
  toNodeId: string;
  toPortIndex: number;
};

function whole(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.trunc(n));
}

/** 指向该节点的入点序号。正在拖走的边不算占用。 */
export function occupiedInputPortIndices(
  edges: readonly PortEdgeOccupancy[],
  nodeId: string,
  detachedEdgeId?: string,
): number[] {
  const out: number[] = [];
  for (const edge of edges) {
    if (edge.toNodeId !== nodeId) continue;
    if (detachedEdgeId && edge.id === detachedEdgeId) continue;
    const port = whole(edge.toPortIndex);
    if (port !== edge.toPortIndex) continue;
    out.push(port);
  }
  return out;
}

/**
 * 第一个空入点；已发布区间全满且未到上限时返回下一个序号（visibleCount）。
 * 已到上限返回 atCapacity。不接受入边或没有布局返回 none。
 */
export function resolveNodeBodyInputPort(
  published: PublishedNodeBodyPorts | null,
  occupiedPortIndices: readonly number[],
): NodeBodyDropResolution {
  if (!published || !published.acceptsInput) return { status: "none" };
  const visible = whole(published.visibleCount);
  const occupied = new Set(occupiedPortIndices.map(whole));
  for (let index = 0; index < visible; index += 1) {
    if (!occupied.has(index)) return { status: "port", portIndex: index };
  }
  // all published ports taken (incl. in-flight reservations): next index after the highest taken
  let next = visible;
  while (occupied.has(next)) next += 1;
  if (published.maxPorts === "unbounded") return { status: "port", portIndex: next };
  const maxPorts = whole(published.maxPorts);
  if (next < maxPorts) return { status: "port", portIndex: next };
  return { status: "atCapacity", maxPorts };
}

/**
 * 进行中的落点占口（提交未回写前）。同一节点并发松手不会选到同一个口；边集更新后清空，
 * 由后端 CAS 做最终裁决。
 */
export class InputPortReservations {
  private readonly byNode = new Map<string, Set<number>>();

  add(nodeId: string, port: number): void {
    let set = this.byNode.get(nodeId);
    if (!set) {
      set = new Set();
      this.byNode.set(nodeId, set);
    }
    set.add(port);
  }

  of(nodeId: string): number[] {
    return [...(this.byNode.get(nodeId) ?? [])].sort((a, b) => a - b);
  }

  clear(): void {
    this.byNode.clear();
  }
}
