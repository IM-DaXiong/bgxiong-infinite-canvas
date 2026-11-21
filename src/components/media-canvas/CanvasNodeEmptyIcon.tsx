import type { CSSProperties } from "react";

const glyphs = {
  image: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17l5-5 4 4 4-5 5 5M9.5 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z",
  video: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM10 8l6 4-6 4Z",
  text: "M5 2.5h9l5 5v14H5ZM14 2.5v5h5M8.5 11h7M8.5 14.5h7M8.5 18h4.5",
  audio: "M2.5 10v4M6.3 7v10M10.1 3v18M13.9 6.5v11M17.7 4.5v15M21.5 10v4",
};

const centeredStyle: CSSProperties = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  maxWidth: "70%",
  maxHeight: "70%",
  pointerEvents: "none",
};

/** Empty media glyph. Use inline inside a control that supplies its own accessible name. */
export function CanvasNodeEmptyIcon({ kind, inline = false }: {
  kind: keyof typeof glyphs;
  inline?: boolean;
}) {
  return (
    <svg aria-hidden="true" focusable="false" width="44" height="44" viewBox="0 0 24 24"
      fill="none" stroke="var(--text2)" strokeWidth="1.6" strokeLinecap="round"
      strokeLinejoin="round" style={inline ? undefined : centeredStyle}>
      <path d={glyphs[kind]} />
    </svg>
  );
}
