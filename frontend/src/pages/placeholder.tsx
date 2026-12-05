import { Construction, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
export function Placeholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="w-full min-w-0 max-w-none">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="text-muted-foreground mt-2 text-sm">{description}</p>
      <section className="mt-3 rounded-lg border border-border bg-card p-4 flex flex-col items-start gap-2">
        <Construction className="text-muted-foreground" size={32} />
        <h2 className="font-semibold">Not available yet</h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          This page has not been implemented yet.
        </p>
        <Button asChild variant="outline" className="mt-2">
          <Link to="/dashboard">
            <ArrowLeft size={16} /> Back to overview
          </Link>
        </Button>
      </section>
    </div>
  );
}
