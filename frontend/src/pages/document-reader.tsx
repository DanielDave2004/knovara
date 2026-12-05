import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { PageNumber } from "@/components/ui/page-number";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  ZoomIn,
  ZoomOut,
  Search,
  RotateCcw,
  PanelLeft,
  Maximize,
  Minimize,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getDocument,
  downloadDocument,
  downloadPreview,
  libraryRequest,
  type LibraryDocument,
} from "@/lib/documents";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const API = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(
  /\/$/,
  "",
);
import { useAuth } from "@/contexts/auth";
import { DocxViewer, PptxViewer } from "@/components/office-viewers";
type Section = { source: string; text: string };
type TextState = "idle" | "loading" | "ready" | "error";
// Render only pages near the viewport to keep long Word documents lightweight.
function ScrollPdfPage({
  pdf,
  n,
  width,
  zoom,
  onFailed,
}: {
  pdf: pdfjs.PDFDocumentProxy;
  n: number;
  width: number;
  zoom: number;
  onFailed: () => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false),
    [size, setSize] = useState({ width: 595, height: 842 });
  const failure = useRef(onFailed);
  failure.current = onFailed;
  useEffect(() => {
    let active = true;
    void pdf
      .getPage(n)
      .then((p) => {
        if (active) {
          const v = p.getViewport({ scale: 1 });
          setSize({ width: v.width, height: v.height });
        }
      })
      .catch(() => {
        if (active) failure.current();
      });
    return () => {
      active = false;
    };
  }, [pdf, n]);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => setNear(entries[0].isIntersecting),
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const scale = (width / size.width) * zoom;
  useEffect(() => {
    if (!near) return;
    let active = true;
    let task: pdfjs.RenderTask | undefined;
    void pdf
      .getPage(n)
      .then(async (p) => {
        if (!active || !canvas.current) return;
        const el = canvas.current,
          v = p.getViewport({ scale }),
          ctx = el.getContext("2d");
        if (!ctx) throw new Error("Canvas unavailable");
        const ratio = Math.min(
          window.devicePixelRatio || 1,
          2,
          Math.sqrt(8_000_000 / (v.width * v.height)),
        );
        el.width = Math.max(1, Math.floor(v.width * ratio));
        el.height = Math.max(1, Math.floor(v.height * ratio));
        task = p.render({
          canvasContext: ctx,
          viewport: v,
          transform: [ratio, 0, 0, ratio, 0, 0],
        });
        await task.promise;
      })
      .catch((error) => {
        if (active) {
          console.error("[Knovara] Word page rendering failed", error);
          failure.current();
        }
      });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [pdf, n, near, scale]);
  return (
    <div
      ref={host}
      data-page={n}
      className="mx-auto shrink-0 bg-white ring-1 ring-border"
      style={{ width: size.width * scale, height: size.height * scale }}
    >
      {near && (
        <canvas
          ref={canvas}
          aria-label={`Document page ${n}`}
          className="block h-full w-full"
        />
      )}
    </div>
  );
}
function PdfThumbnail({ pdf, n }: { pdf: pdfjs.PDFDocumentProxy; n: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "100px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    let active = true;
    let task: pdfjs.RenderTask | undefined;
    void pdf
      .getPage(n)
      .then(async (p) => {
        if (!active || !ref.current) return;
        const canvas = ref.current,
          base = p.getViewport({ scale: 1 }),
          v = p.getViewport({ scale: 144 / base.width }),
          ctx = canvas.getContext("2d");
        if (!ctx) return;
        canvas.width = Math.ceil(v.width);
        canvas.height = Math.ceil(v.height);
        task = p.render({ canvasContext: ctx, viewport: v });
        await task.promise;
      })
      .catch(() => {});
    return () => {
      active = false;
      task?.cancel();
    };
  }, [near, pdf, n]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="mx-auto block w-full h-auto bg-white ring-1 ring-border"
    />
  );
}
function PdfReader({
  blob,
  storageKey,
  onFailed,
  continuous = false,
}: {
  blob: Blob;
  storageKey: string;
  onFailed?: () => void;
  continuous?: boolean;
}) {
  const failed = useRef(onFailed);
  failed.current = onFailed;
  const [pdf, setPdf] = useState<pdfjs.PDFDocumentProxy | null>(null),
    [page, setPage] = useState(1),
    [zoom, setZoom] = useState(() => {
      try {
        const z = Number(localStorage.getItem(storageKey + ".zoom"));
        return z >= 0.5 && z <= 2 ? z : 1;
      } catch {
        return 1;
      }
    }),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [rendering, setRendering] = useState(false);
  const [query, setQuery] = useState(""),
    [matches, setMatches] = useState<number[]>([]),
    [searching, setSearching] = useState(false),
    [searched, setSearched] = useState(false);
  const searchRun = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    container = useRef<HTMLDivElement>(null),
    [width, setWidth] = useState(700),
    [height, setHeight] = useState(450);
  const jump = useRef<number | null>(null);
  const [thumbs, setThumbs] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey + ".zoom", String(zoom));
    } catch {}
  }, [storageKey, zoom]);

  function goTo(n: number) {
    if (!pdf || n < 1 || n > pdf.numPages) return;
    setPage(n);
    if (continuous) {
      const el = container.current?.querySelector<HTMLElement>(
        `[data-page="${n}"]`,
      );
      if (el && container.current) {
        container.current.scrollTop +=
          el.getBoundingClientRect().top -
          container.current.getBoundingClientRect().top -
          12;
      } else jump.current = n;
    }
  }
  useEffect(() => {
    if (!continuous || !pdf || jump.current === null) return;
    const n = jump.current;
    jump.current = null;
    goTo(n);
  }, [pdf, continuous]);
  function trackScroll() {
    if (!continuous || !container.current) return;
    const top = container.current.getBoundingClientRect().top + 24;
    const nodes =
      container.current.querySelectorAll<HTMLElement>("[data-page]");
    for (const el of nodes) {
      if (el.getBoundingClientRect().bottom > top) {
        setPage(Number(el.dataset.page));
        break;
      }
    }
  }
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top;
      const footer =
        el.parentElement?.nextElementSibling?.getBoundingClientRect().height ??
        28;
      const available = Math.max(
        150,
        Math.floor(window.innerHeight - top - footer - 16),
      );
      el.parentElement?.style.setProperty("--reader-height", `${available}px`);
      setHeight(Math.max(100, available - 16));
      setWidth(Math.max(100, el.clientWidth - 16));
    };
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    if (el.parentElement?.previousElementSibling)
      observer.observe(el.parentElement.previousElementSibling);
    const root = el.closest(".reader-root");
    if (root?.firstElementChild) observer.observe(root.firstElementChild);
    window.addEventListener("resize", schedule);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);
  useEffect(() => {
    let disposed = false;
    let task: pdfjs.PDFDocumentLoadingTask | undefined;
    setPdf(null);
    setError("");
    setLoading(true);
    setPage(1);
    setMatches([]);
    setSearched(false);
    void blob
      .arrayBuffer()
      .then((data) => {
        if (disposed) return;
        task = pdfjs.getDocument({
          data,
          isEvalSupported: false,
          enableXfa: false,
          disableFontFace: false,
        });
        return task.promise;
      })
      .then((doc) => {
        if (doc && !disposed) {
          setPdf(doc);
          try {
            const saved = Number(localStorage.getItem(storageKey));
            if (
              Number.isInteger(saved) &&
              saved >= 1 &&
              saved <= doc.numPages
            ) {
              setPage(saved);
              if (continuous) jump.current = saved;
            }
          } catch {}
        }
      })
      .catch((error) => {
        if (!disposed) {
          console.error("[Knovara] PDF loading failed", error);
          setError(
            "Unable to open this PDF. Download it to use another reader.",
          );
          failed.current?.();
        }
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });
    return () => {
      disposed = true;
      if (task) void task.destroy().catch(() => {});
    };
  }, [blob, storageKey, continuous]);
  useEffect(() => {
    if (pdf)
      try {
        localStorage.setItem(storageKey, String(page));
      } catch {}
  }, [pdf, page, storageKey]);
  useEffect(
    () => () => {
      searchRun.current++;
    },
    [pdf],
  );
  async function search() {
    if (!pdf || !query.trim()) return;
    const run = ++searchRun.current;
    setSearching(true);
    setSearched(false);
    setMatches([]);
    const found: number[] = [];
    try {
      const term = query.trim().toLocaleLowerCase().replace(/\s+/g, " ");
      for (let n = 1; n <= pdf.numPages; n++) {
        if (run !== searchRun.current) return;
        const p = await pdf.getPage(n);
        const content = await p.getTextContent();
        const text = content.items
          .map((i) => ("str" in i ? i.str : ""))
          .join(" ")
          .toLocaleLowerCase()
          .replace(/\s+/g, " ");
        if (text.includes(term)) found.push(n);
      }
      if (run === searchRun.current) {
        setMatches(found);
        setSearched(true);
        if (found.length) goTo(found[0]);
      }
    } catch {
      if (run === searchRun.current) setError("Unable to search this PDF.");
    } finally {
      if (run === searchRun.current) setSearching(false);
    }
  }
  useEffect(() => {
    if (!pdf || continuous) return;
    let disposed = false;
    let render: pdfjs.RenderTask | undefined;
    setRendering(true);
    setError("");
    void pdf
      .getPage(page)
      .then(async (p) => {
        if (disposed || !canvas.current) return;
        const original = p.getViewport({ scale: 1 });
        const scale =
          Math.min(width / original.width, height / original.height) * zoom;
        const viewport = p.getViewport({ scale });
        const element = document.createElement("canvas");
        const context = element.getContext("2d");
        if (!context) throw new Error("Canvas unavailable.");
        const ratio = Math.min(
          window.devicePixelRatio || 1,
          2,
          Math.sqrt(8_000_000 / (viewport.width * viewport.height)),
        );
        element.width = Math.max(1, Math.floor(viewport.width * ratio));
        element.height = Math.max(1, Math.floor(viewport.height * ratio));
        element.style.width = `${viewport.width}px`;
        element.style.height = `${viewport.height}px`;
        render = p.render({
          canvasContext: context,
          viewport,
          transform: [ratio, 0, 0, ratio, 0, 0],
        });
        await render.promise;
        if (disposed || !canvas.current) return;
        const visible = canvas.current;
        const output = visible.getContext("2d");
        if (!output) throw new Error("Canvas unavailable.");
        visible.width = element.width;
        visible.height = element.height;
        visible.style.width = element.style.width;
        visible.style.height = element.style.height;
        output.drawImage(element, 0, 0);
      })
      .catch((error) => {
        if (!disposed) {
          console.error("[Knovara] PDF rendering failed", error);
          setError("Unable to render this page.");
          failed.current?.();
        }
      })
      .finally(() => {
        if (!disposed) setRendering(false);
      });
    return () => {
      disposed = true;
      render?.cancel();
    };
  }, [pdf, page, zoom, width, height, continuous]);
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="sticky top-[57px] z-10 group-[.reader-focus]:top-0 rounded-t-lg bg-card border-b border-border">
        <div className="flex items-center flex-wrap gap-1 px-2 py-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="!size-10 lg:!size-7 shrink-0"
            title="Toggle Thumbnails"
            aria-label="Toggle Thumbnails"
            aria-pressed={thumbs}
            onClick={() => setThumbs((v) => !v)}
          >
            <PanelLeft size={16} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="!size-10 lg:!size-7 shrink-0"
            title="Search Document"
            aria-label="Search Document"
            aria-expanded={showSearch}
            onClick={() => setShowSearch((v) => !v)}
          >
            <Search size={16} />
          </Button>
          <span className="text-xs text-muted-foreground">
            {continuous ? "Continuous Reading" : "Presentation View"}
          </span>
        </div>
        {showSearch && (
          <div className="border-b border-border p-2">
            <form
              noValidate
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void search();
              }}
            >
              <label className="flex min-w-40 flex-1 items-center gap-2 rounded-lg border border-border px-3">
                <Search size={17} />
                <input
                  aria-label="Search PDF text"
                  className="w-full bg-transparent py-2 outline-none"
                  placeholder="Find text in this PDF"
                  value={query}
                  onChange={(e) => {
                    searchRun.current++;
                    setSearching(false);
                    setSearched(false);
                    setMatches([]);
                    setQuery(e.target.value);
                  }}
                />
              </label>
              <Button
                type="submit"
                variant="outline"
                disabled={!pdf || !query.trim() || searching}
              >
                {searching ? "Searching…" : "Find"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="!size-10 lg:!size-7 shrink-0"
                aria-label="Reset zoom"
                onClick={() => setZoom(1)}
              >
                <RotateCcw size={16} />
              </Button>
            </form>
            {searched && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted-foreground">
                  {matches.length
                    ? `${matches.length} matching pages`
                    : "No matching text found"}
                </span>
                {matches.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => goTo(n)}
                    className={`rounded border border-border px-2 py-1 ${page === n ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                  >
                    Page {n}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-1 px-2 py-1">
          <Button
            variant="outline"
            size="icon"
            className="!size-10 lg:!size-7 shrink-0"
            aria-label={continuous ? "Previous Page" : "Previous Slide"}
            disabled={!pdf || page <= 1}
            onClick={() => goTo(page - 1)}
          >
            <ChevronLeft size={16} />
          </Button>
          <label className="flex items-center gap-2 text-sm">
            <PageNumber
              label="Page number"
              value={page}
              max={pdf?.numPages ?? 1}
              disabled={!pdf}
              onChange={goTo}
            />{" "}
            / {pdf?.numPages ?? "—"}
          </label>
          <Button
            variant="outline"
            size="icon"
            className="!size-10 lg:!size-7 shrink-0"
            aria-label={continuous ? "Next Page" : "Next Slide"}
            disabled={!pdf || page >= pdf.numPages}
            onClick={() => goTo(page + 1)}
          >
            <ChevronRight size={16} />
          </Button>
          <span className="mx-1 h-6 border-l border-border" />
          <Button
            variant="ghost"
            size="icon"
            className="!size-10 lg:!size-7 shrink-0"
            aria-label="Zoom out"
            disabled={zoom <= 0.5}
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
          >
            <ZoomOut size={16} />
          </Button>
          <span className="text-sm">{Math.round(zoom * 100)}%</span>
          <Button
            variant="ghost"
            size="icon"
            className="!size-10 lg:!size-7 shrink-0"
            aria-label="Zoom in"
            disabled={zoom >= 2}
            onClick={() => setZoom((z) => Math.min(2, z + 0.25))}
          >
            <ZoomIn size={16} />
          </Button>
          <Button
            variant="ghost"
            className="h-8 text-xs"
            onClick={() => {
              setZoom(1);
            }}
          >
            {continuous ? "Fit Width" : "Fit Slide"}
          </Button>
        </div>
      </div>
      <div className="flex min-w-0 items-stretch">
        {thumbs && pdf && (
          <aside
            aria-label="Page Thumbnails"
            className="w-16 sm:w-24 shrink-0 max-h-[var(--reader-height,55dvh)] overflow-y-auto border-r border-border bg-card p-2 space-y-2"
          >
            <p className="text-xs font-medium text-center">
              {continuous ? "Pages" : "Slides"}
            </p>
            {Array.from({ length: pdf.numPages }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to ${continuous ? "page" : "slide"} ${i + 1}`}
                aria-current={page === i + 1 ? "page" : undefined}
                onClick={() => goTo(i + 1)}
                className={`block w-full rounded-md border p-1 text-xs ${page === i + 1 ? "border-primary bg-accent text-primary" : "border-transparent hover:bg-muted"}`}
              >
                <PdfThumbnail pdf={pdf} n={i + 1} />
                <span className="block pt-1">{i + 1}</span>
              </button>
            ))}
          </aside>
        )}
        <div
          ref={container}
          tabIndex={0}
          aria-label="Document Pages"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              goTo(page + 1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              goTo(page - 1);
            }
          }}
          onScroll={trackScroll}
          className="min-w-0 flex-1 h-[var(--reader-height,55dvh)] overflow-auto [scrollbar-gutter:stable] bg-muted/60 p-2 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          <div className="mx-auto w-max max-w-none">
            {loading && (
              <LoadingSkeleton label="Rendering PDF…" variant="reader" />
            )}
            {error && (
              <p role="alert" className="mb-2 text-sm text-destructive">
                {error}
              </p>
            )}
            {continuous && pdf ? (
              <div className="flex flex-col gap-3">
                {Array.from({ length: pdf.numPages }, (_, i) => (
                  <ScrollPdfPage
                    key={i + 1}
                    pdf={pdf}
                    n={i + 1}
                    width={width}
                    zoom={zoom}
                    onFailed={() => {
                      setError("Unable to render this page.");
                      failed.current?.();
                    }}
                  />
                ))}
              </div>
            ) : (
              <canvas
                aria-label={`PDF page ${page}`}
                aria-busy={rendering}
                ref={canvas}
                className={pdf ? "block bg-white ring-1 ring-border" : "hidden"}
              />
            )}
          </div>
        </div>
      </div>
      <div className="flex justify-between gap-2 border-t border-border px-2 py-1 text-xs text-muted-foreground">
        <span>
          {continuous ? "Page" : "Slide"} {page} of {pdf?.numPages ?? "—"}
        </span>
        <span>
          {Math.round(zoom * 100)}% ·{" "}
          {zoom === 1 ? (continuous ? "Fit Width" : "Fit Slide") : "Zoom"}
        </span>
      </div>
    </section>
  );
}
type Phase = "idle" | "loading" | "preparing" | "pdf" | "quick";
const sleep = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));
export function DocumentReader() {
  const { id } = useParams(),
    { session } = useAuth();
  const [doc, setDoc] = useState<LibraryDocument | null>(null),
    [phase, setPhase] = useState<Phase>("loading"),
    [error, setError] = useState("");
  // pdfBlob is what the PDF reader shows: the file itself for a PDF, or the preview made from a DOCX or PPTX.
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null),
    [sourceBlob, setSourceBlob] = useState<Blob | null>(null),
    [quickReason, setQuickReason] = useState("");
  const [sections, setSections] = useState<Section[]>([]),
    [textState, setTextState] = useState<TextState>("idle"),
    [textError, setTextError] = useState(""),
    [viewerNote, setViewerNote] = useState("");
  const readerRoot = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const exit = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocus(false);
    };
    window.addEventListener("keydown", exit);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", exit);
    };
  }, [focus]);
  const requested = useRef(""),
    skipWaiting = useRef(false);
  useEffect(() => {
    let active = true;
    skipWaiting.current = false;
    requested.current = "";
    setDoc(null);
    setPdfBlob(null);
    setSourceBlob(null);
    setSections([]);
    setTextState("idle");
    setTextError("");
    setViewerNote("");
    setQuickReason("");
    setError("");
    setPhase(id && session ? "loading" : "idle");
    if (!id || !session) return;
    const token = session.access_token;
    void (async () => {
      try {
        const d = await getDocument(id);
        if (d.status !== "ready")
          throw new Error("This document is not ready.");
        if (!active) return;
        setDoc(d);
        if (d.extension === "pdf") {
          const b = await downloadDocument(d);
          if (active) {
            setPdfBlob(b);
            setPhase("pdf");
          }
          return;
        }
        // DOCX and PPTX: show the PDF preview. Older uploads get theirs made the first time they are opened.
        const showPreview = async (row: LibraryDocument) => {
          try {
            const b = await downloadPreview(row);
            if (active && !skipWaiting.current) {
              setPdfBlob(b);
              setPhase("pdf");
            }
          } catch (error) {
            console.error("[Knovara] Preview download failed", error);
            if (active && !skipWaiting.current) {
              setQuickReason(
                "The exact preview could not be opened, so a quick view is shown.",
              );
              setPhase("quick");
            }
          }
        };
        if (d.preview_status === "ready" && d.preview_path) {
          await showPreview(d);
          return;
        }
        setPhase("preparing");
        let status: string = d.preview_status ?? "";
        try {
          status = (await libraryRequest(`${d.id}/preview`, token))
            .preview_status;
        } catch (error) {
          console.error("[Knovara] Preview request failed", error);
          status = "failed";
        }
        for (let i = 0; i < 40; i++) {
          if (!active || skipWaiting.current) return;
          if (status === "ready") {
            const row = await getDocument(id);
            if (row.preview_status === "ready" && row.preview_path) {
              await showPreview(row);
              return;
            }
          }
          if (status !== "pending" && status !== "ready") break;
          await sleep(3000);
          if (!active || skipWaiting.current) return;
          const row = await getDocument(id);
          status = row.preview_status ?? "pending";
          if (status === "ready" && row.preview_path) {
            await showPreview(row);
            return;
          }
        }
        if (!active || skipWaiting.current) return;
        setQuickReason(
          status === "pending"
            ? "The exact preview is taking longer than expected, so a quick view is shown."
            : "An exact preview is not available for this file, so a quick view is shown.",
        );
        setPhase("quick");
      } catch (e) {
        if (active) {
          setError(e instanceof Error ? e.message : "Unable to open document.");
          setPhase("idle");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [id, session?.user.id]);
  function openQuickView() {
    skipWaiting.current = true;
    setQuickReason(
      "Showing a quick view. It may not match the original layout exactly.",
    );
    setPhase("quick");
  }
  // The quick view draws the original file in the browser, so it needs the original.
  useEffect(() => {
    if (phase !== "quick" || !doc || sourceBlob) return;
    let active = true;
    void downloadDocument(doc)
      .then((b) => {
        if (active) setSourceBlob(b);
      })
      .catch((e) => {
        if (active)
          setError(e instanceof Error ? e.message : "Unable to open document.");
      });
    return () => {
      active = false;
    };
  }, [phase, doc, sourceBlob]);
  // The extracted text powers slide search in the quick view, and is the last fallback if the quick view cannot draw the file.
  useEffect(() => {
    if (
      phase !== "quick" ||
      !doc ||
      !sourceBlob ||
      !session ||
      doc.extension === "pdf" ||
      requested.current === doc.id
    )
      return;
    if (doc.extension === "docx" && !viewerNote) return;
    const docId = doc.id,
      token = session.access_token;
    requested.current = docId;
    setTextState("loading");
    void (async () => {
      try {
        const body = new FormData();
        body.append("file", sourceBlob, doc.filename);
        const r = await fetch(`${API}/api/documents/extract`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body,
          signal: AbortSignal.timeout(120000),
        });
        const data = await r.json();
        if (!r.ok)
          throw new Error(
            typeof data.detail === "string"
              ? data.detail
              : "Unable to read the text of this document.",
          );
        if (requested.current === docId) {
          setSections(data.sections);
          setTextState("ready");
        }
      } catch (e) {
        if (requested.current === docId) {
          setTextError(
            e instanceof Error
              ? e.message
              : "Unable to read the text of this document.",
          );
          setTextState("error");
        }
      }
    })();
  }, [phase, doc, sourceBlob, session, viewerNote]);
  async function save() {
    if (!doc) return;
    try {
      const blob =
        doc.extension === "pdf" && pdfBlob
          ? pdfBlob
          : (sourceBlob ?? (await downloadDocument(doc)));
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.filename;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to download this document.",
      );
    }
  }
  const storageKey = `knovara.reader.${session?.user.id}.${doc?.id}`;
  const kind = doc?.extension.toUpperCase();
  return (
    <div
      ref={readerRoot}
      className={
        focus
          ? "reader-root reader-focus group fixed inset-0 z-50 overflow-auto bg-background p-2 space-y-2"
          : "reader-root w-full min-w-0 max-w-none space-y-2"
      }
    >
      <header className="kn-reader-heading flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-2">
        <div className="kn-reader-identity flex min-w-0 flex-1 items-center gap-2">
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="!size-10 lg:!size-7 shrink-0"
          >
            <Link
              to="/documents"
              aria-label="Back to My Library"
              title="Back to My Library"
            >
              <ArrowLeft size={16} />
            </Link>
          </Button>
          <span className={`kn-file-badge kn-file-${doc?.extension ?? "pdf"}`}>
            <FileText size={16} />
            {kind ?? "FILE"}
          </span>
          <div className="min-w-0">
            <h1 className="kn-reader-filename break-words text-sm font-semibold">
              {doc?.filename ?? "Document Reader"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {doc
                ? `${kind} · ${(doc.size_bytes / 1048576).toFixed(2)} MB`
                : "Opening Document"}
            </p>
          </div>
        </div>
        {doc && (
          <div className="kn-reader-actions flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="!size-10 lg:!size-7 shrink-0"
              title={focus ? "Exit Focus Mode" : "Focus Mode"}
              aria-label={focus ? "Exit Focus Mode" : "Focus Mode"}
              aria-pressed={focus}
              onClick={() => setFocus((v) => !v)}
            >
              {focus ? <Minimize size={16} /> : <Maximize size={16} />}
            </Button>
            <Button
              className="h-8 px-2 text-xs"
              variant="outline"
              onClick={() => void save()}
            >
              <Download size={16} /> Download
            </Button>
            <Button className="h-8 px-2 text-xs" asChild>
              <Link to={`/create?document=${doc.id}`}>
                <Sparkles size={16} /> Create Quiz
              </Link>
            </Button>
          </div>
        )}
      </header>
      {phase === "loading" && (
        <LoadingSkeleton label="Opening document…" variant="reader" />
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {phase === "preparing" && doc && (
        <section className="space-y-3 rounded-lg border border-border bg-card p-4">
          <p role="status" className="font-medium">
            Preparing an exact preview…
          </p>
          <LoadingSkeleton label="Preparing preview…" rows={2} />
          <p className="text-sm text-muted-foreground">
            Your {kind} file is being converted to PDF. This usually takes a few
            seconds.
          </p>
          <Button variant="outline" onClick={openQuickView}>
            Open Quick View Instead
          </Button>
        </section>
      )}
      {phase === "pdf" && doc && pdfBlob && (
        <>
          {doc.extension !== "pdf" && (
            <p className="text-xs text-muted-foreground">
              This is a PDF preview made from your {kind} file. Your original
              file is unchanged.
            </p>
          )}
          <PdfReader
            key={doc.id}
            continuous={doc.extension === "docx" || doc.extension === "pdf"}
            blob={pdfBlob}
            storageKey={
              doc.extension === "pdf" ? storageKey : `${storageKey}.preview`
            }
            onFailed={
              doc.extension === "pdf"
                ? undefined
                : () => {
                    setQuickReason(
                      "The PDF preview could not be rendered. Showing a quick view instead.",
                    );
                    setPhase("quick");
                  }
            }
          />
        </>
      )}
      {phase === "quick" && doc && (
        <>
          {quickReason && (
            <p role="status" className="text-xs text-muted-foreground">
              {quickReason}
            </p>
          )}
          {!sourceBlob && !error && (
            <LoadingSkeleton label="Opening document…" variant="reader" />
          )}
          {sourceBlob && doc.extension === "docx" && !viewerNote && (
            <DocxViewer
              key={doc.id}
              blob={sourceBlob}
              onFailed={setViewerNote}
            />
          )}
          {sourceBlob && doc.extension === "pptx" && !viewerNote && (
            <PptxViewer
              key={doc.id}
              blob={sourceBlob}
              storageKey={`${storageKey}.quick`}
              sections={sections}
              search={
                textState === "ready"
                  ? "ready"
                  : textState === "error"
                    ? "error"
                    : "loading"
              }
              onFailed={setViewerNote}
            />
          )}
          {viewerNote && (
            <section className="space-y-3 rounded-lg border border-border bg-card p-4">
              <div className="flex items-center gap-2">
                <FileText size={20} />
                <h2 className="font-semibold">Text Preview</h2>
              </div>
              <p role="status" className="text-sm text-muted-foreground">
                {viewerNote}
              </p>
              <p className="text-xs text-muted-foreground">
                Extracted text only. Formatting and images are not reproduced.
                You can still download the original file.
              </p>
              {textState === "loading" && (
                <p role="status" className="text-sm">
                  Reading document text…
                </p>
              )}
              {textState === "error" && (
                <p role="alert" className="text-sm text-destructive">
                  {textError}
                </p>
              )}
              {sections.map((s, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-border bg-card p-4"
                >
                  <h3 className="mb-2 text-sm font-semibold text-primary">
                    {s.source}
                  </h3>
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {s.text}
                  </p>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
