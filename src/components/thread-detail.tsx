"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchThreadById, editThread } from "@/lib/api/threads";
import { useAuth } from "@/providers/auth-provider";
import Link from "next/link";
import PostForm from "@/components/post-form";
import PostList from "@/components/post-list";
import BannedAppealBox from "@/components/banned-appeal-box";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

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

function sentimentLabel(score: number) {
  if (score <= -0.33) return "Negative";
  if (score >= 0.33) return "Positive";
  return "Mixed";
}

export default function ThreadDetail({ id }: { id: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data, isLoading, error } = useQuery({
    queryKey: ["thread", id],
    queryFn: () => fetchThreadById(id),
  });

  const thread = data ?? null;

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (thread) setEditTitle(thread.title);
  }, [thread]);

  const isMatch = !!thread?.match;
  const isTeam = !!thread?.team && !thread?.match;

  const sentiments: { key: string; label: string; value: string }[] = [];

  if (thread && thread.homeSentiment !== null) {
    sentiments.push({
      key: "home",
      label: thread.match?.homeTeam ? `${thread.match.homeTeam} Sentiment` : "Home Sentiment",
      value: sentimentLabel(thread.homeSentiment),
    });
  }

  if (thread && thread.awaySentiment !== null) {
    sentiments.push({
      key: "away",
      label: thread.match?.awayTeam ? `${thread.match.awayTeam} Sentiment` : "Away Sentiment",
      value: sentimentLabel(thread.awaySentiment),
    });
  }

  if (thread && typeof thread.totalSentiment === "number") {
    sentiments.push({
      key: "total",
      label: "Overall Sentiment",
      value: sentimentLabel(thread.totalSentiment),
    });
  }

  const canEdit =
    user && thread &&
    (user.id === thread.authorId || user.role === "ADMIN");

  async function handleEditThread() {
    if (!editTitle.trim()) {
      setErrorMsg("Title cannot be empty");
      return;
    }

    setLoadingEdit(true);
    setErrorMsg(null);

    try {
      await editThread(thread.id, editTitle);

      await queryClient.invalidateQueries({
        queryKey: ["thread", String(thread.id)],
        refetchType: "active",
      });

      setIsEditing(false);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoadingEdit(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin"
          style={{ borderColor: "#009b97", borderTopColor: "transparent" }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-16 text-[var(--muted-foreground)]">
        Failed to load thread.
      </div>
    );
  }

  if (!thread) {
    return (
      <div className="text-center py-16 text-[var(--muted-foreground)]">
        Thread not found.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)]">

      {/* HEADER */}
      <div className="relative text-white py-10 px-4"
        style={{
          background: "linear-gradient(135deg, #0a0e1a 0%, #0d1f3c 60%, #0a1628 100%)"
        }}>

        <div className="max-w-3xl mx-auto">

          <button
            onClick={() => router.back()}
            className="text-white/60 hover:text-white text-sm mb-4"
          >
            ← Back to Discussions
          </button>

          {/* TYPE BADGE */}
          <div className="flex flex-wrap gap-2 mb-3">
            {isMatch ? (
              <span className="text-[10px] px-2 py-1 rounded bg-blue-500/30">
                ⚽ Match Thread
              </span>
            ) : isTeam ? (
              <span className="text-[10px] px-2 py-1 rounded bg-emerald-500/30">
                🛡 Team Thread
              </span>
            ) : (
              <span className="text-[10px] px-2 py-1 rounded bg-white/10">
                General
              </span>
            )}
          </div>

          {/* TITLE (editable) */}
          {isEditing ? (
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="text-2xl font-bold text-black px-2 py-1 rounded w-full"
            />
          ) : (
            <h1 className="text-3xl font-black">{thread.title}</h1>
          )}

          {/* EDIT CONTROLS */}
          {canEdit && (
            <div className="mt-3 flex gap-2 text-sm">
              {!isEditing ? (
                <button onClick={() => setIsEditing(true)}>
                  Edit Thread
                </button>
              ) : (
                <>
                  <button onClick={handleEditThread}>
                    {loadingEdit ? "Saving..." : "Save"}
                  </button>
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      setEditTitle(thread.title);
                    }}
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          )}

          {errorMsg && (
            <p className="text-red-300 text-sm mt-2">{errorMsg}</p>
          )}

          {sentiments.length > 0 && (
            <div className="mt-4 rounded-xl border border-white/15 bg-white/5 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-white/60 mb-2">
                Sentiment Summary
              </p>
              <div className="flex flex-col gap-1.5">
                {sentiments.map((item) => (
                  <p key={item.key} className="text-sm text-white/85">
                    <span className="text-white/65">{item.label}:</span> {item.value}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* META */}
          <div className="mt-4 flex items-center justify-between gap-3 text-white/60 text-sm">
            <span>
              by {thread.author?.username ?? "Unknown"} · {timeAgo(thread.createdAt)}
            </span>
            <Link href={`/report?threadId=${thread.id}`} className="text-red-200 hover:text-red-100">
              Report
            </Link>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">

        <BannedAppealBox />

        {/* MATCH INFO */}
        {isMatch && thread.match && (
          <div className="bg-[var(--card)] border p-4 rounded-xl">
            {thread.match.homeTeam} vs {thread.match.awayTeam}
          </div>
        )}


        {/* POSTS */}
        <div>
          <h2 className="font-bold mb-4">
            Discussion ({thread.posts?.length ?? 0})
          </h2>
          <PostList posts={thread.posts} threadId={thread.id} />
        </div>

        {/* POST FORM */}
        <div className="bg-[var(--card)] border rounded-2xl p-6">
          <h2 className="font-bold mb-3">Join Discussion</h2>
          <PostForm threadId={thread.id} />
        </div>
        
      </div>
    </div>
  );
}
