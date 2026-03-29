import ThreadList from "@/components/thread-list";
import BannedAppealBox from "@/components/banned-appeal-box";
import Link from "next/link";

export default function ForumsPage() {
  return (
    <div className="min-h-screen bg-[var(--background)]">

      {/* Header banner */}
      <div
        className="relative overflow-hidden text-white py-10 px-4"
        style={{ background: "linear-gradient(135deg, #0a0e1a 0%, #0d1f3c 60%, #0a1628 100%)" }}
      >
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-10">
          <div className="w-[500px] h-[500px] rounded-full border border-white" />
          <div className="absolute w-[250px] h-[250px] rounded-full border border-white" />
        </div>
        <div className="relative max-w-5xl mx-auto flex items-end justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "#e85d04" }}>Community</p>
            <h1 className="text-3xl md:text-4xl font-black">Discussions</h1>
          </div>

          <Link
            href="/forums/create"
            className="bg-[#009b97] hover:bg-[#008a86] text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
          >
            + Create Thread
          </Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-6">
          <BannedAppealBox />
        </div>
        <ThreadList />
      </div>
    </div>
  );
}
