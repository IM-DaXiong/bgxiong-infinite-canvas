/**
 * 选中连线的媒体输入序号合同（INV-LINK-EDGE-BADGE）。
 *
 * Connector kernel: type + label format only. Hosts project edgeId → badge.
 * 箭头/轨迹由 CanvasEdgeFlowOverlay 独立呈现，无媒体序号也保留方向。
 * 有 sourceTitle 时胶囊显示「序号 输出节点名」；否则回退图N/文N/视频N/音N。
 */

export type CanvasEdgeSubmitBadgeKind = "image" | "text" | "video" | "audio";

export type CanvasEdgeSubmitBadge = {
  kind: CanvasEdgeSubmitBadgeKind;
  /** 1-based left-column / submit-candidate index within kind */
  ordinal: number;
  /** Display title of the edge source (output) node; when set, label is "{ordinal} {sourceTitle}". */
  sourceTitle?: string;
};

/** Invalidate the edge layer when labels change without changing the selection. */
export function buildCanvasEdgeSubmitBadgeContentKey(
  edgeIds: ReadonlySet<string>,
  badges: ReadonlyMap<string, CanvasEdgeSubmitBadge>,
): string {
  return JSON.stringify([...edgeIds].map((id) => [id, badges.get(id)]));
}

export { DATA_ATTR_EDGE_SUBMIT_BADGE } from "./interaction/portDomContract";
export {
  EDGE_SUBMIT_BADGE_CRAWL_WIDTH_PX,
  EDGE_SUBMIT_BADGE_CRAWL_LEN,
  EDGE_SUBMIT_BADGE_TRAVEL_START,
  EDGE_SUBMIT_BADGE_TRAVEL_END,
  EDGE_SUBMIT_BADGE_DURATION_SEC,
  EDGE_SUBMIT_BADGE_KEY_TIMES,
  EDGE_SUBMIT_BADGE_PAD_X_PX,
  EDGE_SUBMIT_BADGE_PAD_Y_PX,
  EDGE_SUBMIT_BADGE_ARROW_SIZE_PX,
  EDGE_SUBMIT_BADGE_LABEL_MAX_CHARS,
} from "./visual/tokens";

export type CanvasEdgeSubmitBadgeLabelTemplates = {
  image: string;
  text: string;
  video: string;
  audio: string;
};

export function formatCanvasEdgeSubmitBadgeLabel(
  templates: CanvasEdgeSubmitBadgeLabelTemplates,
  kind: CanvasEdgeSubmitBadgeKind,
  ordinal: number,
  sourceTitle?: string | null,
): string {
  const title = (sourceTitle ?? "").trim();
  if (title) return `${ordinal} ${title}`;
  const tmpl = templates[kind] ?? templates.image;
  return tmpl.replace(/\{n\}/g, String(ordinal));
}

/**
 * Keep ordinal prefix intact; clip the title portion with an ellipsis when over maxChars.
 * Category fallback labels (图N) are short and pass through unless somehow over budget.
 */
export function clipCanvasEdgeSubmitBadgeDisplayLabel(
  fullLabel: string,
  maxChars: number,
): string {
  if (maxChars < 1 || fullLabel.length <= maxChars) return fullLabel;
  const m = fullLabel.match(/^(\d+\s)([\s\S]*)$/);
  if (!m || m[1] === undefined || m[2] === undefined) {
    if (fullLabel.length <= maxChars) return fullLabel;
    if (maxChars === 1) return "…";
    return `${fullLabel.slice(0, maxChars - 1)}…`;
  }
  const prefix = m[1];
  const title = m[2];
  const budget = maxChars - prefix.length;
  if (budget <= 0) return prefix.trimEnd();
  if (title.length <= budget) return fullLabel;
  if (budget === 1) return `${prefix}…`;
  return `${prefix}${title.slice(0, budget - 1)}…`;
}

export function svgSafeEdgeSubmitPathId(edgeId: string): string {
  const safe = edgeId.replace(/[^A-Za-z0-9_-]/g, "_");
  return `edge-submit-path-${safe}`;
}
