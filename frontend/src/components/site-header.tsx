import type { ReactNode } from "react";
import { Brand } from "./brand";
import { NavLink } from "react-router-dom";

export function SiteHeader({
  leading,
  navigation,
  actions,
  children,
  pageTitle,
  contained = false,
  sidebarCollapsed,
  sidebarToggle,
}: {
  leading?: ReactNode;
  navigation?: ReactNode;
  actions: ReactNode;
  children?: ReactNode;
  pageTitle?: string;
  contained?: boolean;
  sidebarCollapsed?: boolean;
  sidebarToggle?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background">
      <div
        className={`relative flex h-14 w-full items-center justify-between gap-2 ${contained ? "mx-auto max-w-[80rem] px-4" : sidebarCollapsed !== undefined ? "px-3 sm:px-4 lg:pl-0 lg:pr-5" : "px-3 sm:px-4 lg:px-5"}`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {sidebarCollapsed === undefined ? (
            <div className="flex items-center">
              <Brand />
            </div>
          ) : (
            <div
              className={`hidden lg:flex h-14 shrink-0 items-center lg:border-r lg:border-border relative lg:transition-[width,padding] lg:duration-200 lg:ease-in-out motion-reduce:transition-none ${sidebarCollapsed ? "lg:w-[60px] lg:pl-4" : "lg:w-[208px] lg:pl-4"}`}
            >
              <div className="flex min-w-0 items-center overflow-hidden">
                <Brand collapsed={sidebarCollapsed} />
              </div>
              {sidebarToggle}
            </div>
          )}
          {leading}
          {pageTitle && (
            <span
              className={`min-w-0 truncate text-sm font-medium text-foreground ${sidebarCollapsed === undefined ? "" : "lg:border-l-0"} ${sidebarCollapsed === undefined ? "" : "pl-0"}`}
              title={pageTitle}
            >
              {pageTitle}
            </span>
          )}
        </div>
        {navigation && (
          <div className="hidden lg:flex flex-1 justify-center">
            {!pageTitle && (
              <NavLink
                to="/"
                end
                onClick={() => window.scrollTo({ top: 0, behavior: "auto" })}
                className="mr-4 text-sm text-muted-foreground transition-colors duration-150 hover:text-primary"
              >
                Home
              </NavLink>
            )}
            {navigation}
          </div>
        )}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {actions}
        </div>
      </div>
      {children}
    </header>
  );
}
