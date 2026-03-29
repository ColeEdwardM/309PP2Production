"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createThread } from "@/lib/api/threads";
import { useAuth } from "@/providers/auth-provider";
import { useQuery } from "@tanstack/react-query";
import { fetchTeams } from "@/lib/api/teams";
import { fetchMatches, Match, MatchesResponse } from "@/lib/api/matches";

export default function CreateThreadForm() {

  const { user } = useAuth();
  if (!user) return <p>Please log in to create a thread</p>;


  const router = useRouter();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  const [teamId, setTeamId] = useState<number | null>(null);
  const [matchId, setMatchId] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: teams = [] } = useQuery({
    queryKey: ["teams"],
    queryFn: fetchTeams,
    });

    const { data } = useQuery<MatchesResponse>({
    queryKey: ["matches"],
    queryFn: fetchMatches,
    });

    const upcomingMatches = data?.upcoming ?? [];
    const recentMatches = data?.recent ?? [];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setLoading(true);
    setError(null);

    try {
      const thread = await createThread({
        title,
        content,
        tags: tags ? tags.split(",").map(t => t.trim()) : [],
        teamId: teamId ? Number(teamId) : null,
        matchId: matchId ? Number(matchId) : null,
      });

      // redirect to new thread
      router.push(`/forums/${thread.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">

      {/* TITLE */}
      <input
        placeholder="Thread title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#009b97] focus:border-transparent transition-shadow"
      />

      {/* CONTENT */}
      <textarea
        placeholder="Write the first post..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={5}
        className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#009b97] focus:border-transparent transition-shadow resize-none"
      />

      {/* TAGS */}
      <input
        placeholder="Tags (comma separated)"
        value={tags}
        onChange={(e) => setTags(e.target.value)}
        className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#009b97] focus:border-transparent transition-shadow"
      />

      {/* TEAM + MATCH row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

        {/* TEAM */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Team <span className="normal-case font-normal">(optional)</span>
          </label>
          <select
            value={teamId ?? ""}
            onChange={(e) => {
              const value = e.target.value ? Number(e.target.value) : null;
              setTeamId(value);
              if (value) setMatchId(null);
            }}
            className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#009b97] focus:border-transparent transition-shadow"
          >
            <option value="">None</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </div>

        {/* MATCH */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Match <span className="normal-case font-normal">(optional)</span>
          </label>
          <select
            value={matchId ?? ""}
            onChange={(e) => {
              const value = e.target.value ? Number(e.target.value) : null;
              setMatchId(value);
              if (value) setTeamId(null);
            }}
            className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#009b97] focus:border-transparent transition-shadow"
          >
            <option value="">None</option>
            <optgroup label="Upcoming Matches">
              {upcomingMatches.map((match: Match) => (
                <option key={match.id} value={match.id}>
                  {match.homeTeam.name} vs {match.awayTeam.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Recent Matches">
              {recentMatches.map((match: Match) => (
                <option key={match.id} value={match.id}>
                  {match.homeTeam.name} vs {match.awayTeam.name}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

      </div>

      {/* ERROR */}
      {error && (
        <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {/* SUBMIT */}
      <div className="flex justify-end pt-1">
        <button
          type="submit"
          disabled={loading}
          className="bg-[#009b97] hover:bg-[#008a86] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
        >
          {loading ? "Creating…" : "Create Thread"}
        </button>
      </div>

    </form>
  );
}