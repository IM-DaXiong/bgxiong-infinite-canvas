import { describe, expect, it } from "vitest";
import {
  occupiedInputPortIndices,
  resolveNodeBodyInputPort,
} from "./resolveNodeBodyInputPort";

const open = { acceptsInput: true, visibleCount: 3, maxPorts: 9 };

describe("resolveNodeBodyInputPort", () => {
  it("picks the first empty port", () => {
    expect(resolveNodeBodyInputPort(open, [0, 1])).toEqual({ status: "port", portIndex: 2 });
  });

  it("fills a hole before later empty ports", () => {
    expect(resolveNodeBodyInputPort(open, [0, 2])).toEqual({ status: "port", portIndex: 1 });
  });

  it("ignores the edge being dragged off", () => {
    const edges = [
      { id: "keep", toNodeId: "n", toPortIndex: 0 },
      { id: "drag", toNodeId: "n", toPortIndex: 1 },
    ];
    const occupied = occupiedInputPortIndices(edges, "n", "drag");
    expect(occupied).toEqual([0]);
    expect(resolveNodeBodyInputPort({ acceptsInput: true, visibleCount: 2, maxPorts: 9 }, occupied)).toEqual({
      status: "port",
      portIndex: 1,
    });
  });

  it("opens the next index when every published port is full and under the cap", () => {
    expect(resolveNodeBodyInputPort({ acceptsInput: true, visibleCount: 2, maxPorts: 9 }, [0, 1])).toEqual({
      status: "port",
      portIndex: 2,
    });
  });

  it("reports capacity when the published range is full and at the cap", () => {
    expect(
      resolveNodeBodyInputPort({ acceptsInput: true, visibleCount: 9, maxPorts: 9 }, [0, 1, 2, 3, 4, 5, 6, 7, 8]),
    ).toEqual({ status: "atCapacity", maxPorts: 9 });
  });

  it("returns none when the node does not accept input", () => {
    expect(resolveNodeBodyInputPort({ acceptsInput: false, visibleCount: 3, maxPorts: 9 }, [])).toEqual({
      status: "none",
    });
    expect(resolveNodeBodyInputPort(null, [])).toEqual({ status: "none" });
  });
});
