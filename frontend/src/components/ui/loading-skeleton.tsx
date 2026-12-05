type Props = {
  label?: string;
  variant?: "list" | "shelf" | "detail" | "reader" | "form" | "stat";
  rows?: number;
};
export function LoadingSkeleton({
  label = "Loading…",
  variant = "list",
  rows = 4,
}: Props) {
  const block = "rounded-sm bg-muted motion-safe:animate-pulse";
  return (
    <div role="status" aria-label={label} className="min-w-0">
      <span className="sr-only">{label}</span>
      <div
        aria-hidden="true"
        className={
          variant === "shelf" ? "grid gap-3 sm:grid-cols-2" : "space-y-3"
        }
      >
        {variant === "reader" ? (
          <div className="mx-auto max-w-lg border border-border bg-card p-5 space-y-3">
            <div className={`${block} h-5 w-2/3`} />
            {Array.from({ length: 12 }, (_, i) => (
              <div
                key={i}
                className={`${block} h-3 ${i % 4 === 3 ? "w-2/3" : "w-full"}`}
              />
            ))}
          </div>
        ) : variant === "stat" ? (
          <div className={`${block} h-7 w-16`} />
        ) : (
          Array.from({ length: rows }, (_, i) => (
            <div
              key={i}
              className={
                variant === "shelf"
                  ? "border-b border-border pb-3 space-y-2"
                  : "border-b border-border py-2 space-y-2"
              }
            >
              {variant === "shelf" && (
                <div className={`${block} h-28 w-full`} />
              )}
              <div className={`${block} h-4 ${i % 2 ? "w-1/2" : "w-2/3"}`} />
              <div className={`${block} h-3 w-1/3`} />
              {(variant === "detail" || variant === "form") && (
                <div className={`${block} h-9 w-full`} />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
