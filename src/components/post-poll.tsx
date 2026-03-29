"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchPollResults } from "@/lib/api/polls";
import { useEffect, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { deletePoll } from "@/lib/api/polls";
import { editPoll } from "@/lib/api/polls";

export default function PostPoll({
  poll,
  post,
  threadId,
}: {
  poll: any;
  post: any;
  threadId: number;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const userId = user?.id ?? "guest";

  const [optimisticVote, setOptimisticVote] = useState<number | null>(null);
  const [loadingDelete, setLoadingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editQuestion, setEditQuestion] = useState(poll.question);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [editDeadline, setEditDeadline] = useState(
    poll.deadline ? poll.deadline.slice(0, 16) : ""
  );

  const canDelete =
    user && (user.id === poll.authorId || user.role === "ADMIN");

  useEffect(() => {
    setOptimisticVote(null);
  }, [poll.id, userId]);

  const { data, isLoading } = useQuery({
    queryKey: ["pollResults", poll.id, userId],
    queryFn: () => fetchPollResults(poll.id),
  });

  async function handleEditPoll() {
    if (!editQuestion.trim()) {
      setError("Question cannot be empty");
      return;
    }
    setLoadingEdit(true);
    setError(null);
    try {
      await editPoll(poll.id, {
        question: editQuestion,
        deadline: editDeadline || undefined,
      });
      await queryClient.invalidateQueries({
        queryKey: ["thread", String(post.threadId)],
      });
      await queryClient.invalidateQueries({
        queryKey: ["pollResults", poll.id],
      });
      setIsEditing(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingEdit(false);
    }
  }

  async function handleDeletePoll() {
    if (!confirm("Delete this poll permanently?")) return;
    setLoadingDelete(true);
    setError(null);
    try {
      await deletePoll(poll.id);
      await queryClient.invalidateQueries({
        queryKey: ["thread", String(post.threadId)],
      });
      await queryClient.invalidateQueries({
        queryKey: ["pollResults", poll.id],
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingDelete(false);
    }
  }

  async function vote(optionId: number) {
    const token = localStorage.getItem("token");
    try {
      setOptimisticVote(optionId);
      const res = await fetch(`/api/polls/${poll.id}/vote`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ optionId }),
      });
      if (!res.ok) {
        const err = await res.json();
        if (res.status === 401) return;
        throw new Error(err.error || "Failed to vote");
      }
      await queryClient.invalidateQueries({
        queryKey: ["pollResults", poll.id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["thread", String(poll.postId)],
      });
    } catch (err) {
      console.error(err);
    }
  }

  if (isLoading || !data) {
    return (
      <div className="mt-3 rounded-xl border border-slate-100 p-4 bg-white">
        <div className="flex items-center gap-2 text-slate-400 text-sm">
          <span className="inline-block w-3 h-3 rounded-full bg-slate-200 animate-pulse" />
          Loading poll…
        </div>
      </div>
    );
  }

  const selected = optimisticVote ?? data.userSelectedOptionId;
  const totalVotes = data.options.reduce((sum, o) => sum + o.voteCount, 0);

  return (
    <div className="mt-3 rounded-xl border border-slate-100 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-100">
        {isEditing ? (
          <div className="space-y-2">
            <input
              type="text"
              value={editQuestion}
              onChange={(e) => setEditQuestion(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Poll question"
            />
            <input
              type="datetime-local"
              value={editDeadline}
              onChange={(e) => setEditDeadline(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        ) : (
          <p className="text-sm font-semibold text-slate-800 leading-snug">
            {poll.question}
          </p>
        )}

        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">
              {totalVotes} {totalVotes === 1 ? "vote" : "votes"}
            </span>
            {data.isClosed ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-red-500 bg-red-50 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-red-400 inline-block" />
                Closed
              </span>
            ) : (
              <span className="text-xs text-slate-400">
                Closes {new Date(data.deadline).toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </div>

          {/* Admin actions */}
          {canDelete && (
            <div className="flex items-center gap-2">
              {!isEditing ? (
                <button
                  onClick={() => setIsEditing(true)}
                  className="text-xs text-slate-400 hover:text-blue-600 transition-colors"
                >
                  Edit
                </button>
              ) : (
                <>
                  <button
                    onClick={handleEditPoll}
                    disabled={loadingEdit}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50 transition-colors"
                  >
                    {loadingEdit ? "Saving…" : "Save"}
                  </button>
                  <span className="text-slate-200">|</span>
                  <button
                    onClick={() => setIsEditing(false)}
                    className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    Cancel
                  </button>
                </>
              )}
              <span className="text-slate-200">|</span>
              <button
                onClick={handleDeletePoll}
                disabled={loadingDelete}
                className="text-xs text-slate-400 hover:text-red-500 disabled:opacity-50 transition-colors"
              >
                {loadingDelete ? "Deleting…" : "Delete"}
              </button>
            </div>
          )}
        </div>

        {error && (
          <p className="mt-2 text-xs text-red-500 bg-red-50 rounded-lg px-3 py-1.5">
            {error}
          </p>
        )}
      </div>

      {/* Options */}
      <div className="px-4 py-3 space-y-2">
        {data.options.map((opt) => {
          const percent =
            totalVotes === 0
              ? 0
              : Math.round((opt.voteCount / totalVotes) * 100);
          const isSelected = selected === opt.id;

          return (
            <button
              key={opt.id}
              disabled={data.isClosed}
              onClick={() => vote(opt.id)}
              className={`
                group relative w-full text-left rounded-lg border px-3 py-2.5 text-sm
                transition-all duration-150 overflow-hidden
                ${data.isClosed ? "cursor-default" : "cursor-pointer"}
                ${
                  isSelected
                    ? "border-blue-400 bg-blue-50"
                    : "border-slate-100 bg-slate-50 hover:border-blue-200 hover:bg-blue-50/40"
                }
              `}
            >
              {/* Progress bar fill */}
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-500 rounded-lg ${
                  isSelected ? "bg-blue-100" : "bg-slate-100"
                }`}
                style={{ width: `${percent}%`, opacity: 0.6 }}
              />

              {/* Content */}
              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {/* Selection indicator */}
                  <span
                    className={`
                      flex-shrink-0 w-3.5 h-3.5 rounded-full border-2 transition-colors
                      ${
                        isSelected
                          ? "border-blue-500 bg-blue-500"
                          : "border-slate-300 group-hover:border-blue-300"
                      }
                    `}
                  >
                    {isSelected && (
                      <span className="flex items-center justify-center w-full h-full">
                        <span className="w-1 h-1 rounded-full bg-white block" />
                      </span>
                    )}
                  </span>
                  <span
                    className={`font-medium ${
                      isSelected ? "text-blue-800" : "text-slate-700"
                    }`}
                  >
                    {opt.text}
                  </span>
                </div>
                <span
                  className={`text-xs tabular-nums ${
                    isSelected ? "text-blue-600" : "text-slate-400"
                  }`}
                >
                  {percent}%
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}