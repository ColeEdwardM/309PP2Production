"use client";

import { useEffect, useState } from "react";

interface Props {
  selected: string | null;
  onSelect: (stage: string) => void;
}

export default function StageBrowser({ selected, onSelect }: Props) {
  const [stages, setStages] = useState<string[]>([]);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/stages");
      const data = await res.json();
      setStages(data);
    }
    load();
  }, []);

  return (
    <div className="flex gap-2 overflow-x-auto">
      {stages.map((stage) => (
        <button
          key={stage}
          onClick={() => onSelect(stage)}
          className={`px-4 py-2 rounded-full whitespace-nowrap
            ${
              selected === stage
                ? "bg-purple-600 text-white"
                : "bg-gray-200"
            }`}
        >
          {stage}
        </button>
      ))}
    </div>
  );
}