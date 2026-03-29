"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { useAuth } from "@/providers/auth-provider";

export default function AppealPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user === null) {
      const token = localStorage.getItem("token");
      if (!token) {
        router.replace("/login");
      }
    }
  }, [router, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user) {
      setError("You must be logged in to submit an appeal.");
      return;
    }

    if (!user.isBanned) {
      setError("Your account is not currently banned.");
      return;
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError("Please write a reason for your appeal.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/users/${user.id}/appeals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify({ reason: trimmedReason }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error || "Unable to submit appeal");
      }

      setSuccess(data?.message || "Appeal submitted successfully.");
      setReason("");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unable to submit appeal";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[var(--background)] px-4 py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
          <h1 className="text-2xl font-bold text-[var(--foreground)]">Ban Appeal</h1>
          <p className="mt-3 text-sm text-[var(--muted-foreground)]">
            Please sign in to submit an appeal.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex rounded-lg bg-[#009b97] px-4 py-2 text-sm font-semibold text-white"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-black text-[var(--foreground)]">Submit Ban Appeal</h1>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          Explain why your ban should be reviewed by moderators.
        </p>

        {!user.isBanned && (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Your account is not currently banned, so there is no appeal to submit.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
          <label className="mb-2 block text-sm font-semibold text-[var(--foreground)]" htmlFor="appeal-reason">
            Appeal Message
          </label>
          <textarea
            id="appeal-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={7}
            disabled={submitting || !user.isBanned}
            className="w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--muted)] px-3 py-2 text-sm text-[var(--foreground)] outline-none"
            placeholder="Describe your situation and why you are requesting the ban to be removed..."
          />

          {error && (
            <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          {success && (
            <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !user.isBanned}
            className="mt-4 rounded-lg bg-[#009b97] px-4 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit Appeal"}
          </button>
        </form>
      </div>
    </div>
  );
}