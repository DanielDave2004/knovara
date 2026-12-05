import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/auth";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
const questions = [
  {
    prompt: "Which data structure follows FIFO?",
    options: ["Stack", "Queue", "Tree", "Graph"],
    correct: 1,
    explanation: "A queue processes items in first-in, first-out order.",
  },
  {
    prompt: "Which data structure follows LIFO?",
    options: ["Queue", "Graph", "Stack", "Tree"],
    correct: 2,
    explanation: "A stack removes the most recently added item first.",
  },
  {
    prompt: "Which structure represents hierarchical relationships?",
    options: ["Tree", "Queue", "Stack", "Array"],
    correct: 0,
    explanation: "A tree organizes nodes in parent-child relationships.",
  },
  {
    prompt: "Which search method repeatedly halves a sorted search range?",
    options: [
      "Linear search",
      "Breadth-first search",
      "Depth-first search",
      "Binary search",
    ],
    correct: 3,
    explanation:
      "Binary search halves the remaining sorted search range at each step.",
  },
  {
    prompt: "Which structure stores key-value pairs?",
    options: ["Stack", "Hash map", "Queue", "Linked list"],
    correct: 1,
    explanation: "A hash map associates keys with values for efficient lookup.",
  },
] as const;
export function SampleQuiz() {
  const [answers, setAnswers] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const { session } = useAuth();
  const finished = index === questions.length;
  const q = questions[Math.min(index, questions.length - 1)];
  const selected = answers[index];
  const answered = selected !== undefined;
  const score = answers.filter((a, i) => a === questions[i].correct).length;
  const progress = Math.round((answers.length / questions.length) * 100);
  const accuracy = Math.round((score / questions.length) * 100);
  const restart = () => {
    setAnswers([]);
    setIndex(0);
  };
  return (
    <Card className="min-w-0 w-full max-w-[34rem] justify-self-center p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          {finished ? "Quiz Results" : "Try a Sample Quiz"}
        </h2>
        <span className="kn-meta">Interactive Demo</span>
      </div>
      <div className="mt-2 flex items-center gap-2 rounded-md border border-border bg-accent p-2.5">
        <FileText size={24} className="shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-sm font-medium">Computer Science Notes.pdf</p>
          <p className="kn-meta">Sample material · No account required</p>
        </div>
      </div>
      {!finished && (
        <>
          <div className="mt-2 flex justify-between kn-meta">
            <span>
              {finished
                ? "Quiz completed"
                : `Question ${index + 1} of ${questions.length}`}
            </span>
            <span>{progress}% answered</span>
          </div>
          <div
            role="progressbar"
            aria-label="Quiz progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-200 motion-reduce:transition-none"
              style={{ width: `${progress}%` }}
            />
          </div>
        </>
      )}
      {finished ? (
        <div className="mt-2 space-y-2">
          <div className="flex flex-wrap items-center gap-4" aria-live="polite">
            <svg
              viewBox="0 0 112 112"
              className="size-20 shrink-0"
              role="img"
              aria-label={`${accuracy}% accuracy`}
            >
              <circle
                cx="56"
                cy="56"
                r="46"
                fill="none"
                stroke="currentColor"
                className="text-muted"
                strokeWidth="8"
              />
              <circle
                cx="56"
                cy="56"
                r="46"
                fill="none"
                stroke="currentColor"
                className="text-primary"
                strokeWidth="8"
                pathLength="100"
                strokeDasharray={`${accuracy} 100`}
                transform="rotate(-90 56 56)"
                strokeLinecap="round"
                opacity={accuracy === 0 ? 0 : 1}
              />
              <text
                x="56"
                y="54"
                textAnchor="middle"
                fill="currentColor"
                className="text-primary"
                fontSize="26"
                fontWeight="700"
              >
                {accuracy}%
              </text>
              <text
                x="56"
                y="70"
                textAnchor="middle"
                fill="currentColor"
                className="text-muted-foreground"
                fontSize="11"
              >
                Accuracy
              </text>
            </svg>
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="text-base font-semibold">
                {score === questions.length
                  ? "Excellent Work!"
                  : accuracy >= 60
                    ? "Well Done!"
                    : "Keep Practising!"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {score} of {questions.length} Answers Correct
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400">
                  <CheckCircle2 size={14} />
                  {score} Correct
                </span>
                <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                  <XCircle size={14} />
                  {questions.length - score} Incorrect
                </span>
              </div>
            </div>
          </div>
          <div className="border-t border-border pt-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium">Answer Breakdown</h3>
              <span className="text-xs text-muted-foreground">
                {questions.length} Questions
              </span>
            </div>
            <div
              tabIndex={0}
              role="region"
              aria-label="All answer explanations"
              className="max-h-[clamp(8rem,29dvh,17rem)] overflow-y-auto overscroll-contain space-y-1.5 pr-1 focus-visible:outline-2 focus-visible:outline-primary"
            >
              {questions.map((item, i) => {
                const correct = answers[i] === item.correct;
                return (
                  <article
                    key={i}
                    className="rounded-md border border-border bg-background p-2 text-xs leading-relaxed"
                  >
                    <div className="flex items-start gap-1.5 font-medium text-foreground">
                      {correct ? (
                        <CheckCircle2
                          size={14}
                          className="mt-0.5 shrink-0 text-green-600 dark:text-green-400"
                        />
                      ) : (
                        <XCircle
                          size={14}
                          className="mt-0.5 shrink-0 text-red-600 dark:text-red-400"
                        />
                      )}
                      <span>
                        {i + 1}. {item.prompt}
                      </span>
                    </div>
                    <p className="mt-1">
                      Your Answer:{" "}
                      <span
                        className={
                          correct
                            ? "text-green-700 dark:text-green-400"
                            : "text-red-700 dark:text-red-400"
                        }
                      >
                        {item.options[answers[i]]}
                      </span>
                    </p>
                    <p>
                      Correct Answer:{" "}
                      <span className="text-green-700 dark:text-green-400">
                        {item.options[item.correct]}
                      </span>
                    </p>
                    <p className="text-muted-foreground">{item.explanation}</p>
                  </article>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="flex-1" onClick={restart}>
              <RotateCcw size={15} /> Try Again
            </Button>
            <Button asChild className="flex-1">
              <Link to={session ? "/create" : "/signup"}>
                Create Your Quiz <ArrowRight size={15} />
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="mt-2 min-h-[2.5rem] text-sm font-semibold">
            {q.prompt}
          </h3>
          <div
            className="grid gap-1.5"
            role="group"
            aria-label="Answer choices"
          >
            {q.options.map((option, i) => {
              const correct = answered && i === q.correct;
              const wrong = answered && selected === i && i !== q.correct;
              return (
                <button
                  type="button"
                  key={option}
                  disabled={answered}
                  onClick={() =>
                    setAnswers((a) => (a.length === index ? [...a, i] : a))
                  }
                  className={`flex min-h-9 items-center justify-between gap-2 rounded-md border px-3 py-1.5 text-left text-sm ${correct ? "border-primary bg-primary/10 text-primary" : wrong ? "border-destructive bg-destructive/10 text-destructive" : "border-border"} ${answered ? "cursor-default" : "cursor-pointer hover:border-primary hover:bg-accent"}`}
                >
                  <span>{option}</span>
                  {correct ? (
                    <CheckCircle2 size={16} className="shrink-0" />
                  ) : wrong ? (
                    <XCircle size={16} className="shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </div>
          <div
            className="mt-2 min-h-[2.75rem] rounded-md bg-muted/50 p-2 text-xs leading-relaxed text-muted-foreground"
            aria-live="polite"
          >
            {answered ? (
              <>
                <span
                  className={
                    selected === q.correct
                      ? "font-semibold text-primary"
                      : "font-semibold text-destructive"
                  }
                >
                  {selected === q.correct ? "Correct! " : "Not quite. "}
                </span>
                {q.explanation}
              </>
            ) : (
              "Choose an answer to see instant feedback."
            )}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Button variant="ghost" onClick={restart}>
              <RotateCcw size={14} /> Restart
            </Button>
            <Button
              disabled={!answered}
              onClick={() => setIndex((i) => Math.min(i + 1, questions.length))}
            >
              {index === questions.length - 1 ? "View Score" : "Next Question"}
              <ArrowRight size={15} />
            </Button>
          </div>
        </>
      )}
      <p className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">
        Local Sample Quiz · No AI Requests or Saved Data
      </p>
    </Card>
  );
}
