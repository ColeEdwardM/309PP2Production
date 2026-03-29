"use client";

import { useEffect, useState } from "react";
import { fetchMatchdays } from "@/lib/api/matchdays";

interface Props {
  selected: number | null;
  onSelect: (matchday: number) => void;
}

export default function MatchdayBrowser({ selected, onSelect }: Props) {
  const [matchdays, setMatchdays] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await fetchMatchdays();
        setMatchdays(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  if (loading) {
    return <p className="text-gray-500">Loading matchdays...</p>;
  }

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-2 pb-2">
        {matchdays.map((md) => {
          const isSelected = md === selected;

          return (
            <button
              key={md}
              onClick={() => onSelect(md)}
              className={`px-4 py-2 rounded-full whitespace-nowrap transition
                ${
                  isSelected
                    ? "bg-green-600 text-white"
                    : "bg-gray-200 hover:bg-gray-300"
                }`}
            >
              MD {md}
            </button>
          );
        })}
      </div>
    </div>
  );
}