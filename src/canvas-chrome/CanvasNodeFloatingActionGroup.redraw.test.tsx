/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CanvasNodeFloatingActionGroup, type CanvasFloatingActionGroupItem } from "./CanvasNodeFloatingActionGroup";
import { resolveCanvasFloatingActionPlacement } from "./resolveCanvasFloatingActionPlacement";

afterEach(cleanup);

it("places the trigger last and keeps the parent and child clicks independent", () => {
  const open = vi.fn();
  const redraw = vi.fn();
  const items: CanvasFloatingActionGroupItem[] = [{
    id: "workbench", kind: "video", label: "工作台", onClick: open,
    corner: { icon: "settings", sideAction: { label: "抽卡", icon: "dice", onClick: redraw } },
  }, { id: "frames", kind: "image", label: "静帧", onClick: vi.fn() }];
  const { container, rerender } = render(<CanvasNodeFloatingActionGroup items={items} tileHovered scale={0.3} />);
  const group = container.querySelector("[data-canvas-corner-actions]");
  expect(group?.querySelectorAll("button")[0].textContent).toBe("静帧");
  expect(group?.hasAttribute("data-canvas-corner-icons")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "抽卡" }));
  expect(redraw).toHaveBeenCalledOnce();
  expect(open).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "工作台" }));
  expect(open).toHaveBeenCalledOnce();
  rerender(<CanvasNodeFloatingActionGroup tileHovered items={[{ ...items[0], corner: { icon: "settings" } }]} />);
  expect(screen.queryByRole("button", { name: "抽卡" })).toBeNull();
  expect(group?.hasAttribute("data-canvas-corner-icons")).toBe(false);
});

it("compensates zoom at the right edge and keeps reduced screen size below half", () => {
  for (const [scale, expected] of [[1.5, 1], [1, 1], [0.5, 1], [0.4, 0.8], [0.3, 0.6], [0.2, 0.4]]) {
    const layout = resolveCanvasFloatingActionPlacement({ scale, flushCorner: true });
    const world = Number(layout.innerStyle.transform?.match(/scale\((.*)\)/)?.[1] ?? 1);
    expect(world * scale).toBeCloseTo(expected);
    expect(layout.outerStyle.right).toBe(0);
    expect(layout.hitBridgeHeightWorldPx).toBe(0);
  }
});

it("acknowledges one activation and retracts after the host removes the action", () => {
  const run = vi.fn();
  const parent = { id: "open", kind: "image" as const, label: "工作台", onClick: vi.fn() };
  const corner = { icon: "settings", sideAction: { label: "抽卡", icon: "dice", onClick: run,
    feedback: { label: "已启动", icon: "check" } } };
  const view = render(<CanvasNodeFloatingActionGroup tileHovered items={[{ ...parent, corner }]} />);
  fireEvent.click(screen.getByRole("button", { name: "抽卡" }), { detail: 0 });
  view.rerender(<CanvasNodeFloatingActionGroup tileHovered items={[{ ...parent, corner: { icon: "settings" } }]} />);
  const status = screen.getByRole("status", { name: "已启动" });
  fireEvent.click(status);
  expect(run).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "工作台" }));
  fireEvent.animationEnd(status);
  // jsdom may expose only the prefixed event to React.
  fireEvent(status, new Event("webkitAnimationEnd", { bubbles: true }));
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.queryByRole("button", { name: "抽卡" })).toBeNull();
});
