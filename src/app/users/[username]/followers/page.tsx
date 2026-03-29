"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";

interface FollowEntry {
  followId: number;
  followedAt: string;
  user: { id: number; username: string; avatarUrl: string | null };
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function FollowersPage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [profileId, setProfileId] = useState<number | null>(null);
  const [followers, setFollowers] = useState<FollowEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  useEffect(() => {
    async function load() {
      const token = localStorage.getItem("token");
      if (!token) { router.replace("/login"); return; }

      setLoading(true);
      try {
        // Resolve username → id
        const searchRes = await fetch(`/api/users/search?q=${encodeURIComponent(username)}&exact=true`);
        if (!searchRes.ok) { setNotFound(true); return; }
        const searchData = await searchRes.json();
        if (!Array.isArray(searchData) || searchData.length === 0) { setNotFound(true); return; }
        const uid: number = searchData[0].id;
        setProfileId(uid);

        const res = await fetch(`/api/users/${uid}/follow/followers`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) { router.replace("/login"); return; }
        if (res.status === 403) { setNotFound(true); return; }
        if (!res.ok) { setNotFound(true); return; }
        setFollowers(await res.json());
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [username, router]);

  async function handleRemove(followerId: number) {
    if (!profileId) return;
    const token = localStorage.getItem("token");
    setRemovingId(followerId);
    try {
      const res = await fetch(`/api/users/${profileId}/follow/followers`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ followerId }),
      });
      if (res.ok) {
        setFollowers((prev) => prev.filter((f) => f.user.id !== followerId));
      }
    } finally {
      setRemovingId(null);
    }
  }

  const isOwnProfile = user?.id === profileId;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--background)]">
        <p className="text-xl font-semibold text-[var(--foreground)]">Not available</p>
        <p className="text-sm text-[var(--muted-foreground)]">You can only view your own followers list.</p>
        <Link href="/" className="text-sm text-blue-600 hover:underline">Go home</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] py-10 px-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => router.back()}
            className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            aria-label="Back to profile"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 className="text-xl font-bold text-[var(--foreground)]">Followers</h1>
            <p className="text-sm text-[var(--muted-foreground)]">{username}</p>
          </div>
        </div>

        {/* List */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-sm">
          {followers.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[var(--muted-foreground)] italic">
              No followers yet
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {followers.map((entry) => (
                <li key={entry.followId} className="flex items-center justify-between px-5 py-3 hover:bg-[var(--muted)] transition">
                  <Link
                    href={`/users/${encodeURIComponent(entry.user.username)}`}
                    className="flex items-center gap-3 min-w-0"
                  >
                    {entry.user.avatarUrl ? (
                      <img
                        src={entry.user.avatarUrl}
                        alt={entry.user.username}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-bold shrink-0">
                        {entry.user.username.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--foreground)] truncate">{entry.user.username}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">followed {timeAgo(entry.followedAt)}</p>
                    </div>
                  </Link>

                  {isOwnProfile && (
                    <button
                      onClick={() => handleRemove(entry.user.id)}
                      disabled={removingId === entry.user.id}
                      className="ml-4 shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border)] text-[var(--muted-foreground)] hover:border-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors disabled:opacity-50"
                    >
                      {removingId === entry.user.id ? "…" : "Remove"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
