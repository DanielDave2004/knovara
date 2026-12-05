import {
  ArrowRight,
  FileText,
  Layers3,
  Palette,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
const steps = [
  {
    icon: FileText,
    title: "Upload learning materials",
    description: "Upload PDF, DOCX and PPTX documents.",
  },
  {
    icon: Sparkles,
    title: "Create a quiz",
    description: "Choose question types, difficulty and length.",
  },
  {
    icon: Layers3,
    title: "Review and improve",
    description: "Practice questions and revisit your results.",
  },
];
export function Overview() {
  return (
    <div className="w-full min-w-0 max-w-none space-y-4">
      <section className="rounded-lg border border-border bg-card p-4">
        <div className="relative max-w-xl">
          <p className="kn-meta uppercase">Your learning workspace</p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight">
            Read your materials. Practise with quizzes.
          </h1>
          <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed">
            Transform your notes, lectures and study materials into personalized
            practice quizzes.
          </p>
          <Button asChild className="mt-3 ">
            <Link to="/create">
              Explore quiz creation <ArrowRight size={17} />
            </Link>
          </Button>
        </div>
      </section>
      <section>
        <h2 className="text-xl font-semibold tracking-tight mb-1">
          How Knovara works
        </h2>
        <p className="text-sm text-muted-foreground mb-2">
          A simple workflow designed for students.
        </p>
        <div className="divide-y divide-border rounded-lg border border-border bg-card p-4">
          {steps.map(({ icon: Icon, title, description }, i) => (
            <section key={title} className="py-3">
              <div className="flex justify-between items-center">
                <div className="rounded-lg bg-primary/10 text-primary p-2.5">
                  <Icon size={21} />
                </div>
                <span className="text-xs text-muted-foreground">0{i + 1}</span>
              </div>
              <h3 className="font-semibold mt-3">{title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed mt-2">
                {description}
              </p>
            </section>
          ))}
        </div>
      </section>
      <section className="rounded-lg border border-border bg-card p-4">
        <div className="flex gap-3 items-start">
          <Palette className="text-primary shrink-0" size={22} />
          <div>
            <h2 className="font-semibold">Workspace information</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Use the workspace to organize learning materials and review
              practice results.
            </p>
            <p className="text-xs text-muted-foreground flex gap-2 items-center mt-3">
              <ShieldCheck size={16} /> Manage your account and materials from
              the workspace.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
