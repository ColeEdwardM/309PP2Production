"use client";

import { useEffect, useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { fetchThreads, Thread } from "@/lib/api/threads";
import ThreadCard from "./thread-card";
import { fetchTeams, Team } from "@/lib/api/teams";
import { fetchUsers, User } from "@/lib/api/users";

export default function ThreadList() {
  const [page, setPage] = useState(1);

  const [title, setTitle] = useState("");
  const [authorInput, setAuthorInput] = useState("");
  const [authorId, setAuthorId] = useState<number | null>(null);
  const [tag, setTag] = useState("");
  const [teamInput, setTeamInput] = useState("");
  const [teamId, setTeamId] = useState<number | null>(null);

  useEffect(() => {
    setPage(1);
  }, [title, authorId, tag, teamId]);


  const { data: teams = [] } = useQuery<Team[]>({
  queryKey: ["teams"],
  queryFn: fetchTeams,
  });

  const { data: users = [] } = useQuery<User[]>({
  queryKey: ["users"],
  queryFn: fetchUsers,
  });


useEffect(() => {
  if (authorInput.trim() === "") {
    setAuthorId(null);
    return;
  }

  const match = users.find(
    (u) => u.username.toLowerCase() === authorInput.toLowerCase()
  );

  setAuthorId(match ? match.id : null);
}, [authorInput, users]);


useEffect(() => {
  if (teamInput.trim() === "") {
    setTeamId(null);
    return;
  }

  const match = teams.find(
    (t: any) => t.name.toLowerCase() === teamInput.toLowerCase()
  );

  if (!match) {
    setTeamId(null);
    return;
  }

  setTeamId(match.id);
}, [teamInput, teams]);

  const { data, isLoading, error } = useQuery({
  queryKey: ["threads", page, title, authorId, tag, teamId],
    queryFn: () =>
      fetchThreads({
        page,
        title: title || undefined,
        authorId: authorId ?? undefined,
        tag: tag || undefined,
        teamId: teamId ?? undefined,
      }),
    placeholderData: keepPreviousData,
  });

  if (isLoading) return (
    <div className="flex justify-center py-16">
      <div className="w-7 h-7 border-4 border-[#009b97] border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (error) return <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">Failed to load threads.</p>;

  const threads: Thread[] = data?.threads ?? [];
  const totalPages = data?.totalPages ?? 1;

  const PaginationControls = () => {
        const getPageNumbers = () => {
          
        if (totalPages <= 1) return [1];
        
        const maxVisible = 5;
        const half = Math.floor(maxVisible / 2);

        let start = Math.max(1, page - half);
        let end = Math.min(totalPages, page + half);

        if (page <= half) {
          end = Math.min(totalPages, maxVisible);
        }

        if (page + half >= totalPages) {
          start = Math.max(1, totalPages - maxVisible + 1);
        }

        const range: number[] = [];
        for (let i = start; i <= end; i++) {
          range.push(i);
        }

        const pages: (number | "...")[] = [];

        // FIRST page
        if (range[0] !== 1) {
          pages.push(1);
          if (range[0] > 2) pages.push("...");
        }

        // middle range (deduped)
        for (const n of range) {
          if (!pages.includes(n)) pages.push(n);
        }

        // LAST page
        if (range[range.length - 1] !== totalPages) {
          if (range[range.length - 1] < totalPages - 1) pages.push("...");
          pages.push(totalPages);
        }

        return pages;
      };

  const btnBase = "px-3 py-1.5 rounded-lg text-sm font-medium transition";
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 py-4">
      <button
        onClick={() => setPage((p) => Math.max(1, p - 1))}
        disabled={page === 1}
        className={`${btnBase} border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        ← Prev
      </button>

      {getPageNumbers().map((p, idx) =>
        p === "..." ? (
          <span key={`ellipsis-${idx}`} className="px-1 text-[var(--muted-foreground)]">…</span>
        ) : (
          <button
            key={p}
            onClick={() => setPage(p)}
            className={`${btnBase} ${
              p === page
                ? "text-white shadow-sm"
                : "border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)]"
            }`}
            style={p === page ? { background: "#009b97" } : undefined}
          >
            {p}
          </button>
        )
      )}

      <button
        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        disabled={page === totalPages}
        className={`${btnBase} border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        Next →
      </button>
    </div>
  );
};

  const inputCls = "bg-[var(--muted)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:border-transparent transition";

  return (
    <div className="space-y-4">

      <PaginationControls />

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Search title…"
          className={inputCls}
          style={{ focusRingColor: "#009b97" } as React.CSSProperties}
        />
        <input
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder="Filter by tag…"
          className={inputCls}
        />
        <select
          value={authorId ?? ""}
          onChange={(e) => setAuthorId(e.target.value ? Number(e.target.value) : null)}
          className={inputCls}
        >
          <option value="">All authors</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>{user.username}</option>
          ))}
        </select>
        <select
          value={teamId ?? ""}
          onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : null)}
          className={inputCls}
        >
          <option value="">All teams</option>
          {teams.map((team: any) => (
            <option key={team.id} value={team.id}>{team.name}</option>
          ))}
        </select>
        <button
          onClick={() => { setTitle(""); setTag(""); setAuthorId(null); setAuthorInput(""); setTeamId(null); setTeamInput(""); }}
          className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition"
        >
          Clear
        </button>
      </div>

      <div className="grid gap-4">
        {threads.map((thread) => (
          <ThreadCard key={thread.id} thread={thread} />
        ))}
      </div>

      

        <PaginationControls />

    </div>
  );
}