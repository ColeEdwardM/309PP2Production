export type Team = {
  id: number;
  name: string;
  nickname: string | null;
  code: string;
  crest: string | null;
};

export const fetchTeams = async (): Promise<Team[]> => {
  const res = await fetch("/api/teams");

  if (!res.ok) {
    throw new Error("Failed to fetch teams");
  }

  return res.json();
};