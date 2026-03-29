"use client";

import { useEffect, useState } from "react";
import { fetchStandings } from "@/lib/standings";

const CHAMPIONS_LEAGUE = [1, 2, 3, 4];
const EUROPA_LEAGUE    = [5, 6];
const CONFERENCE       = [7];
const RELEGATION       = [18, 19, 20];

function positionStyle(pos: number) {
  if (CHAMPIONS_LEAGUE.includes(pos)) return "bg-[#009b97]";
  if (EUROPA_LEAGUE.includes(pos))    return "bg-[#e85d04]";
  if (CONFERENCE.includes(pos))       return "bg-emerald-500";
  if (RELEGATION.includes(pos))       return "bg-red-500";
  return "bg-transparent";
}

const COLS = [
  { key: "playedGames", label: "P",   title: "Played" },
  { key: "won",         label: "W",   title: "Won" },
  { key: "draw",        label: "D",   title: "Drawn" },
  { key: "lost",        label: "L",   title: "Lost" },
  { key: "goalsFor",    label: "GF",  title: "Goals For" },
  { key: "goalsAgainst",label: "GA",  title: "Goals Against" },
  { key: "goalDifference", label: "GD", title: "Goal Difference" },
  { key: "points",      label: "Pts", title: "Points" },
];

export default function StandingsPage() {
  const [standings, setStandings] = useState<any[]>([]);
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    fetchStandings().then(setStandings).finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[var(--background)]">
      {/* Header banner */}
      <div
        className="relative overflow-hidden text-white py-10 px-4"
        style={{ background: "linear-gradient(135deg, #0a0e1a 0%, #0d1f3c 60%, #0a1628 100%)" }}
      >
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-10">
          <div className="w-[500px] h-[500px] rounded-full border border-white" />
          <div className="absolute w-[250px] h-[250px] rounded-full border border-white" />
        </div>
        <div className="relative max-w-5xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "#009b97" }}>2024 / 25</p>
          <h1 className="text-3xl md:text-4xl font-black">Premier League Standings</h1>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {loading ? (
          <div className="flex justify-center py-24">
            <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: "#009b97", borderTopColor: "transparent" }} />
          </div>
        ) : (
          <>
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)]" style={{ background: "linear-gradient(90deg, #0d1f3c, #0a1628)" }}>
                      <th className="text-left px-4 py-3 text-white/60 font-semibold w-8">#</th>
                      <th className="text-left px-3 py-3 text-white/60 font-semibold">Club</th>
                      {COLS.map((c) => (
                        <th key={c.key} title={c.title} className="px-3 py-3 text-white/60 font-semibold text-center hidden sm:table-cell last:table-cell">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {standings.map((t, i) => {
                      const pos = i + 1;
                      const pip = positionStyle(pos);
                      return (
                        <tr
                          key={t.team.id}
                          className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--muted)] transition-colors group"
                        >
                          {/* Position */}
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className={`w-1 h-5 rounded-full ${pip}`} />
                              <span className="font-bold text-[var(--muted-foreground)] w-4 text-center">{pos}</span>
                            </div>
                          </td>

                          {/* Club */}
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-3">
                              {t.team.crest && (
                                <img src={t.team.crest} alt={t.team.name} className="w-7 h-7 object-contain shrink-0" />
                              )}
                              <span className="font-semibold text-[var(--foreground)] whitespace-nowrap">{t.team.name}</span>
                            </div>
                          </td>

                          {/* Stats */}
                          {COLS.map((c) => (
                            <td
                              key={c.key}
                              className={`px-3 py-3 text-center tabular-nums hidden sm:table-cell last:table-cell ${
                                c.key === "points"
                                  ? "font-black text-[var(--foreground)]"
                                  : c.key === "goalDifference"
                                  ? `font-semibold ${t[c.key] > 0 ? "text-emerald-600 dark:text-emerald-400" : t[c.key] < 0 ? "text-red-500" : "text-[var(--muted-foreground)]"}`
                                  : "text-[var(--muted-foreground)]"
                              }`}
                            >
                              {c.key === "goalDifference" && t[c.key] > 0 ? `+${t[c.key]}` : t[c.key]}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Legend */}
            <div className="mt-6 flex flex-wrap gap-4 text-xs text-[var(--muted-foreground)]">
              <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-[#009b97]" /><span>Champions League</span></div>
              <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-[#e85d04]" /><span>Europa League</span></div>
              <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-emerald-500" /><span>Conference League</span></div>
              <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-red-500" /><span>Relegation</span></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
