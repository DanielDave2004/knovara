import { toast } from "@/components/ui/toast";
import { readPreferences } from "@/lib/preferences";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Upload,
  Download,
  Trash2,
  Search,
  RefreshCw,
  LayoutGrid,
  List,
  Plus,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/contexts/auth";
import { documentsKey, useDocuments } from "@/hooks/useDocuments";
import { Button } from "@/components/ui/button";
import {
  downloadDocument,
  libraryRequest,
  type LibraryDocument,
} from "@/lib/documents";
const MB = 1024 * 1024;
function message(e: unknown) {
  return e instanceof Error
    ? e.message
    : typeof e === "object" && e !== null && "message" in e
      ? String(e.message)
      : "Document operation failed.";
}
export function Documents() {
  const ask = useConfirm();
  const { session } = useAuth();
  const [query, setQuery] = useState(""),
    [error, setError] = useState(""),
    [downloading, setDownloading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [layout, setLayout] = useState<"shelf" | "list">(
      () => readPreferences(session?.user.id).layout,
    ),
    [format, setFormat] = useState("all"),
    [sort, setSort] = useState("recent"),
    [drag, setDrag] = useState(false);
  const queryClient = useQueryClient();
  const key = documentsKey(session?.user.id);
  const library = useDocuments(session?.user.id, { pollPending: true });
  const rows = library.data ?? [],
    loading = library.isPending;
  async function refresh() {
    await library.refetch();
  }
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!session) throw new Error("Sign in first.");
      const body = new FormData();
      body.append("file", file);
      return libraryRequest("upload", session.access_token, body);
    },
    onSuccess: () => toast("Document uploaded."),
    onError: (e) => {
      setError(message(e));
      toast(message(e), "error");
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: key, exact: true }),
  });
  const removeMutation = useMutation({
    mutationFn: async (doc: LibraryDocument) => {
      if (!session) throw new Error("Sign in first.");
      return libraryRequest(`${doc.id}/delete`, session.access_token);
    },
    onSuccess: () => toast("Document deleted."),
    onError: (e) => {
      setError(message(e));
      toast(message(e), "error");
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: key, exact: true }),
  });
  const busy =
    downloading || uploadMutation.isPending || removeMutation.isPending;
  async function upload(file?: File) {
    if (!file || !session || busy) return;
    setError("");
    if (
      !/\.(pdf|docx|pptx)$/i.test(file.name) ||
      !file.size ||
      file.size > 10 * MB
    ) {
      setError("Choose a PDF, DOCX or PPTX up to 10 MB.");
      return;
    }
    uploadMutation.mutate(file);
  }
  async function remove(doc: LibraryDocument) {
    if (!session || busy) return;
    if (
      !(await ask({
        title: "Delete document?",
        description: `${doc.filename} will be removed from your library. Existing quizzes will be kept.`,
        action: "Delete document",
        destructive: true,
      }))
    )
      return;
    setError("");
    removeMutation.mutate(doc);
  }
  async function download(doc: LibraryDocument) {
    setDownloading(true);
    setError("");
    try {
      const blob = await downloadDocument(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.filename;
      a.click();
      toast("Download started.");
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      setError(message(e));
    } finally {
      setDownloading(false);
    }
  }
  const total = rows.reduce((n, d) => n + d.size_bytes, 0);
  const visible = rows
    .filter(
      (d) =>
        d.filename.toLowerCase().includes(query.toLowerCase()) &&
        (format === "all" || d.extension === format),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.filename.localeCompare(b.filename)
        : sort === "oldest"
          ? a.created_at.localeCompare(b.created_at)
          : b.created_at.localeCompare(a.created_at),
    );
  return (
    <div className="w-full min-w-0 max-w-none space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kn-meta uppercase">Study materials</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight">My Library</h1>
          <p className="mt-2 text-muted-foreground">
            Upload, read and create quizzes from your documents.
          </p>
        </div>
        <Button
          disabled={busy || loading}
          onClick={() => input.current?.click()}
        >
          <Plus size={18} /> Add Document
        </Button>
        <input
          ref={input}
          className="hidden"
          type="file"
          accept=".pdf,.docx,.pptx"
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </header>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_240px]">
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-w-40 flex-1 items-center gap-2 rounded-lg border border-border bg-card px-3">
              <Search size={18} />
              <input
                aria-label="Search documents"
                className="w-full bg-transparent py-2 outline-none"
                placeholder="Search your library"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter format"
              className="field text-sm"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              {["all", "pdf", "docx", "pptx"].map((x) => (
                <option key={x} value={x}>
                  {x === "all" ? "All formats" : x.toUpperCase()}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort documents"
              className="field text-sm"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recent">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="name">Name</option>
            </select>
            <Button
              variant={layout === "shelf" ? "default" : "outline"}
              size="icon"
              aria-label="Shelf view"
              aria-pressed={layout === "shelf"}
              onClick={() => setLayout("shelf")}
            >
              <LayoutGrid size={17} />
            </Button>
            <Button
              variant={layout === "list" ? "default" : "outline"}
              size="icon"
              aria-label="List view"
              aria-pressed={layout === "list"}
              onClick={() => setLayout("list")}
            >
              <List size={17} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={busy || library.isFetching}
              onClick={() => {
                setError("");
                void refresh();
              }}
              aria-label="Refresh documents"
            >
              <RefreshCw size={16} />
            </Button>
          </div>
          {(error || library.isError) && (
            <p
              role="alert"
              className="rounded-lg border border-destructive p-3 text-sm text-destructive"
            >
              {error || message(library.error)}
            </p>
          )}
          {busy && (
            <p role="status" className="text-sm text-muted-foreground">
              Processing document operation…
            </p>
          )}
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Your Materials</h2>
            <span className="kn-meta">{visible.length} documents</span>
          </div>
          {loading ? (
            <LoadingSkeleton
              label="Loading library…"
              variant={layout === "shelf" ? "shelf" : "list"}
            />
          ) : (
            <div
              className={
                layout === "shelf"
                  ? "grid gap-x-3 gap-y-3 sm:grid-cols-2"
                  : "divide-y divide-border border-y border-border"
              }
            >
              {visible.map((d) => (
                <article
                  key={d.id}
                  className={
                    layout === "list"
                      ? "flex flex-wrap items-center gap-3 py-4"
                      : "flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
                  }
                >
                  <div
                    className={
                      "kn-book kn-book-" +
                      d.extension +
                      (layout === "list" ? " kn-book-small" : "")
                    }
                  >
                    <span className="kn-book-spine" />
                    <span className="kn-book-format">
                      {d.extension.toUpperCase()}
                    </span>
                    <BookOpen size={layout === "list" ? 22 : 34} />
                    {layout === "shelf" && (
                      <span className="kn-book-title">
                        {d.filename.replace(/\.[^.]+$/, "")}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words font-semibold">{d.filename}</h3>
                    <p className="mt-1 kn-meta">
                      {(d.size_bytes / MB).toFixed(2)} MB ·{" "}
                      {new Date(d.created_at).toLocaleDateString()}
                    </p>
                    {d.status !== "ready" && (
                      <p className="kn-meta">
                        Incomplete operation. Refresh or retry deletion after
                        two minutes.
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {d.status === "ready" && (
                      <>
                        <Button asChild>
                          <Link to={`/documents/${d.id}`}>
                            <BookOpen size={16} /> Read
                          </Link>
                        </Button>
                        <Button asChild variant="outline">
                          <Link to={`/create?document=${d.id}`}>
                            Create Quiz
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          onClick={() => void download(d)}
                          aria-label={`Download ${d.filename}`}
                        >
                          <Download size={17} />
                        </Button>
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      onClick={() => void remove(d)}
                      aria-label={`Delete ${d.filename}`}
                    >
                      <Trash2 size={17} />
                    </Button>
                  </div>
                </article>
              ))}
              {!rows.length && !library.isError && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => input.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    void upload(e.dataTransfer.files[0]);
                  }}
                  className={
                    "flex min-h-28 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-4 text-center " +
                    (drag
                      ? "border-primary bg-accent"
                      : "border-border hover:bg-muted")
                  }
                >
                  <Upload className="text-muted-foreground" size={26} />
                  <strong>Add Your First Document</strong>
                  <span className="kn-meta">
                    Drop a PDF, DOCX or PPTX here · 10 MB max
                  </span>
                </button>
              )}
            </div>
          )}
          {!loading && rows.length > 0 && !visible.length && (
            <p className="text-sm text-muted-foreground">
              No documents match your filters.
            </p>
          )}
        </section>
        <aside className="space-y-3">
          <section className="rounded-lg border border-border bg-card p-4">
            <h2 className="font-semibold">Study from Your Library</h2>
            <div className="mt-3 space-y-3 text-sm">
              {[
                ["Add your notes", "Save your materials privately."],
                ["Read and explore", "Open a document in the reader."],
                ["Put it into practice", "Create a quiz from your notes."],
              ].map(([title, detail], i) => (
                <div key={title} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border kn-meta">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-medium">{title}</p>
                    <p className="kn-meta">{detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link
              className="mt-3 flex items-center gap-2 text-sm text-primary"
              to="/quizzes"
            >
              My Quizzes <ArrowRight size={16} />
            </Link>
          </section>
          <section className="rounded-lg border border-border bg-card p-4">
            <h2 className="font-semibold">Library Storage</h2>
            <p className="kn-stat-value mt-2">
              {(total / MB).toFixed(1)} / 50 MB
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-sm bg-muted">
              <div
                className="h-full bg-foreground"
                style={{
                  width: `${Math.min(100, (total / (50 * MB)) * 100)}%`,
                }}
              />
            </div>
            <p className="mt-2 kn-meta">
              {rows.length}/10 documents. Private until deleted. Upload only
              material you have permission to store.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
