"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";

type Tab = "threads" | "posts" | "replies" | "polls";

interface Team {
  id: number;
  name: string;
  nickname: string | null;
  crest: string;
}

interface ThreadItem {
  id: number;
  title: string;
  createdAt: string;
  tags: { id: number; name: string }[];
  team: { id: number; name: string } | null;
}

interface PostItem {
  id: number;
  createdAt: string;
  thread: { id: number; title: string };
  versions: { content: string }[];
}

interface PollItem {
  id: number;
  question: string;
  deadline: string;
  createdAt: string;
  post: { id: number; thread: { id: number; title: string } };
  options: { id: number; text: string; _count: { votes: number } }[];
  _count: { votes: number };
}

interface ProfileData {
  id: number;
  username: string;
  avatarUrl: string | null;
  isBanned: boolean;
  favoriteTeam: Team | null;
  followersCount: number;
  followingCount: number;
  threads: ThreadItem[];
  posts: PostItem[];
  replies: PostItem[];
  polls: PollItem[];
}

interface ActivityDay {
  date: string;
  posts: number;
  replies: number;
  total: number;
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

const INTERVALS = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "365 days", days: 365 },
] as const;

type IntervalDays = 7 | 30 | 365;

function BarChart({ activity }: { activity: ActivityDay[] }) {
  const max = Math.max(...activity.map((d) => d.total), 1);
  return (
    <div>
      <div className="flex items-end gap-1 h-36">
        {activity.map((day) => {
          const pct = (day.total / max) * 100;
          const isEmpty = day.total === 0;
          return (
            <div key={day.date} className="group relative flex-1 flex flex-col justify-end h-full">
              {isEmpty && (
                <div className="w-full rounded-sm bg-[var(--border)] opacity-50" style={{ height: "4px" }} />
              )}
              {!isEmpty && (
                <div
                  className="w-full rounded-sm transition-opacity hover:opacity-80"
                  style={{ height: `${Math.max(pct, 8)}%`, background: "#009b97" }}
                />
              )}
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block z-10 pointer-events-none">
                <div className="bg-[var(--card)] border border-[var(--border)] rounded px-2 py-1 text-xs text-[var(--foreground)] whitespace-nowrap shadow">
                  {day.date}<br />{day.posts}p · {day.replies}r
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between mt-1 text-xs text-[var(--muted-foreground)]">
        <span>{activity[0]?.date}</span>
        <span>{activity[activity.length - 1]?.date}</span>
      </div>
    </div>
  );
}

function LineChart({ activity }: { activity: ActivityDay[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const max = Math.max(...activity.map((d) => d.total), 1);
  const W = 1000;
  const H = 144;
  const PAD = 8;
  const n = activity.length;

  const points = activity.map((day, i) => ({
    x: PAD + (i / Math.max(n - 1, 1)) * (W - PAD * 2),
    y: H - PAD - (day.total / max) * (H - PAD * 2),
    ...day,
  }));

  const lineD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaD = `M ${points[0].x} ${H - PAD} ${points.map((p) => `L ${p.x} ${p.y}`).join(" ")} L ${points[n - 1].x} ${H - PAD} Z`;
  const slotW = n > 1 ? (W - PAD * 2) / (n - 1) : W;
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full overflow-visible"
        style={{ height: "144px" }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {/* Filled area */}
        <path d={areaD} fill="rgba(0,155,151,0.12)" />
        {/* Line */}
        <path d={lineD} fill="none" stroke="#009b97" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
        {/* Hover vertical line */}
        {hovered && (
          <line x1={hovered.x} y1={PAD} x2={hovered.x} y2={H - PAD} stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="3,3" />
        )}
        {/* Hover dot */}
        {hovered && (
          <circle cx={hovered.x} cy={hovered.y} r="3.5" fill="#009b97" stroke="white" strokeWidth="1.5" />
        )}
        {/* Invisible hit areas per day */}
        {points.map((p, i) => (
          <rect
            key={i}
            x={p.x - slotW / 2}
            y={0}
            width={slotW}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHoveredIdx(i)}
          />
        ))}
      </svg>

      {/* Floating tooltip */}
      {hovered && (
        <div
          className="absolute bottom-6 bg-[var(--card)] border border-[var(--border)] rounded px-2 py-1 text-xs text-[var(--foreground)] whitespace-nowrap shadow pointer-events-none -translate-x-1/2 z-10"
          style={{ left: `${(hovered.x / W) * 100}%` }}
        >
          {hovered.date}<br />{hovered.posts}p · {hovered.replies}r
        </div>
      )}

      <div className="flex justify-between mt-1 text-xs text-[var(--muted-foreground)]">
        <span>{activity[0]?.date}</span>
        <span>{activity[n - 1]?.date}</span>
      </div>
    </div>
  );
}

function ActivityChart({ activity, days }: { activity: ActivityDay[]; days: IntervalDays }) {
  if (days === 365) return <LineChart activity={activity} />;
  return <BarChart activity={activity} />;
}

export default function PublicProfilePage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [activity, setActivity] = useState<ActivityDay[]>([]);
  const [activityDays, setActivityDays] = useState<IntervalDays>(30);
  const [activityLoading, setActivityLoading] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<Tab>("threads");
  const [avatarError, setAvatarError] = useState(false);

  const loadActivity = useCallback(async (userId: number, days: IntervalDays) => {
    setActivityLoading(true);
    try {
      const to = new Date();
      const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
      const fromStr = from.toISOString().split("T")[0];
      const toStr = to.toISOString().split("T")[0];
      const res = await fetch(`/api/users/${userId}/activity?from=${fromStr}&to=${toStr}`);
      if (res.ok) {
        const data = await res.json();
        setActivity(data.activity ?? []);
      }
    } finally {
      setActivityLoading(false);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      // 1. Resolve username → user id
      const searchRes = await fetch(`/api/users/search?q=${encodeURIComponent(username)}&exact=true`);
      if (!searchRes.ok) throw new Error("Search failed");
      const searchData = await searchRes.json();
      if (!Array.isArray(searchData) || searchData.length === 0) {
        setNotFound(true);
        return;
      }
      const userId: number = searchData[0].id;
      setProfileId(userId);

      // 2. Fetch profile + activity + follow status in parallel
      const token = localStorage.getItem("token");
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const to = new Date();
      const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
      const fromStr = from.toISOString().split("T")[0];
      const toStr = to.toISOString().split("T")[0];

      const [profileRes, activityRes, statusRes] = await Promise.all([
        fetch(`/api/users/${userId}/profile`),
        fetch(`/api/users/${userId}/activity?from=${fromStr}&to=${toStr}`),
        fetch(`/api/users/${userId}/follow/status`, { headers }),
      ]);

      if (!profileRes.ok) { setNotFound(true); return; }

      const [profileData, activityData, statusData] = await Promise.all([
        profileRes.json(),
        activityRes.ok ? activityRes.json() : { activity: [] },
        statusRes.ok ? statusRes.json() : { isFollowing: false },
      ]);

      setProfile(profileData);
      setActivity(activityData.activity ?? []);
      setIsFollowing(statusData.isFollowing ?? false);
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Re-fetch activity when interval changes (skip initial load, handled by loadProfile)
  useEffect(() => {
    if (profileId === null) return;
    loadActivity(profileId, activityDays);
  }, [activityDays, profileId, loadActivity]);

  async function handleFollowToggle() {
    if (!user) { router.push("/login"); return; }
    if (!profile) return;
    const token = localStorage.getItem("token");
    setFollowLoading(true);
    try {
      const res = await fetch(`/api/users/${profile.id}/follow`, {
        method: isFollowing ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setIsFollowing(!isFollowing);
        setProfile((p) => p ? {
          ...p,
          followersCount: p.followersCount + (isFollowing ? -1 : 1),
        } : p);
      }
    } finally {
      setFollowLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
        <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: "#009b97", borderTopColor: "transparent" }} />
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--background)]">
        <p className="text-xl font-semibold text-[var(--foreground)]">User not found</p>
        <p className="text-sm text-[var(--muted-foreground)]">No user with username &ldquo;{username}&rdquo;</p>
        <Link href="/" className="mt-2 text-sm font-semibold hover:underline" style={{ color: "#009b97" }}>Go home</Link>
      </div>
    );
  }

  const isOwnProfile = user?.id === profile.id;

  return (
    <div className="min-h-screen bg-[var(--background)] py-6 md:py-10 px-4">
      <div className="max-w-2xl mx-auto flex flex-col gap-6">

        {/* Back button */}
        <div>
          <button
            onClick={() => router.back()}
            className="p-1.5 rounded-lg hover:bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            aria-label="Go back"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        </div>

        {/* Profile card */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm">
          {/* Banner */}
          <div className="h-28 relative overflow-hidden rounded-t-2xl" style={{ background: "linear-gradient(135deg, #004f4d 0%, #007a77 40%, #009b97 70%, #00b5b0 100%)" }}>
            {/* Decorative pitch circles */}
            <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)", backgroundSize: "50px 50px" }} />
            <div className="absolute right-6 top-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-white/20" />
            <div className="absolute right-10 top-1/2 -translate-y-1/2 w-32 h-32 rounded-full border border-white/10" />
          </div>

          <div className="px-4 pb-4 md:px-6 md:pb-6">
            {/* Avatar row */}
            <div className="-mt-12 mb-4 flex items-end justify-between gap-4 relative z-10">
              <div className="shrink-0">
                {profile.avatarUrl && !avatarError ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.username}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-20 h-20 rounded-full object-cover"
                    style={{ border: "4px solid var(--card)", boxShadow: "0 0 0 2px #009b97" }}
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl font-bold"
                    style={{ background: "#009b97", border: "4px solid var(--card)", boxShadow: "0 0 0 2px #009b97" }}>
                    {profile.username.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>

              {!isOwnProfile && (
                <button
                  onClick={handleFollowToggle}
                  disabled={followLoading}
                  className="px-5 py-2 rounded-xl text-sm font-bold transition-all disabled:opacity-50 hover:scale-105"
                  style={isFollowing
                    ? { background: "var(--muted)", color: "var(--foreground)", border: "1px solid var(--border)" }
                    : { background: "linear-gradient(135deg, #009b97, #007a77)", color: "white" }
                  }
                >
                  {followLoading ? "…" : isFollowing ? "✓ Following" : "+ Follow"}
                </button>
              )}
              {isOwnProfile && (
                <Link
                  href="/profile"
                  className="px-5 py-2 rounded-xl text-sm font-bold transition-all hover:scale-105 border"
                  style={{ borderColor: "#009b97", color: "#009b97" }}
                >
                  Edit Profile
                </Link>
              )}
            </div>

            {/* TODO: don't show button by default */}
            {isOwnProfile && user?.role === "ADMIN" && (
              <div className="mb-4 flex justify-end">
                <Link
                  href="/admin/moderation"
                  className="px-5 py-2 rounded-xl text-sm font-bold transition-all hover:scale-105 border"
                  style={{ borderColor: "#009b97", color: "#009b97" }}
                >
                  Moderation Panel
                </Link>
              </div>
            )}

            {/* Name + team */}
            <div className="mb-4">
              <h1 className="text-xl font-bold text-[var(--foreground)]">{profile.username}</h1>
              {profile.isBanned && (
                <span className="inline-block mt-1 px-2 py-0.5 rounded text-xs bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400">
                  Suspended
                </span>
              )}
              {profile.favoriteTeam && (
                <div className="flex items-center gap-2 mt-2">
                  <img
                    src={profile.favoriteTeam.crest}
                    alt={profile.favoriteTeam.name}
                    className="w-5 h-5 object-contain"
                  />
                  <span className="text-sm text-[var(--muted-foreground)]">
                    {profile.favoriteTeam.nickname ?? profile.favoriteTeam.name}
                  </span>
                </div>
              )}
            </div>

            {/* Stats pills */}
            <div className="flex gap-2 flex-wrap">
              {isOwnProfile ? (
                <Link href={`/users/${encodeURIComponent(profile.username)}/followers`}
                  className="flex flex-col items-center px-4 py-2 rounded-xl bg-[var(--muted)] border border-[var(--border)] hover:border-[#009b97] transition-colors">
                  <span className="text-base font-black text-[var(--foreground)]">{profile.followersCount}</span>
                  <span className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-wide">Followers</span>
                </Link>
              ) : (
                <div className="flex flex-col items-center px-4 py-2 rounded-xl bg-[var(--muted)] border border-[var(--border)]">
                  <span className="text-base font-black text-[var(--foreground)]">{profile.followersCount}</span>
                  <span className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-wide">Followers</span>
                </div>
              )}
              {isOwnProfile ? (
                <Link href={`/users/${encodeURIComponent(profile.username)}/following`}
                  className="flex flex-col items-center px-4 py-2 rounded-xl bg-[var(--muted)] border border-[var(--border)] hover:border-[#009b97] transition-colors">
                  <span className="text-base font-black text-[var(--foreground)]">{profile.followingCount}</span>
                  <span className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-wide">Following</span>
                </Link>
              ) : (
                <div className="flex flex-col items-center px-4 py-2 rounded-xl bg-[var(--muted)] border border-[var(--border)]">
                  <span className="text-base font-black text-[var(--foreground)]">{profile.followingCount}</span>
                  <span className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-wide">Following</span>
                </div>
              )}
              <div className="flex flex-col items-center px-4 py-2 rounded-xl bg-[var(--muted)] border border-[var(--border)]">
                <span className="text-base font-black text-[var(--foreground)]">{profile.threads.length + profile.posts.length + profile.replies.length}</span>
                <span className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-wide">Posts</span>
              </div>
              <div className="flex flex-col items-center px-4 py-2 rounded-xl bg-[var(--muted)] border border-[var(--border)]">
                <span className="text-base font-black text-[var(--foreground)]">{profile.polls.length}</span>
                <span className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-wide">Polls</span>
              </div>
            </div>
          </div>
        </div>

        {/* Activity chart */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-5 rounded-full" style={{ background: "#009b97" }} />
              <h2 className="text-sm font-semibold text-[var(--foreground)]">
                Activity
                {activityLoading && (
                  <span className="ml-2 inline-block w-3 h-3 border-2 border-t-transparent rounded-full animate-spin align-middle" style={{ borderColor: "#009b97", borderTopColor: "transparent" }} />
                )}
              </h2>
            </div>
            <div className="flex items-center gap-1 bg-[var(--muted)] rounded-lg p-0.5">
              {INTERVALS.map(({ label, days }) => (
                <button
                  key={days}
                  onClick={() => setActivityDays(days)}
                  className="px-2.5 py-1 rounded-md text-xs font-medium transition-all"
                  style={activityDays === days
                    ? { background: "#009b97", color: "white" }
                    : { color: "var(--muted-foreground)" }
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {activity.length > 0 ? (
            <ActivityChart activity={activity} days={activityDays} />
          ) : (
            <p className="text-sm text-[var(--muted-foreground)] italic">No activity data available.</p>
          )}
          <div className="flex items-center gap-4 mt-3 text-xs text-[var(--muted-foreground)]">
            <span>
              <span className="inline-block w-2 h-2 rounded-sm mr-1" style={{ background: "#009b97" }} />
              Posts &amp; Replies
            </span>
          </div>
        </div>

        {/* Tabs: Threads / Posts / Replies */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm overflow-hidden">
          <div className="h-1" style={{ background: "linear-gradient(90deg, #009b97, #e85d04)" }} />
          <div className="flex border-b border-[var(--border)]">
            {(["threads", "posts", "replies", "polls"] as Tab[]).map((t) => {
              const count = t === "threads" ? profile.threads.length
                : t === "posts" ? profile.posts.length
                : t === "replies" ? profile.replies.length
                : profile.polls.length;
              return (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`flex-1 py-3 text-sm font-medium capitalize transition-colors ${
                    tab === t
                      ? "bg-[var(--card)]"
                      : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] bg-[var(--muted)]"
                  }`}
                  style={tab === t ? { color: "#009b97", borderBottom: "2px solid #009b97" } : {}}
                >
                  {t}{" "}
                  <span className="text-xs opacity-70">({count})</span>
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-[var(--border)]">
            {tab === "threads" && (
              profile.threads.length === 0 ? (
                <EmptyState text="No threads yet" />
              ) : (
                profile.threads.map((thread) => (
                  <Link
                    key={thread.id}
                    href={`/forums/${thread.id}`}
                    className="block px-5 py-4 hover:bg-[var(--muted)] transition"
                  >
                    <p className="text-sm font-medium text-[var(--foreground)] truncate">{thread.title}</p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-xs text-[var(--muted-foreground)]">{timeAgo(thread.createdAt)}</span>
                      {thread.team && (
                        <span className="text-xs px-1.5 py-0.5 rounded-full font-medium" style={{ backgroundColor: "#009b9718", color: "#009b97" }}>
                          {thread.team.name}
                        </span>
                      )}
                      {thread.tags.map((tag) => (
                        <span key={tag.id} className="text-xs px-1.5 py-0.5 rounded bg-[var(--muted)] text-[var(--muted-foreground)]">
                          #{tag.name}
                        </span>
                      ))}
                    </div>
                  </Link>
                ))
              )
            )}

            {tab === "posts" && (
              profile.posts.length === 0 ? (
                <EmptyState text="No posts yet" />
              ) : (
                profile.posts.map((post) => (
                  <Link
                    key={post.id}
                    href={`/forums/${post.thread.id}`}
                    className="block px-5 py-4 hover:bg-[var(--muted)] transition"
                  >
                    <p className="text-xs text-[var(--muted-foreground)] mb-1">in {post.thread.title}</p>
                    <p className="text-sm text-[var(--foreground)] line-clamp-2">
                      {post.versions[0]?.content ?? "-"}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)] mt-1">{timeAgo(post.createdAt)}</p>
                  </Link>
                ))
              )
            )}

            {tab === "replies" && (
              profile.replies.length === 0 ? (
                <EmptyState text="No replies yet" />
              ) : (
                profile.replies.map((reply) => (
                  <Link
                    key={reply.id}
                    href={`/forums/${reply.thread.id}`}
                    className="block px-5 py-4 hover:bg-[var(--muted)] transition"
                  >
                    <p className="text-xs text-[var(--muted-foreground)] mb-1">reply in {reply.thread.title}</p>
                    <p className="text-sm text-[var(--foreground)] line-clamp-2">
                      {reply.versions[0]?.content ?? "-"}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)] mt-1">{timeAgo(reply.createdAt)}</p>
                  </Link>
                ))
              )
            )}

            {tab === "polls" && (
              profile.polls.length === 0 ? (
                <EmptyState text="No polls yet" />
              ) : (
                profile.polls.map((poll) => {
                  const totalVotes = poll._count.votes;
                  const expired = new Date(poll.deadline) < new Date();
                  const topOption = poll.options.reduce(
                    (best, option) => (option._count.votes > best._count.votes ? option : best),
                    poll.options[0]
                  );

                  return (
                    <Link
                      key={poll.id}
                      href={`/forums/${poll.post.thread.id}`}
                      className="block px-5 py-4 hover:bg-[var(--muted)] transition group"
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <p className="text-sm font-semibold text-[var(--foreground)] group-hover:text-[#009b97] transition-colors line-clamp-2">
                          {poll.question}
                        </p>
                        <span
                          className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={expired
                            ? { background: "var(--muted)", color: "var(--muted-foreground)" }
                            : { background: "#009b9718", color: "#009b97" }
                          }
                        >
                          {expired ? "Closed" : "Open"}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--muted-foreground)] mb-2">in {poll.post.thread.title}</p>
                      <div className="flex flex-col gap-1 mb-2">
                        {poll.options.slice(0, 3).map((option) => {
                          const pct = totalVotes > 0 ? Math.round((option._count.votes / totalVotes) * 100) : 0;
                          const isTop = option.id === topOption.id && totalVotes > 0;

                          return (
                            <div key={option.id}>
                              <div className="flex items-center justify-between text-xs mb-0.5">
                                <span className="text-[var(--foreground)] truncate max-w-[70%]">{option.text}</span>
                                <span className="font-semibold" style={{ color: isTop ? "#009b97" : "var(--muted-foreground)" }}>
                                  {pct}%
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{ width: `${pct}%`, background: isTop ? "#009b97" : "var(--muted-foreground)" }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                        <span>{totalVotes} vote{totalVotes !== 1 ? "s" : ""}</span>
                        <span>.</span>
                        <span>{expired ? "Ended" : "Ends"} {timeAgo(poll.deadline)}</span>
                        <span>.</span>
                        <span>{timeAgo(poll.createdAt)}</span>
                      </div>
                    </Link>
                  );
                })
              )
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="px-5 py-8 text-center text-sm text-[var(--muted-foreground)] italic">
      {text}
    </div>
  );
}
