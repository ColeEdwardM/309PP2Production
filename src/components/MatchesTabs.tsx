"use client";

import { useState, useEffect } from "react";
import MatchCard from "@/components/match-card";

export default function MatchesTabs() {
  const [activeTab, setActiveTab] = useState<"matchday" | "stage">("matchday");
  const [matches, setMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedMatchday, setSelectedMatchday] = useState<number | null>(null);
  const [selectedStage, setSelectedStage] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    let url = "/api/matches";
    if (activeTab === "matchday" && selectedMatchday) url += `?matchday=${selectedMatchday}`;
    if (activeTab === "stage" && selectedStage) url += `?stage=${selectedStage}`;

    fetch(url)
      .then((res) => res.json())
      .then((data) => setMatches(data.upcoming ?? data.recent ?? data))
      .finally(() => setLoading(false));
  }, [activeTab, selectedMatchday, selectedStage]);

  const tabs: { key: "matchday" | "stage"; label: string }[] = [
    { key: "matchday", label: "By Matchday" },
    { key: "stage", label: "By Stage" },
  ];

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-2 mb-6 bg-[var(--muted)] p-1 rounded-xl w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === tab.key
                ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      {activeTab === "matchday" && (
        <div className="flex items-center gap-3 mb-6">
          <label className="text-sm font-medium text-[var(--muted-foreground)]">Matchday</label>
          <input
            type="number"
            min={1}
            max={38}
            value={selectedMatchday ?? ""}
            onChange={(e) => setSelectedMatchday(e.target.value === "" ? null : Number(e.target.value))}
            placeholder="1 – 38"
            className="w-24 bg-[var(--muted)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[#009b97] focus:border-transparent transition"
          />
        </div>
      )}

      {activeTab === "stage" && (
        <div className="flex items-center gap-3 mb-6">
          <label className="text-sm font-medium text-[var(--muted-foreground)]">Stage</label>
          <select
            value={selectedStage ?? ""}
            onChange={(e) => setSelectedStage(e.target.value || null)}
            className="bg-[var(--muted)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[#009b97] focus:border-transparent transition"
          >
            <option value="">All stages</option>
            <option value="REGULAR_SEASON">Regular Season</option>
            <option value="Group">Group</option>
            <option value="Quarterfinal">Quarterfinal</option>
            <option value="Semifinal">Semifinal</option>
            <option value="Final">Final</option>
          </select>
        </div>
      )}

      {/* Matches */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-7 h-7 border-4 border-[#009b97] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : matches.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {matches.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-[var(--muted-foreground)]">
          <p className="text-4xl mb-3">⚽</p>
          <p className="text-sm">No matches found.</p>
        </div>
      )}
    </div>
  );
}
