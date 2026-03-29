"use client";

import { Match } from "@/lib/api/matches";

interface MatchCardProps {
  match: Match;
}

export default function MatchCard({ match }: MatchCardProps) {
  const isFinished = match.homeGoals != null && match.awayGoals != null;
  const date = match.startTime
    ? new Date(match.startTime).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
    : "TBD";
  const time = match.startTime
    ? new Date(match.startTime).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <div style={{ transition: '0.2s' }} className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden hover:shadow-lg transition-shadow">
      {/* Status bar */}
      <div className={`text-center text-[10px] font-black tracking-widest uppercase py-1.5 ${
        isFinished
          ? "bg-emerald-600 text-white"
          : "bg-[var(--muted)] text-[var(--muted-foreground)]"
      }`}>
        {isFinished ? "Full Time" : `${date}${time ? `  ·  ${time}` : ""}`}
      </div>

      {/* Teams + score */}
      <div className="flex items-center justify-between px-6 py-5">
        {/* Home team */}
        <div className="flex flex-col items-center gap-2 flex-1">
          <img
            src={match.homeTeam.crest}
            alt={match.homeTeam.name}
            className="w-14 h-14 object-contain drop-shadow-sm"
          />
          <span className="text-sm font-bold text-[var(--foreground)] text-center leading-tight line-clamp-2">
            {match.homeTeam.name}
          </span>
        </div>

        {/* Score or VS */}
        <div className="flex flex-col items-center gap-1 px-4 shrink-0">
          {isFinished ? (
            <span className="text-3xl font-black text-[var(--foreground)] tabular-nums tracking-tight">
              {match.homeGoals} – {match.awayGoals}
            </span>
          ) : (
            <span className="text-xl font-black text-[var(--muted-foreground)]">VS</span>
          )}
          {!isFinished && (
            <span className="text-xs text-[var(--muted-foreground)]">{time}</span>
          )}
        </div>

        {/* Away team */}
        <div className="flex flex-col items-center gap-2 flex-1">
          <img
            src={match.awayTeam.crest}
            alt={match.awayTeam.name}
            className="w-14 h-14 object-contain drop-shadow-sm"
          />
          <span className="text-sm font-bold text-[var(--foreground)] text-center leading-tight line-clamp-2">
            {match.awayTeam.name}
          </span>
        </div>
      </div>

      {/* Venue */}
      {match.venue && (
        <div className="text-center text-xs text-[var(--muted-foreground)] pb-3 -mt-1">
          {match.venue}
        </div>
      )}
    </div>
  );
}
