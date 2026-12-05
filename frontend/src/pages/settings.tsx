import { toast } from "@/components/ui/toast";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  UserRound,
  Palette,
  BookOpen,
  Database,
  Shield,
  Info,
} from "lucide-react";
import { useAuth } from "@/contexts/auth";
import { client } from "@/lib/supabase";
import { useDocuments } from "@/hooks/useDocuments";
import { useGenerationUsage } from "@/hooks/useGenerationUsage";
import {
  readPreferences,
  savePreferences,
  defaults,
  questionTypes,
  readTheme,
  saveTheme,
  type Preferences,
  type Theme,
} from "@/lib/preferences";
import { Button } from "@/components/ui/button";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
const names = [
  "Multiple Choice",
  "True or False",
  "Identification",
  "Fill in the Blank",
];
function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-4 space-y-3 min-w-0">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}
function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="grid gap-1 text-sm min-w-0">
      {label}
      <select
        className="field w-full"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 py-1 text-sm">
      <input
        className="accent-primary"
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
const options = (values: (string | number)[]) =>
  values.map((v) => ({ value: String(v), label: String(v) }));
const mib = (n: number) => (n / 1048576).toFixed(2) + " MiB";
function Usage({
  label,
  used,
  max,
  display,
}: {
  label: string;
  used: number;
  max: number;
  display: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap justify-between gap-1 text-sm">
        <span>{label}</span>
        <span className="font-mono text-xs">{display}</span>
      </div>
      <progress
        className="h-2 w-full accent-primary"
        aria-label={label}
        value={Math.min(used, max)}
        max={max}
      />
    </div>
  );
}
export function SettingsPage() {
  const { session } = useAuth();
  const id = session?.user.id ?? "";
  const ask = useConfirm();
  const [prefs, setPrefs] = useState(() => readPreferences(id));
  const [theme, setTheme] = useState(readTheme);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const sync = () => setTheme(readTheme());
    window.addEventListener("knovara-theme-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("knovara-theme-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const library = useDocuments(id);
  const profile = useQuery({
    queryKey: ["settings-profile", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await client()
        .from("profiles")
        .select("full_name")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
  });
  const quota = useGenerationUsage(id);
  function report(message: string, error = false) {
    toast(message, error ? "error" : "success");
  }
  function update<K extends keyof Preferences>(k: K, v: Preferences[K]) {
    setPrefs((p) => ({ ...p, [k]: v }));
  }
  async function save() {
    if (!prefs.types.length) {
      report("Choose at least one question type.", true);
      return;
    }
    if (
      !(await ask({
        title: "Save Study Preferences?",
        description:
          "Use these defaults for new quizzes and study sessions on this device.",
        action: "Save Preferences",
      }))
    )
      return;
    try {
      savePreferences(id, prefs);
      report("Study preferences saved.");
    } catch {
      report("Unable to save preferences on this device.", true);
    }
  }
  async function reset() {
    if (
      !(await ask({
        title: "Reset Study Preferences?",
        description:
          "Restore the original defaults. Saved quizzes and documents are not changed.",
        action: "Reset Preferences",
      }))
    )
      return;
    try {
      savePreferences(id, defaults);
      setPrefs({ ...defaults });
      report("Study preferences reset.");
    } catch {
      report("Unable to reset preferences.", true);
    }
  }
  async function password() {
    if (!session?.user.email || busy) return;
    if (
      !(await ask({
        title: "Send Password Reset Email?",
        description:
          "A secure password recovery link will be sent to your registered email.",
        action: "Send Email",
      }))
    )
      return;
    setBusy(true);
    try {
      const { error } = await client().auth.resetPasswordForEmail(
        session.user.email,
        { redirectTo: window.location.origin + "/reset-password" },
      );
      if (error) throw error;
      report("Password reset email requested. Check your inbox.");
    } catch (e) {
      report(
        e instanceof Error ? e.message : "Unable to request password reset.",
        true,
      );
    } finally {
      setBusy(false);
    }
  }
  async function signout() {
    if (
      !(await ask({
        title: "Sign Out Everywhere?",
        description:
          "End your Supabase refresh sessions on all devices, including this one.",
        action: "Sign Out Everywhere",
        destructive: true,
      }))
    )
      return;
    const { error } = await client().auth.signOut({ scope: "global" });
    if (error) report(error.message, true);
  }
  async function exportData() {
    if (busy || !id) return;
    if (
      !(await ask({
        title: "Export Your Data?",
        description:
          "Download a JSON copy of your profile, document records, quizzes and attempts. Original document files are not included.",
        action: "Export Data",
      }))
    )
      return;
    setBusy(true);
    try {
      const data: Record<string, unknown> = {
        exported_at: new Date().toISOString(),
        preferences: readPreferences(id),
      };
      for (const table of [
        "profiles",
        "documents",
        "quizzes",
        "quiz_attempts",
      ]) {
        const all: unknown[] = [];
        for (let offset = 0; ; offset += 200) {
          const res = await client()
            .from(table)
            .select("*")
            .eq(table === "profiles" ? "id" : "user_id", id)
            .order("id")
            .range(offset, offset + 199);
          if (res.error) throw res.error;
          all.push(...(res.data ?? []));
          if ((res.data ?? []).length < 200) break;
        }
        data[table] = all;
      }
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "knovara-data.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      report("Data export prepared.");
    } catch (e) {
      report(e instanceof Error ? e.message : "Unable to export data.", true);
    } finally {
      setBusy(false);
    }
  }
  const docs = library.data ?? [],
    bytes = docs.reduce((n, d) => n + d.size_bytes, 0);
  return (
    <div className="w-full min-w-0 space-y-3">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your account and study preferences.
        </p>
      </div>
      <div className="min-w-0 space-y-6">
        <section aria-labelledby="settings-account" className="space-y-3">
          <h2
            id="settings-account"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <UserRound size={18} className="text-primary" />
            Account
          </h2>
          <Panel title="Personal Information">
            {profile.isPending ? (
              <LoadingSkeleton variant="form" rows={2} />
            ) : profile.isError ? (
              <p role="alert" className="text-destructive">
                Could not load profile.
              </p>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm">
                    Full Name
                    <input
                      className="field"
                      readOnly
                      value={profile.data?.full_name ?? ""}
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    Email
                    <input
                      className="field"
                      readOnly
                      value={session?.user.email ?? ""}
                    />
                  </label>
                </div>
                <Button asChild variant="outline">
                  <Link to="/profile">Edit Profile</Link>
                </Button>
              </>
            )}
          </Panel>
          <Panel title="Account Security">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium text-sm">Password Recovery</p>
                <p className="text-xs text-muted-foreground">
                  Send a password reset link to your email.
                </p>
              </div>
              <Button
                variant="outline"
                disabled={busy || !session?.user.email}
                onClick={password}
              >
                Reset Password
              </Button>
            </div>
            <div className="border-t border-border pt-3 text-sm">
              Connected Sign-In Methods:{" "}
              {session?.user.identities
                ?.map((i) =>
                  i.provider === "google"
                    ? "Google"
                    : i.provider === "email"
                      ? "Email"
                      : i.provider,
                )
                .join(", ") || "Not reported"}
            </div>
          </Panel>
        </section>
        <section aria-labelledby="settings-appearance" className="space-y-3">
          <h2
            id="settings-appearance"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Palette size={18} className="text-primary" />
            Appearance
          </h2>
          <Panel
            title="Color Theme"
            description="Applies to this browser, including the homepage."
          >
            <Choice
              label="Theme"
              value={theme}
              options={["light", "dark", "system"].map((v) => ({
                value: v,
                label: v[0].toUpperCase() + v.slice(1),
              }))}
              onChange={(v) => {
                try {
                  saveTheme(v as Theme);
                  setTheme(v as Theme);
                  report("Theme updated.");
                } catch {
                  report("Unable to save theme.", true);
                }
              }}
            />
            <div className="border-t border-border pt-3 text-sm text-muted-foreground">
              The sidebar remembers its last expanded or minimized state.
              Reduced motion follows your operating system preference.
            </div>
          </Panel>
        </section>
        <section aria-labelledby="settings-study" className="space-y-3">
          <h2
            id="settings-study"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <BookOpen size={18} className="text-primary" />
            Study Preferences
          </h2>
          <Panel
            title="Quiz Defaults"
            description="Applied when you open Create Quiz. You can override them for each quiz."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice
                label="Questions"
                value={String(prefs.count)}
                options={options([5, 10, 15, 20, 30])}
                onChange={(v) => update("count", Number(v))}
              />
              <Choice
                label="Language"
                value={prefs.language}
                options={options(["English", "Filipino"])}
                onChange={(v) => update("language", v)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              New quizzes use a balanced range of complexity based on your
              learning material. There is no separate difficulty picker.
            </p>
            <fieldset className="border-t border-border pt-2">
              <legend className="text-sm font-medium">Question Types</legend>
              <div className="grid sm:grid-cols-2">
                {questionTypes.map((t, i) => (
                  <Check
                    key={t}
                    label={names[i]}
                    checked={prefs.types.includes(t)}
                    onChange={(v) =>
                      update(
                        "types",
                        v
                          ? [...prefs.types, t]
                          : prefs.types.filter((x) => x !== t),
                      )
                    }
                  />
                ))}
              </div>
            </fieldset>
          </Panel>
          <Panel title="Study Sessions">
            <div className="grid gap-3 sm:grid-cols-2">
              <Choice
                label="Mode"
                value={prefs.mode}
                options={[
                  { value: "practice", label: "Practice" },
                  { value: "exam", label: "Exam" },
                ]}
                onChange={(v) => update("mode", v)}
              />
              <Choice
                label="Time Limit"
                value={String(prefs.minutes)}
                options={[0, 5, 10, 15, 20, 30, 60].map((n) => ({
                  value: String(n),
                  label: n ? `${n} minutes` : "No Timer",
                }))}
                onChange={(v) => update("minutes", Number(v))}
              />
            </div>
            <Check
              label="Shuffle Questions and Choices"
              checked={prefs.shuffle}
              onChange={(v) => update("shuffle", v)}
            />
          </Panel>
          <Panel title="Library Defaults">
            <Choice
              label="Default View"
              value={prefs.layout}
              options={[
                { value: "shelf", label: "Shelf" },
                { value: "list", label: "List" },
              ]}
              onChange={(v) => update("layout", v as Preferences["layout"])}
            />
            <Check
              label="Save Uploaded Files to My Library"
              checked={prefs.saveToLibrary}
              onChange={(v) => update("saveToLibrary", v)}
            />
          </Panel>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={reset}>
              Reset Defaults
            </Button>
            <Button onClick={save}>Save Preferences</Button>
          </div>
        </section>
        <section aria-labelledby="settings-storage" className="space-y-3">
          <h2
            id="settings-storage"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Database size={18} className="text-primary" />
            Storage & Usage
          </h2>
          <Panel
            title="Library Storage"
            description="Original files only. Converted PDF previews also use storage but are not included in this quota."
          >
            {library.isPending ? (
              <LoadingSkeleton variant="stat" />
            ) : library.isError ? (
              <p role="alert" className="text-destructive">
                Unable to load library usage.
              </p>
            ) : (
              <>
                <Usage
                  label="Original Files"
                  used={bytes}
                  max={50 * 1048576}
                  display={`${mib(bytes)} / 50 MiB`}
                />
                <Usage
                  label="Document Slots"
                  used={docs.length}
                  max={10}
                  display={`${docs.length} / 10`}
                />
                {["pdf", "docx", "pptx"].map((t) => (
                  <div
                    className="flex justify-between border-t border-border pt-2 text-sm"
                    key={t}
                  >
                    <span className={`kn-file-badge kn-file-${t}`}>
                      {t.toUpperCase()}
                    </span>
                    <span className="font-mono">
                      {mib(
                        docs
                          .filter((d) => d.extension === t)
                          .reduce((n, d) => n + d.size_bytes, 0),
                      )}
                    </span>
                  </div>
                ))}
              </>
            )}
            <Button asChild variant="outline">
              <Link to="/documents">Manage My Library</Link>
            </Button>
          </Panel>
          <Panel
            title="AI Generation Allowance"
            description="Five successful quizzes per UTC day, up to ten total attempts. Shared service limits also apply."
          >
            {quota.isPending ? (
              <LoadingSkeleton variant="stat" />
            ) : quota.isError ? (
              <p role="status" className="text-sm text-muted-foreground">
                Usage unavailable. The generation-usage migration may not have
                been applied.
              </p>
            ) : (
              <Usage
                label="Successful Quizzes"
                used={quota.data ?? 0}
                max={5}
                display={`${quota.data ?? 0} / 5`}
              />
            )}
          </Panel>
        </section>
        <section aria-labelledby="settings-privacy" className="space-y-3">
          <h2
            id="settings-privacy"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Shield size={18} className="text-primary" />
            Privacy & Security
          </h2>
          <Panel title="Your Data">
            <p className="text-sm text-muted-foreground">
              Export your account records, quizzes and attempts. Download
              original files separately from My Library.
            </p>
            <Button disabled={busy} variant="outline" onClick={exportData}>
              Export Data (JSON)
            </Button>
          </Panel>
          <Panel title="Sessions">
            <p className="text-sm text-muted-foreground">
              Sign out refresh sessions across devices. Existing access tokens
              may remain valid until expiry.
            </p>
            <Button variant="outline" onClick={signout}>
              Sign Out Everywhere
            </Button>
          </Panel>
          <Panel title="Account Deletion">
            <p className="text-sm text-muted-foreground">
              Self-service account deletion is not available yet. It requires a
              server-side cleanup workflow for private documents and account
              records.
            </p>
          </Panel>
        </section>
        <section aria-labelledby="settings-about" className="space-y-3">
          <h2
            id="settings-about"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <Info size={18} className="text-primary" />
            About
          </h2>
          <Panel
            title="Knovara — DEMO"
            description="An independent full-stack portfolio project."
          >
            <p className="text-sm">
              Knovara helps students turn their own learning materials into
              source-based practice quizzes, organize documents and review study
              progress.
            </p>
            <dl className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">
                  Project Status
                </dt>
                <dd className="font-medium">Functional Demo</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">
                  Supported Documents
                </dt>
                <dd className="font-medium">PDF, DOCX, PPTX</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Study Modes</dt>
                <dd className="font-medium">Practice and Exam</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">AI Technology</dt>
                <dd className="font-medium">Google Gemini</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Frontend</dt>
                <dd className="font-medium">
                  React · TypeScript · Tailwind CSS
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">
                  Backend &amp; Data
                </dt>
                <dd className="font-medium">FastAPI · Python · Supabase</dd>
              </div>
            </dl>
            <div className="border-t border-border pt-3 space-y-1">
              <h4 className="text-sm font-semibold">Important Information</h4>
              <p className="text-sm text-muted-foreground">
                AI-generated questions and answers may contain errors. Check
                them against your original study materials. Only upload
                materials you have permission to use; selected excerpts are sent
                to the AI service during generation.
              </p>
              <p className="text-sm text-muted-foreground">
                Knovara is a personal portfolio project built to demonstrate
                AI-assisted learning and full-stack development. It is not a
                commercial service. Availability and AI generation are subject
                to free-tier infrastructure limits. Please use sample or
                non-sensitive materials.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/">Visit Homepage</Link>
            </Button>
          </Panel>
        </section>
      </div>
    </div>
  );
}
