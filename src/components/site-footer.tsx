import { Heart } from "lucide-react";

export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer
      className={`border-t border-[var(--border-subtle)] px-4 py-7 pb-28 text-center lg:pb-7 ${className}`}
    >
      <p className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-semibold tracking-[0.18em] text-[var(--ink-secondary)]">
        <span>PROGRESS TEAM</span>
        <Heart className="h-3 w-3 fill-[var(--accent-primary)] text-[var(--accent-primary)]" aria-hidden="true" />
        <span>ATF CHALLENGE</span>
      </p>
      <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">PROGRESS Flow · Made with care</p>
    </footer>
  );
}
