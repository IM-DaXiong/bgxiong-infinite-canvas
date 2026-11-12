/**
 * 画布节点类型图标组件
 *
 * 【模块职责】
 *   为画布节点提供内联 SVG 图标（图片/视频/音频/对话/其他）。
 *   零外部图标依赖，通过内联 SVG 渲染紧凑图标。
 *
 * 【主要导出】
 *   - CanvasNodeKindIcon: 节点类型图标组件
 */

import type { CanvasNodeKind } from "./canvasNodeKind";

type Props = {
  kind: CanvasNodeKind;
  size?: number;
  color?: string;
};

/** Inline SVG glyphs — no extra icon dependency */
export default function CanvasNodeKindIcon({ kind, size = 12, color = "currentColor" }: Props) {
  const s = { width: size, height: size, display: "block" as const };
  switch (kind) {
    case "image":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={s} aria-hidden>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M8 13l2.5-2.5a1.5 1.5 0 012.2 0L17 15" />
          <circle cx="9" cy="9" r="1.5" fill={color} stroke="none" />
        </svg>
      );
    case "video":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={s} aria-hidden>
          <rect x="2" y="5" width="15" height="14" rx="2" />
          <path d="M17 10l5-3v10l-5-3v-4z" fill={color} stroke="none" />
        </svg>
      );
    case "audio":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" style={s} aria-hidden>
          <path d="M9 18V6l12-2v16" />
          <path d="M6 15a3 3 0 003 3h0a3 3 0 003-3V9a3 3 0 00-3-3h0a3 3 0 00-3 3v6z" />
        </svg>
      );
    case "dialogue":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={s} aria-hidden>
          <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
        </svg>
      );
    case "text":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={s} aria-hidden>
          <path d="M4 7V5h16v2" />
          <path d="M12 5v14" />
          <path d="M8 19h8" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={s} aria-hidden>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M9 9h6M9 15h6M9 12h6" />
        </svg>
      );
  }
}
