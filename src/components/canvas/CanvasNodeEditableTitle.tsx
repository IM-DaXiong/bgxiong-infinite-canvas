import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { isComposingEvent, isEditableTarget } from "../../interaction/editableTarget";
import { typographyRefs } from "../../canvas-chrome/typography";

let activeEditingTitleNodeId: string | null = null;

type TitleCaret = "select" | "end";

export type SelectedTitleEntry = {
  begin: () => void;
  getEl: () => HTMLElement | null;
};

const selectedTitles = new Map<string, SelectedTitleEntry>();
let tabListenerCount = 0;

function documentHasLayout(): boolean {
  return document.documentElement.getClientRects().length > 0;
}

function isTitleShown(el: HTMLElement): boolean {
  if (documentHasLayout()) return el.getClientRects().length > 0;
  let node: HTMLElement | null = el;
  while (node) {
    if (node.hidden || node.style.display === "none") return false;
    node = node.parentElement;
  }
  return el.isConnected;
}

function tabRenameTarget(event: KeyboardEvent): SelectedTitleEntry | null {
  if (event.key !== "Tab" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return null;
  if (event.repeat || isComposingEvent(event) || isEditableTarget(event)) return null;
  const target = event.target instanceof HTMLElement ? event.target : null;
  if (target?.tagName === "SELECT") return null;
  const root = target?.closest("[data-ic-canvas-root]");
  const focusIsDocument = !target || target === document.body || target === document.documentElement;
  if (!root && !focusIsDocument) return null;
  const matches: SelectedTitleEntry[] = [];
  for (const entry of selectedTitles.values()) {
    const el = entry.getEl();
    if (!el || !isTitleShown(el)) continue;
    if (root && !root.contains(el)) continue;
    matches.push(entry);
  }
  return matches.length === 1 ? matches[0] : null;
}

function onCanvasTitleTab(event: KeyboardEvent): void {
  if (event.defaultPrevented) return;
  const entry = tabRenameTarget(event);
  if (!entry) return;
  event.preventDefault();
  event.stopPropagation();
  entry.begin();
}

function retainTitleTabListener(): () => void {
  if (tabListenerCount === 0) {
    window.addEventListener("keydown", onCanvasTitleTab, true);
  }
  tabListenerCount += 1;
  return () => {
    tabListenerCount -= 1;
    if (tabListenerCount === 0) {
      window.removeEventListener("keydown", onCanvasTitleTab, true);
    }
  };
}

export function registerCanvasTitleTabTarget(nodeId: string, entry: SelectedTitleEntry): () => void {
  selectedTitles.set(nodeId, entry);
  const release = retainTitleTabListener();
  return () => {
    if (selectedTitles.get(nodeId) === entry) selectedTitles.delete(nodeId);
    release();
  };
}

/** 与 IC 手动双击分流同源（canvas-editable-title-manual-dblclick） */
export const CANVAS_EDITABLE_TITLE_ATTR = "data-canvas-editable-title";
export const CANVAS_EDITABLE_TITLE_MANUAL_DBLCLICK = "canvas-editable-title-manual-dblclick";

export type CanvasNodeEditableTitleProps = {
  nodeId: string;
  value: string;
  onCommit: (next: string) => void | Promise<void>;
  isCanvasDraggingRef: MutableRefObject<boolean>;
  /** 当前画布只选中这一节点时，Tab 进入改名并把光标放到文末。 */
  isSelected?: boolean;
  density?: "default" | "compact";
  registerTabTarget?: typeof registerCanvasTitleTabTarget;
};

export default function CanvasNodeEditableTitle({
  nodeId,
  value,
  onCommit,
  isCanvasDraggingRef,
  isSelected = false,
  density = "default",
  registerTabTarget = registerCanvasTitleTabTarget,
}: CanvasNodeEditableTitleProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const displayRef = useRef<HTMLSpanElement>(null);
  const placeCaretRef = useRef<TitleCaret>("select");

  useEffect(() => {
    if (!editing) {
      setDraft(value);
    }
  }, [value, editing]);

  useEffect(() => {
    if (!editing) return;
    const input = inputRef.current;
    if (!input) return;
    const place = placeCaretRef.current;
    const apply = () => {
      if (place === "end") {
        const end = input.value.length;
        input.setSelectionRange(end, end);
        return;
      }
      input.select();
    };
    input.focus();
    apply();
    const frame = requestAnimationFrame(apply);
    return () => cancelAnimationFrame(frame);
  }, [editing]);

  const exitEditing = useCallback(() => {
    if (activeEditingTitleNodeId === nodeId) {
      activeEditingTitleNodeId = null;
    }
    setEditing(false);
  }, [nodeId]);

  const beginEditing = useCallback((place: TitleCaret = "select") => {
    if (activeEditingTitleNodeId && activeEditingTitleNodeId !== nodeId) {
      activeEditingTitleNodeId = null;
    }
    activeEditingTitleNodeId = nodeId;
    placeCaretRef.current = place;
    setDraft(value);
    setEditing(true);
  }, [nodeId, value]);

  useEffect(() => {
    if (!isSelected || editing) return;
    const entry: SelectedTitleEntry = {
      begin: () => beginEditing("end"),
      getEl: () => displayRef.current,
    };
    return registerTabTarget(nodeId, entry);
  }, [isSelected, editing, nodeId, beginEditing, registerTabTarget]);

  const startEditing = useCallback(
    (e: React.MouseEvent | React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      beginEditing();
    },
    [beginEditing],
  );

  // IC 拖拽会话可能吞掉 native dblclick → 手动双击事件
  useEffect(() => {
    const el = displayRef.current;
    if (!el || editing) return;
    const onManual = () => {
      beginEditing();
    };
    el.addEventListener(CANVAS_EDITABLE_TITLE_MANUAL_DBLCLICK, onManual);
    return () => el.removeEventListener(CANVAS_EDITABLE_TITLE_MANUAL_DBLCLICK, onManual);
  }, [editing, beginEditing]);

  const commitDraft = useCallback(async () => {
    if (saving) return;
    if (isCanvasDraggingRef.current) {
      exitEditing();
      setDraft(value);
      return;
    }
    setSaving(true);
    try {
      await onCommit(draft);
      exitEditing();
    } catch {
      // caller toasts; keep editing
    } finally {
      setSaving(false);
    }
  }, [saving, isCanvasDraggingRef, exitEditing, onCommit, draft, value]);

  const handleBlur = useCallback(() => {
    void commitDraft();
  }, [commitDraft]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        void commitDraft();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setDraft(value);
        exitEditing();
      }
    },
    [commitDraft, value, exitEditing],
  );

  const fontSize = typographyRefs.textSm;

  if (!editing) {
    // C-TITLE-01/02：展示态可拖节点；双击改名；不用 data-canvas-ui（会挡拖拽）
    return (
      <span
        ref={displayRef}
        data-canvas-editable-title="true"
        title={value}
        onDoubleClick={startEditing}
        style={{
          display: "block",
          width: "100%",
          minHeight: "1lh",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          fontSize,
          fontWeight: 700,
          color: "var(--text1)",
          cursor: "grab",
          userSelect: "none",
        }}
      >
        {value}
      </span>
    );
  }

  return (
    <input
      ref={inputRef}
      data-canvas-ui="true"
      type="text"
      value={draft}
      disabled={saving}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      style={{
        width: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        margin: 0,
        padding: density === "compact" ? "0 2px" : "0 4px",
        border: "1px solid var(--border)",
        borderRadius: 4,
        background: "var(--surface1)",
        color: "var(--text1)",
        fontSize,
        fontWeight: 700,
        lineHeight: 1.3,
        outline: "none",
        userSelect: "text",
      }}
    />
  );
}
