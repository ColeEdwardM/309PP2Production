"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { fetchReplies, deletePost } from "@/lib/api/posts";
import PostForm from "./post-form";
import { fetchUsers } from "@/lib/api/users";
import { editPost } from "@/lib/api/posts";
import { fetchPostVersions } from "@/lib/api/posts";
import PostPoll from "./post-poll";
import { createPoll } from "@/lib/api/polls";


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

const AVATAR_COLORS = [
  "#009b97","#e85d04","#6366f1","#f59e0b",
  "#10b981","#ef4444","#8b5cf6","#ec4899"
];

function avatarColor(id: number) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

function hasNonAscii(text: string) {
  return /[^\x00-\x7F]/.test(text);
}

export default function PostItem({
  post,
  depth = 0,
  defaultExpanded = false,
}: {
  post: any;
  depth?: number;
  defaultExpanded?: boolean;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [showReply, setShowReply] = useState(false);
  const [showReplies, setShowReplies] = useState(
  depth === 0 ? true : false
);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [loadingDelete, setLoadingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [pollDeadline, setPollDeadline] = useState("");

  const [loadingPoll, setLoadingPoll] = useState(false);
  const [pollError, setPollError] = useState<string | null>(null);
  const [translatedContent, setTranslatedContent] = useState<string | null>(null);
  const [loadingTranslate, setLoadingTranslate] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  const { data: versions = [] } = useQuery({
    queryKey: ["postVersions", post.id],
    queryFn: () => fetchPostVersions(post.id),
    enabled: showVersions,
  });

  const selectedVersion = versions.find(
    (v: any) => v.versionId === selectedVersionId
  );

  const { data: users = [] } = useQuery({
  queryKey: ["users"],
  queryFn: fetchUsers,
  });

  const userMap = new Map(users.map(u => [u.id, u.username]));


    const {
      data: fetchedReplies,
      isLoading: isLoadingReplies,
    } = useQuery({
      queryKey: ["replies", post.id],
      queryFn: () => fetchReplies(post.id),
      enabled: showReplies && !post.replies,
    });

    const replies = post.replies ?? fetchedReplies ?? [];

  const baseContent = selectedVersion?.content ?? post.content;
  const displayContent = translatedContent ?? baseContent;
  const canTranslate = hasNonAscii(baseContent);

  const canModify =
    user && (user.id === post.authorId || user.role === "ADMIN");

  
  async function handleCreatePoll() {
  if (!pollQuestion.trim()) {
    setPollError("Question is required");
    return;
  }

  const validOptions = pollOptions.filter((o) => o.trim());
  if (validOptions.length < 2) {
    setPollError("At least 2 options are required");
    return;
  }

  if (!pollDeadline) {
    setPollError("Deadline is required");
    return;
  }

  setLoadingPoll(true);
  setPollError(null);

  try {
    await createPoll(post.id, {
      question: pollQuestion,
      options: validOptions,
      deadline: pollDeadline,
    });

    // refresh thread
    await queryClient.invalidateQueries({
      queryKey: ["thread", String(post.threadId)],
    });

    // reset form
    setShowPollForm(false);
    setPollQuestion("");
    setPollOptions(["", ""]);
    setPollDeadline("");

  } catch (err: any) {
    setPollError(err.message);
  } finally {
    setLoadingPoll(false);
  }
}

  async function handleEditSave() {
    if (!editContent.trim()) {
      setError("Content cannot be empty");
      return;
    }

    setLoadingEdit(true);
    setError(null);

    try {
      await editPost(post.id, editContent);

      await queryClient.invalidateQueries({
        queryKey: ["thread", String(post.threadId)],
      });

      await queryClient.invalidateQueries({
          queryKey: ["replies", post.id],
        });

      setIsEditing(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingEdit(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Delete this post and all replies?")) return;

    setLoadingDelete(true);
    setError(null);

    try {
      await deletePost(post.id);

      await queryClient.invalidateQueries({
        queryKey: ["thread", String(post.threadId)],
      });

      await queryClient.invalidateQueries({
        queryKey: ["replies", post.id],
      });

    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingDelete(false);
    }
  }

  async function handleTranslate() {
    if (!canTranslate) return;

    setLoadingTranslate(true);
    setTranslateError(null);

    try {
      const res = await fetch("/api/posts/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: baseContent,
          postId: post.id,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to translate post");
      }

      const data = await res.json();
      const translated = typeof data?.text === "string" ? data.text : "";
      if (!translated.trim()) {
        throw new Error("Translation failed");
      }

      setTranslatedContent(translated);
    } catch (err: any) {
      setTranslateError(err.message || "Failed to translate post");
    } finally {
      setLoadingTranslate(false);
    }
  }


  const authorLabel =
    post.author?.username ?? userMap.get(post.authorId) ?? `User ${post.authorId}`;
  const initial = authorLabel.charAt(0).toUpperCase();
  const color = avatarColor(post.authorId ?? 0);

  return (
    <div className={depth > 0 ? "ml-8 border-l-2 border-[var(--border)] pl-4" : ""}>
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5">

        {/* HEADER */}
        <div className="flex items-center gap-3 mb-3">
          {post.author?.avatarUrl ? (
            <img
              src={post.author.avatarUrl}
              className="w-8 h-8 rounded-full object-cover"
            />
          ) : (
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold"
              style={{ background: color }}
            >
              {initial}
            </div>
          )}

          <div className="flex-1">
            <span className="text-sm font-semibold">
              {authorLabel}
            </span>

            {post.createdAt && (
              <span className="text-xs text-gray-500 ml-2">
                {timeAgo(post.createdAt)}
              </span>
            )}
          </div>
        </div>

        {showVersions && (
              <div>
                {/* VERSION SELECTOR */}
                {versions.length > 0 && (
                  <select
                    value={selectedVersionId ?? ""}
                    onChange={(e) =>
                      setSelectedVersionId(
                        e.target.value ? Number(e.target.value) : null
                      )
                    }
                    className="text-xs border rounded px-2 py-1 mb-2"
                  >
                    <option value="">Latest version</option>
                    {versions.map((v: any) => (
                      <option key={v.versionId} value={v.versionId}>
                        {new Date(v.createdAt).toLocaleString()}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

        {/* CONTENT */}
        {isEditing ? (
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className="w-full border rounded p-2 text-sm"
          />
        ) : (
          <p className="text-sm">{displayContent}</p>
        )}

        {/* POLLS */}
        {post.polls?.length > 0 && (
          <div className="mt-3 space-y-3">
            {post.polls?.map((poll: any) => (
                <PostPoll
                  key={poll.id}
                  poll={poll}
                  post={post}
                  threadId={post.threadId}
                />
              ))}
          </div>
        )}

        {error && (
          <p className="text-sm text-red-500 mt-2">{error}</p>
        )}

        {translateError && (
          <p className="text-sm text-red-500 mt-2">{translateError}</p>
        )}

        {/* ACTIONS */}
        <div className="flex gap-4 text-xs mt-3">
          <button onClick={() => setShowVersions((prev) => !prev)}>
            {showVersions ? "Hide History" : "History"}
          </button>

          {canTranslate && (
            <button onClick={handleTranslate} disabled={loadingTranslate}>
              {loadingTranslate ? "Translating..." : "Translate"}
            </button>
          )}

          <Link href={`/report?postId=${post.id}`}>
            Report
          </Link>

          {/* Toggle replies */}
        <button
          onClick={() => setShowReplies((prev) => !prev)}
          className="text-blue-600"
        >
          {showReplies ? "Hide replies" : "View replies"}
        </button>


          {canModify && (
  <>
              {!isEditing ? (
                <button onClick={() => setIsEditing(true)}>
                  Edit
                </button>
              ) : (
                <>
                  <button onClick={handleEditSave}>
                    Save
                  </button>

                  <button
                    onClick={() => {
                      setIsEditing(false);
                    }}
                  >
                    Cancel
                  </button>
                </>
              )}

              <button onClick={handleDelete}>
                Delete
              </button>


              <button
              onClick={() => setShowPollForm((v) => !v)}
              className="text-xs text-purple-600"
            >
              {showPollForm ? "Cancel Poll" : "Create Poll"}
            </button>
            </>
          )}
        </div>

        {showPollForm && (
                  <div className="mt-3 p-3 border rounded space-y-2">
                    <input
                      type="text"
                      placeholder="Poll question"
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      className="w-full border rounded p-2 text-sm"
                    />

                    {/* OPTIONS */}
                    {pollOptions.map((opt, i) => (
                      <input
                        key={i}
                        type="text"
                        placeholder={`Option ${i + 1}`}
                        value={opt}
                        onChange={(e) => {
                          const updated = [...pollOptions];
                          updated[i] = e.target.value;
                          setPollOptions(updated);
                        }}
                        className="w-full border rounded p-2 text-sm"
                      />
                    ))}

                    {/* Add option button */}
                    <button
                      onClick={() => setPollOptions([...pollOptions, ""])}
                      className="text-xs text-blue-600"
                    >
                      + Add option
                    </button>

                    {/* DEADLINE */}
                    <input
                      type="datetime-local"
                      value={pollDeadline}
                      onChange={(e) => setPollDeadline(e.target.value)}
                      className="border rounded p-2 text-sm"
                    />

                    {/* ERROR */}
                    {pollError && (
                      <p className="text-xs text-red-500">{pollError}</p>
                    )}

                    {/* SUBMIT */}
                    <button
                      onClick={handleCreatePoll}
                      disabled={loadingPoll}
                      className="text-sm bg-[var(--foreground)] text-white px-3 py-1 rounded"
                    >
                      {loadingPoll ? "Creating..." : "Create Poll"}
                    </button>
                  </div>
                )}


          {/* REPLIES */}
          {showReplies && (
            <div className="ml-6 mt-3 border-l-2 border-slate-100 pl-4 space-y-3">
              {isLoadingReplies && (
                <div className="flex items-center gap-2 py-2 text-slate-400 text-sm">
                  <span className="w-2 h-2 rounded-full bg-slate-300 animate-pulse" />
                  Loading replies…
                </div>
              )}

              {replies.length === 0 && !isLoadingReplies && (
                <p className="text-sm text-slate-400 py-1">No replies yet.</p>
              )}

              {replies.map((reply: any) => (
                <PostItem key={reply.id} post={reply} depth={depth + 1} />
              ))}
            </div>
          )}

          {/* REPLY FORM */}
          {showReplies && (
            <div className="ml-6 mt-2 pl-4 border-l-2 border-slate-100">
              <PostForm threadId={post.threadId} parentId={post.id} />
            </div>
          )}

      </div>
    </div>
  );
}
