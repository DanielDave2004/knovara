import { BrandLogo } from "@/components/brand-logo";
import { lockModalScroll } from "@/lib/modal-scroll";
import { toast } from "@/components/ui/toast";
import { FieldError, focusInvalid } from "@/components/ui/field-error";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { X, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { client } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth";
export function Auth({
  mode,
}: {
  mode: "login" | "signup" | "forgot" | "reset";
}) {
  const [visible, setVisible] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const { session, loading, error: configError, recovery } = useAuth();
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const previous = document.activeElement;
    const unlock = lockModalScroll();
    node.showModal();
    return () => {
      node.close();
      unlock();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [loading, session?.user.id, recovery, mode]);
  function dismiss() {
    navigate("/", { replace: true });
  }
  const signup = mode === "signup",
    forgot = mode === "forgot",
    reset = mode === "reset";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || loading || configError) return;
    setNotice("");
    setError("");
    const element = e.currentTarget,
      form = new FormData(element);
    const email = String(form.get("email") ?? "").trim(),
      password = String(form.get("password") ?? "");
    const errors: Record<string, string> = {};
    const emailInput = element.elements.namedItem(
      "email",
    ) as HTMLInputElement | null;
    if (signup && !String(form.get("name") ?? "").trim())
      errors.name = "Enter your full name.";
    if (!reset && (!email || emailInput?.validity.typeMismatch))
      errors.email = "Enter a valid email address.";
    if (!forgot && !password) errors.password = "Enter your password.";
    else if ((signup || reset) && password.length < 8)
      errors.password = "Use at least 8 characters.";
    if (reset && password !== form.get("confirm"))
      errors.confirm = "Passwords do not match.";
    else if (reset && !form.get("confirm"))
      errors.confirm = "Confirm your password.";
    setFields(errors);
    const first = Object.keys(errors)[0];
    if (first) {
      focusInvalid(element, first);
      return;
    }
    setBusy(true);
    try {
      const api = client();
      if (signup) {
        const { data, error } = await api.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: String(form.get("name") ?? "").trim() },
            emailRedirectTo: location.origin + "/login",
          },
        });
        if (error) throw error;
        if (data.session) {
          toast("Account created.");
          navigate("/dashboard", { replace: true });
        } else
          setNotice(
            "Check your email for a confirmation link before logging in.",
          );
      } else if (forgot) {
        const { error } = await api.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin + "/reset-password",
        });
        if (error) throw error;
        setNotice(
          "If this address has an account, check your email for a reset link.",
        );
      } else if (reset) {
        if (!session)
          throw new Error("Open a valid password reset link first.");
        if (password !== form.get("confirm"))
          throw new Error("Passwords do not match.");
        const { error } = await api.auth.updateUser({ password });
        if (error) throw error;
        const result = await api.auth.signOut();
        if (result.error) throw result.error;
        toast("Password updated.");
        navigate("/login", { replace: true });
      } else {
        const { error } = await api.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        toast("Signed in successfully.");
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    setBusy(true);
    setError("");
    try {
      const { error } = await client().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin + "/login" },
      });
      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
      setBusy(false);
    }
  }
  if (!loading && recovery && !reset)
    return <Navigate to="/reset-password" replace />;
  if (!loading && session && !reset && !forgot)
    return <Navigate to="/dashboard" replace />;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="auth-title"
      className="kn-auth fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg border border-border bg-card text-card-foreground p-0 backdrop:bg-black/45"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2" aria-label="Knovara">
            <BrandLogo className="size-9 shrink-0 text-primary" />
            <span className="text-xl font-bold tracking-tight">Knovara</span>
            <span className="rounded-none border border-primary/40 bg-primary/5 px-1 py-0.5 font-mono text-[10px] font-semibold leading-none text-primary">
              DEMO
            </span>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close authentication dialog"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X size={18} />
          </button>
        </div>
        <div>
          <h1 id="auth-title" className="text-xl font-bold tracking-tight">
            {signup
              ? "Create your account"
              : forgot
                ? "Reset your password"
                : reset
                  ? "Choose a new password"
                  : "Welcome"}
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            {signup
              ? "Create an account to save documents and quizzes."
              : forgot
                ? "Enter your account email to receive a reset link."
                : reset
                  ? "Use at least eight characters."
                  : "Log in to your student workspace."}
          </p>
          {(error || configError) && (
            <p
              role="alert"
              className="mt-3 text-sm text-red-600 dark:text-red-400"
            >
              {error || configError}
            </p>
          )}
          {notice && (
            <p role="status" className="mt-3 text-sm text-primary">
              {notice}
            </p>
          )}
          {reset && !loading && !session ? (
            <p className="mt-3 text-sm">
              This reset link is missing or expired.{" "}
              <Link className="text-primary" to="/forgot-password">
                Request another link.
              </Link>
            </p>
          ) : (
            <form
              noValidate
              className="mt-3 grid gap-3"
              onSubmit={submit}
              onInput={(e) => {
                const target = e.target;
                if (target instanceof HTMLInputElement)
                  setFields((old) => ({
                    ...old,
                    [target.name]: "",
                    ...(target.name === "password" ? { confirm: "" } : {}),
                  }));
              }}
            >
              {signup && (
                <label className="grid gap-2 text-sm font-medium">
                  Full name
                  <input
                    className="field"
                    name="name"
                    autoComplete="name"
                    maxLength={100}
                    required
                    aria-invalid={!!fields.name}
                    aria-describedby={
                      fields.name ? "auth-name-error" : undefined
                    }
                  />
                  <FieldError id="auth-name-error" message={fields.name} />
                </label>
              )}
              {!reset && (
                <label className="grid gap-2 text-sm font-medium">
                  Email address
                  <input
                    className="field"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    aria-invalid={!!fields.email}
                    aria-describedby={
                      fields.email ? "auth-email-error" : undefined
                    }
                  />
                  <FieldError id="auth-email-error" message={fields.email} />
                </label>
              )}
              {!forgot && (
                <label className="grid gap-2 text-sm font-medium">
                  Password
                  <span className="relative block w-full min-w-0">
                    <input
                      className="field block w-full !pr-12"
                      type={visible ? "text" : "password"}
                      name="password"
                      autoComplete={
                        signup || reset ? "new-password" : "current-password"
                      }
                      minLength={signup || reset ? 8 : 1}
                      required
                      aria-invalid={!!fields.password}
                      aria-describedby={
                        fields.password ? "auth-password-error" : undefined
                      }
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 grid w-11 min-w-11 !min-h-0 !p-0 place-items-center rounded-r-md text-muted-foreground hover:text-foreground"
                      aria-label={visible ? "Hide password" : "Show password"}
                      aria-pressed={visible}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </span>
                  <FieldError
                    id="auth-password-error"
                    message={fields.password}
                  />
                </label>
              )}
              {reset && (
                <label className="grid gap-2 text-sm font-medium">
                  Confirm password
                  <input
                    className="field"
                    type="password"
                    name="confirm"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    aria-invalid={!!fields.confirm}
                    aria-describedby={
                      fields.confirm ? "auth-confirm-error" : undefined
                    }
                  />
                  <FieldError
                    id="auth-confirm-error"
                    message={fields.confirm}
                  />
                </label>
              )}
              {mode === "login" && (
                <Link
                  className="text-sm text-primary text-right"
                  to="/forgot-password"
                >
                  Forgot password?
                </Link>
              )}
              <Button
                type="submit"
                className="w-full"
                disabled={busy || loading || !!configError}
              >
                {busy
                  ? "Please wait…"
                  : signup
                    ? "Create account"
                    : forgot
                      ? "Send reset link"
                      : reset
                        ? "Update password"
                        : "Log in"}
              </Button>
            </form>
          )}
          {!forgot && !reset && (
            <Button
              variant="outline"
              className="w-full mt-3"
              disabled={busy || loading || !!configError}
              onClick={google}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 48 48"
                className="size-[18px] shrink-0"
              >
                <path
                  fill="#4285F4"
                  d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.8 6.1-14.8Z"
                />
                <path
                  fill="#34A853"
                  d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20 20 0 0 0 24 44Z"
                />
                <path
                  fill="#FBBC05"
                  d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.2H5.8a20 20 0 0 0 0 17.6Z"
                />
                <path
                  fill="#EA4335"
                  d="M24 12c3 0 5.6 1 7.7 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 15.2l6.8 5.2C14.2 15.6 18.7 12 24 12Z"
                />
              </svg>
              <span>Continue with Google</span>
            </Button>
          )}
          <p className="text-center text-sm text-muted-foreground mt-3">
            {mode === "login" ? "New to Knovara? " : "Back to your account? "}
            <Link
              className="font-medium text-primary"
              to={mode === "login" ? "/signup" : "/login"}
            >
              {mode === "login" ? "Sign up" : "Log in"}
            </Link>
          </p>
        </div>
      </div>
    </dialog>
  );
}
