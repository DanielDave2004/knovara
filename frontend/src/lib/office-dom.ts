// Small DOM helpers shared by the DOCX and PPTX viewers.

export type Match = HTMLElement[];

const MAX_MATCHES = 1000;

/** Remove every highlight added by highlightText and merge the split text nodes back together. */
export function clearHighlights(root: ParentNode) {
  root.querySelectorAll("mark[data-kn]").forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    mark.replaceWith(...Array.from(mark.childNodes));
    parent.normalize();
  });
}

/**
 * Highlight every case-insensitive match of `query` inside the paragraphs of `root`.
 * Matches can span several text runs (for example a bold word in the middle of a phrase).
 * Returns one entry per match, each holding the <mark> elements that make it up.
 */
export function highlightText(root: ParentNode, query: string): Match[] {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return [];
  type Segment = { node: Text; start: number; end: number; match: number };
  const segments: Segment[] = [];
  let count = 0;

  for (const block of Array.from(root.querySelectorAll("p"))) {
    if (count >= MAX_MATCHES) break;
    if (block.querySelector("p")) continue; // nested paragraphs are handled on their own
    const nodes: Text[] = [];
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode())
      nodes.push(n as Text);
    const starts: number[] = [];
    let full = "";
    for (const n of nodes) {
      starts.push(full.length);
      full += n.data;
    }
    const haystack = full.replace(/\u00a0/g, " ").toLocaleLowerCase();
    if (haystack.length !== full.length) continue; // lowercasing changed the length, offsets would drift
    let from = 0;
    while (count < MAX_MATCHES) {
      const at = haystack.indexOf(term, from);
      if (at < 0) break;
      const end = at + term.length;
      nodes.forEach((node, i) => {
        const nodeStart = starts[i];
        const nodeEnd = nodeStart + node.data.length;
        const a = Math.max(at, nodeStart);
        const b = Math.min(end, nodeEnd);
        if (a < b)
          segments.push({
            node,
            start: a - nodeStart,
            end: b - nodeStart,
            match: count,
          });
      });
      count++;
      from = end;
    }
  }

  // Wrap from the end of the document backwards so earlier offsets stay valid.
  const matches: Match[] = Array.from({ length: count }, () => []);
  for (const s of segments.reverse()) {
    const range = document.createRange();
    range.setStart(s.node, s.start);
    range.setEnd(s.node, s.end);
    const mark = document.createElement("mark");
    mark.dataset.kn = String(s.match);
    range.surroundContents(mark);
    matches[s.match].unshift(mark);
  }
  return matches;
}

/** Keep only plain web and mail links, open them in a new tab, and drop anything that can run code. */
export function sanitizeRendered(root: ParentNode) {
  root
    .querySelectorAll("script,iframe,object,embed")
    .forEach((el) => el.remove());
  root.querySelectorAll("a").forEach((a) => {
    const href = (a.getAttribute("href") ?? "").trim();
    if (/^(https?:|mailto:)/i.test(href)) {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer nofollow");
    } else {
      a.removeAttribute("href");
    }
  });
}

// Word stores bullets as private-use characters in the Symbol or Wingdings fonts. Those fonts are
// missing on phones and Linux, so the bullets would vanish. Swap them for plain Unicode characters.
const BULLETS: Record<string, string> = {
  "\uf0b7": "\u2022",
  "\uf0a7": "\u25aa",
  "\uf0d8": "\u27a2",
  "\uf076": "\u2756",
  "\uf0fc": "\u2713",
  "\uf06e": "\u25a0",
  "\uf0fb": "\u2717",
  "\uf0a8": "\u25a1",
};

export function fixListMarkers(styleRoot: ParentNode) {
  styleRoot.querySelectorAll("style").forEach((style) => {
    const css = style.textContent ?? "";
    if (!/[\uf000-\uf0ff]/.test(css)) return;
    style.textContent = css.replace(/[^{}]*:before\s*\{[^}]*\}/g, (rule) => {
      const glyph = /[\uf000-\uf0ff]/.exec(rule)?.[0];
      if (!glyph) return rule;
      return rule
        .replace(/[\uf000-\uf0ff]/g, BULLETS[glyph] ?? "\u2022")
        .replace(/font-family:\s*(Symbol|Wingdings[^;]*);?/gi, "");
    });
  });
}

// pptx-preview adds a Chinese default title ("chart title") to charts that have no title of their own.
// Remove it as slides are drawn. Returns a function that stops watching.
const CHART_PLACEHOLDER = "\u56fe\u8868\u6807\u9898";

export function watchChartPlaceholders(root: ParentNode & Node): () => void {
  const strip = () => {
    root.querySelectorAll("svg text").forEach((t) => {
      if (t.textContent?.trim() === CHART_PLACEHOLDER) t.remove();
    });
  };
  const observer = new MutationObserver(strip);
  observer.observe(root, { childList: true, subtree: true });
  strip();
  return () => observer.disconnect();
}
