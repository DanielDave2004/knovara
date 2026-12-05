import { toast } from "@/components/ui/toast";
import { readPreferences } from "@/lib/preferences";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  FileUp,
  FileText,
  LoaderCircle,
  X,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Search,
  ArrowRight,
} from "lucide-react";
import {
  getDocument,
  downloadDocument,
  libraryRequest,
  type LibraryDocument,
} from "@/lib/documents";
import { useQueryClient } from "@tanstack/react-query";
import { useDocuments } from "@/hooks/useDocuments";
import { useGenerationUsage } from "@/hooks/useGenerationUsage";
import { client } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth";

type Extracted = {
  filename: string;
  file_size: number;
  word_count: number;
  character_count: number;
  sections: { source: string; text: string }[];
};
const api = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(
  /\/$/,
  "",
);
const kinds = [
  "multiple_choice",
  "true_false",
  "identification",
  "fill_blank",
] as const;
const questionTypeLabels: Record<(typeof kinds)[number], string> = {
  multiple_choice: "Multiple Choice",
  true_false: "True or False",
  identification: "Identification",
  fill_blank: "Fill in the Blank",
};

export function CreateQuiz() {
  const ask = useConfirm();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const documentId = params.get("document");
  const { session } = useAuth();
  const prefs = readPreferences(session?.user.id);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [count, setCount] = useState(prefs.count);
  const [language, setLanguage] = useState(prefs.language);
  const [types, setTypes] = useState(prefs.types);
  const [consent, setConsent] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");
  const [status, setStatus] = useState<
    "idle" | "reading" | "saving" | "generating"
  >("idle");
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Extracted | null>(null);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [saveToLibrary, setSaveToLibrary] = useState(prefs.saveToLibrary);
  const [savedDocument, setSavedDocument] = useState<LibraryDocument | null>(
    null,
  );
  const [saveError, setSaveError] = useState("");
  const [loadRevision, setLoadRevision] = useState(0);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [librarySearch, setLibrarySearch] = useState("");
  const queryClient = useQueryClient();
  const quota = useGenerationUsage(session?.user.id, true);
  const reset = new Date();
  reset.setUTCHours(24, 0, 0, 0);

  const library = useDocuments(session?.user.id, {
    enabled: libraryOpen,
    pollPending: true,
  });
  const readyDocuments = (library.data ?? []).filter(
    (d) =>
      d.status === "ready" &&
      d.filename.toLowerCase().includes(librarySearch.trim().toLowerCase()),
  );
  const busy = status === "reading" || status === "saving" || generating;

  function clearDocumentParam() {
    if (documentId) {
      const next = new URLSearchParams(params);
      next.delete("document");
      setParams(next, { replace: true });
    }
  }
  function selectDocument(id: string) {
    if (busy) return;
    setLibraryOpen(false);
    if (id === documentId && file) return;
    const next = new URLSearchParams(params);
    next.set("document", id);
    if (id === documentId) {
      setLoadRevision((n) => n + 1);
      return;
    }
    setParams(next, { replace: true });
  }

  useEffect(() => {
    if (!documentId || !session) return;
    let active = true;
    setStatus("reading");
    setSavedDocument(null);
    setSaveError("");
    setFile(null);
    setResult(null);
    setConsent(false);
    setError("");
    setGenError("");
    void (async () => {
      try {
        const doc = await getDocument(documentId);
        if (doc.status !== "ready") throw new Error("Document not ready.");
        const blob = await downloadDocument(doc);
        if (active)
          setFile(new File([blob], doc.filename, { type: blob.type }));
      } catch (e) {
        if (active)
          setError(
            e instanceof Error ? e.message : "Unable to load saved document.",
          );
      } finally {
        if (active) setStatus("idle");
      }
    })();
    return () => {
      active = false;
    };
  }, [documentId, session?.user.id, loadRevision]);

  function choose(f?: File) {
    if (!f || busy) return;
    clearDocumentParam();
    setSavedDocument(null);
    setSaveError("");
    setSaveToLibrary(prefs.saveToLibrary);
    setLibraryOpen(false);
    setResult(null);
    setError("");
    setGenError("");
    setConsent(false);
    setFile(null);
    if (
      !/\.(pdf|docx|pptx)$/i.test(f.name) ||
      f.size === 0 ||
      f.size > 10 * 1024 * 1024
    ) {
      setError("Select a PDF, DOCX, or PPTX file up to 10 MB.");
      return;
    }
    setFile(f);
  }

  async function saveSelectedFile(source: File, token: string, userId: string) {
    const key = ["documents", userId];
    try {
      const { data, error } = await client()
        .from("documents")
        .select("*")
        .eq("user_id", userId)
        .eq("status", "ready")
        .eq("filename", source.name)
        .eq("size_bytes", source.size);
      if (error) throw error;
      const bytes = new Uint8Array(await source.arrayBuffer());
      let saved: LibraryDocument | undefined;
      for (const doc of (data ?? []) as LibraryDocument[]) {
        const other = new Uint8Array(
          await (await downloadDocument(doc)).arrayBuffer(),
        );
        if (
          other.length === bytes.length &&
          other.every((v, i) => v === bytes[i])
        ) {
          saved = doc;
          break;
        }
      }
      if (!saved) {
        const body = new FormData();
        body.append("file", source);
        saved = (await libraryRequest(
          "upload",
          token,
          body,
        )) as LibraryDocument;
      }
      if (!saved?.id || saved.status !== "ready")
        throw new Error(
          "The library upload did not finish. Check My Library before retrying.",
        );
      setSavedDocument(saved);
      setSaveError("");
      toast("Document available in My Library.");
    } catch (e) {
      setSaveError(
        e instanceof Error
          ? e.message
          : typeof e === "object" && e !== null && "message" in e
            ? String(e.message)
            : "Unable to save to My Library.",
      );
    } finally {
      void queryClient.invalidateQueries({ queryKey: key, exact: true });
    }
  }

  async function retrySave() {
    if (!file || !session || busy || documentId || savedDocument) return;
    setStatus("saving");
    setSaveError("");
    try {
      await saveSelectedFile(file, session.access_token, session.user.id);
    } finally {
      setStatus("idle");
    }
  }

  async function extractDocument(source: File) {
    if (!session) throw new Error("You must be signed in.");
    const body = new FormData();
    body.append("file", source);
    const response = await fetch(`${api}/api/documents/extract`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.access_token}` },
      body,
      signal: AbortSignal.timeout(120000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : "Document processing failed.",
      );
    return data as Extracted;
  }

  async function generate() {
    if (!file || !session || generating || busy || !types.length || !consent)
      return;
    setGenerating(true);
    setGenError("");
    setError("");
    setSaveError("");
    try {
      setStatus("reading");
      const extracted = await extractDocument(file);
      setResult(extracted);
      if (saveToLibrary && !documentId && !savedDocument) {
        setStatus("saving");
        await saveSelectedFile(file, session.access_token, session.user.id);
      }
      setStatus("generating");
      const body = new FormData();
      body.append("file", file);
      body.append(
        "settings",
        JSON.stringify({
          title,
          subject,
          count,
          difficulty: "Mixed",
          language,
          types,
        }),
      );
      const r = await fetch(`${api}/api/quizzes/generate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body,
        signal: AbortSignal.timeout(180000),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok)
        throw new Error(
          typeof data.detail === "string" ? data.detail : "Generation failed.",
        );
      toast("Quiz generated successfully.");
      navigate(`/quizzes/${data.id}`);
    } catch (e) {
      const message =
        e instanceof Error
          ? e.message === "Failed to fetch"
            ? "Cannot reach the backend. Start FastAPI and check VITE_API_URL."
            : e.message
          : "Generation failed.";
      setGenError(message);
    } finally {
      setStatus("idle");
      setGenerating(false);
      void queryClient.invalidateQueries({
        queryKey: ["settings-generation-usage", session?.user.id],
      });
    }
  }

  return (
    <div className="w-full min-w-0 max-w-none space-y-4">
      <header>
        <p className="kn-meta">Quiz Setup</p>
        <h1 className="mt-1 text-3xl font-bold">Create Quiz</h1>
        <p className="mt-2 text-muted-foreground">
          Upload learning material or choose a{" "}
          <Link to="/documents" className="text-primary underline">
            saved document
          </Link>
          . Knovara extracts the content automatically and goes straight to quiz
          generation.
        </p>
      </header>

      <section className="space-y-4 rounded-lg border border-border bg-card p-4">
        <div className="flex items-center gap-3">
          <span className="rounded-md border border-border p-2.5 text-foreground">
            <FileUp size={22} />
          </span>
          <div>
            <h2 className="font-semibold">Learning Material</h2>
            <p className="text-sm text-muted-foreground">
              Upload once, then generate your quiz.
            </p>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy) setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            choose(e.dataTransfer.files[0]);
          }}
          className={`rounded-lg border border-dashed p-4 text-center ${drag ? "border-primary bg-accent" : "border-border"}`}
        >
          <FileUp className="mx-auto mb-3 text-primary" size={32} />
          <p className="font-medium">Drag and Drop Your Document</p>
          <p className="my-2 text-sm text-muted-foreground">
            PDF, DOCX, PPTX · Up to 10 MB
          </p>
          <input
            ref={input}
            type="file"
            accept=".pdf,.docx,.pptx"
            className="hidden"
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => input.current?.click()}
              className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-border px-3 font-medium hover:bg-muted disabled:opacity-50"
            >
              <FileUp size={16} /> Browse Files
            </button>
            <button
              type="button"
              disabled={busy}
              aria-expanded={libraryOpen}
              aria-controls="quiz-library-picker"
              onClick={() => setLibraryOpen((v) => !v)}
              className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-border px-3 font-medium text-primary hover:bg-accent disabled:opacity-50"
            >
              <BookOpen size={16} /> Choose from My Library
            </button>
          </div>
        </div>

        {libraryOpen && (
          <section
            id="quiz-library-picker"
            className="space-y-2 rounded-lg border border-border bg-card p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Choose a Saved Document</h3>
              <Link to="/documents" className="text-xs text-primary underline">
                Open Full Library
              </Link>
            </div>
            <label className="flex items-center gap-2 rounded-md border border-border px-2">
              <Search size={16} />
              <input
                aria-label="Search saved documents"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search Documents"
                className="min-h-9 min-w-0 flex-1 bg-transparent outline-none"
              />
            </label>
            {library.isPending ? (
              <LoadingSkeleton label="Loading library…" rows={3} />
            ) : library.isError ? (
              <div role="alert" className="text-sm text-destructive">
                Unable to load library.{" "}
                <button
                  type="button"
                  onClick={() => void library.refetch()}
                  className="underline"
                >
                  Retry
                </button>
              </div>
            ) : readyDocuments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {librarySearch
                  ? "No matching ready documents."
                  : "No saved documents ready to use."}
              </p>
            ) : (
              <div className="max-h-60 divide-y divide-border overflow-y-auto">
                {readyDocuments.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    disabled={busy}
                    onClick={() => selectDocument(d.id)}
                    className="flex w-full items-center gap-2 px-1 py-2 text-left hover:bg-muted disabled:opacity-50"
                  >
                    <span className={"kn-file-badge kn-file-" + d.extension}>
                      {d.extension.toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {d.filename}
                    </span>
                    <span className="kn-meta shrink-0">
                      {(d.size_bytes / 1048576).toFixed(2)} MB
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {file && (
          <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
            <span
              className={
                "kn-file-badge kn-file-" +
                file.name.split(".").pop()?.toLowerCase()
              }
            >
              <FileText size={15} />
              {file.name.split(".").pop()?.toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {(file.size / 1024).toFixed(1)} KB
              </p>
            </div>
            <button
              aria-label="Remove file"
              disabled={busy}
              onClick={async () => {
                if (
                  !(await ask({
                    title: "Remove Selected File?",
                    description:
                      "The current file selection and generated preview will be cleared. Your library copy is not deleted.",
                    action: "Remove File",
                  }))
                )
                  return;
                clearDocumentParam();
                setSavedDocument(null);
                setSaveError("");
                setFile(null);
                setResult(null);
                setError("");
                setConsent(false);
                setGenError("");
              }}
            >
              <X size={20} />
            </button>
          </div>
        )}

        {file && !documentId && !savedDocument && (
          <div className="space-y-1 rounded-md border border-border p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="accent-primary"
                checked={saveToLibrary}
                disabled={busy}
                onChange={(e) => {
                  setSaveToLibrary(e.target.checked);
                  setSaveError("");
                }}
              />
              Save to My Library
            </label>
            <p className="pl-5 text-xs text-muted-foreground">
              Keep this file in private storage for reading and future quizzes.
              Library limits apply.
            </p>
          </div>
        )}
        {file && (documentId || savedDocument) && (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-primary"
          >
            <CheckCircle2 size={16} />
            Saved in My Library{" "}
            <Link
              to={`/documents/${documentId || savedDocument?.id}`}
              className="underline"
            >
              Open Document
            </Link>
          </p>
        )}
        {saveError && (
          <div
            role="alert"
            className="space-y-2 rounded-md border border-destructive p-3 text-sm"
          >
            <p className="text-destructive">
              Document generated, but not saved to My Library: {saveError}
            </p>
            <p className="text-muted-foreground">
              You can retry saving or continue generating your quiz without a
              library copy.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void retrySave()}
              className="rounded-md border border-border px-3 py-1.5 text-primary disabled:opacity-50"
            >
              Retry Saving
            </button>
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="flex gap-2 rounded-lg border border-destructive p-3 text-sm text-destructive"
          >
            <AlertCircle className="shrink-0" size={18} />
            {error}
          </div>
        )}

        <fieldset
          disabled={busy}
          className="space-y-3 rounded-lg border border-border bg-card p-4"
        >
          <legend className="font-semibold">Quiz Settings</legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                label: "Quiz Title (Optional)",
                value: title,
                set: setTitle,
                max: 120,
              },
              {
                label: "Subject (Optional)",
                value: subject,
                set: setSubject,
                max: 80,
              },
            ].map((f) => (
              <label key={f.label} className="space-y-1 text-sm">
                <span>{f.label}</span>
                <input
                  className="block w-full rounded-md border border-border bg-background p-2"
                  value={f.value}
                  maxLength={f.max}
                  onChange={(e) => f.set(e.target.value)}
                />
              </label>
            ))}
            <label className="text-sm">
              <span className="mb-1 block">Questions</span>
              <select
                className="block w-full rounded-md border border-border bg-background p-2"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              >
                {[5, 10, 15, 20, 30].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block">Language</span>
              <select
                className="block w-full rounded-md border border-border bg-background p-2"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {["English", "Filipino"].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="space-y-2">
            <p className="font-medium">Question Types</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {kinds.map((k) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={types.includes(k)}
                    onChange={(e) =>
                      setTypes((old) =>
                        e.target.checked
                          ? [...old, k]
                          : old.filter((x) => x !== k),
                      )
                    }
                  />
                  {questionTypeLabels[k]}
                </label>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Questions are generated with a balanced range of complexity based on
            your material.{" "}
            {quota.isPending
              ? "Checking daily allowance…"
              : quota.isError
                ? "Daily allowance unavailable."
                : `${Math.max(0, 5 - (quota.data ?? 0))} of 5 successful quizzes remaining.`}{" "}
            Up to 10 attempts per day; shared limits apply. Resets{" "}
            {reset.toLocaleString()}.
          </p>
          <label className="flex items-start gap-2 text-sm leading-5">
            <input
              type="checkbox"
              className="mt-[3px] size-3.5 shrink-0 accent-primary"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span className="min-w-0">
              I agree to send extracted document excerpts to Google Gemini for
              AI processing. Free-tier content may be used to improve Google
              products. Do not upload confidential or personal material.
            </span>
          </label>
        </fieldset>

        {result && (
          <div className="rounded-lg border border-border bg-accent/40 p-3 text-sm text-muted-foreground">
            <div className="flex flex-wrap items-center gap-2">
              <CheckCircle2 size={16} className="text-primary" />
              <span className="font-medium text-foreground">
                Latest Extraction Preview
              </span>
              <span className="text-xs">
                {result.word_count.toLocaleString()} words ·{" "}
                {result.sections.length} sections
              </span>
            </div>
            <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words">
              {result.sections.map((section) => section.text).join("\n\n")}
            </p>
          </div>
        )}

        {busy && (
          <div className="space-y-3 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <LoaderCircle size={18} className="animate-spin text-primary" />
              Preparing your quiz
            </div>
            <ol className="space-y-2 text-sm text-muted-foreground">
              <li className={status === "reading" ? "text-foreground" : ""}>
                1. Reading your document
              </li>
              <li className={status === "saving" ? "text-foreground" : ""}>
                2. Saving to My Library (if selected)
              </li>
              <li className={status === "generating" ? "text-foreground" : ""}>
                3. Generating and validating your quiz
              </li>
            </ol>
          </div>
        )}
        {genError && (
          <p role="alert" className="text-sm text-destructive">
            {genError}
          </p>
        )}

        <button
          disabled={busy || !file || !consent || !types.length}
          onClick={() => void generate()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary p-3 font-semibold text-primary-foreground disabled:opacity-50"
        >
          {busy && <LoaderCircle className="animate-spin" size={18} />}{" "}
          {busy ? "Preparing Quiz…" : "Generate Quiz"}{" "}
          {!busy && <ArrowRight size={18} />}
        </button>
        <p className="text-xs text-muted-foreground">
          Files are extracted automatically during quiz generation. No separate
          extraction step is required.
        </p>
      </section>
    </div>
  );
}
