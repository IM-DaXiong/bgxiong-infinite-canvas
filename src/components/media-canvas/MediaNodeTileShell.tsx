import React, { type ComponentProps, type ReactNode } from "react";
import { CanvasNodeFloatingAction } from "../../canvas-chrome/CanvasNodeFloatingAction";
import { CanvasNodeTileRoot } from "../../canvas-chrome/CanvasNodeTileRoot";
import { useCanvasNodeTileHover } from "../../canvas-chrome/useCanvasNodeTileHover";
import CanvasNodeShell from "../canvas/CanvasNodeShell";
import { CanvasNodeFloatingActionGroup } from "../../canvas-chrome/CanvasNodeFloatingActionGroup";
import { typographyRefs } from "../../canvas-chrome/typography";

export interface MediaNodeTileShellProps {
  nodeId: string;
  kind: ComponentProps<typeof CanvasNodeShell>["kind"];
  kindLabel: string;
  title: ComponentProps<typeof CanvasNodeShell>["title"];
  isSelected: boolean;
  scale: number;
  actions: ComponentProps<typeof CanvasNodeFloatingActionGroup>["items"];
  resetSize: ComponentProps<typeof CanvasNodeShell>["resetSize"];
  trailing?: ReactNode;
  footer?: ReactNode;
  promptSnippet?: string;
  children?: ReactNode;
}

/** Shared node chrome; workspace actions and identity are supplied by its host. */
export function MediaNodeTileShell({ nodeId, kind, kindLabel, title, isSelected, scale, actions, resetSize, trailing, footer, promptSnippet, children }: MediaNodeTileShellProps) {
  const { hovered, tileRootHandlers } = useCanvasNodeTileHover();
  const tileHovered = hovered || isSelected;
  return (
    <CanvasNodeTileRoot nodeId={nodeId} hovered={hovered} tileRootHandlers={tileRootHandlers} data-canvas-media-tile={["image", "video", "audio", "text"].includes(kind) || undefined} data-canvas-node data-node-id={nodeId}>
      {actions.length > 1 || actions.some((action) => action.corner) ? (
        <CanvasNodeFloatingActionGroup tileHovered={tileHovered} enabled scale={scale} items={actions} />
      ) : actions.length === 1 ? (
        <CanvasNodeFloatingAction kind={actions[0].kind} tileHovered={tileHovered} enabled={actions[0].enabled} label={actions[0].label} scale={scale} onClick={actions[0].onClick} />
      ) : null}
      <CanvasNodeShell kind={kind} kindLabel={kindLabel} kindIconOnly title={title} trailing={trailing} resetSize={resetSize} footer={footer ?? (promptSnippet?.trim() ? <span style={{ fontSize: typographyRefs.textXs, color: "var(--text2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "block", maxWidth: "100%" }}>{promptSnippet.trim().slice(0, 80)}</span> : undefined)} isSelected={isSelected} isHovered={hovered} density="compact">
        {children}
      </CanvasNodeShell>
    </CanvasNodeTileRoot>
  );
}
