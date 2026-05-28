import { describe, it, expect } from "vitest";
import {
  splitWikilinks,
  buildWikilinkIndex,
  resolveWikilink,
  remarkWikilinks,
} from "../wikilinks";

describe("splitWikilinks", () => {
  it("returns a single text segment when there is no wikilink", () => {
    expect(splitWikilinks("plain text")).toEqual([{ type: "text", value: "plain text" }]);
  });

  it("parses a bare wikilink", () => {
    expect(splitWikilinks("[[Additionality]]")).toEqual([
      { type: "wikilink", target: "Additionality", display: "Additionality" },
    ]);
  });

  it("parses an aliased wikilink and surrounding text", () => {
    expect(splitWikilinks("see [[Goal Command (Claude Code)|/goal]] now")).toEqual([
      { type: "text", value: "see " },
      { type: "wikilink", target: "Goal Command (Claude Code)", display: "/goal" },
      { type: "text", value: " now" },
    ]);
  });

  it("parses multiple wikilinks on one line", () => {
    expect(splitWikilinks("[[A]] and [[B]]")).toEqual([
      { type: "wikilink", target: "A", display: "A" },
      { type: "text", value: " and " },
      { type: "wikilink", target: "B", display: "B" },
    ]);
  });

  it("returns a single empty text segment for an empty string", () => {
    expect(splitWikilinks("")).toEqual([{ type: "text", value: "" }]);
  });

  it("treats an empty wikilink [[]] as literal text", () => {
    expect(splitWikilinks("[[]]")).toEqual([{ type: "text", value: "[[]]" }]);
  });
});

const nodes = [
  { id: "document:wiki/concepts/Additionality.md", name: "Additionality", filePath: "wiki/concepts/Additionality.md" },
  { id: "document:wiki/entities/Trevin Chow.md", name: "Trevin Chow", filePath: "wiki/entities/Trevin Chow.md" },
] as any;

describe("buildWikilinkIndex / resolveWikilink", () => {
  it("resolves by node name, case-insensitively", () => {
    const index = buildWikilinkIndex(nodes);
    expect(resolveWikilink(index, "additionality")).toBe("document:wiki/concepts/Additionality.md");
    expect(resolveWikilink(index, "  Trevin Chow ")).toBe("document:wiki/entities/Trevin Chow.md");
  });

  it("resolves by filename stem without .md", () => {
    const index = buildWikilinkIndex(nodes);
    expect(resolveWikilink(index, "Additionality")).toBe("document:wiki/concepts/Additionality.md");
  });

  it("returns null for an unknown target", () => {
    const index = buildWikilinkIndex(nodes);
    expect(resolveWikilink(index, "Nonexistent Page")).toBeNull();
  });
});

describe("remarkWikilinks", () => {
  it("replaces a wikilink text node with text + link nodes", () => {
    const tree: any = {
      type: "root",
      children: [
        { type: "paragraph", children: [{ type: "text", value: "see [[Additionality]] now" }] },
      ],
    };
    remarkWikilinks()(tree);
    expect(tree.children[0].children).toEqual([
      { type: "text", value: "see " },
      { type: "link", url: "wikilink:Additionality", title: null, children: [{ type: "text", value: "Additionality" }] },
      { type: "text", value: " now" },
    ]);
  });

  it("leaves inline code untouched (no text-node child)", () => {
    const tree: any = { type: "root", children: [{ type: "inlineCode", value: "[[A]]" }] };
    remarkWikilinks()(tree);
    expect(tree.children[0]).toEqual({ type: "inlineCode", value: "[[A]]" });
  });
});
