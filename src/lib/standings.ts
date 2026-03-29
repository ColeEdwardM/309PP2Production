export async function fetchStandings(season?: number) {
  const res = await fetch(
    `/api/standings${season ? `?season=${season}` : ""}`
  );

  if (!res.ok) throw new Error("Failed to fetch standings");

  return res.json();
}