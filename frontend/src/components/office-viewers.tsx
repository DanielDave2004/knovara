import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { PageNumber } from "@/components/ui/page-number";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  clearHighlights,
  fixListMarkers,
  highlightText,
  sanitizeRendered,
  watchChartPlaceholders,
  type Match,
} from "@/lib/office-dom";

/*
 * Viewers for DOCX and PPTX files. Both libraries render into a shadow root so the page's
 * Tailwind reset cannot change how the document looks, and the document's own styles cannot
 * leak into the app. Everything runs in the browser from the downloaded file.
 */

const SHADOW_CSS = `
:host{display:block}
.kn-stage{color:#1f2328;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
.kn-stage mark{background:#fde68a;color:#000;border-radius:2px}
.kn-stage mark.kn-active{background:#f59e0b}
.kn-stage .docx-wrapper{background:transparent;padding:12px}
.kn-stage .docx-wrapper>section.docx{box-shadow:0 0 0 1px var(--border);margin-bottom:16px}
.kn-stage .pptx-preview-wrapper{box-shadow:0 0 0 1px var(--border)}
.kn-stage .pptx-preview-wrapper-next,.kn-stage .pptx-preview-wrapper-pagination{display:none!important}
`;

function useShadowRoot() {
  const host = useRef<HTMLDivElement>(null);
  const [root, setRoot] = useState<ShadowRoot | null>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    setRoot(el.shadowRoot ?? el.attachShadow({ mode: "open" }));
  }, []);
  return { host, root };
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) =>
      setWidth(entries[0].contentRect.width),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

function ZoomControls({
  zoom,
  setZoom,
}: {
  zoom: number;
  setZoom: (fn: (z: number) => number) => void;
}) {
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Zoom out"
        disabled={zoom <= 0.5}
        onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
      >
        <ZoomOut size={18} />
      </Button>
      <span className="w-12 text-center text-sm">
        {Math.round(zoom * 100)}%
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Zoom in"
        disabled={zoom >= 3}
        onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
      >
        <ZoomIn size={18} />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Reset zoom"
        onClick={() => setZoom(() => 1)}
      >
        <RotateCcw size={16} />
      </Button>
    </>
  );
}

function SearchBar({
  label,
  placeholder,
  query,
  onQuery,
  onSubmit,
  busy,
  disabled,
  children,
}: {
  label: string;
  placeholder: string;
  query: string;
  onQuery: (v: string) => void;
  onSubmit: () => void;
  busy?: boolean;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-border p-3">
      <form
        noValidate
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <label className="flex min-w-40 flex-1 items-center gap-2 rounded-lg border border-border px-3">
          <Search size={17} />
          <input
            aria-label={label}
            className="w-full bg-transparent py-2 outline-none"
            placeholder={placeholder}
            value={query}
            onChange={(e) => onQuery(e.target.value)}
          />
        </label>
        <Button
          type="submit"
          variant="outline"
          disabled={disabled || !query.trim() || busy}
        >
          {busy ? "Searching…" : "Find"}
        </Button>
      </form>
      {children}
    </div>
  );
}

export function DocxViewer({
  blob,
  onFailed,
}: {
  blob: Blob;
  onFailed: (message: string) => void;
}) {
  const { host, root } = useShadowRoot();
  const { ref: scroller, width } = useWidth();
  const stage = useRef<HTMLDivElement | null>(null);
  const failed = useRef(onFailed);
  failed.current = onFailed;
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [natural, setNatural] = useState(0),
    [zoom, setZoom] = useState(1);
  const [query, setQuery] = useState(""),
    [matches, setMatches] = useState<Match[]>([]),
    [active, setActive] = useState(0),
    [searched, setSearched] = useState(false);

  useEffect(() => {
    if (!root) return;
    let disposed = false;
    const style = document.createElement("style");
    style.textContent = SHADOW_CSS;
    const docStyles = document.createElement("div");
    const body = document.createElement("div");
    body.className = "kn-stage";
    root.replaceChildren(style, docStyles, body);
    stage.current = body;
    setStatus("loading");
    setMatches([]);
    setSearched(false);
    void (async () => {
      try {
        const { renderAsync } = await import("docx-preview");
        await renderAsync(blob, body, docStyles, {
          className: "docx",
          inWrapper: true,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
          renderFootnotes: true,
          renderEndnotes: true,
          renderAltChunks: false,
          renderComments: false,
          renderChanges: false,
          useBase64URL: true,
        });
        if (disposed) return;
        sanitizeRendered(body);
        fixListMarkers(docStyles);
        const pages = Array.from(
          body.querySelectorAll<HTMLElement>("section.docx"),
        );
        if (!pages.length) throw new Error("empty");
        setNatural(Math.max(...pages.map((p) => p.offsetWidth)) + 24);
        setStatus("ready");
      } catch (error) {
        console.error("[Knovara] DOCX rendering failed", error);
        if (!disposed) {
          setStatus("error");
          failed.current(
            "Unable to draw this Word document, so the extracted text is shown instead.",
          );
        }
      }
    })();
    return () => {
      disposed = true;
      root.replaceChildren();
      stage.current = null;
    };
  }, [root, blob]);

  const fit =
    natural && width ? Math.min(1, Math.max(1, width - 24) / natural) : 1;
  useEffect(() => {
    if (stage.current)
      stage.current.style.setProperty("zoom", String(fit * zoom));
  }, [fit, zoom, status]);

  const focusMatch = useCallback((list: Match[], index: number) => {
    list.forEach((group) =>
      group.forEach((m) => m.classList.remove("kn-active")),
    );
    const group = list[index];
    if (!group?.length) return;
    group.forEach((m) => m.classList.add("kn-active"));
    group[0].scrollIntoView({ block: "center", inline: "nearest" });
  }, []);
  function find() {
    const body = stage.current;
    if (!body) return;
    clearHighlights(body);
    const found = highlightText(body, query);
    setMatches(found);
    setActive(0);
    setSearched(true);
    focusMatch(found, 0);
  }
  function step(delta: number) {
    if (!matches.length) return;
    const next = (active + delta + matches.length) % matches.length;
    setActive(next);
    focusMatch(matches, next);
  }
  function edit(value: string) {
    if (stage.current) clearHighlights(stage.current);
    setQuery(value);
    setMatches([]);
    setActive(0);
    setSearched(false);
  }

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <SearchBar
        label="Search document text"
        placeholder="Find text in this document"
        query={query}
        onQuery={edit}
        onSubmit={find}
        disabled={status !== "ready"}
      >
        {searched && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground" role="status">
              {matches.length
                ? `Match ${active + 1} of ${matches.length}${matches.length >= 1000 ? " (showing the first 1000)" : ""}`
                : "No matching text found"}
            </span>
            {matches.length > 1 && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Previous match"
                  onClick={() => step(-1)}
                >
                  <ChevronUp size={16} />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Next match"
                  onClick={() => step(1)}
                >
                  <ChevronDown size={16} />
                </Button>
              </>
            )}
          </div>
        )}
      </SearchBar>
      <div className="flex flex-wrap items-center justify-center gap-1 border-b border-border p-2">
        <ZoomControls zoom={zoom} setZoom={setZoom} />
      </div>
      <div
        ref={scroller}
        className="min-h-[55vh] max-h-[78vh] overflow-auto bg-muted p-3"
      >
        {status === "loading" && (
          <LoadingSkeleton label="Drawing document…" variant="reader" />
        )}
        <div
          ref={host}
          aria-label="Word document"
          role="document"
          className={
            status === "ready"
              ? "mx-auto w-max max-w-none"
              : status === "loading"
                ? "invisible absolute w-max max-w-none pointer-events-none"
                : "hidden"
          }
        />
      </div>
    </section>
  );
}

type Previewer = {
  slideCount: number;
  preview: (file: ArrayBuffer) => Promise<unknown>;
  renderSingleSlide: (index: number) => void;
  wrapper?: HTMLElement;
  options?: { height?: number };
  htmlRender?: { options?: { viewPort?: { height?: number } } };
};
const SLIDE_WIDTH = 960;

export function PptxViewer({
  blob,
  storageKey,
  sections,
  search,
  onFailed,
}: {
  blob: Blob;
  storageKey: string;
  sections: { source: string; text: string }[];
  search: "loading" | "ready" | "error";
  onFailed: (message: string) => void;
}) {
  const { host, root } = useShadowRoot();
  const { ref: scroller, width } = useWidth();
  const previewer = useRef<Previewer | null>(null);
  const failed = useRef(onFailed);
  failed.current = onFailed;
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [count, setCount] = useState(0),
    [index, setIndex] = useState(0),
    [zoom, setZoom] = useState(1),
    [size, setSize] = useState({ w: SLIDE_WIDTH, h: 540 });
  const [query, setQuery] = useState(""),
    [hits, setHits] = useState<number[]>([]),
    [searched, setSearched] = useState(false);

  useEffect(() => {
    if (!root) return;
    let disposed = false;
    const style = document.createElement("style");
    style.textContent = SHADOW_CSS;
    const stage = document.createElement("div");
    stage.className = "kn-stage";
    root.replaceChildren(style, stage);
    const stopWatching = watchChartPlaceholders(stage);
    setStatus("loading");
    setCount(0);
    setIndex(0);
    setHits([]);
    setSearched(false);
    void (async () => {
      try {
        const { init } = await import("pptx-preview");
        const buffer = await blob.arrayBuffer();
        if (disposed) return;
        const p = init(stage, {
          width: SLIDE_WIDTH,
          height: 540,
          mode: "slide",
        }) as unknown as Previewer;
        await p.preview(buffer);
        if (disposed) return;
        if (!p.slideCount) throw new Error("empty");
        // The library draws slides at a fixed width and centres them in a 540px frame, which crops 4:3
        // decks. Read the real slide height, resize the frame to match, and draw the slide again.
        const height =
          stage.querySelector<HTMLElement>(".pptx-preview-slide-wrapper")
            ?.offsetHeight || 540;
        if (p.options) p.options.height = height;
        if (p.htmlRender?.options?.viewPort)
          p.htmlRender.options.viewPort.height = height;
        p.wrapper?.style.setProperty("height", `${height}px`);
        previewer.current = p;
        setCount(p.slideCount);
        setSize({ w: SLIDE_WIDTH, h: height });
        let start = 0;
        try {
          const saved = Number(localStorage.getItem(storageKey));
          if (Number.isInteger(saved) && saved >= 1 && saved <= p.slideCount)
            start = saved - 1;
        } catch {
          /* storage unavailable */
        }
        p.renderSingleSlide(start);
        sanitizeRendered(stage);
        setIndex(start);
        setStatus("ready");
      } catch (error) {
        console.error("[Knovara] PPTX rendering failed", error);
        if (!disposed) {
          setStatus("error");
          failed.current(
            "Unable to draw this presentation, so the extracted text is shown instead.",
          );
        }
      }
    })();
    return () => {
      disposed = true;
      stopWatching();
      previewer.current = null;
      root.replaceChildren();
    };
  }, [root, blob, storageKey]);

  function go(next: number) {
    const p = previewer.current;
    if (!p || next < 0 || next >= count) return;
    try {
      p.renderSingleSlide(next);
      if (root) sanitizeRendered(root);
    } catch (error) {
      console.error("[Knovara] Slide navigation failed", error);
      setStatus("error");
      failed.current(
        "Unable to draw this slide, so the extracted text is shown instead.",
      );
      return;
    }
    setIndex(next);
    try {
      localStorage.setItem(storageKey, String(next + 1));
    } catch {
      /* storage unavailable */
    }
  }

  const fit = width ? Math.min(1, Math.max(1, width - 24) / size.w) : 1;
  const scale = fit * zoom;
  function find() {
    const term = query.trim().toLocaleLowerCase().replace(/\s+/g, " ");
    if (!term) return;
    const found: number[] = [];
    for (const s of sections) {
      const m = /^Slide (\d+)$/.exec(s.source);
      if (m && s.text.toLocaleLowerCase().replace(/\s+/g, " ").includes(term))
        found.push(Number(m[1]) - 1);
    }
    setHits(found);
    setSearched(true);
    if (found.length) go(found[0]);
  }

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <SearchBar
        label="Search presentation text"
        placeholder="Find text in this presentation"
        query={query}
        onQuery={(v) => {
          setQuery(v);
          setHits([]);
          setSearched(false);
        }}
        onSubmit={find}
        disabled={status !== "ready" || search !== "ready"}
      >
        {status === "ready" && search === "loading" && (
          <p className="mt-2 text-xs text-muted-foreground" role="status">
            Getting search ready…
          </p>
        )}
        {status === "ready" && search === "error" && (
          <p className="mt-2 text-xs text-muted-foreground" role="status">
            Search is not available right now.
          </p>
        )}
        {searched && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground" role="status">
              {hits.length
                ? `${hits.length} matching slides`
                : "No matching text found"}
            </span>
            {hits.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => go(n)}
                className={`rounded border border-border px-2 py-1 ${index === n ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              >
                Slide {n + 1}
              </button>
            ))}
          </div>
        )}
      </SearchBar>
      <div className="flex flex-wrap items-center justify-center gap-2 border-b border-border p-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Previous slide"
          disabled={status !== "ready" || index <= 0}
          onClick={() => go(index - 1)}
        >
          <ChevronLeft size={18} />
        </Button>
        <label className="flex items-center gap-2 text-sm">
          <PageNumber
            label="Slide number"
            value={index + 1}
            max={Math.max(1, count)}
            disabled={status !== "ready"}
            onChange={(n) => go(n - 1)}
          />{" "}
          / {count || "—"}
        </label>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Next slide"
          disabled={status !== "ready" || index >= count - 1}
          onClick={() => go(index + 1)}
        >
          <ChevronRight size={18} />
        </Button>
        <span className="mx-1 h-6 border-l border-border" />
        <ZoomControls zoom={zoom} setZoom={setZoom} />
      </div>
      <div
        ref={scroller}
        tabIndex={0}
        aria-label="Slide"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "PageDown") {
            e.preventDefault();
            go(index + 1);
          } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
            e.preventDefault();
            go(index - 1);
          }
        }}
        className="min-h-[55vh] max-h-[78vh] overflow-auto bg-muted p-3 outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {status === "loading" && (
          <LoadingSkeleton label="Drawing presentation…" variant="reader" />
        )}
        <div
          className={
            status === "ready"
              ? "mx-auto"
              : status === "loading"
                ? "invisible absolute pointer-events-none"
                : "hidden"
          }
          style={{ width: size.w * scale, height: size.h * scale }}
        >
          <div
            ref={host}
            style={{
              width: size.w,
              height: size.h,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          />
        </div>
      </div>
    </section>
  );
}
