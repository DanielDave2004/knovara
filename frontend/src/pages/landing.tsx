import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Sparkles,
  ChartNoAxesColumnIncreasing,
  CheckCircle2,
  Menu,
  X,
  Library,
  Timer,
  SlidersHorizontal,
  Upload,
  ClipboardList,
  ChevronDown,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Brand } from "@/components/brand";
import { SiteHeader } from "@/components/site-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { SampleQuiz } from "@/components/sample-quiz";

const features = [
  {
    icon: Library,
    title: "Your Document Library",
    description:
      "Keep your PDFs, Word documents and PowerPoint presentations in one private workspace.",
    detail: "Read and reuse your materials",
  },
  {
    icon: Sparkles,
    title: "Quizzes from Your Notes",
    description:
      "Generate practice questions from the learning material you provide.",
    detail: "Source-based questions",
  },
  {
    icon: SlidersHorizontal,
    title: "Choose How You Practise",
    description:
      "Set the question types and number of questions before generating a quiz.",
    detail: "Custom quiz settings",
  },
  {
    icon: BookOpen,
    title: "Read Without Switching Apps",
    description:
      "Scroll through PDFs and Word documents, or navigate PowerPoint slides in the built-in reader.",
    detail: "PDF · DOCX · PPTX",
  },
  {
    icon: Timer,
    title: "Practice and Exam Modes",
    description:
      "Review answers as you practise or challenge yourself with a timed assessment.",
    detail: "Study at your own pace",
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    title: "See Your Progress",
    description:
      "Review previous attempts, compare scores and identify subjects that need more attention.",
    detail: "History and analytics",
  },
];
const steps = [
  {
    icon: Upload,
    title: "Choose Your Material",
    description:
      "Upload a PDF, DOCX or PPTX, or select a document from My Library.",
    preview: (
      <div className="flex flex-wrap gap-2 font-mono text-xs">
        <span className="rounded-sm border border-red-500/30 bg-red-500/10 px-2 py-1 text-red-700 dark:text-red-300">
          PDF
        </span>
        <span className="rounded-sm border border-blue-500/30 bg-blue-500/10 px-2 py-1 text-blue-700 dark:text-blue-300">
          DOCX
        </span>
        <span className="rounded-sm border border-orange-500/30 bg-orange-500/10 px-2 py-1 text-orange-700 dark:text-orange-300">
          PPTX
        </span>
      </div>
    ),
  },
  {
    icon: SlidersHorizontal,
    title: "Set Up Your Quiz",
    description:
      "Choose the question formats and question count, then generate your quiz.",
    preview: (
      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
        <span className="rounded-sm border border-border bg-background px-2 py-1">
          Multiple Choice
        </span>
        <span className="rounded-sm border border-border bg-background px-2 py-1 font-mono">
          10 Questions
        </span>
      </div>
    ),
  },
  {
    icon: ClipboardList,
    title: "Practise and Review",
    description:
      "Take your quiz, check the explanations and track your results in Analytics.",
    preview: (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <CheckCircle2 size={15} className="text-primary" />
        <span>Answer Review</span>
        <span aria-hidden="true">·</span>
        <span>Progress History</span>
      </div>
    ),
  },
];

const faqs = [
  {
    question: "What is Knovara?",
    answer:
      "Knovara is an AI-powered study workspace that turns learning materials into interactive quizzes. It is an independent full-stack portfolio project built for demonstration and educational purposes, not a commercial service.",
  },
  {
    question: "Is Knovara free to use?",
    answer:
      "Yes. The demo is free to use within its available infrastructure and AI generation limits. Quiz generation may be temporarily unavailable when shared or daily limits are reached.",
  },
  {
    question: "Do I need an account?",
    answer:
      "You can try the interactive sample quiz on this homepage without an account. Sign in or create an account to generate your own quizzes, save documents and track your study progress.",
  },
  {
    question: "What document formats are supported?",
    answer:
      "Knovara supports PDF, DOCX and PPTX files up to 10 MB per upload. Documents need sufficient readable text to generate meaningful questions.",
  },
  {
    question: "How are quizzes generated?",
    answer:
      "Choose a document, configure the number of questions, language and question types, then select Generate Quiz. Knovara automatically extracts readable content and uses Google Gemini to generate source-based questions.",
  },
  {
    question: "What is the difference between Practice and Exam Mode?",
    answer:
      "Practice Mode is designed for learning with answer feedback, while Exam Mode lets you complete an assessment before reviewing your results.",
  },
  {
    question: "Why might quiz generation fail?",
    answer:
      "A document may contain too little readable text, the AI service may reach a usage limit, or its response may fail validation. Try a clearer document or fewer questions, or retry after the applicable usage limit resets.",
  },
  {
    question: "Are AI-generated answers always accurate?",
    answer:
      "No. AI-generated questions, answers and explanations may contain errors. Always verify important information against your original learning materials.",
  },
  {
    question: "Is it safe to upload confidential documents?",
    answer:
      "Please use sample or non-sensitive materials. Selected document excerpts are sent to Google Gemini during quiz generation, and free-tier content may be used to improve Google products. Do not upload confidential or personal information.",
  },
];

function FAQ() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="scroll-mt-16 border-t border-border bg-card"
    >
      <div className="mx-auto grid max-w-[80rem] gap-5 px-4 py-8 md:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)] lg:gap-10">
        <div className="min-w-0">
          <p className="kn-meta mb-1 font-medium uppercase text-primary">FAQ</p>
          <h2 id="faq-title" className="text-2xl font-bold tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Learn more about Knovara, its features and the limitations of this
            portfolio demo.
          </p>
        </div>
        <div className="min-w-0 divide-y divide-border rounded-lg border border-border bg-background">
          {faqs.map(({ question, answer }) => (
            <details name="knovara-faq" key={question} className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-4 py-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 break-words">{question}</span>
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180 group-open:text-primary motion-reduce:transition-none"
                />
              </summary>
              <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">
                {answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Landing() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const resize = () => {
      if (media.matches) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    media.addEventListener("change", resize);
    window.addEventListener("keydown", key);
    return () => {
      media.removeEventListener("change", resize);
      window.removeEventListener("keydown", key);
    };
  }, []);

  const closeMenu = () => setOpen(false);

  return (
    <div className="kn-landing">
      <SiteHeader
        contained
        navigation={
          <nav
            className="flex gap-4 text-sm text-muted-foreground"
            aria-label="Main navigation"
          >
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#faq">FAQ</a>
          </nav>
        }
        actions={
          <>
            <ThemeToggle />
            <Button asChild variant="ghost" className="hidden lg:inline-flex">
              <Link to="/login">Log In</Link>
            </Button>
            <Button asChild className="hidden lg:inline-flex">
              <Link to="/signup">Get Started</Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Toggle navigation"
              aria-expanded={open}
              aria-controls="landing-mobile-nav"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X /> : <Menu />}
            </Button>
          </>
        }
      >
        <div
          id="landing-mobile-nav"
          inert={!open}
          aria-hidden={!open}
          className={`absolute inset-x-0 top-full z-40 grid bg-background transition-[grid-template-rows] duration-200 ease-in-out motion-reduce:transition-none lg:hidden ${open ? "grid-rows-[1fr] border-b border-border" : "grid-rows-[0fr] pointer-events-none"}`}
        >
          <div className="min-h-0 overflow-hidden">
            <nav
              className="mx-auto grid max-h-[calc(100dvh-3.5rem)] max-w-[80rem] gap-1 overflow-y-auto border-t border-border px-4 py-3 text-sm"
              aria-label="Mobile navigation"
            >
              <Link
                className="flex min-h-11 items-center rounded-md px-3 hover:bg-muted"
                to="/"
                onClick={() => {
                  closeMenu();
                  window.scrollTo({ top: 0, behavior: "auto" });
                }}
              >
                Home
              </Link>
              <a
                className="flex min-h-11 items-center rounded-md px-3 hover:bg-muted"
                href="#features"
                onClick={(e) => {
                  e.preventDefault();
                  closeMenu();
                  window.setTimeout(
                    () => document.getElementById("features")?.scrollIntoView(),
                    220,
                  );
                }}
              >
                Features
              </a>
              <a
                className="flex min-h-11 items-center rounded-md px-3 hover:bg-muted"
                href="#how-it-works"
                onClick={(e) => {
                  e.preventDefault();
                  closeMenu();
                  window.setTimeout(
                    () =>
                      document.getElementById("how-it-works")?.scrollIntoView(),
                    220,
                  );
                }}
              >
                How It Works
              </a>
              <a
                className="flex min-h-11 items-center rounded-md px-3 hover:bg-muted"
                href="#faq"
                onClick={closeMenu}
              >
                FAQ
              </a>
              <div className="my-2 border-t border-border" />
              <div className="grid grid-cols-2 gap-2">
                <Button asChild variant="outline" className="min-h-11 w-full">
                  <Link to="/login" onClick={closeMenu}>
                    Log In
                  </Link>
                </Button>
                <Button asChild className="min-h-11 w-full">
                  <Link to="/signup" onClick={closeMenu}>
                    Sign Up
                  </Link>
                </Button>
              </div>
            </nav>
          </div>
        </div>
      </SiteHeader>

      <main>
        <section
          id="home"
          className="max-w-[80rem] mx-auto px-4 py-5 md:py-6 xl:py-8 grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] gap-4 lg:gap-6 items-center"
        >
          <div>
            <span className="inline-flex items-center gap-2 kn-meta border-b border-border pb-2">
              <BookOpen size={15} /> Built for Students
            </span>
            <h1 className="mt-3 text-[clamp(1.875rem,8vw,2.5rem)] sm:text-[clamp(2.75rem,4.5vw,4rem)] font-bold tracking-tight leading-[1.08]">
              Study your notes. <br />
              Test what you know.
            </h1>
            <p className="mt-3 text-base xl:text-lg leading-relaxed text-muted-foreground">
              Create practice quizzes from your lecture slides, notes and
              readings. Review the answers and track your results.
            </p>
            <div className="flex flex-wrap gap-3 mt-4">
              <Button asChild>
                <Link to="/signup">
                  Get Started <ArrowRight size={17} />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/login">Log In</Link>
              </Button>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              PDF, Word and PowerPoint files supported.
            </p>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground">
              A functional portfolio demo for educational and demonstration
              purposes. AI generation and service availability are subject to
              free-tier limits.
            </p>
          </div>
          <SampleQuiz />{" "}
        </section>
        <section
          id="features"
          aria-labelledby="features-title"
          className="scroll-mt-16 border-y border-border bg-card"
        >
          <div className="mx-auto max-w-[80rem] px-4 py-8 md:py-10">
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="kn-meta mb-1 font-medium uppercase text-primary">
                  Features
                </p>
                <h2
                  id="features-title"
                  className="text-2xl font-bold tracking-tight"
                >
                  Everything you need to study
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your learning materials, quizzes and progress in one place.
                </p>
              </div>
              <Button
                asChild
                variant="outline"
                className="self-start sm:self-auto"
              >
                <Link to="/dashboard">
                  Explore workspace <ArrowRight size={15} />
                </Link>
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, description, detail }) => (
                <article
                  key={title}
                  className="flex min-w-0 flex-col rounded-lg border border-border bg-background p-4 transition-colors duration-150 hover:border-primary/50"
                >
                  <div className="mb-3 flex size-9 items-center justify-center rounded-md border border-primary/15 bg-accent text-primary">
                    <Icon size={19} aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold">{title}</h3>
                  <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                  <p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">
                    {detail}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section
          id="how-it-works"
          aria-labelledby="workflow-title"
          className="scroll-mt-16 mx-auto max-w-[80rem] px-4 py-8 md:py-10"
        >
          <div className="mb-4">
            <p className="kn-meta mb-1 font-medium uppercase text-primary">
              How It Works
            </p>
            <h2
              id="workflow-title"
              className="text-2xl font-bold tracking-tight"
            >
              From document to practice in three steps
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Start with what you already study. Knovara helps you turn it into
              a quiz.
            </p>
          </div>
          <ol className="grid gap-3 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, description, preview }, i) => (
              <li
                key={title}
                className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-primary">
                    STEP 0{i + 1}
                  </span>
                  <Icon size={19} className="text-primary" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold">{title}</h3>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
                <div className="mt-3 border-t border-border pt-3">
                  {preview}
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-accent p-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold">
                Ready to create your first quiz?
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Choose a study document to get started.
              </p>
            </div>
            <Button asChild>
              <Link to="/create">
                Create a quiz <ArrowRight size={15} />
              </Link>
            </Button>
          </div>
        </section>
        <FAQ />
      </main>
      <footer className="border-t border-border bg-card">
        <div className="max-w-[80rem] mx-auto p-4 flex flex-wrap justify-between items-center gap-3">
          <Brand />
          <div className="max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-right">
            <p className="font-medium text-foreground">
              Independent full-stack portfolio project
            </p>
            <p className="mt-1">
              For demonstration and educational purposes. Please use sample or
              non-sensitive study materials.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
