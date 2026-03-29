"use client";

import { useQuery } from "@tanstack/react-query";

export default function LandingContent() {
  const { data, isLoading } = useQuery({
    queryKey: ["landing-data"],
    queryFn: async () =>
      new Promise<string[]>((resolve) =>
        setTimeout(() => resolve(["Liverpool", "Arsenal", "Chelsea"]), 1000)
      ),
  });

  if (isLoading) return <div>Loading teams...</div>;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {data ? (
  <ul>
    {data.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
) : (
  <p>Loading...</p>
)}
    </div>
  );
}