import { Thread, deleteThread } from "@/lib/api/threads";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/auth-provider";

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;

function isThreadClosed(thread: Thread): boolean {
  if (!thread.match?.startTime) return false;
  const diff = Date.now() - new Date(thread.match.startTime).getTime();
  return diff > TWO_WEEKS_MS || diff < -TWO_WEEKS_MS;
}

export default function ThreadCard({ thread }: { thread: Thread }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const isMatch = !!thread.match;
  const isTeam = !!thread.team && !thread.match;
  const closed = isMatch && isThreadClosed(thread);

  const deleteMutation = useMutation({
    mutationFn: deleteThread,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["threads"] });
    },
  });

  function canDeleteThread() {
    if (!user || !thread) return false;
    return user.role === "ADMIN" || user.id === thread.author?.id;
  }

  function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to permanently delete this thread?")) return;
    deleteMutation.mutate(thread.id);
  }

  return (
    <Link href={`/forums/${thread.id}`} className="group block">
      <div
        className={`bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 transition-all ${
          closed
            ? "opacity-60"
            : "hover:border-[#009b97] hover:shadow-md"
        }`}
      >
        {/* TYPE + CLOSED + TIME */}
        <div className="flex items-center gap-2 mb-3">
          {isMatch ? (
            <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-blue-100 text-blue-700">
              ⚽ Match Thread
            </span>
          ) : isTeam ? (
            <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
              🛡 Team Thread
            </span>
          ) : (
            <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-[var(--muted)] text-[var(--muted-foreground)]">
              General
            </span>
          )}

          {closed && (
            <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 tracking-wide">
              Closed
            </span>
          )}

          <span className="text-xs text-[var(--muted-foreground)] ml-auto">
            {timeAgo(thread.createdAt)}
          </span>
        </div>

        {/* TITLE */}
        <h3
          className={`text-base font-bold mb-2 line-clamp-2 transition-colors ${
            closed
              ? "text-[var(--muted-foreground)]"
              : "group-hover:text-[#009b97]"
          }`}
        >
          {thread.title}
        </h3>

        {/* MATCH INFO */}
        {isMatch && thread.match && (
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm font-semibold">{thread.match.homeTeam}</span>
            <span className="text-xs px-2 py-0.5 rounded font-bold bg-[var(--muted)] text-[var(--muted-foreground)]">
              VS
            </span>
            <span className="text-sm font-semibold">{thread.match.awayTeam}</span>
            <span className="text-xs text-[var(--muted-foreground)] ml-auto">
              {new Date(thread.match.startTime).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>
        )}

        {/* TEAM INFO */}
        {isTeam && thread.team && (
          <p className="text-sm text-[var(--muted-foreground)] mb-3">
            {thread.team.name}
          </p>
        )}

        {/* FOOTER */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-[var(--border)]">
          <span className="text-xs text-[var(--muted-foreground)]">
            by{" "}
            <span className="font-semibold text-[var(--foreground)]">
              {thread.author?.username ?? "Unknown"}
            </span>
          </span>

          {thread.tags?.length > 0 && (
            <div className="flex gap-1.5 flex-wrap justify-end">
              {thread.tags.slice(0, 3).map((tag) => (
                <span
                  key={`${thread.id}-${tag.id}`}
                  className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                  style={{
                    backgroundColor: closed ? "var(--muted)" : "#009b9718",
                    color: closed ? "var(--muted-foreground)" : "#009b97",
                  }}
                >
                  #{tag.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* DELETE BUTTON */}
        {canDeleteThread() && (
          <button
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            className="mt-3 text-xs text-red-600 hover:underline disabled:opacity-50"
          >
            {deleteMutation.isPending ? "Deleting..." : "Delete"}
          </button>
        )}
      </div>
    </Link>
  );
}