"use client";
 
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useMemo, useState, Suspense } from "react";
 
function parsePositiveInt(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}
 
function ReportForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
 
  const postId = parsePositiveInt(searchParams.get("postId"));
  const threadId = parsePositiveInt(searchParams.get("threadId"));
 
  const target = useMemo(() => {
    if (postId && !threadId) {
      return { label: `Post #${postId}`, body: { postId } };
    }
    if (threadId && !postId) {
      return { label: `Thread #${threadId}`, body: { threadId } };
    }
    return null;
  }, [postId, threadId]);
 
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
 
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
 
    if (!target) {
      setError("Invalid report target. Use a postId or threadId.");
      return;
    }
 
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Please provide a reason for the report.");
      return;
    }
 
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }
 
    setSubmitting(true);
    setError(null);
    setSuccess(null);
 
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...target.body,
          reason: trimmed,
        }),
      });
 
      const payload = await res.json().catch(() => null);
 
      if (!res.ok) {
        throw new Error(payload?.error || payload?.message || "Failed to submit report");
      }
 
      setSuccess(payload?.message || "Report submitted successfully.");
      setReason("");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to submit report";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--background)] px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
        <h1 className="text-2xl font-bold text-[var(--foreground)]">Report Content</h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          {target ? `Reporting: ${target.label}` : "Select a post or thread to report."}
        </p>

        {!target && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            Invalid link. This page expects either a postId or threadId query parameter.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          <label className="block text-sm font-semibold text-[var(--foreground)]" htmlFor="report-reason">
            Reason
          </label>
          <textarea
            id="report-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={6}
            disabled={submitting || !target}
            className="w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--muted)] px-3 py-2 text-sm text-[var(--foreground)] outline-none"
            placeholder="Explain why this content should be reviewed..."
          />

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          {success && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {success}
            </p>
          )}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting || !target}
              className="rounded-lg bg-[#009b97] px-4 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Report"}
            </button>
            <Link
              href="/forums"
              className="text-sm font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              Back to forums
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-400 p-4">Loading...</div>}>
      <ReportForm />
    </Suspense>
  );
}