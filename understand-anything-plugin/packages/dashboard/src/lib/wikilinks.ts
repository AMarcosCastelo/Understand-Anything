import type { GraphNode } from "@understand-anything/core/types";
import { visit } from "unist-util-visit";

export type WikilinkSegment =
  | { type: "text"; value: string }
  | { type: "wikilink"; target: string; display: string };

const WIKILINK_RE = /\[\[([^\]\n]+)\]\]/g;

export function splitWikilinks(value: string): WikilinkSegment[] {
  const segments: WikilinkSegment[] = [];
  let lastIndex = 0;
  for (const match of value.matchAll(WIKILINK_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      segments.push({ type: "text", value: value.slice(lastIndex, start) });
    }
    const inner = match[1];
    const pipe = inner.indexOf("|");
    const target = (pipe === -1 ? inner : inner.slice(0, pipe)).trim();
    const display = (pipe === -1 ? inner : inner.slice(pipe + 1)).trim();
    lastIndex = start + match[0].length;
    if (!target) {
      segments.push({ type: "text", value: match[0] });
      continue;
    }
    segments.push({ type: "wikilink", target, display: display || target });
  }
  if (lastIndex < value.length) {
    segments.push({ type: "text", value: value.slice(lastIndex) });
  }
  if (segments.length === 0) segments.push({ type: "text", value: "" });
  return segments;
}

export function buildWikilinkIndex(nodes: GraphNode[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const node of nodes) {
    const nameKey = node.name?.toLowerCase().trim();
    if (nameKey && !index.has(nameKey)) index.set(nameKey, node.id);
    if (node.filePath) {
      const base = node.filePath.split("/").pop() ?? "";
      const stem = base.replace(/\.md$/i, "").toLowerCase().trim();
      if (stem && !index.has(stem)) index.set(stem, node.id);
    }
  }
  return index;
}

export function resolveWikilink(index: Map<string, string>, target: string): string | null {
  return index.get(target.toLowerCase().trim()) ?? null;
}

export function remarkWikilinks() {
  return (tree: any) => {
    visit(tree, "text", (node: any, index: number | undefined, parent: any) => {
      if (index === undefined || !parent) return;
      const segments = splitWikilinks(node.value);
      if (segments.length === 1 && segments[0].type === "text") return;
      const replacement = segments.map((seg) =>
        seg.type === "text"
          ? { type: "text", value: seg.value }
          : {
              type: "link",
              url: "wikilink:" + seg.target,
              title: null,
              children: [{ type: "text", value: seg.display }],
            }
      );
      parent.children.splice(index, 1, ...replacement);
      return index + replacement.length;
    });
  };
}
