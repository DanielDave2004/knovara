import { toast } from "@/components/ui/toast";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { client } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth";
import { manage } from "@/lib/manage";
import { AttemptSetup } from "./attempts";

export type Question = {
  kind: string;
  question: string;
  options: string[];
  answers: string[];
  explanation: string;
  source: string;
  evidence: string;
};
export type Quiz = {
  id: string;
  title: string;
  subject: string;
  difficulty: string;
  language: string;
  filename: string;
  created_at: string;
  questions: Question[];
};
const typeLabel = (kind: string) =>
  kind.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function QuizLibrary() {
  const { session } = useAuth();
  const [items, setItems] = useState<Quiz[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [search, setSearch] = useState(""),
    [subject, setSubject] = useState(""),
    [sort, setSort] = useState("new"),
    [page, setPage] = useState(0),
    [more, setMore] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    let query = client().from("quizzes").select("*");
    if (subject.trim()) query = query.ilike("subject", `%${subject.trim()}%`);
    if (search.trim()) query = query.ilike("title", `%${search.trim()}%`);
    query
      .order(sort === "title" ? "title" : "created_at", {
        ascending: sort !== "new",
      })
      .order("id")
      .range(page * 20, page * 20 + 20)
      .then(({ data, error }) => {
        if (active) {
          setItems((data || []).slice(0, 20));
          setMore((data || []).length > 20);
          setError(error?.message || "");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [session?.user.id, subject, search, sort, page]);
  return (
    <div className="w-full min-w-0 max-w-none space-y-3">
      <header>
        <h1 className="text-3xl font-bold">My Quizzes</h1>
        <p className="text-muted-foreground">
          Find, edit, and practise your saved quizzes.
        </p>
      </header>
      <Link
        className="inline-flex rounded-lg bg-primary px-4 py-2 text-primary-foreground"
        to="/create"
      >
        Create Quiz
      </Link>
      <div className="rounded-lg border border-border bg-card p-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <input
          className="field"
          aria-label="Search title"
          placeholder="Search Title"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <input
          className="field"
          aria-label="Filter subject"
          placeholder="Filter Subject"
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value);
            setPage(0);
          }}
        />
        <select
          className="field"
          aria-label="Sort"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(0);
          }}
        >
          <option value="new">Newest</option>
          <option value="old">Oldest</option>
          <option value="title">Title</option>
        </select>
      </div>
      {loading ? (
        <LoadingSkeleton label="Loading quizzes…" />
      ) : error ? (
        <p role="alert">{error}</p>
      ) : !items.length ? (
        <p>No matching quizzes.</p>
      ) : (
        <div className="grid gap-3">
          {items.map((q) => (
            <Link
              key={q.id}
              to={`/quizzes/${q.id}`}
              className="block rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary"
            >
              <h2 className="font-semibold">{q.title}</h2>
              <p className="text-sm text-muted-foreground">
                {q.subject || "Uncategorised"} · {q.questions.length} Questions
              </p>
              <p className="mt-2 kn-meta">
                {new Date(q.created_at).toLocaleDateString()}
              </p>
            </Link>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-muted-foreground">
          Page {page + 1}
          {items.length
            ? ` · Showing ${page * 20 + 1}-${page * 20 + items.length}`
            : ""}
        </div>
        <div className="flex items-center justify-center gap-2 w-full sm:w-auto sm:self-auto">
          <button
            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-border px-2 sm:px-3 whitespace-nowrap text-sm font-medium transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!page || loading}
            onClick={() => setPage((p) => p - 1)}
          >
            <ChevronLeft size={16} />
            Previous
          </button>
          <span className="inline-flex min-h-9 items-center rounded-md border border-border px-3 text-sm font-medium">
            {page + 1}
          </span>
          <button
            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-border px-2 sm:px-3 whitespace-nowrap text-sm font-medium transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!more || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
export function QuizViewer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const [quiz, setQuiz] = useState<Quiz | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setQuiz(null);
    setError("");
    client()
      .from("quizzes")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data, error }) => {
        if (active) {
          setQuiz(data);
          setError(error ? "Quiz not found or unavailable." : "");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [id, session?.user.id]);
  return (
    <div className="w-full min-w-0 max-w-none space-y-3">
      <Link to="/quizzes" className="text-primary">
        Back to My Quizzes
      </Link>
      {loading ? (
        <LoadingSkeleton label="Loading quizzes…" />
      ) : error || !quiz ? (
        <p role="alert">{error || "Quiz not found."}</p>
      ) : (
        <>
          <header>
            <h1 className="text-3xl font-bold">{quiz.title}</h1>
            <p className="text-muted-foreground">
              {quiz.subject || "Uncategorised"} · {quiz.questions.length}{" "}
              Questions
            </p>
            <p className="text-sm text-muted-foreground">
              Source: {quiz.filename}. AI answers may contain errors. Verify
              before studying.
            </p>
          </header>
          <QuizActions
            quiz={quiz}
            token={session?.access_token || ""}
            onChange={setQuiz}
            onDelete={() => navigate("/quizzes")}
            onCopy={(id) => navigate(`/quizzes/${id}`)}
          />
          <AttemptSetup quizId={quiz.id} />
          <details className="rounded-lg border border-border bg-card p-4">
            <summary className="cursor-pointer font-medium">
              Review Questions and Answers
            </summary>
            <div className="mt-3 space-y-3">
              {quiz.questions.map((q, i) => (
                <section
                  key={i}
                  className="space-y-3 rounded-lg border border-border bg-card p-4"
                >
                  <p className="kn-meta">{typeLabel(q.kind)}</p>
                  <h2 className="font-semibold">
                    {i + 1}. {q.question}
                  </h2>
                  {q.options.map((o, j) => (
                    <p
                      key={j}
                      className="rounded-md border border-border p-2 text-sm"
                    >
                      {o}
                    </p>
                  ))}
                  <details className="border-l-2 border-primary pl-3 py-2">
                    <summary className="cursor-pointer font-medium">
                      Show Answer and Source
                    </summary>
                    <p className="mt-2 font-medium">{q.answers.join(" / ")}</p>
                    <p className="mt-2 text-sm">{q.explanation}</p>
                    <p className="mt-2 kn-meta">
                      {q.source}: {q.evidence}
                    </p>
                  </details>
                </section>
              ))}
            </div>
          </details>
        </>
      )}
    </div>
  );
}

function QuizActions({
  quiz,
  token,
  onChange,
  onDelete,
  onCopy,
}: {
  quiz: Quiz;
  token: string;
  onChange: (q: Quiz) => void;
  onDelete: () => void;
  onCopy: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [editing, setEditing] = useState(false),
    [draft, setDraft] = useState<Quiz>(quiz);
  const [answerKey, setAnswerKey] = useState(false);
  const ask = useConfirm();
  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const data = await manage(token, quiz.id, body);
      if (body.action === "delete") {
        toast("Quiz deleted.");
        onDelete();
      } else if (body.action === "duplicate") {
        toast("Quiz duplicated.");
        onCopy(data.id);
      } else {
        onChange(data);
        setEditing(false);
        toast("Quiz updated.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  }
  function editQuestion(i: number, patch: Partial<Question>) {
    setDraft((d) => ({
      ...d,
      questions: d.questions.map((q, j) =>
        i === j
          ? { ...q, ...patch, source: "Edited by Student", evidence: "" }
          : q,
      ),
    }));
  }
  const button =
    "rounded-md border border-border px-3 py-2 disabled:opacity-50";
  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap gap-2 print:hidden">
        <button
          className={button}
          disabled={busy}
          onClick={async () => {
            if (
              editing &&
              !(await ask({
                title: "Discard Changes?",
                description: "Unsaved quiz edits will be lost.",
                action: "Discard Changes",
              }))
            )
              return;
            setDraft(structuredClone(quiz));
            setEditing(!editing);
          }}
        >
          {editing ? "Cancel Editing" : "Edit Quiz"}
        </button>
        <button
          className={button}
          disabled={busy}
          onClick={async () => {
            if (
              await ask({
                title: "Duplicate Quiz?",
                description: "Create a separate copy of this quiz.",
                action: "Duplicate Quiz",
              })
            )
              void act({ action: "duplicate" });
          }}
        >
          Duplicate
        </button>
        <button
          className={button}
          disabled={busy}
          onClick={async () => {
            if (
              await ask({
                title: "Delete Quiz?",
                description:
                  "This quiz will be deleted. Past attempts will be retained.",
                action: "Delete Quiz",
                destructive: true,
              })
            )
              void act({ action: "delete" });
          }}
        >
          Delete
        </button>
        <button className={button} onClick={() => window.print()}>
          Print / Save PDF
        </button>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={answerKey}
            onChange={(e) => setAnswerKey(e.target.checked)}
          />
          Include Answer Key
        </label>
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {editing && (
        <div className="space-y-3 print:hidden">
          <label>
            Title
            <input
              className="field w-full"
              maxLength={120}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            Subject
            <input
              className="field w-full"
              maxLength={80}
              value={draft.subject}
              onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            />
          </label>
          {draft.questions.map((q, i) => (
            <div
              key={i}
              className="space-y-2 rounded-lg border border-border bg-card p-4"
            >
              <p>
                {i + 1}. {typeLabel(q.kind)}
              </p>
              <label>
                Question
                <textarea
                  className="field w-full"
                  value={q.question}
                  onChange={(e) =>
                    editQuestion(i, { question: e.target.value })
                  }
                />
              </label>
              {q.options.map((o, j) => (
                <label key={j}>
                  Option {j + 1}
                  <input
                    className="field w-full"
                    value={o}
                    onChange={(e) => {
                      const value = e.target.value;
                      editQuestion(i, {
                        options: q.options.map((x, k) => (j === k ? value : x)),
                        answers: q.answers.map((a) => (a === o ? value : a)),
                      });
                    }}
                  />
                </label>
              ))}
              <label>
                Accepted Answers (separate with |)
                <input
                  className="field w-full"
                  value={q.answers.join("|")}
                  onChange={(e) =>
                    editQuestion(i, { answers: e.target.value.split("|") })
                  }
                />
              </label>
              <label>
                Explanation
                <textarea
                  className="field w-full"
                  value={q.explanation}
                  onChange={(e) =>
                    editQuestion(i, { explanation: e.target.value })
                  }
                />
              </label>
              <button
                className={button}
                disabled={i === 0}
                onClick={() =>
                  setDraft((d) => {
                    const a = [...d.questions];
                    [a[i - 1], a[i]] = [a[i], a[i - 1]];
                    return { ...d, questions: a };
                  })
                }
              >
                Move Up
              </button>{" "}
              <button
                className={button}
                disabled={draft.questions.length === 1}
                onClick={async () => {
                  if (
                    await ask({
                      title: "Remove Question?",
                      description:
                        "This question will be removed from your draft.",
                      action: "Remove Question",
                      destructive: true,
                    })
                  )
                    setDraft((d) => ({
                      ...d,
                      questions: d.questions.filter((_, j) => j !== i),
                    }));
                }}
              >
                Remove
              </button>
            </div>
          ))}
          <button
            className={button}
            disabled={draft.questions.length >= 30}
            onClick={() =>
              setDraft((d) => ({
                ...d,
                questions: [
                  ...d.questions,
                  {
                    kind: "identification",
                    question: "",
                    options: [],
                    answers: [""],
                    explanation: "",
                    source: "Edited by Student",
                    evidence: "",
                  },
                ],
              }))
            }
          >
            Add Text Question
          </button>{" "}
          <button
            className={button}
            disabled={busy}
            onClick={async () => {
              if (
                await ask({
                  title: "Save Quiz Changes?",
                  description:
                    "Update the saved quiz. Past attempts are retained.",
                  action: "Save Changes",
                })
              )
                void act({
                  action: "edit",
                  title: draft.title,
                  subject: draft.subject,
                  questions: draft.questions,
                });
            }}
          >
            Save Changes
          </button>
        </div>
      )}
      <div className="knovara-print">
        <h1>{quiz.title}</h1>
        <p>{quiz.subject}</p>
        {quiz.questions.map((q, i) => (
          <section key={i}>
            <p>
              {i + 1}. {q.question}
            </p>
            {q.options.map((o, j) => (
              <p key={j}>
                {String.fromCharCode(65 + j)}. {o}
              </p>
            ))}
            {!q.options.length && <p>Answer: __________________</p>}
            {answerKey && <p>Correct: {q.answers.join(" / ")}</p>}
          </section>
        ))}
      </div>
    </section>
  );
}
