"use client";

import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";

export default function BannedAppealBox() {
  const { user } = useAuth();

  if (!user?.isBanned) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-red-800">
      <p className="text-sm font-semibold">Your account is currently banned.</p>
      <p className="mt-1 text-sm">
        You can submit a ban appeal for review.
      </p>
      <Link
        href="/appeal"
        className="mt-3 inline-flex rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
      >
        Submit Appeal
      </Link>
    </div>
  );
}