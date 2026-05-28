import { useMemo } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { GraphNode } from "@understand-anything/core/types";
import { remarkWikilinks, buildWikilinkIndex, resolveWikilink } from "../lib/wikilinks";
import "./markdown-preview.css";

interface MarkdownPreviewProps {
  content: string;
  nodes: GraphNode[];
  onWikilink: (nodeId: string) => void;
}

function splitFrontmatter(raw: string): { frontmatter: string | null; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { frontmatter: null, body: raw };
  return { frontmatter: match[1], body: raw.slice(match[0].length) };
}

export default function MarkdownPreview({ content, nodes, onWikilink }: MarkdownPreviewProps) {
  const index = useMemo(() => buildWikilinkIndex(nodes), [nodes]);
  const { frontmatter, body } = useMemo(() => splitFrontmatter(content), [content]);

  return (
    <div className="markdown-preview px-5 py-4 text-sm leading-relaxed text-text-secondary">
      {frontmatter && (
        <details className="mb-4 rounded border border-border-subtle bg-elevated/50">
          <summary className="cursor-pointer select-none px-3 py-1.5 text-[11px] uppercase tracking-wider text-text-muted">
            frontmatter
          </summary>
          <pre className="px-3 pb-3 pt-1 text-[11px] font-mono text-text-muted whitespace-pre-wrap">
            {frontmatter}
          </pre>
        </details>
      )}
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkWikilinks]}
        urlTransform={(url) => (url.startsWith("wikilink:") ? url : defaultUrlTransform(url))}
        components={{
          a({ href, children, node: _node, ...props }) {
            if (href && href.startsWith("wikilink:")) {
              const rawTarget = href.slice("wikilink:".length);
              // react-markdown percent-encodes the href, so a target like
              // "Carbon Market" arrives as "Carbon%20Market" — decode before resolving.
              let target = rawTarget;
              try {
                target = decodeURIComponent(rawTarget);
              } catch {
                /* malformed escape — fall back to the raw target */
              }
              const nodeId = resolveWikilink(index, target);
              if (nodeId) {
                return (
                  <button type="button" onClick={() => onWikilink(nodeId)} className="hover:underline">
                    {children}
                  </button>
                );
              }
              return (
                <span className="text-text-muted" title="No matching page">
                  {children}
                </span>
              );
            }
            return (
              <a href={href} target="_blank" rel="noreferrer" className="hover:underline" {...props}>
                {children}
              </a>
            );
          },
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}
