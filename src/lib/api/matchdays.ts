export async function fetchMatchdays(season?: number): Promise<number[]> {
  const res = await fetch(
    `/api/matchdays${season ? `?season=${season}` : ""}`
  );

  if (!res.ok) throw new Error("Failed to fetch matchdays");

  return res.json();
}