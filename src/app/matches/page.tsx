import MatchesTabs from "@/components/MatchesTabs";

export default function MatchesPage() {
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
        <div className="relative max-w-5xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "#009b97" }}>2024 / 25</p>
          <h1 className="text-3xl md:text-4xl font-black">Fixtures &amp; Results</h1>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        <MatchesTabs />
      </div>
    </div>
  );
}
