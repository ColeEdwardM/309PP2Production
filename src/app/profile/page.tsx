"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";

interface Team {
  id: number;
  name: string;
  nickname: string | null;
  code: string;
  crest: string;
}

interface ProfileData {
  id: number;
  email: string;
  username: string;
  avatarUrl: string | null;
  favoriteTeamId: number | null;
}

export default function ProfilePage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form state
  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [favoriteTeamId, setFavoriteTeamId] = useState<number | null>(null);
  const [avatarImgError, setAvatarImgError] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }
    Promise.all([fetchProfile(token), fetchTeams()]).finally(() =>
      setPageLoading(false)
    );
  }, []);

  async function fetchProfile(token: string) {
    const res = await fetch("/api/auth/profile", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      router.replace("/login");
      return;
    }
    const data: ProfileData = await res.json();
    setProfile(data);
    setUsername(data.username);
    setAvatarUrl(data.avatarUrl ?? null);
    setFavoriteTeamId(data.favoriteTeamId ?? null);
  }

  async function fetchTeams() {
    const res = await fetch("/api/teams");
    if (res.ok) setTeams(await res.json());
  }

  async function handleAvatarFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("File must be an image");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("File must be under 10 MB");
      return;
    }

    setError("");
    setUploading(true);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target!.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = dataUrl;
      });

      const SIZE = 256;
      const canvas = document.createElement("canvas");
      canvas.width = SIZE;
      canvas.height = SIZE;
      const ctx = canvas.getContext("2d")!;

      const srcSize = Math.min(img.width, img.height);
      const sx = (img.width - srcSize) / 2;
      const sy = (img.height - srcSize) / 2;
      ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, SIZE, SIZE);

      const base64Url = canvas.toDataURL("image/jpeg", 0.85);

      const token = localStorage.getItem("token");
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ avatarUrl: base64Url }),
      });

      if (res.ok) {
        setAvatarUrl(base64Url);
        setAvatarImgError(false);
        await refreshUser();
      } else {
        const data = await res.json();
        setError(data.error || "Failed to upload photo");
      }
    } catch {
      setError("Failed to process image");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim()) {
      setError("Username cannot be empty");
      return;
    }
    setError("");
    setSuccess("");
    setSaving(true);

    const token = localStorage.getItem("token");
    const body: Record<string, unknown> = { username: username.trim() };
    if (favoriteTeamId !== null) body.favoriteTeamId = favoriteTeamId;

    const res = await fetch("/api/auth/profile", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });

    setSaving(false);
    if (res.ok) {
      setSuccess("Profile updated successfully!");
      await refreshUser();
      const token2 = localStorage.getItem("token");
      if (token2) fetchProfile(token2);
    } else {
      const data = await res.json();
      setError(data.error || "Failed to update profile");
    }
  }

  const selectedTeam = teams.find((t) => t.id === favoriteTeamId) ?? null;

  if (pageLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
        <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin"
          style={{ borderColor: "#009b97", borderTopColor: "transparent" }} />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="min-h-screen bg-[var(--background)] py-6 md:py-10 px-4">
      <div className="max-w-2xl mx-auto">

        {/* Back button */}
        <div className="mb-4">
          <button
            onClick={() => router.back()}
            className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            aria-label="Back"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        </div>

        <div className="bg-[var(--card)] text-[var(--card-foreground)] rounded-2xl shadow-sm border border-[var(--border)]">
          {/* Banner — same style as profile view */}
          <div className="h-28 relative overflow-hidden rounded-t-2xl"
            style={{ background: "linear-gradient(135deg, #004f4d 0%, #007a77 40%, #009b97 70%, #00b5b0 100%)" }}>
            <div className="absolute inset-0 opacity-10"
              style={{ backgroundImage: "radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)", backgroundSize: "50px 50px" }} />
            <div className="absolute right-6 top-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-white/20" />
            <div className="absolute right-10 top-1/2 -translate-y-1/2 w-32 h-32 rounded-full border border-white/10" />
          </div>

          <div className="px-4 pb-6 md:px-8 md:pb-8">
            {/* Avatar row */}
            <div className="-mt-12 mb-6 flex items-end gap-4 relative z-10">
              <div className="flex-shrink-0 relative group">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarFileChange}
                />

                {avatarUrl && !avatarImgError ? (
                  <img
                    src={avatarUrl}
                    alt={username}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarImgError(true)}
                    className="w-24 h-24 rounded-full object-cover"
                    style={{ border: "4px solid var(--card)", boxShadow: "0 0 0 2px #009b97" }}
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full flex items-center justify-center text-white text-3xl font-bold select-none"
                    style={{ background: "#009b97", border: "4px solid var(--card)", boxShadow: "0 0 0 2px #009b97" }}>
                    {username.charAt(0).toUpperCase() || "?"}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="absolute inset-0 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer disabled:cursor-wait"
                  style={{ background: "rgba(0,155,151,0.7)" }}
                >
                  {uploading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <svg className="w-5 h-5 text-white mb-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                      </svg>
                      <span className="text-white text-xs font-semibold">Upload</span>
                    </>
                  )}
                </button>
              </div>

              <div className="pb-1 min-w-0">
                <p className="text-lg font-bold text-[var(--foreground)] leading-tight truncate">
                  {username || "—"}
                </p>
                <p className="text-sm text-[var(--muted-foreground)] truncate">{profile.email}</p>
              </div>
            </div>

            {/* Feedback */}
            {error && (
              <div className="mb-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm dark:bg-red-950/30 dark:border-red-900 dark:text-red-400">
                {error}
              </div>
            )}
            {success && (
              <div className="mb-5 px-4 py-3 rounded-xl text-sm flex items-center gap-2"
                style={{ background: "#009b9715", border: "1px solid #009b9740", color: "#009b97" }}>
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                {success}
              </div>
            )}

            <form onSubmit={handleSave} className="flex flex-col gap-6">

              {/* Email read-only */}
              <div>
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-1.5">
                  <div className="w-0.5 h-3.5 rounded-full" style={{ background: "#009b97" }} />
                  Email
                </label>
                <div className="w-full bg-[var(--muted)] border border-[var(--border)] rounded-xl px-3 py-2.5 text-sm text-[var(--muted-foreground)]">
                  {profile.email}
                </div>
              </div>

              {/* Username */}
              <div>
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-1.5">
                  <div className="w-0.5 h-3.5 rounded-full" style={{ background: "#009b97" }} />
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Your display name"
                  className="w-full bg-[var(--background)] text-[var(--foreground)] border border-[var(--border)] rounded-xl px-3 py-2.5 text-sm outline-none transition"
                  style={{ ["--tw-ring-color" as string]: "#009b97" }}
                  onFocus={(e) => e.currentTarget.style.boxShadow = "0 0 0 2px #009b97"}
                  onBlur={(e) => e.currentTarget.style.boxShadow = ""}
                />
              </div>

              {/* Favorite Team */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
                    <div className="w-0.5 h-3.5 rounded-full" style={{ background: "#e85d04" }} />
                    Favorite Team
                  </label>
                  {selectedTeam && (
                    <button
                      type="button"
                      onClick={() => setFavoriteTeamId(null)}
                      className="text-xs text-[var(--muted-foreground)] hover:text-red-500 transition"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {selectedTeam && (
                  <div className="mb-3 flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold"
                    style={{ background: "#009b9715", border: "1px solid #009b9740", color: "#009b97" }}>
                    <img src={selectedTeam.crest} alt={selectedTeam.name} className="w-5 h-5 object-contain" />
                    {selectedTeam.name}
                  </div>
                )}

                {teams.length === 0 ? (
                  <p className="text-sm text-[var(--muted-foreground)] italic">
                    No teams loaded yet. Visit the Standings page first.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                    {teams.map((team) => {
                      const selected = favoriteTeamId === team.id;
                      return (
                        <button
                          key={team.id}
                          type="button"
                          onClick={() => setFavoriteTeamId(selected ? null : team.id)}
                          title={team.name}
                          className="flex flex-col items-center gap-1.5 rounded-xl p-2.5 border-2 transition-all hover:scale-105"
                          style={selected
                            ? { borderColor: "#009b97", background: "#009b9715" }
                            : { borderColor: "transparent", background: "var(--muted)" }
                          }
                        >
                          <img src={team.crest} alt={team.name} className="w-8 h-8 object-contain" />
                          <span
                            className="text-center leading-tight line-clamp-2 font-medium"
                            style={{ fontSize: "0.65rem", color: selected ? "#009b97" : "var(--muted-foreground)" }}
                          >
                            {team.nickname ?? team.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Save */}
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-[1.01] hover:opacity-90"
                style={{ background: "linear-gradient(135deg, #009b97, #007a77)" }}
              >
                {saving ? "Saving…" : "Save Changes"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
