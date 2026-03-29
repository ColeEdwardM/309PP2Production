"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import ThemeToggle from "@/components/theme-toggle";

interface SearchUser {
  id: number;
  username: string;
  avatarUrl: string | null;
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();

  function navClass(href: string) {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return active
      ? "relative px-4 py-2 text-sm font-semibold rounded-md transition"
      : "px-4 py-2 text-sm rounded-md text-[var(--foreground)] hover:bg-[var(--muted)] transition";
  }

  function ActiveDot({ href }: { href: string }) {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    if (!active) return null;
    return <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full" style={{ background: "#009b97" }} />;
  }
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Search state
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setImgError(false);
  }, [user?.avatarUrl]);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, []);

  // Debounced search
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) setResults(await res.json());
      } catch {
        setResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Close search dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      const inDesktop = searchRef.current?.contains(target);
      const inMobile = mobileSearchRef.current?.contains(target);
      if (!inDesktop && !inMobile) setSearchFocused(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function handleSelectUser(username: string) {
    setQuery("");
    setResults([]);
    setSearchFocused(false);
    setMobileOpen(false);
    router.push(`/users/${encodeURIComponent(username)}`);
  }

  function handleLogout() {
    logout();
    setMenuOpen(false);
    setMobileOpen(false);
    router.push("/");
  }

  const showDropdown = searchFocused && (results.length > 0 || query.trim().length > 0);

  const navLinks = (
    <>
      {[
        { href: "/", label: "Home" },
        { href: "/matches", label: "Matches" },
        { href: "/standings", label: "Standings" },
        { href: "/forums", label: "Forums" },
      ].map(({ href, label }) => (
        <Link key={href} href={href} onClick={() => setMobileOpen(false)}
          className={navClass(href)}
          style={(() => { const a = href === "/" ? pathname === "/" : pathname.startsWith(href); return a ? { color: "#009b97", background: "#009b9712" } : {}; })()}
        >
          {label}
          <ActiveDot href={href} />
        </Link>
      ))}
    </>
  );

  const searchBox = (ref: React.RefObject<HTMLDivElement | null>, fullWidth?: boolean) => (
    <div ref={ref} className="relative">
      <div className={`flex items-center gap-2 border border-[var(--border)] rounded-lg px-3 py-1.5 bg-[var(--muted)] focus-within:ring-2 focus-within:ring-[#009b97] focus-within:border-transparent transition ${fullWidth ? "w-full" : ""}`}>
        <svg className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="8" /><path strokeLinecap="round" d="m21 21-4.35-4.35" />
        </svg>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setSearchFocused(true)}
          placeholder="Search users…"
          className={`bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none transition-all duration-200 ${fullWidth ? "w-full" : "w-36 focus:w-48"}`}
          onKeyDown={(e) => {
            if (e.key === "Escape") { setSearchFocused(false); setQuery(""); }
            if (e.key === "Enter" && results.length > 0) handleSelectUser(results[0].username);
          }}
        />
      </div>

      {showDropdown && (
        <div className={`absolute top-full mt-1.5 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-lg z-50 overflow-hidden ${fullWidth ? "left-0 right-0" : "left-0 w-64"}`}>
          {results.length === 0 ? (
            <div className="px-4 py-3 text-sm text-[var(--muted-foreground)]">
              No users found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            results.map((u) => (
              <button
                key={u.id}
                onClick={() => handleSelectUser(u.username)}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--muted)] transition text-left"
              >
                {u.avatarUrl ? (
                  <img src={u.avatarUrl} alt={u.username}
                    className="w-7 h-7 rounded-full object-cover shrink-0" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#009b97] flex items-center justify-center text-white text-xs font-bold shrink-0">
                    {u.username.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="text-sm text-[var(--foreground)] truncate">{u.username}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );

  return (
    <nav className="w-full border-b border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] relative z-40">
      {/* Main bar */}
      <div className="max-w-6xl mx-auto flex items-center px-4 py-3 gap-3">
        {/* Logo */}
        <Link href="/" className="shrink-0">
          <img src="/logo.png" alt="SportsDeck" className="h-8 w-auto object-contain" />
        </Link>

        {/* Desktop nav + search */}
        <div className="hidden md:flex items-center gap-2 flex-1 justify-end">
          {navLinks}
          {searchBox(searchRef)}

          {/* User menu or login */}
          {user ? (
            <div className="relative">
              <button onClick={() => setMenuOpen((o) => !o)} className="focus:outline-none">
                {user.avatarUrl && !imgError ? (
                  <img src={user.avatarUrl} alt={user.username} referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover border-2 border-[var(--border)] hover:border-[#009b97] transition"
                    onError={() => setImgError(true)} />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#009b97] flex items-center justify-center text-white text-sm font-semibold hover:bg-[#007a77] transition">
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                )}
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-44 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-lg z-20 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[var(--border)]">
                      <p className="text-sm font-medium text-[var(--foreground)] truncate">{user.username}</p>
                    </div>
                    <Link href={`/users/${encodeURIComponent(user.username)}`} onClick={() => setMenuOpen(false)}
                      className="block px-4 py-2.5 text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition">
                      Profile
                    </Link>
                    <button onClick={handleLogout}
                      className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-[var(--muted)] transition">
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <Link href="/login"
              className="px-4 py-2 text-sm rounded-md text-[var(--foreground)] hover:bg-[var(--muted)] transition">
              Login
            </Link>
          )}
        </div>

        {/* Mobile right side: avatar/login + theme + hamburger */}
        <div className="flex md:hidden items-center gap-2 ml-auto">
          {user ? (
            <button onClick={() => setMenuOpen((o) => !o)} className="focus:outline-none">
              {user.avatarUrl && !imgError ? (
                <img src={user.avatarUrl} alt={user.username} referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border-2 border-[var(--border)]"
                  onError={() => setImgError(true)} />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#009b97] flex items-center justify-center text-white text-sm font-semibold">
                  {user.username.charAt(0).toUpperCase()}
                </div>
              )}
            </button>
          ) : (
            <Link href="/login" className="text-sm font-medium text-[var(--foreground)] hover:text-[#009b97] transition">
              Login
            </Link>
          )}
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen((o) => !o)}
            className="p-1.5 rounded-md hover:bg-[var(--muted)] transition"
            aria-label="Toggle menu"
          >
            {mobileOpen ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Desktop theme toggle */}
        <div className="hidden md:block">
          <ThemeToggle />
        </div>
      </div>

      {/* Mobile user dropdown (avatar tap) */}
      {menuOpen && user && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-4 top-14 w-44 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-lg z-20 overflow-hidden md:hidden">
            <div className="px-4 py-3 border-b border-[var(--border)]">
              <p className="text-sm font-medium text-[var(--foreground)] truncate">{user.username}</p>
            </div>
            <Link href={`/users/${encodeURIComponent(user.username)}`} onClick={() => setMenuOpen(false)}
              className="block px-4 py-2.5 text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition">
              Profile
            </Link>
            <button onClick={handleLogout}
              className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-[var(--muted)] transition">
              Sign out
            </button>
          </div>
        </>
      )}

      {/* Mobile nav drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[var(--border)] bg-[var(--background)] px-4 py-3 flex flex-col gap-1">
          {navLinks}
          <div className="pt-2">
            {searchBox(mobileSearchRef, true)}
          </div>
        </div>
      )}
    </nav>
  );
}
