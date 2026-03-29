"use client";

import { useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { createPost } from "@/lib/api/posts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";

export default function PostForm({
  threadId,
  parentId = null,
  onCancel,
}: {
  threadId: number;
  parentId?: number | null;
  onCancel?: () => void;
}) {
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async () => {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/threads/${threadId}/posts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ threadId, parentId, content }),
      });
      if (!res.ok) throw new Error("Failed to post");
      return res.json();
    },
    onSuccess: () => {
      setContent("");
      queryClient.invalidateQueries({ queryKey: ["thread"] });
      queryClient.invalidateQueries({
          queryKey: ["replies", parentId],
        });
      onCancel?.();
    },
  });

  if (!user) {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] px-5 py-4 text-sm text-[var(--muted-foreground)]">
        <Link href="/login" className="font-semibold hover:underline" style={{ color: "#009b97" }}>Sign in</Link>
        {" "}to join the discussion.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-[#009b97] flex items-center justify-center text-white text-sm font-bold shrink-0 mt-0.5">
          {user.username.charAt(0).toUpperCase()}
        </div>
        <textarea
          className="flex-1 bg-[var(--muted)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:border-transparent transition resize-none"
          style={{ "--tw-ring-color": "#009b97" } as React.CSSProperties}
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={parentId ? "Write a reply…" : "Share your thoughts…"}
        />
      </div>

      <div className="flex items-center gap-2 justify-end">
        {onCancel && (
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition"
          >
            Cancel
          </button>
        )}
        <button
          onClick={() => mutation.mutate()}
          disabled={!content.trim() || mutation.isPending}
          className="px-5 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:scale-105"
          style={{ background: "linear-gradient(135deg, #009b97, #007a77)" }}
        >
          {mutation.isPending ? "Posting…" : parentId ? "Reply" : "Post"}
        </button>
      </div>

      {mutation.isError && (
        <p className="text-xs text-red-500">Failed to post. Please try again.</p>
      )}
    </div>
  );
}
