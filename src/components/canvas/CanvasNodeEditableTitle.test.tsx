/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef, type MutableRefObject } from "react";
import { afterEach, expect, it } from "vitest";
import CanvasNodeEditableTitle from "./CanvasNodeEditableTitle";

afterEach(() => cleanup());

function Title(props: { nodeId: string; value: string; isSelected?: boolean }) {
  const dragging = useRef(false);
  return (
    <CanvasNodeEditableTitle
      nodeId={props.nodeId}
      value={props.value}
      isSelected={props.isSelected}
      isCanvasDraggingRef={dragging as MutableRefObject<boolean>}
      onCommit={() => undefined}
    />
  );
}

async function pressTab(target: EventTarget = document.body) {
  await act(async () => {
    fireEvent.keyDown(target, { key: "Tab" });
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
  });
}

it("puts the caret after the selected node title when Tab is pressed", async () => {
  render(
    <div data-ic-canvas-root="true">
      <Title nodeId="a" value="镜头一" isSelected />
      <Title nodeId="b" value="镜头二" />
    </div>,
  );
  await pressTab();
  const input = screen.getByRole("textbox") as HTMLInputElement;
  expect(input.value).toBe("镜头一");
  expect(input.selectionStart).toBe(input.value.length);
  expect(input.selectionEnd).toBe(input.value.length);
  expect(document.activeElement).toBe(input);
});

it("leaves the title idle when several nodes are selected or focus is outside the canvas", async () => {
  const view = render(
    <div>
      <div data-ic-canvas-root="true">
        <Title nodeId="a" value="镜头一" isSelected />
        <Title nodeId="b" value="镜头二" isSelected />
      </div>
      <button type="button">侧栏</button>
    </div>,
  );
  await pressTab();
  expect(screen.queryByRole("textbox")).toBeNull();
  view.rerender(
    <div>
      <div data-ic-canvas-root="true">
        <Title nodeId="a" value="镜头一" isSelected />
        <Title nodeId="b" value="镜头二" />
      </div>
      <button type="button">侧栏</button>
      <textarea aria-label="正文" />
    </div>,
  );
  await pressTab(screen.getByRole("button"));
  await pressTab(screen.getByRole("textbox"));
  expect(screen.getAllByRole("textbox")).toHaveLength(1);
});
