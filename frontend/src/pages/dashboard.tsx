import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useDashboard } from "@/hooks/useDashboard";
import { useAuth } from "@/contexts/auth";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Target,
  FilePlus2,
  Clock,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
const stats = [
  { label: "My Quizzes", value: "0", icon: BookOpen },
  { label: "Completed Attempts", value: "0", icon: ClipboardList },
  { label: "Average Score", value: "—", icon: Target },
  { label: "Study Streak", value: "—", icon: Clock },
];
export function Dashboard() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const { quizzes, attempts } = useDashboard(userId);
  const recent = quizzes.data?.recent ?? [],
    count = quizzes.data?.count ?? null,
    attemptCount = attempts.data?.count ?? null,
    average = attempts.data?.average ?? "—";
  return (
    <div className="w-full min-w-0 max-w-none space-y-4">
      <div className="flex flex-wrap justify-between gap-3 items-center">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Welcome, {session?.user.user_metadata?.full_name || "Student"}.
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Your quizzes and recent practice, at a glance.
          </p>
        </div>
        <Button asChild>
          <Link to="/create">
            <FilePlus2 size={18} /> Create Quiz
          </Link>
        </Button>
      </div>
      <section className="rounded-lg border border-border bg-card p-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div>
          <p className="kn-meta uppercase">Your next study session</p>
          <h2 className="text-2xl font-bold mt-3">
            Study from your own materials.
          </h2>
          <p className="text-sm text-muted-foreground mt-2">
            Upload a document and choose the questions you want to practise.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/create">
            Create a Quiz <ArrowRight size={17} />
          </Link>
        </Button>
      </section>
      {(quizzes.isError || attempts.isError) && (
        <div role="alert" className="text-sm text-destructive">
          Unable to refresh some dashboard data.{" "}
          <Button
            variant="outline"
            onClick={() => {
              void quizzes.refetch();
              void attempts.refetch();
            }}
          >
            Retry
          </Button>
        </div>
      )}
      <section
        aria-label="Initial statistics"
        className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4"
      >
        {stats.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="min-w-0 rounded-lg border border-border bg-card p-3 lg:p-4"
          >
            <Icon size={18} className="text-muted-foreground" />
            <div className="kn-stat-value mt-1 lg:mt-3">
              {(
                label === "My Quizzes"
                  ? quizzes.isPending
                  : label === "Study Streak"
                    ? false
                    : attempts.isPending
              ) ? (
                <LoadingSkeleton variant="stat" label={`Loading ${label}`} />
              ) : (
                <>
                  {label === "My Quizzes"
                    ? (count ?? "—")
                    : label === "Completed Attempts"
                      ? (attemptCount ?? "—")
                      : label === "Average Score"
                        ? average
                        : value}
                </>
              )}
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              {label}
            </p>
          </div>
        ))}
      </section>
      <section className="rounded-lg border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3 mb-2">
          <div>
            <h2 className="text-xl font-semibold">Recent Quizzes</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Your generated quizzes will appear here.
            </p>
          </div>
          <Button asChild variant="ghost">
            <Link to="/quizzes" className="shrink-0 whitespace-nowrap">
              View All <ArrowRight size={15} />
            </Link>
          </Button>
        </div>
        <div className="border-t border-border text-sm text-muted-foreground py-2">
          {recent.length ? (
            recent.map((q) => (
              <Link
                key={q.id}
                to={`/quizzes/${q.id}`}
                className="kn-row block px-2"
              >
                <span className="font-medium text-foreground">{q.title}</span> ·{" "}
                {q.questions.length} questions
              </Link>
            ))
          ) : quizzes.isPending ? (
            <LoadingSkeleton label="Loading recent quizzes…" />
          ) : quizzes.isError ? (
            "Quiz data unavailable."
          ) : (
            "No quizzes yet."
          )}
        </div>
      </section>
      <p className="text-xs text-muted-foreground">
        Average Score is based on your latest 100 completed attempts. See
        Analytics for study streaks and subject performance.
      </p>
    </div>
  );
}
