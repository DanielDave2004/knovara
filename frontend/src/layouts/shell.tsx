import { lockModalScroll } from "@/lib/modal-scroll";
import { Brand } from "@/components/brand";
import { toast } from "@/components/ui/toast";
import { ProfileAvatar } from "@/components/profile-avatar";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useState, useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation, Link } from "react-router-dom";
import {
  LayoutDashboard,
  FilePlus2,
  Library,
  ChartNoAxesColumnIncreasing,
  Settings,
  Menu,
  X,
  BookOpen,
  History,
  UserRound,
  ChevronDown,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/contexts/auth";
import { client } from "@/lib/supabase";
import { SiteHeader } from "@/components/site-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

const links = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/documents", label: "My Library", icon: BookOpen },
  { to: "/create", label: "Create Quiz", icon: FilePlus2 },
  { to: "/quizzes", label: "My Quizzes", icon: Library },
  { to: "/history", label: "History", icon: History },
  { to: "/analytics", label: "Analytics", icon: ChartNoAxesColumnIncreasing },
];

export function Shell() {
  const ask = useConfirm();
  const { session } = useAuth();
  const account = useUserProfile(session?.user.id ?? "");
  const displayName =
    account.data?.full_name?.trim() ||
    String(
      session?.user.user_metadata?.full_name ||
        session?.user.user_metadata?.name ||
        "Account",
    );
  const [logoutError, setLogoutError] = useState("");
  async function logout() {
    if (
      !(await ask({
        title: "Log Out?",
        description: "You will need to sign in again to access your workspace.",
        action: "Log Out",
      }))
    )
      return;
    try {
      const { error } = await client().auth.signOut();
      if (error) throw error;
      toast("Signed out.");
    } catch (err) {
      setLogoutError(err instanceof Error ? err.message : "Logout failed.");
    }
  }

  const [open, setOpen] = useState(false);
  const [desktop, setDesktop] = useState(
    () => window.matchMedia("(min-width: 1024px)").matches,
  );
  const drawerRef = useRef<HTMLElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      setDesktop(media.matches);
      if (media.matches) setOpen(false);
    };
    media.addEventListener("change", sync);
    sync();
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!open || desktop) return;
    const unlock = lockModalScroll();
    const previous = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key === "Tab") {
        const nodes = Array.from(
          drawerRef.current?.querySelectorAll<HTMLElement>(
            "a[href],button:not([disabled])",
          ) ?? [],
        ).filter((n) => n.getClientRects().length);
        if (!nodes.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            !drawerRef.current?.contains(document.activeElement))
        ) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            !drawerRef.current?.contains(document.activeElement))
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      unlock();
      window.removeEventListener("keydown", key);
      if (mobileTrigger.current?.getClientRects().length)
        mobileTrigger.current.focus({ preventScroll: true });
      else if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [open, desktop]);

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("knovara-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("knovara-sidebar-collapsed", String(collapsed));
    } catch {}
  }, [collapsed]);

  const [profile, setProfile] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!profile) return;
    const close = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setProfile(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [profile]);

  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
    setProfile(false);
    if (!window.matchMedia("(min-width: 1024px)").matches)
      window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  const current =
    links.find((l) => l.to === pathname)?.label ??
    (pathname.replace(/\/+$/, "") === "/settings"
      ? "Settings"
      : pathname.replace(/\/+$/, "") === "/profile"
        ? "Profile"
        : pathname.startsWith("/documents/")
          ? "Document Reader"
          : pathname.startsWith("/attempts/")
            ? "Take Quiz"
            : pathname.startsWith("/results/")
              ? "Results"
              : pathname.startsWith("/quizzes/")
                ? "Quiz Details"
                : "Page Not Found");
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const sidebarPage = links.find(
    (l) => normalizedPath === l.to || normalizedPath.startsWith(l.to + "/"),
  );
  const headerTitle =
    sidebarPage?.label ??
    (normalizedPath.startsWith("/attempts/")
      ? links.find((l) => l.to === "/quizzes")!.label
      : normalizedPath.startsWith("/results/")
        ? links.find((l) => l.to === "/history")!.label
        : current);

  return (
    <div className="kn-app min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <div className="contents" inert={!desktop && open ? true : undefined}>
        <SiteHeader
          sidebarToggle={
            <button
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              aria-controls="workspace-links"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((v) => !v)}
              className="hidden lg:grid absolute -right-px -bottom-px z-40 size-6 translate-x-1/2 translate-y-1/2 place-items-center rounded-full border border-border bg-card text-muted-foreground hover:border-primary hover:text-primary transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"
            >
              {collapsed ? (
                <ChevronRight size={14} />
              ) : (
                <ChevronLeft size={14} />
              )}
            </button>
          }
          sidebarCollapsed={collapsed}
          pageTitle={desktop ? headerTitle : current}
          leading={
            <Button
              ref={mobileTrigger}
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label={open ? "Close navigation" : "Open navigation"}
              aria-expanded={open}
              aria-controls="navigation"
              onClick={() => {
                setProfile(false);
                setOpen((v) => !v);
              }}
            >
              <Menu />
            </Button>
          }
          actions={
            <>
              <ThemeToggle />
              <div
                ref={menuRef}
                className="relative"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setProfile(false);
                    triggerRef.current?.focus();
                  }
                }}
              >
                <Button
                  ref={triggerRef}
                  variant="ghost"
                  aria-label={`${displayName} — Profile options`}
                  aria-expanded={profile}
                  aria-controls="account-menu"
                  onClick={() => {
                    setLogoutError("");
                    setProfile((v) => !v);
                  }}
                  className="gap-2 px-1.5 sm:px-2"
                >
                  <ProfileAvatar id={account.data?.avatar_id} />
                  <span
                    className="hidden max-w-[12rem] truncate lg:inline"
                    title={displayName}
                  >
                    {displayName}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`shrink-0 transition-transform duration-150 ${profile ? "rotate-180" : ""}`}
                  />
                </Button>
                {profile && (
                  <div
                    id="account-menu"
                    className="absolute top-full right-0 z-40 mt-2 w-64 max-w-[calc(100vw-1rem)] overflow-hidden rounded-lg border border-border bg-card text-sm shadow-2xl shadow-black/20"
                  >
                    <div className="border-b border-border px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ProfileAvatar id={account.data?.avatar_id} />
                        <div className="min-w-0">
                          <p
                            className="truncate font-medium text-foreground"
                            title={displayName}
                          >
                            {displayName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Student Workspace
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="grid gap-1 p-2">
                      <Link
                        className="flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                        to="/profile"
                        onClick={() => setProfile(false)}
                      >
                        <UserRound size={16} /> Profile
                      </Link>
                      <Link
                        className="flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                        to="/settings"
                        onClick={() => setProfile(false)}
                      >
                        <Settings size={16} /> Settings
                      </Link>
                      <div className="my-1 border-t border-border" />
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                        onClick={logout}
                      >
                        <LogOut size={16} /> Log Out
                      </button>
                    </div>
                    {logoutError && (
                      <p
                        role="alert"
                        className="break-words border-t border-border px-4 py-2 text-xs text-red-500"
                      >
                        {logoutError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </>
          }
        />
      </div>

      <div
        className={`w-full max-w-none lg:grid lg:items-start lg:transition-[grid-template-columns] lg:duration-200 lg:ease-in-out motion-reduce:transition-none ${collapsed ? "lg:grid-cols-[60px_minmax(0,1fr)]" : "lg:grid-cols-[208px_minmax(0,1fr)]"}`}
      >
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className={`fixed inset-0 z-40 bg-black/45 transition-opacity duration-200 motion-reduce:transition-none lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        />

        <aside
          ref={drawerRef}
          id="navigation"
          role={!desktop ? "dialog" : undefined}
          aria-modal={!desktop && open ? true : undefined}
          aria-label="Workspace navigation"
          inert={!desktop && !open}
          className={`kn-mobile-drawer fixed inset-y-0 left-0 z-50 flex w-[min(19rem,calc(100%_-_2rem))] flex-col border-r border-border bg-background min-w-0 p-3 transition-transform duration-200 ease-in-out motion-reduce:transition-none ${open ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 lg:sticky lg:bottom-auto lg:top-[57px] lg:z-auto lg:w-auto lg:h-[calc(100dvh-57px)] lg:self-start lg:px-2 lg:py-3`}
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-3 lg:hidden">
            <Brand />
            <Button
              ref={closeRef}
              variant="ghost"
              size="icon"
              aria-label="Close navigation"
              onClick={() => setOpen(false)}
            >
              <X size={20} />
            </Button>
          </div>
          <div className="min-w-0 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:thin]">
            <nav
              id="workspace-links"
              aria-label="Workspace"
              className="space-y-1"
            >
              {links.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to !== "/documents" && to !== "/quizzes"}
                  aria-label={label}
                  title={collapsed ? label : undefined}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex gap-3 items-center px-3 py-2 rounded-md border-l-2 border-transparent text-sm font-medium min-w-0 overflow-hidden lg:gap-2 ${collapsed ? "lg:justify-center lg:px-0 lg:gap-0" : "lg:px-2"} ${isActive ? "bg-muted text-primary border-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`
                  }
                >
                  <Icon size={18} className="shrink-0" />
                  <span
                    aria-hidden="true"
                    className={`min-w-0 overflow-hidden whitespace-nowrap transition-opacity duration-150 ${collapsed ? "lg:w-0 lg:opacity-0" : "lg:opacity-100"}`}
                  >
                    {label}
                  </span>
                </NavLink>
              ))}
            </nav>
          </div>
          <div
            className={`mt-3 border-t border-border pt-3 px-3 text-xs text-muted-foreground flex gap-2 items-center min-w-0 overflow-hidden lg:shrink-0 ${collapsed ? "lg:justify-center lg:px-0 lg:gap-0" : "lg:px-2"}`}
          >
            <BookOpen size={16} className="shrink-0" />
            <span
              className={`min-w-0 overflow-hidden whitespace-nowrap transition-opacity duration-150 ${collapsed ? "lg:w-0 lg:opacity-0" : "lg:opacity-100"}`}
            >
              Personal Study Space
            </span>
          </div>
        </aside>

        <main
          id="main"
          inert={!desktop && open ? true : undefined}
          tabIndex={-1}
          className="min-w-0 p-3 md:p-4 lg:p-5"
        >
          {desktop && current !== headerTitle && (
            <div className="kn-meta mb-3">{current}</div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
