import type { CanvasNode, CanvasPortEdge, CanvasViewport } from "@bgxiong/infinite-canvas";

export type FixtureName = "small" | "dense";
export type Tile = { kind: "text" | "image" | "audio" | "video"; title: string; body: string };

export const initialViewport: CanvasViewport = { panX: 24, panY: 36, scale: 1 };

export function createFixture(fixture: FixtureName): { nodes: CanvasNode<Tile>[]; edges: CanvasPortEdge[] } {
  if (fixture === "dense") {
    return {
      nodes: Array.from({ length: 1000 }, (_, index) => ({
        id: `dense:${index}`,
        x: index % 40 * 320,
        y: Math.floor(index / 40) * 220,
        width: 240,
        height: 140,
        data: { kind: "text", title: "Text", body: `Canvas S1 ${index}` },
      })),
      edges: Array.from({ length: 800 }, (_, index) => ({
        id: `reference:${index}`,
        fromNodeId: `dense:${index}`,
        toNodeId: `dense:${index + 1}`,
        toPortIndex: 0,
      })),
    };
  }
  return {
    nodes: [
      { id: "small:text", x: 96, y: 74, width: 280, height: 160, data: { kind: "text", title: "Prompt", body: "Warm light. A quiet composition." } },
      { id: "small:image", x: 40, y: 240, width: 200, height: 160, data: { kind: "image", title: "Reference", body: "" } },
      { id: "small:video", x: 320, y: 240, width: 240, height: 160, data: { kind: "video", title: "Video", body: "Drop a link to this node" } },
      { id: "small:audio", x: 704, y: 311, width: 220, height: 160, data: { kind: "audio", title: "Audio", body: "" } },
    ],
    edges: [
      { id: "prompt-to-image", fromNodeId: "small:text", toNodeId: "small:image", toPortIndex: 0 },
      { id: "image-to-video", fromNodeId: "small:image", toNodeId: "small:video", toPortIndex: 0 },
      { id: "prompt-to-audio", fromNodeId: "small:text", toNodeId: "small:audio", toPortIndex: 0 },
    ],
  };
}
