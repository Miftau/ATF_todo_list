"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";

export function DemoLaunchButton({
  label = "Try Interactive Demo",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function launch() {
    setLoading(true);
    try {
      const res = await fetch("/api/demo-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Guest Explorer" }),
      });
      if (res.ok) {
        router.push("/workspace");
        router.refresh();
        return;
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={launch}
      disabled={loading}
      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3 text-sm font-semibold text-[var(--ink-primary)] shadow-xs transition hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-60 cursor-pointer ${className}`}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Opening Demo...</span>
        </>
      ) : (
        <>
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
