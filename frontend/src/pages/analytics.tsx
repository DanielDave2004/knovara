import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useEffect, useState } from "react";
import { client } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth";
import { Link } from "react-router-dom";
type Row = {
  id: string;
  subject: string;
  title: string;
  score: number;
  started_at: string;
  completed_at: string;
  correct_count: number;
  total: number;
};
const day = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const mean = (rows: Row[]) =>
  rows.length
    ? Math.round(rows.reduce((s, r) => s + r.score, 0) / rows.length)
    : 0;
export function Analytics() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Row[]>([]),
    [count, setCount] = useState<number | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [period, setPeriod] = useState(30);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setRows([]);
    setCount(null);
    async function load() {
      try {
        const all: Row[] = [];
        for (let offset = 0; ; offset += 200) {
          const { data, error } = await client()
            .from("quiz_attempts")
            .select(
              "id,subject,title,score,started_at,completed_at,correct_count,total",
            )
            .not("completed_at", "is", null)
            .order("completed_at", { ascending: false })
            .order("id")
            .range(offset, offset + 199);
          if (error) throw new Error(error.message);
          if (!active) return;
          all.push(...(data || []));
          if (!data || data.length < 200 || all.length >= 5000) break;
        }
        const result = await client()
          .from("quizzes")
          .select("id", { count: "exact", head: true });
        if (result.error) throw new Error(result.error.message);
        if (active) {
          setRows(all);
          setCount(result.count);
        }
      } catch (e) {
        if (active)
          setError(e instanceof Error ? e.message : "Analytics unavailable.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [session?.user.id]);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - period + 1);
  cutoff.setHours(0, 0, 0, 0);
  const selected = rows.filter(
    (r) => Date.parse(r.completed_at) >= cutoff.getTime(),
  );
  const subjects = Object.entries(
    selected.reduce<Record<string, Row[]>>((a, r) => {
      (a[r.subject || "Uncategorized"] ??= []).push(r);
      return a;
    }, Object.create(null)),
  )
    .map(([name, r]) => ({ name, score: mean(r), count: r.length }))
    .sort((a, b) => a.score - b.score);
  const days = new Set(rows.map((r) => day(new Date(r.completed_at))));
  let streak = 0;
  const date = new Date();
  if (!days.has(day(date))) date.setDate(date.getDate() - 1);
  while (days.has(day(date))) {
    streak++;
    date.setDate(date.getDate() - 1);
  }
  const hours =
    selected.reduce(
      (sum, r) =>
        sum +
        Math.max(0, Date.parse(r.completed_at) - Date.parse(r.started_at)),
      0,
    ) / 3600000;
  const trend = Array.from({ length: period }, (_, i) => {
    const d = new Date(cutoff);
    d.setDate(d.getDate() + i);
    const key = day(d);
    const group = selected.filter((r) => day(new Date(r.completed_at)) === key);
    return { key, count: group.length, score: mean(group) };
  });
  function csv() {
    const cell = (v: unknown) => {
      let s = String(v ?? "");
      if (/^[\s]*[=+\-@]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    const text = [
      ["Title", "Subject", "Score", "Completed"],
      ...selected.map((r) => [r.title, r.subject, r.score, r.completed_at]),
    ]
      .map((r) => r.map(cell).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "knovara-performance.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="w-full min-w-0 max-w-none space-y-4">
      <header>
        <h1 className="text-3xl font-bold">Learning Analytics</h1>
        <p className="text-muted-foreground">
          Track your actual completed quiz attempts.
        </p>
      </header>
      {loading ? (
        <LoadingSkeleton label="Loading analytics…" variant="detail" />
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 items-center">
            <select
              aria-label="Time Range"
              className="field"
              value={period}
              onChange={(e) => setPeriod(Number(e.target.value))}
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
            </select>
            <button
              className="rounded-md border border-border p-2"
              onClick={csv}
            >
              Export CSV
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3 2xl:grid-cols-6">
            {[
              ["Total Quizzes", count ?? "—"],
              ["Completed Attempts", selected.length],
              ["Average Score", selected.length ? `${mean(selected)}%` : "—"],
              [
                "Highest Score",
                selected.length
                  ? `${Math.max(...selected.map((r) => r.score))}%`
                  : "—",
              ],
              ["Elapsed Attempt Time", `${hours.toFixed(1)} h`],
              ["Current Study Streak", `${streak} days`],
            ].map(([l, v]) => (
              <section
                key={l}
                className="min-w-0 rounded-lg border border-border bg-card p-3 lg:p-4"
              >
                <p className="kn-stat-value">{v}</p>
                <p className="text-sm text-muted-foreground">{l}</p>
              </section>
            ))}
          </div>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <section className="min-w-0 rounded-lg border border-border bg-card p-4">
              <h2 className="font-semibold">Daily Score Progression</h2>
              <p className="kn-meta">Days without attempts are blank.</p>
              <div
                className="flex items-end gap-1 h-40 mt-3 border-b border-border"
                role="img"
                aria-label="Daily average score chart"
              >
                {trend.map((t) => (
                  <div
                    key={t.key}
                    className="flex-1 min-w-0 h-full flex items-end"
                    title={`${t.key}: ${t.count ? `${t.score}% (${t.count} attempts)` : "No attempts"}`}
                  >
                    <div
                      className="w-full rounded-t-sm bg-primary"
                      style={{
                        height: t.count ? `${Math.max(2, t.score)}%` : "0%",
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between kn-meta">
                <span>{trend[0].key}</span>
                <span>{trend[trend.length - 1].key}</span>
              </div>
            </section>
            <section className="min-w-0 space-y-2 rounded-lg border border-border bg-card p-4">
              <h2 className="font-semibold">Performance by Subject</h2>
              {subjects.length ? (
                subjects.map((s) => (
                  <div key={s.name}>
                    <div className="flex justify-between gap-2 text-sm">
                      <span>
                        {s.name} ({s.count})
                      </span>
                      <strong className="shrink-0 whitespace-nowrap">
                        {s.score}%
                      </strong>
                    </div>
                    <div className="h-1.5 rounded-sm bg-muted mt-1">
                      <div
                        className="h-1.5 rounded-sm bg-primary"
                        style={{ width: `${s.score}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p>No completed attempts in this period.</p>
              )}
              {subjects.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  Suggested review: {subjects[0].name}, your lowest average in
                  this period.
                </p>
              )}
            </section>
          </div>
          <section className="rounded-lg border border-border bg-card p-4">
            <h2 className="font-semibold">Recent Results</h2>
            {selected.slice(0, 10).map((r) => (
              <Link
                key={r.id}
                className="flex justify-between gap-3 border-b border-border py-2 hover:bg-muted"
                to={`/results/${r.id}`}
              >
                <span className="min-w-0 flex-1">{r.title}</span>
                <strong className="shrink-0 whitespace-nowrap">
                  {r.score}%
                </strong>
              </Link>
            ))}
          </section>
          <p className="kn-meta">
            Analytics use up to the latest 5,000 completed attempts, local
            calendar days and elapsed time (including breaks). Streak and total
            quiz count are not restricted by the selected period.
          </p>
        </>
      )}
    </div>
  );
}
