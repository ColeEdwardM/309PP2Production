export interface TeamSummary {
  name: string;
  crest: string;
}

export interface Match {
  id: string;
  homeTeam: TeamSummary;
  awayTeam: TeamSummary;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  venue?: string;
  homeGoals?: number | null;
  awayGoals?: number | null;
  winner?: string | null;
  threads?: any[];
}

export interface MatchesResponse {
  recent: Match[];
  upcoming: Match[];
}

export async function fetchMatches(): Promise<MatchesResponse> {
  const res = await fetch("/api/matches");
  if (!res.ok) throw new Error("Failed to fetch matches");
  const data = await res.json();

  return {
    recent: data.recent,
    upcoming: data.upcoming,
  };
}