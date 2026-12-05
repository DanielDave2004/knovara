import { toast } from "@/components/ui/toast";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { FieldError, focusInvalid } from "@/components/ui/field-error";
import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useAuth } from "@/contexts/auth";
import { client } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { ProfileAvatar, avatarGroups } from "@/components/profile-avatar";
import {
  profileKey,
  useUserProfile,
  type ProfileRecord,
} from "@/hooks/useUserProfile";
export function Profile() {
  const ask = useConfirm();
  const { session } = useAuth();
  const id = session?.user.id ?? "";
  const queryClient = useQueryClient();
  const profile = useUserProfile(id);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState("");
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (profile.data && !dirty) {
      setName(profile.data.full_name ?? "");
      setAvatar(profile.data.avatar_id ?? null);
    }
  }, [profile.data, dirty]);
  const changed =
    !!profile.data &&
    (name.trim() !== profile.data.full_name ||
      avatar !== profile.data.avatar_id);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!id || busy || !changed || !profile.data) return;
    if (!name.trim()) {
      setNameError("Enter your full name.");
      focusInvalid(e.currentTarget, "name");
      return;
    }
    setNameError("");
    setBusy(true);
    setStatus("");
    try {
      if (
        !(await ask({
          title: "Save Profile?",
          description: "Update your display name and profile avatar.",
          action: "Save Profile",
        }))
      )
        return;
      const { data, error } = await client()
        .from("profiles")
        .update({ full_name: name.trim(), avatar_id: avatar })
        .eq("id", id)
        .select("full_name,avatar_id")
        .single();
      if (error) throw error;
      queryClient.setQueryData(profileKey(id), data as ProfileRecord);
      setDirty(false);
      void queryClient.invalidateQueries({
        queryKey: ["settings-profile", id],
      });
      setFailed(false);
      toast("Profile saved.");
    } catch (err) {
      setFailed(true);
      toast("Unable to save profile.", "error");
      setStatus(
        err instanceof Error
          ? err.message
          : typeof err === "object" && err && "message" in err
            ? String(err.message)
            : "Unable to save profile.",
      );
    } finally {
      setBusy(false);
    }
  }
  function selectAvatar(value: string | null) {
    setAvatar(value);
    setDirty(true);
    setStatus("");
  }
  return (
    <div className="w-full min-w-0 space-y-3">
      <div>
        <h1 className="text-3xl font-bold">Your Profile</h1>
        <p className="text-sm text-muted-foreground">
          Manage your display name and profile picture.
        </p>
      </div>
      {profile.isPending ? (
        <div className="rounded-lg border border-border bg-card p-4">
          <LoadingSkeleton variant="form" label="Loading profile…" rows={3} />
        </div>
      ) : profile.isError ? (
        <div className="rounded-lg border border-border bg-card p-4 space-y-2">
          <p role="alert" className="text-sm text-destructive">
            Unable to load your profile.
          </p>
          <Button variant="outline" onClick={() => void profile.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <form noValidate onSubmit={save} className="space-y-3">
          <fieldset
            disabled={busy}
            className="min-w-0 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
          >
            <section className="rounded-lg border border-border bg-card p-4 space-y-4">
              <div>
                <h2 className="text-base font-semibold">Profile Picture</h2>
                <p className="text-sm text-muted-foreground">
                  Choose an avatar to use across Knovara.
                </p>
              </div>
              <div className="flex items-center gap-3 border-b border-border pb-4">
                <ProfileAvatar id={avatar} className="size-16" />
                <div className="min-w-0">
                  <p className="font-medium truncate">
                    {name.trim() || "Your Profile"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Avatar Preview
                  </p>
                  <button
                    type="button"
                    onClick={() => selectAvatar(null)}
                    disabled={!avatar}
                    className="mt-1 text-xs font-medium text-primary hover:underline disabled:opacity-50"
                  >
                    Use Default Icon
                  </button>
                </div>
              </div>
              {avatarGroups.map((group) => (
                <div key={group.label} className="space-y-2">
                  <h3 className="text-sm font-medium">
                    {group.label.replace(/avatars/i, "Avatars")}
                  </h3>
                  <div
                    className="kn-avatar-grid grid grid-cols-5 gap-1 sm:gap-2 lg:flex lg:flex-wrap"
                    role="group"
                    aria-label={group.label}
                  >
                    {group.ids.map((value, i) => (
                      <button
                        key={value}
                        type="button"
                        aria-label={`${group.label} ${i + 1}`}
                        aria-pressed={avatar === value}
                        title={`${group.label} ${i + 1}`}
                        onClick={() => selectAvatar(value)}
                        className={`relative grid w-full aspect-square max-w-14 lg:size-14 shrink-0 place-items-center rounded-full border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${avatar === value ? "border-primary" : "border-transparent hover:border-border"}`}
                      >
                        <ProfileAvatar
                          id={value}
                          className="w-[80%] h-[80%] lg:size-11"
                        />
                        {avatar === value && (
                          <span className="absolute -right-0.5 -bottom-0.5 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground">
                            <Check size={11} />
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>
            <section className="rounded-lg border border-border bg-card p-4 space-y-3 self-start">
              <div>
                <h2 className="text-base font-semibold">
                  Personal Information
                </h2>
                <p className="text-sm text-muted-foreground">
                  Your name appears in the workspace header.
                </p>
              </div>
              <label className="grid gap-2 text-sm">
                Full Name
                <input
                  className="field w-full"
                  name="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setDirty(true);
                    setNameError("");
                    setStatus("");
                  }}
                  maxLength={100}
                  required
                  aria-invalid={!!nameError}
                  aria-describedby={
                    nameError ? "profile-name-error" : undefined
                  }
                />
                <FieldError id="profile-name-error" message={nameError} />
              </label>
              <label className="grid gap-2 text-sm">
                Email
                <input
                  className="field w-full"
                  value={session?.user.email ?? ""}
                  readOnly
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Your registered email cannot be changed here.
              </p>
            </section>
          </fieldset>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {status && (
              <p
                role={failed ? "alert" : "status"}
                className={`mr-auto text-sm ${failed ? "text-destructive" : "text-muted-foreground"}`}
              >
                {status}
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={busy || !changed}
              onClick={() => {
                setDirty(false);
                setName(profile.data?.full_name ?? "");
                setAvatar(profile.data?.avatar_id ?? null);
                setNameError("");
                setStatus("");
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !changed}>
              {busy ? "Saving…" : "Save Profile"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
