/**
 * Shared canvas node visual kinds for Segment / Storyboard / future media graphs.
 * Tokens are theme-friendly (CSS vars where possible + rgba accents).
 */

export type CanvasNodeKind = "image" | "video" | "audio" | "dialogue" | "text" | "other";

export type CanvasNodeKindStyle = {
  rail: string;
  /** 顶栏背景：须与 `var(--surface1)` 不透底叠色（禁止半透明 rgba 叠在画布上） */
  headerBg: string;
  chipBg: string;
  chipBorder: string;
  chipColor: string;
  /** 边框/CTA 主色（= chipColor） */
  accent: string;
  /** CTA 背景（= chipBg） */
  accentSoft: string;
  /** selected 外发光 boxShadow */
  accentGlow: string;
};

/** Per-kind chrome; keep in sync with `CanvasNodeShell` */
export const CANVAS_NODE_KIND_STYLES: Record<CanvasNodeKind, CanvasNodeKindStyle> = {
  image: {
    rail: "var(--node-image)",
    headerBg: "linear-gradient(90deg, color-mix(in srgb, var(--node-image) 14%, var(--surface1)), var(--surface1))",
    chipBg: "color-mix(in srgb, var(--node-image) 22%, var(--surface1))",
    chipBorder: "color-mix(in srgb, var(--node-image) 38%, var(--border))",
    chipColor: "var(--node-image)",
    accent: "var(--node-image)",
    accentSoft: "color-mix(in srgb, var(--node-image) 22%, var(--surface1))",
    accentGlow: "0 0 0 1px var(--node-image), 0 6px 18px var(--shadow-sm)",
  },
  video: {
    rail: "var(--node-video)",
    headerBg: "linear-gradient(90deg, color-mix(in srgb, var(--node-video) 15%, var(--surface1)), var(--surface1))",
    chipBg: "color-mix(in srgb, var(--node-video) 24%, var(--surface1))",
    chipBorder: "color-mix(in srgb, var(--node-video) 40%, var(--border))",
    chipColor: "var(--node-video)",
    accent: "var(--node-video)",
    accentSoft: "color-mix(in srgb, var(--node-video) 24%, var(--surface1))",
    accentGlow: "0 0 0 1px var(--node-video), 0 6px 18px var(--shadow-sm)",
  },
  audio: {
    rail: "var(--node-audio)",
    headerBg: "linear-gradient(90deg, color-mix(in srgb, var(--node-audio) 14%, var(--surface1)), var(--surface1))",
    chipBg: "color-mix(in srgb, var(--node-audio) 24%, var(--surface1))",
    chipBorder: "color-mix(in srgb, var(--node-audio) 42%, var(--border))",
    chipColor: "var(--node-audio)",
    accent: "var(--node-audio)",
    accentSoft: "color-mix(in srgb, var(--node-audio) 24%, var(--surface1))",
    accentGlow: "0 0 0 1px var(--node-audio), 0 6px 18px var(--shadow-sm)",
  },
  dialogue: {
    rail: "var(--node-dialogue)",
    headerBg: "linear-gradient(90deg, color-mix(in srgb, var(--node-dialogue) 14%, var(--surface1)), var(--surface1))",
    chipBg: "color-mix(in srgb, var(--node-dialogue) 22%, var(--surface1))",
    chipBorder: "color-mix(in srgb, var(--node-dialogue) 38%, var(--border))",
    chipColor: "var(--node-dialogue)",
    accent: "var(--node-dialogue)",
    accentSoft: "color-mix(in srgb, var(--node-dialogue) 22%, var(--surface1))",
    accentGlow: "0 0 0 1px var(--node-dialogue), 0 6px 18px var(--shadow-sm)",
  },
  text: {
    rail: "var(--node-text)",
    headerBg: "linear-gradient(90deg, color-mix(in srgb, var(--node-text) 14%, var(--surface1)), var(--surface1))",
    chipBg: "color-mix(in srgb, var(--node-text) 22%, var(--surface1))",
    chipBorder: "color-mix(in srgb, var(--node-text) 38%, var(--border))",
    chipColor: "var(--node-text)",
    accent: "var(--node-text)",
    accentSoft: "color-mix(in srgb, var(--node-text) 22%, var(--surface1))",
    accentGlow: "0 0 0 1px var(--node-text), 0 6px 18px var(--shadow-sm)",
  },
  other: {
    rail: "var(--text3)",
    headerBg:
      "linear-gradient(90deg, color-mix(in srgb, var(--text3) 12%, var(--surface1)), var(--surface1))",
    chipBg: "color-mix(in srgb, var(--text3) 20%, var(--surface1))",
    chipBorder: "color-mix(in srgb, var(--text3) 34%, var(--border))",
    chipColor: "var(--text2)",
    accent: "var(--text2)",
    accentSoft: "color-mix(in srgb, var(--text3) 20%, var(--surface1))",
    accentGlow: "0 0 0 1px var(--text2), 0 6px 18px var(--shadow-sm)",
  },
};
