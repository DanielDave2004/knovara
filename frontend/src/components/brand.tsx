import { Link } from "react-router-dom";
import { BrandLogo } from "./brand-logo";
import { useAuth } from "@/contexts/auth";

export function Brand({ collapsed = false }: { collapsed?: boolean }) {
  const { session } = useAuth();
  return (
    <Link
      to={session ? "/dashboard" : "/"}
      aria-label={session ? "Knovara — Overview" : "Knovara — Home"}
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-bold tracking-[-.035em] text-base"
    >
      <BrandLogo className="size-7 shrink-0 text-primary" />
      {!collapsed && (
        <>
          <span>Knovara</span>
          <span className="rounded-none border border-primary/40 bg-primary/5 px-1 py-0.5 font-mono text-[10px] font-semibold leading-none tracking-normal text-primary">
            DEMO
          </span>
        </>
      )}
    </Link>
  );
}
