"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <button
      onClick={() => mounted && setTheme(theme === "light" ? "dark" : "light")}
      className="px-4 py-2 border border-[var(--border)] rounded text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors min-w-[110px]"
      aria-label="Toggle theme"
    >
      {mounted ? (theme === "light" ? "🌙 Dark Mode" : "☀️ Light Mode") : "\u00A0"}
    </button>
  );
}
