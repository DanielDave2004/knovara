import { readPreferences } from "@/lib/preferences";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useEffect, useState, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/auth";
import { client } from "@/lib/supabase";
import type { Question } from "./quizzes";
import { Button } from "@/components/ui/button";
import { Flag, Clock, CheckCircle2 } from "lucide-react";
type Attempt = {
  id: string;
  quiz_id: string | null;
  title: string;
  mode: "practice" | "exam";
  started_at: string;
  deadline: string | null;
  completed_at: string | null;
  questions: Question[];
  answers: Record<string, string[]>;
  flags: number[];
  revision: number;
  score: number | null;
  total: number;
  correct_count: number | null;
  incorrect_count: number | null;
  unanswered_count: number | null;
};
const base = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(
  /\/$/,
  "",
);
async function request(
  token: string,
  path: string,
  body?: unknown,
): Promise<Attempt> {
  const r = await fetch(base + "/api/attempts" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const data = await r.json();
  if (!r.ok)
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Unable to access attempt.",
    );
  return data;
}
const panel = "rounded-lg border border-border bg-card p-4";
const normalize = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ");
function correct(q: Question, values: string[]) {
  const a = values.map(normalize),
    b = q.answers.map(normalize);
  return q.kind === "identification" || q.kind === "fill_blank"
    ? a.some((x) => b.includes(x))
    : a.length === b.length && a.every((x) => b.includes(x));
}
export function AttemptSetup({ quizId }: { quizId: string }) {
  const ask = useConfirm();
  const { session } = useAuth();
  const navigate = useNavigate();
  const prefs = readPreferences(session?.user.id);
  const [mode, setMode] = useState(prefs.mode),
    [minutes, setMinutes] = useState(prefs.minutes),
    [shuffle, setShuffle] = useState(prefs.shuffle),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function start() {
    if (!session || busy) return;
    if (
      !(await ask({
        title: "Start study session?",
        description: minutes
          ? `Your selected ${minutes}-minute timer starts when a new session begins. An unfinished attempt resumes with its original settings.`
          : "Start or resume this study session.",
        action: "Start session",
      }))
    )
      return;
    setBusy(true);
    setError("");
    try {
      const a = await request(session.access_token, "/start", {
        quiz_id: quizId,
        mode,
        minutes,
        shuffle,
      });
      navigate(`/attempts/${a.id}`);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={`${panel} space-y-3`}>
      <h2 className="text-xl font-semibold">Start a Study Session</h2>
      <p className="text-sm text-muted-foreground">
        An unfinished attempt resumes with its original settings.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          Mode
          <select
            className="block w-full rounded-md border border-border bg-background p-2"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="practice">Practice — check answers as you go</option>
            <option value="exam">Exam — answers after submission</option>
          </select>
        </label>
        <label className="text-sm">
          Time Limit
          <select
            className="block w-full rounded-md border border-border bg-background p-2"
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
          >
            {[0, 5, 10, 15, 20, 30, 60].map((n) => (
              <option value={n} key={n}>
                {n ? `${n} minutes` : "No timer"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex gap-2 items-center text-sm">
        <input
          type="checkbox"
          checked={shuffle}
          onChange={(e) => setShuffle(e.target.checked)}
        />
        Shuffle questions and choices
      </label>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button disabled={busy} onClick={start}>
        {busy ? "Starting…" : "Start / resume quiz"}
      </Button>
    </section>
  );
}
export function TakeQuiz() {
  const ask = useConfirm();
  const { id } = useParams();
  const { session } = useAuth();
  const navigate = useNavigate();
  const [a, setA] = useState<Attempt | null>(null),
    [index, setIndex] = useState(0),
    [draft, setDraft] = useState<Record<string, string[]>>({}),
    [flags, setFlags] = useState<number[]>([]),
    [revealed, setRevealed] = useState<number[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [seconds, setSeconds] = useState<number | null>(null);
  const lock = useRef(false);
  const timeoutAttempted = useRef(false);
  const token = session?.access_token;
  function apply(row: Attempt) {
    setA(row);
    setDraft(row.answers);
    setFlags(row.flags);
    if (row.completed_at) navigate(`/results/${row.id}`, { replace: true });
  }
  useEffect(() => {
    if (!token || !id) return;
    let active = true;
    request(token, `/${id}`)
      .then((row) => {
        if (active) apply(row);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, token]);
  async function save(submit = false, next?: number) {
    if (!a || !token || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const row = await request(token, `/${a.id}/progress`, {
        answers: draft,
        flags,
        revision: a.revision,
        submit,
      });
      apply(row);
      if (next !== undefined && !row.completed_at) setIndex(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!a?.deadline) {
      setSeconds(null);
      return;
    }
    const tick = () =>
      setSeconds(
        Math.max(0, Math.ceil((Date.parse(a.deadline!) - Date.now()) / 1000)),
      );
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [a?.deadline]);
  useEffect(() => {
    if (
      seconds === 0 &&
      a &&
      !a.completed_at &&
      !busy &&
      !timeoutAttempted.current
    ) {
      timeoutAttempted.current = true;
      void save(true);
    }
  }, [seconds, a, busy]);
  if (!a)
    return (
      <div className="space-y-3">
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <LoadingSkeleton label="Loading attempt…" variant="detail" />
        )}
        <Link to="/history">Back to History</Link>
      </div>
    );
  const q = a.questions[index],
    values = draft[String(index)] || [],
    answered = Object.values(draft).filter((v) =>
      v.some((s) => s.trim()),
    ).length,
    locked = busy || seconds === 0,
    show = a.mode === "practice" && revealed.includes(index);
  function choose(v: string) {
    setRevealed((old) => old.filter((i) => i !== index));
    setDraft((old) => ({
      ...old,
      [index]:
        q.kind === "multiple_select"
          ? values.includes(v)
            ? values.filter((x) => x !== v)
            : [...values, v]
          : [v],
    }));
  }
  return (
    <div className="w-full min-w-0 max-w-none space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="kn-meta capitalize">
            {a.mode === "practice" ? "Practice" : "Exam"} Mode
          </p>
          <h1 className="text-2xl font-bold">{a.title}</h1>
          <p className="text-sm text-muted-foreground">
            {answered} / {a.total} answered
          </p>
        </div>
        {seconds !== null && (
          <div className="flex gap-2 items-center rounded-lg border border-border p-3 font-mono">
            <Clock size={18} />
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </div>
        )}
      </header>
      <div className="h-2 rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${(100 * answered) / a.total}%` }}
        />
      </div>
      <section className={`${panel} space-y-3`}>
        <div className="flex flex-wrap gap-2" aria-label="Question navigation">
          {a.questions.map((_, i) => (
            <button
              disabled={locked}
              key={i}
              onClick={() => void save(false, i)}
              aria-current={index === i ? "step" : undefined}
              className={`relative size-10 rounded-md border text-sm ${index === i ? "bg-primary text-primary-foreground border-primary" : draft[String(i)]?.some((v) => v.trim()) ? "bg-accent border-primary text-primary" : "border-border"}`}
            >
              {i + 1}
              {flags.includes(i) && (
                <Flag size={10} className="absolute top-0 right-0" />
              )}
            </button>
          ))}
        </div>
        <div className="flex justify-between items-center">
          <p className="kn-meta uppercase">
            Question {index + 1} · {q.kind.replaceAll("_", " ")}
          </p>
          <Button
            variant="ghost"
            disabled={locked}
            onClick={() =>
              setFlags((old) =>
                old.includes(index)
                  ? old.filter((x) => x !== index)
                  : [...old, index],
              )
            }
          >
            <Flag size={16} />
            {flags.includes(index) ? "Flagged" : "Flag"}
          </Button>
        </div>
        <h2 className="text-xl font-semibold whitespace-pre-wrap">
          {q.question}
        </h2>
        {q.kind === "multiple_select" && (
          <p className="text-sm text-muted-foreground">
            Select all correct choices.
          </p>
        )}
        {q.options.length ? (
          q.options.map((o, i) => (
            <label
              key={i}
              className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer ${values.includes(o) ? "border-primary bg-accent" : "border-border"}`}
            >
              <input
                disabled={locked}
                type={q.kind === "multiple_select" ? "checkbox" : "radio"}
                name={`q-${index}`}
                checked={values.includes(o)}
                onChange={() => choose(o)}
              />
              <span>{o}</span>
            </label>
          ))
        ) : (
          <textarea
            disabled={locked}
            maxLength={1000}
            className="w-full rounded-lg border border-border bg-background p-3"
            placeholder="Enter your answer"
            value={values[0] || ""}
            onChange={(e) => choose(e.target.value)}
          />
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={locked}
            onClick={async () => {
              if (
                !(await ask({
                  title: "Clear Answer?",
                  description:
                    "Your current answer to this question will be removed.",
                  action: "Clear Answer",
                }))
              )
                return;
              setDraft((old) => ({ ...old, [index]: [] }));
              setRevealed((old) => old.filter((i) => i !== index));
            }}
          >
            Clear Answer
          </Button>
          {a.mode === "practice" && (
            <Button
              variant="outline"
              disabled={locked || !values.some((x) => x.trim())}
              onClick={() => setRevealed((old) => [...old, index])}
            >
              Check Answer
            </Button>
          )}
        </div>
        {show && (
          <div className="border-l-2 border-primary pl-3 py-2 space-y-2">
            <p className="font-semibold">
              {correct(q, values) ? "Correct" : "Incorrect"}
            </p>
            <p>
              Answer:{" "}
              {q.answers.join(q.kind === "multiple_select" ? ", " : " / ")}
            </p>
            <p>{q.explanation}</p>
            <p className="text-xs text-muted-foreground">
              {q.source}: {q.evidence}
            </p>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          <Button
            variant="outline"
            disabled={locked || index === 0}
            onClick={() => void save(false, index - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={locked}
            onClick={() => void save()}
          >
            Save Progress
          </Button>
          {index < a.total - 1 ? (
            <Button
              disabled={locked}
              onClick={() => void save(false, index + 1)}
            >
              Next Question
            </Button>
          ) : (
            <Button
              disabled={locked}
              onClick={async () => {
                if (
                  await ask({
                    title: "Submit Quiz?",
                    description: `${a.total - answered} unanswered. Your submission will be final.`,
                    action: "Submit Quiz",
                  })
                )
                  void save(true);
              }}
            >
              Submit Quiz
            </Button>
          )}
        </div>
      </section>
      {error && (
        <p role="alert" className="text-destructive">
          {error}{" "}
          <Button
            variant="outline"
            onClick={async () => {
              if (
                await ask({
                  title: "Reload Saved Attempt?",
                  description: "Unsaved changes will be lost.",
                  action: "Reload attempt",
                })
              )
                window.location.reload();
            }}
          >
            Reload Saved Attempt
          </Button>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={busy}
          onClick={async () => {
            if (
              await ask({
                title: "Submit Quiz?",
                description: `${a.total - answered} unanswered. Your submission will be final.`,
                action: "Submit Quiz",
              })
            )
              void save(true);
          }}
        >
          {seconds === 0 ? "Finalize Expired quiz" : "Finish Quiz"}
        </Button>
        <Link
          className="self-center text-sm text-primary"
          to="/history"
          onClick={async (e) => {
            e.preventDefault();
            if (
              await ask({
                title: "Leave Session?",
                description: "Changes since the last save will be lost.",
                action: "Leave Session",
              })
            )
              navigate("/history");
          }}
        >
          Leave Session
        </Link>
      </div>
      <p className="text-xs text-muted-foreground">
        Progress is saved when navigating between questions or selecting Save
        Progress. Timed sessions continue while away. At expiration, only
        previously saved answers count.
      </p>
    </div>
  );
}
export function Results() {
  const { id } = useParams();
  const { session } = useAuth();
  const [a, setA] = useState<Attempt | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!id || !session) return;
    let active = true;
    request(session.access_token, `/${id}`)
      .then((row) => {
        if (active) setA(row);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, session?.access_token]);
  if (!a)
    return error ? (
      <p role="alert">{error}</p>
    ) : (
      <LoadingSkeleton label="Loading results…" variant="detail" />
    );
  if (!a.completed_at)
    return (
      <Link className="text-primary" to={`/attempts/${a.id}`}>
        Resume Unfinished Quiz
      </Link>
    );
  return (
    <div className="w-full min-w-0 max-w-none space-y-3">
      <section className={`${panel} text-center space-y-3`}>
        <CheckCircle2 className="mx-auto text-primary" size={40} />
        <h1 className="text-2xl font-bold">Quiz Completed</h1>
        <p>{a.title}</p>
        <p className="kn-stat-value text-5xl">{a.score}%</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-border rounded-md border border-border">
          {[
            ["Correct", a.correct_count],
            ["Incorrect", a.incorrect_count],
            ["Unanswered", a.unanswered_count],
          ].map(([label, n]) => (
            <div className="min-w-0 px-3 py-2" key={label}>
              <p className="text-xl font-bold">{n}</p>
              <p className="text-xs">{label}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Time:{" "}
          {Math.max(
            0,
            Math.round(
              (Math.min(
                Date.parse(a.completed_at),
                a.deadline ? Date.parse(a.deadline) : Infinity,
              ) -
                Date.parse(a.started_at)) /
                1000,
            ),
          )}{" "}
          seconds · {a.mode === "practice" ? "Practice" : "Exam"} Mode
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {a.quiz_id && (
            <Button asChild>
              <Link to={`/quizzes/${a.quiz_id}`}>Retake Quiz</Link>
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link to="/history">Attempt History</Link>
          </Button>
        </div>
      </section>
      <h2 className="text-xl font-semibold">Review Answers</h2>
      {a.questions.map((q, i) => {
        const values = a.answers[String(i)] || [];
        return (
          <section className={`${panel} space-y-2`} key={i}>
            <p className="text-xs font-semibold text-primary">
              {!values.length
                ? "Unanswered"
                : correct(q, values)
                  ? "Correct"
                  : "Incorrect"}
            </p>
            <h3 className="font-semibold">
              {i + 1}. {q.question}
            </h3>
            <p>Your Answer: {values.join(", ") || "No answer"}</p>
            <p>
              Correct Answer:{" "}
              {q.answers.join(q.kind === "multiple_select" ? ", " : " / ")}
            </p>
            <p className="text-sm">{q.explanation}</p>
            <p className="text-xs text-muted-foreground">
              {q.source}: {q.evidence}
            </p>
          </section>
        );
      })}
    </div>
  );
}
type HistoryRow = Pick<
  Attempt,
  | "id"
  | "title"
  | "mode"
  | "started_at"
  | "completed_at"
  | "deadline"
  | "score"
  | "total"
>;
export function History() {
  const { session } = useAuth();
  const [rows, setRows] = useState<HistoryRow[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    client()
      .from("quiz_attempts")
      .select("id,title,mode,started_at,completed_at,deadline,score,total")
      .order("started_at", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (active) {
          setRows(data || []);
          setError(error?.message || "");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [session?.user.id]);
  return (
    <div className="w-full min-w-0 max-w-none space-y-3">
      <h1 className="text-3xl font-bold">Attempt History</h1>
      <p className="text-muted-foreground">
        Resume unfinished sessions or review completed attempts.
      </p>
      {loading ? (
        <LoadingSkeleton label="Loading history…" />
      ) : error ? (
        <p role="alert">{error}</p>
      ) : !rows.length ? (
        <p>
          No attempts yet.{" "}
          <Link to="/quizzes" className="text-primary">
            Choose a Quiz
          </Link>
          .
        </p>
      ) : (
        rows.map((row) => (
          <Link
            key={row.id}
            className={`${panel} flex lg:flex-wrap items-center justify-between gap-3 hover:bg-muted`}
            to={row.completed_at ? `/results/${row.id}` : `/attempts/${row.id}`}
          >
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{row.title}</h2>
              <p className="text-sm text-muted-foreground">
                {row.mode === "practice" ? "Practice" : "Exam"} ·{" "}
                {new Date(row.started_at).toLocaleString()}
              </p>
            </div>
            <span className="shrink-0 whitespace-nowrap font-medium text-primary">
              {row.completed_at
                ? `${row.score}%`
                : row.deadline && Date.parse(row.deadline) < Date.now()
                  ? "Finalize Expired"
                  : "Resume"}
            </span>
          </Link>
        ))
      )}
    </div>
  );
}
