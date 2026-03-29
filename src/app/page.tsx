"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { fetchMatches, Match } from "@/lib/api/matches";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Actor {
  id: number;
  username: string | null;
  avatarUrl: string | null;
}

interface FollowedActivityItem {
  type: "followed_activity";
  threadId: number;
  threadTitle: string;
  latestAt: string;
  postCount: number;
  replyCount: number;
  actors: Actor[];
  preview: string | undefined;
}

interface RepliesToMeItem {
  type: "replies_to_me";
  myPostId: number;
  threadId: number;
  threadTitle: string;
  latestAt: string;
  replyCount: number;
  actors: Actor[];
  latestPreview: string | undefined;
}

interface TeamThread {
  id: number;
  title: string;
  createdAt: string;
  author: { id: number; username: string };
  _count: { posts: number };
}

interface TeamMatch {
  id: number;
  startTime: string;
  homeGoals: number | null;
  awayGoals: number | null;
  winner: number | null;
  homeTeam: { id: number; name: string; crest: string };
  awayTeam: { id: number; name: string; crest: string };
}

interface FeedData {
  repliesToMe: {
    items: RepliesToMeItem[];
    hasMore: boolean;
    total: number;
  };
  followedActivity: {
    items: FollowedActivityItem[];
    hasMore: boolean;
    total: number;
  };
  teamActivity: {
    team: { id: number; name: string; crest: string; nickname: string | null } | null;
    threads: TeamThread[];
    matches: TeamMatch[];
  };
  digestPost: {
    content: string;
    generatedAt: string;
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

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

function AvatarStack({ actors }: { actors: Actor[] }) {
  const shown = actors.slice(0, 3);
  const extra = actors.length - shown.length;
  return (
    <div className="flex -space-x-2">
      {shown.map((a) =>
        a.avatarUrl ? (
          <img key={a.id} src={a.avatarUrl} alt={a.username ?? ""} referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-full object-cover border-2 border-[var(--card)]" />
        ) : (
          <div key={a.id}
            className="w-6 h-6 rounded-full bg-blue-600 border-2 border-[var(--card)] flex items-center justify-center text-white text-[10px] font-bold">
            {(a.username ?? "?").charAt(0).toUpperCase()}
          </div>
        )
      )}
      {extra > 0 && (
        <div className="w-6 h-6 rounded-full bg-[var(--muted)] border-2 border-[var(--card)] flex items-center justify-center text-[10px] text-[var(--muted-foreground)] font-medium">
          +{extra}
        </div>
      )}
    </div>
  );
}

function actorNames(actors: Actor[]) {
  if (actors.length === 0) return "Someone";
  if (actors.length === 1) return actors[0].username ?? "Someone";
  if (actors.length === 2) return `${actors[0].username} & ${actors[1].username}`;
  return `${actors[0].username} & ${actors.length - 1} others`;
}

// ── Feed cards ────────────────────────────────────────────────────────────────

function FollowedCard({ item }: { item: FollowedActivityItem }) {
  const parts: string[] = [];
  if (item.postCount > 0) parts.push(`${item.postCount} post${item.postCount > 1 ? "s" : ""}`);
  if (item.replyCount > 0) parts.push(`${item.replyCount} repl${item.replyCount > 1 ? "ies" : "y"}`);

  return (
    <Link href={`/forums/${item.threadId}`} className="block group">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 hover:border-[#009b97] hover:shadow-md transition-all">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#009b9720" }}>
            <svg className="w-4 h-4" style={{ color: "#009b97" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 8h2a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2v-8a2 2 0 012-2h2m10-4H7a2 2 0 00-2 2v0a2 2 0 002 2h10a2 2 0 002-2v0a2 2 0 00-2-2z" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <AvatarStack actors={item.actors} />
              <p className="text-xs text-[var(--muted-foreground)] truncate">
                <span className="font-semibold text-[var(--foreground)]">{actorNames(item.actors)}</span>
                {" "}active in
              </p>
            </div>
            <p className="text-sm font-semibold text-[var(--foreground)] truncate group-hover:text-[#009b97] transition-colors">
              {item.threadTitle}
            </p>
            {item.preview && (
              <p className="text-xs text-[var(--muted-foreground)] mt-1 line-clamp-1">{item.preview}</p>
            )}
            <div className="flex items-center gap-2 mt-2 text-xs text-[var(--muted-foreground)]">
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium" style={{ backgroundColor: "#009b9718", color: "#009b97" }}>{parts.join(" · ")}</span>
              <span>·</span>
              <span>{timeAgo(item.latestAt)}</span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

function RepliesCard({ item }: { item: RepliesToMeItem }) {
  return (
    <Link href={`/forums/${item.threadId}`} className="block group">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 hover:border-[#e85d04] hover:shadow-md transition-all">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#e85d0420" }}>
            <svg className="w-4 h-4" style={{ color: "#e85d04" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <AvatarStack actors={item.actors} />
              <p className="text-xs text-[var(--muted-foreground)] truncate">
                <span className="font-semibold text-[var(--foreground)]">{actorNames(item.actors)}</span>
                {" "}replied to your post
              </p>
            </div>
            <p className="text-sm font-semibold text-[var(--foreground)] truncate group-hover:text-[#e85d04] transition-colors">
              {item.threadTitle}
            </p>
            {item.latestPreview && (
              <p className="text-xs text-[var(--muted-foreground)] mt-1 line-clamp-1">{item.latestPreview}</p>
            )}
            <div className="flex items-center gap-2 mt-2 text-xs text-[var(--muted-foreground)]">
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium" style={{ backgroundColor: "#e85d0418", color: "#e85d04" }}>{item.replyCount} repl{item.replyCount > 1 ? "ies" : "y"}</span>
              <span>·</span>
              <span>{timeAgo(item.latestAt)}</span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

// ── AI Digest card ───────────────────────────────────────────────────────────

function DigestCard({ digestPost }: { digestPost: FeedData["digestPost"] }) {
  const isEmpty = !digestPost.content || digestPost.content.trim() === "";
  const timeLabel = timeAgo(digestPost.generatedAt);

  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden">
      <div className="h-1 w-full" style={{ background: "linear-gradient(90deg, #7c3aed, #a855f7, #ec4899)" }} />
      <div className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "linear-gradient(135deg, #7c3aed20, #a855f720)" }}>
            <svg className="w-4 h-4" style={{ color: "#a855f7" }} fill="none" stroke="currentColor"
              strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423L16.5 15.75l.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "#a855f7" }}>AI Daily Digest</p>
          </div>
          <span className="ml-auto text-[10px] text-[var(--muted-foreground)]">{timeLabel}</span>
        </div>
        {isEmpty ? (
          <div className="flex items-center gap-2 rounded-lg px-3 py-2.5 border" style={{ backgroundColor: "#ef444410", borderColor: "#ef444440" }}>
            <svg className="w-4 h-4 shrink-0" style={{ color: "#ef4444" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
            <p className="text-xs" style={{ color: "#ef4444" }}>Could not generate a digest at this time. Try again later.</p>
          </div>
        ) : (
          <p className="text-sm text-[var(--foreground)] leading-relaxed whitespace-pre-line">{digestPost.content}</p>
        )}
      </div>
    </div>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────────────

function FeedSection({
  title,
  icon,
  count,
  children,
  emptyText,
  accentColor = "#009b97",
}: {
  title: string;
  icon: React.ReactNode;
  count: number;
  children: React.ReactNode;
  emptyText: string;
  accentColor?: string;
}) {
  return (
    <div>
      {/* Section header */}
      <div className="flex items-center gap-2 mb-3">
        <div className="w-1 h-5 rounded-full shrink-0" style={{ background: accentColor }} />
        {icon}
        <h2 className="text-sm font-bold text-[var(--foreground)]">{title}</h2>
      </div>

      {count === 0 ? (
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl px-5 py-6 text-center text-sm text-[var(--muted-foreground)] italic">
          {emptyText}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {children}
        </div>
      )}
    </div>
  );
}

// ── Team sidebar ──────────────────────────────────────────────────────────────

function TeamSidebar({ teamActivity }: { teamActivity: FeedData["teamActivity"] }) {
  const { team, threads, matches } = teamActivity;

  if (!team) {
    return (
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-5">
        <p className="text-sm text-[var(--muted-foreground)]">
          Set a favorite team on your{" "}
          <Link href="/profile" className="font-semibold hover:underline" style={{ color: "#009b97" }}>profile</Link>{" "}
          to see team updates here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Team header */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden">
        <div className="h-1.5 w-full" style={{ background: "linear-gradient(90deg, #009b97, #e85d04)" }} />
        <div className="p-4 flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[var(--muted)] flex items-center justify-center shrink-0">
            <img src={team.crest} alt={team.name} className="w-9 h-9 object-contain" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "#009b97" }}>Your Team</p>
            <p className="text-sm font-bold text-[var(--foreground)]">{team.nickname ?? team.name}</p>
          </div>
        </div>
      </div>

      {/* Recent matches */}
      {matches.length > 0 && (
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden">
          <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider px-4 py-2.5 border-b border-[var(--border)]">
            Recent Matches
          </p>
          <div className="divide-y divide-[var(--border)] max-h-80 overflow-y-auto">
            {matches.map((m) => {
              const date = new Date(m.startTime).toLocaleDateString(undefined, { month: "short", day: "numeric" });
              return (
                <div key={m.id} className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <div className="flex items-center gap-1 min-w-0 flex-1">
                      <img src={m.homeTeam.crest} alt={m.homeTeam.name} className="w-4 h-4 object-contain shrink-0" />
                      <span className="text-xs text-[var(--foreground)] truncate">{m.homeTeam.name}</span>
                      <span className="text-xs font-bold text-[var(--foreground)] tabular-nums ml-auto pl-1">{m.homeGoals}</span>
                    </div>
                    <span className="text-[10px] text-[var(--muted-foreground)] shrink-0 px-1">vs</span>
                    <div className="flex items-center gap-1 min-w-0 flex-1 justify-end">
                      <span className="text-xs font-bold text-[var(--foreground)] tabular-nums mr-auto pr-1">{m.awayGoals}</span>
                      <span className="text-xs text-[var(--foreground)] truncate">{m.awayTeam.name}</span>
                      <img src={m.awayTeam.crest} alt={m.awayTeam.name} className="w-4 h-4 object-contain shrink-0" />
                    </div>
                  </div>
                  <p className="text-[10px] text-[var(--muted-foreground)] text-center mt-0.5">Final · {date}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent threads */}
      {threads.length > 0 && (
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden">
          <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider px-4 py-2.5 border-b border-[var(--border)]">
            Team Threads
          </p>
          <div className="divide-y divide-[var(--border)]">
            {threads.map((t) => (
              <Link key={t.id} href={`/forums/${t.id}`}
                className="block px-4 py-3 hover:bg-[var(--muted)] transition-colors">
                <p className="text-xs font-medium text-[var(--foreground)] line-clamp-2">{t.title}</p>
                <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">
                  {t._count.posts} posts · {timeAgo(t.createdAt)}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Landing page ──────────────────────────────────────────────────────────────

interface LandingThread {
  id: number;
  title: string;
  createdAt: string;
  author: { id: number; username: string };
  team: { id: number; name: string } | null;
  match: { id: number; homeTeam: string; awayTeam: string; startTime: string } | null;
  tags: { id: number; name: string }[];
}

function ScoreTicker({ matches }: { matches: Match[] }) {
  if (matches.length === 0) return null;
  // triplicate so the loop is seamless regardless of how many matches there are
  const items = [...matches, ...matches, ...matches];
  return (
    <div className="overflow-hidden border-t border-b border-white/10 py-2.5 mt-8">
      <div className="flex gap-3 animate-ticker w-max">
        {items.map((m, i) => (
          <div key={i} className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 shrink-0">
            <img src={m.homeTeam.crest} className="w-4 h-4 object-contain" alt="" />
            <span className="text-white text-xs font-bold tabular-nums">{m.homeGoals ?? "–"}</span>
            <span className="text-white/40 text-xs">:</span>
            <span className="text-white text-xs font-bold tabular-nums">{m.awayGoals ?? "–"}</span>
            <img src={m.awayTeam.crest} className="w-4 h-4 object-contain" alt="" />
            <span className="text-white/45 text-[10px] ml-0.5 hidden sm:inline">
              {m.homeTeam.name} · {m.awayTeam.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LandingMatchCard({ match }: { match: Match }) {
  const hasScore = match.homeGoals != null && match.awayGoals != null;
  const date = new Date(match.startTime).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden">
      <div className={`text-center text-[10px] font-bold tracking-widest uppercase py-1.5 ${
        hasScore ? "bg-emerald-600 text-white" : "bg-[var(--muted)] text-[var(--muted-foreground)]"
      }`}>
        {hasScore ? "Full Time" : date}
      </div>
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex flex-col items-center gap-1.5 flex-1">
          <img src={match.homeTeam.crest} alt={match.homeTeam.name} className="w-10 h-10 object-contain" />
          <span className="text-xs font-semibold text-[var(--foreground)] text-center line-clamp-1 w-full">{match.homeTeam.name}</span>
        </div>
        <div className="px-3 shrink-0 text-center">
          {hasScore ? (
            <span className="text-2xl font-black text-[var(--foreground)] tabular-nums">{match.homeGoals} – {match.awayGoals}</span>
          ) : (
            <span className="text-base font-bold text-[var(--muted-foreground)]">vs</span>
          )}
        </div>
        <div className="flex flex-col items-center gap-1.5 flex-1">
          <img src={match.awayTeam.crest} alt={match.awayTeam.name} className="w-10 h-10 object-contain" />
          <span className="text-xs font-semibold text-[var(--foreground)] text-center line-clamp-1 w-full">{match.awayTeam.name}</span>
        </div>
      </div>
    </div>
  );
}

function LandingThreadCard({ thread }: { thread: LandingThread }) {
  const isMatch = !!thread.match;
  const isTeam = !!thread.team && !thread.match;
  return (
    <Link href={`/forums/${thread.id}`} className="group">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4 hover:border-[var(--brand-teal)] transition-all" style={{ "--brand-teal": "#009b97" } as React.CSSProperties}>
        <div className="flex items-center gap-2 mb-2">
          {isMatch ? (
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">⚽ Match</span>
          ) : isTeam ? (
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">Team</span>
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">General</span>
          )}
          <span className="text-xs text-[var(--muted-foreground)] ml-auto">{timeAgo(thread.createdAt)}</span>
        </div>
        <p className="text-sm font-semibold text-[var(--foreground)] group-hover:text-[#009b97] transition-colors line-clamp-2 mb-2">
          {thread.title}
        </p>
        {isMatch && (
          <p className="text-xs text-[var(--muted-foreground)] mb-2">{thread.match!.homeTeam} vs {thread.match!.awayTeam}</p>
        )}
        <div className="flex items-center justify-between">
          <span className="text-xs text-[var(--muted-foreground)]">by {thread.author?.username ?? "Unknown"}</span>
          <div className="flex gap-1">
            {thread.tags.slice(0, 2).map((tag) => (
              <span key={tag.id} className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: "#009b9718", color: "#009b97" }}>
                #{tag.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Link>
  );
}

function LandingPage() {
  const [recent, setRecent] = useState<Match[]>([]);
  const [threads, setThreads] = useState<LandingThread[]>([]);

  useEffect(() => {
    fetchMatches().then((data) => setRecent(data.recent.slice(0, 8))).catch(() => {});
    fetch("/api/threads?page=1")
      .then((r) => r.json())
      .then((d) => setThreads(d.threads?.slice(0, 4) ?? []))
      .catch(() => {});
  }, []);

  return (
    <main>
      {/* ── Hero ── */}
      <section
        className="relative overflow-hidden text-white"
        style={{
          backgroundImage: "url('/homepage bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {/* Dark overlay so text stays readable */}
        <div className="absolute inset-0 bg-black/60" />

        <div className="relative max-w-4xl mx-auto px-4 pt-20 pb-10 text-center">
          <img src="/logo.png" alt="SportsDeck" className="h-20 md:h-28 w-auto object-contain mx-auto mb-6 drop-shadow-xl" />
          <h1 className="text-3xl md:text-5xl font-black mb-4 leading-tight tracking-tight">
            The Home of{" "}
            <span style={{ color: "#009b97" }}>Premier League</span>{" "}
            Discussion
          </h1>
          <p className="text-base md:text-lg text-white/65 max-w-xl mx-auto mb-8">
            Match threads, fan debates, live scores and highlights — all in one place.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href="/login"
              className="px-7 py-3 rounded-xl font-bold text-sm text-white transition-all hover:scale-105 shadow-lg"
              style={{ background: "linear-gradient(135deg, #009b97, #007a77)" }}
            >
              Join the Community
            </Link>
            <Link href="/forums" className="px-7 py-3 rounded-xl font-bold text-sm border-2 border-white/20 text-white hover:bg-white/10 transition-all">
              Browse Discussions
            </Link>
            <Link href="/matches" className="px-7 py-3 rounded-xl font-bold text-sm border-2 border-white/20 text-white hover:bg-white/10 transition-all">
              View Fixtures
            </Link>
          </div>
        </div>

        <ScoreTicker matches={recent} />
      </section>

      {/* ── Highlights ── */}
      <section className="py-12 px-4 bg-[var(--background)]">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-7 rounded-full" style={{ background: "#e85d04" }} />
            <h2 className="text-xl md:text-2xl font-black text-[var(--foreground)]">Latest Highlights</h2>
            <span className="text-xs font-black px-2 py-0.5 rounded text-white" style={{ background: "#e85d04" }}>PL</span>
          </div>
          <div className="aspect-video rounded-2xl overflow-hidden shadow-2xl border border-[var(--border)]">
            <iframe
              src="https://www.youtube.com/embed/72Mi_6Wn1xk"
              title="Premier League Highlights"
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      </section>

      {/* ── Results + Discussions ── */}
      <section className="py-12 px-4 bg-[var(--muted)]">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-10">
          {/* Recent results */}
          <div>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-1 h-7 rounded-full" style={{ background: "#009b97" }} />
              <h2 className="text-xl font-black text-[var(--foreground)]">Recent Results</h2>
            </div>
            {recent.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">No results yet.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {recent.slice(0, 5).map((m) => <LandingMatchCard key={m.id} match={m} />)}
              </div>
            )}
            <Link href="/matches" className="mt-4 inline-block text-sm font-semibold hover:underline" style={{ color: "#009b97" }}>
              View all fixtures →
            </Link>
          </div>

          {/* Latest discussions */}
          <div>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-1 h-7 rounded-full" style={{ background: "#e85d04" }} />
              <h2 className="text-xl font-black text-[var(--foreground)]">Latest Discussions</h2>
            </div>
            {threads.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">No discussions yet.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {threads.map((t) => <LandingThreadCard key={t.id} thread={t} />)}
              </div>
            )}
            <Link href="/forums" className="mt-4 inline-block text-sm font-semibold hover:underline" style={{ color: "#e85d04" }}>
              Join the conversation →
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function Home() {
  const { user } = useAuth();
  const [feedData, setFeedData] = useState<FeedData | null>(null);
  const [loading, setLoading] = useState(false);

  const loadFeed = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/users/${user.id}/feed`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      setFeedData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) loadFeed();
  }, [user, loadFeed]);

  if (!user) return <LandingPage />;

  const initial = user.username.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[var(--background)]">
      {/* Greeting banner */}
      <div className="relative overflow-hidden" style={{ background: "linear-gradient(135deg, #007a77 0%, #009b97 50%, #00b5b0 100%)" }}>
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: "radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)", backgroundSize: "60px 60px" }} />
        <div className="relative max-w-5xl mx-auto px-4 py-6 md:py-8 flex items-center gap-4">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} referrerPolicy="no-referrer" alt={user.username}
              className="w-12 h-12 rounded-full object-cover border-2 border-white/40 shrink-0" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-white/20 border-2 border-white/40 flex items-center justify-center text-white text-xl font-black shrink-0">
              {initial}
            </div>
          )}
          <div>
            <p className="text-white/70 text-xs font-medium uppercase tracking-widest">Welcome back</p>
            <h1 className="text-lg md:text-xl font-black text-white leading-tight">{user.username}</h1>
          </div>
          <div className="ml-auto hidden sm:block">
            <span className="text-white/50 text-xs">Your personal feed</span>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6 md:py-8">

        <div className="flex flex-col md:flex-row gap-6 items-start">
          {/* Main feed */}
          <div className="flex-1 min-w-0 flex flex-col gap-8 w-full">
            {loading && (
              <div className="flex justify-center py-16">
                <div className="w-7 h-7 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: "#009b97", borderTopColor: "transparent" }} />
              </div>
            )}

            {!loading && feedData && (
              <>
                {/* AI Digest */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-1 h-5 rounded-full shrink-0" style={{ background: "#a855f7" }} />
                    <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: "#a855f720" }}>
                      <svg className="w-3 h-3" style={{ color: "#a855f7" }} fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423L16.5 15.75l.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" />
                      </svg>
                    </div>
                    <h2 className="text-sm font-bold text-[var(--foreground)]">Your Daily Digest</h2>
                  </div>
                  <DigestCard digestPost={feedData.digestPost} />
                </div>

                {/* Divider */}
                <div className="border-t border-[var(--border)]" />

                {/* Replies to you */}
                <FeedSection
                  title="Replies to You"
                  icon={
                    <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: "#e85d0420" }}>
                      <svg className="w-3 h-3" style={{ color: "#e85d04" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                      </svg>
                    </div>
                  }
                  count={feedData.repliesToMe.total}
                  emptyText="No one has replied to your posts yet."
                  accentColor="#e85d04"
                >
                  {feedData.repliesToMe.items.map((item) => (
                    <RepliesCard key={`r-${item.myPostId}`} item={item} />
                  ))}
                </FeedSection>

                {/* Divider */}
                <div className="border-t border-[var(--border)]" />

                {/* Following activity */}
                <FeedSection
                  title="From People You Follow"
                  icon={
                    <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: "#009b9720" }}>
                      <svg className="w-3 h-3" style={{ color: "#009b97" }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0" />
                      </svg>
                    </div>
                  }
                  count={feedData.followedActivity.total}
                  emptyText="Follow users to see their activity here."
                >
                  {feedData.followedActivity.items.map((item) => (
                    <FollowedCard key={`f-${item.threadId}`} item={item} />
                  ))}
                </FeedSection>
              </>
            )}

            {!loading && !feedData && (
              <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-8 text-center">
                <p className="text-sm text-[var(--muted-foreground)]">Could not load feed.</p>
              </div>
            )}
          </div>

          {/* Team sidebar */}
          <div className="w-full md:w-72 md:shrink-0">
            {feedData && <TeamSidebar teamActivity={feedData.teamActivity} />}
            {!feedData && loading && (
              <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 flex justify-center">
                <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: "#009b97", borderTopColor: "transparent" }} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
