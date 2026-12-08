import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  Feather,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { ThemeToggle } from "@/components/theme-toggle";
import { DemoLaunchButton } from "@/components/landing/demo-launch-button";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-svh flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Header */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-primary)] font-editorial text-lg font-semibold text-white shadow-xs">
            A
          </span>
          <span className="font-editorial text-xl font-medium tracking-tight">
            Atelier Flow
          </span>
        </div>

        <nav aria-label="Primary" className="flex items-center gap-2.5 sm:gap-3">
          <ThemeToggle />
          {user ? (
            <Link
              href="/workspace"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white no-underline transition hover:bg-[var(--accent-primary-hover)]"
            >
              <span>Open Workspace</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                href="/auth/sign-in"
                className="hidden sm:inline-flex min-h-[44px] items-center rounded-xl px-3.5 py-2 text-sm font-medium text-[var(--ink-secondary)] no-underline transition hover:text-[var(--ink-primary)]"
              >
                Sign In
              </Link>
              <Link
                href="/auth/sign-up"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white no-underline shadow-xs transition hover:bg-[var(--accent-primary-hover)]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </>
          )}
        </nav>
      </header>

      {/* Editorial Hero */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:px-8 sm:pt-14">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)]">
              <span className="h-2 w-2 rounded-full bg-[var(--sage-primary)]" />
              <span>Human-First Task Journal · Optional Groq GPT-OSS 120B</span>
            </div>

            <h1 className="mt-6 font-editorial text-4xl leading-[1.1] font-normal tracking-tight sm:text-6xl">
              Quiet clarity for deliberate work —{" "}
              <span className="italic text-[var(--accent-primary)]">on your own terms.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
              Most AI to-do apps get in your way. Atelier Flow starts as a calm, tactile manual
              planner — and lets you dial intelligence from{" "}
              <strong className="font-semibold text-[var(--ink-primary)]">100% Manual</strong>, to{" "}
              <strong className="font-semibold text-[var(--ink-primary)]">Selective Assist</strong>,
              to{" "}
              <strong className="font-semibold text-[var(--ink-primary)]">Full AI Copilot</strong>{" "}
              whenever you choose.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {user ? (
                <Link
                  href="/workspace"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-white no-underline shadow-sm transition hover:bg-[var(--accent-primary-hover)]"
                >
                  <span>Continue as {user.name}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/auth/sign-up"
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-white no-underline shadow-sm transition hover:bg-[var(--accent-primary-hover)]"
                  >
                    <span>Create Free Account</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <DemoLaunchButton label="Try 1-Click Demo Login" />
                  <Link
                    href="/auth/sign-in"
                    className="inline-flex min-h-[48px] items-center justify-center px-3 py-2 text-sm font-medium text-[var(--ink-secondary)] underline-offset-4 hover:text-[var(--ink-primary)] hover:underline sm:hidden"
                  >
                    Already have an account? Sign in
                  </Link>
                </>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[var(--sage-primary)]" aria-hidden="true" />
                Neon Managed Better Auth
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                Neon Lakebase Postgres
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[var(--amber-primary)]" aria-hidden="true" />
                Groq GPT-OSS 120B (Free Tier)
              </span>
            </div>
          </div>

          {/* Interactive-style Editorial Workspace Preview */}
          <div className="lg:col-span-6">
            <div
              className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7"
              style={{ boxShadow: "var(--shadow-float)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                    Today&apos;s Focus
                  </p>
                  <p className="font-editorial text-2xl font-normal">
                    Tuesday, Editorial Rhythm
                  </p>
                </div>

                <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-xs font-medium">
                  <span className="px-2.5 py-1 text-[var(--ink-secondary)]">Manual</span>
                  <span className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--ink-primary)] shadow-2xs">
                    Selective AI
                  </span>
                  <span className="px-2.5 py-1 text-[var(--ink-secondary)]">Full AI</span>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {/* Completed preview card */}
                <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/45 p-3.5 opacity-80">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--sage-primary)] text-white">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium line-through text-[var(--ink-secondary)]">
                      Connect Neon Lakebase Postgres & pooled connection
                    </p>
                  </div>
                </div>

                {/* Active card with subtasks */}
                <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-elevated)] p-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-[var(--accent-primary)]" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          Ship containerized Next.js release to Vultr VPS
                        </p>
                        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)]">
                          Urgent
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        Verify Caddy automatic HTTPS and healthcheck endpoint.
                      </p>

                      <div className="mt-3 space-y-1.5 border-l-2 border-[var(--border-subtle)] pl-3 text-xs text-[var(--ink-secondary)]">
                        <div className="flex items-center gap-2">
                          <span className="text-[var(--sage-primary)]">✓</span>
                          <span className="line-through">Build standalone Docker image</span>
                        </div>
                        <div className="flex items-center gap-2 text-[var(--ink-primary)]">
                          <span>○</span>
                          <span>Configure Neon Auth trusted domain</span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5">
                          <Clock className="h-3 w-3" aria-hidden="true" /> 45m
                        </span>
                        <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5">
                          #vultr
                        </span>
                        <span className="ml-auto inline-flex items-center gap-1 font-medium text-[var(--sage-primary)]">
                          <Sparkles className="h-3 w-3" aria-hidden="true" /> Steps suggested on
                          request
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Three Modes Explanation Section */}
        <section aria-labelledby="modes-heading" className="mt-20">
          <div className="max-w-2xl">
            <h2
              id="modes-heading"
              className="font-editorial text-3xl font-normal tracking-tight sm:text-4xl"
            >
              Three modes of flow. Switch anytime in one click.
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-secondary)] sm:text-base">
              You decide whether AI stays completely silent, lends a hand on a single task, or
              orchestrates your schedule.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)]">
                <Feather className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-editorial text-xl font-medium">1. Pure Manual Flow</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Turn AI completely off. Enjoy keyboard shorthands (
                <code className="font-mono-code text-xs">!high @tomorrow #work ~30m</code>), custom
                collections, subtasks, and a built-in Pomodoro Focus Timer with zero AI prompts.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--sage-soft)] text-[var(--sage-primary)]">
                <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-editorial text-xl font-medium">2. Selective AI Assist</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Stay in the driver&apos;s seat. Invite Groq GPT-OSS 120B to parse messy notes or
                suggest subtasks—then check, uncheck, or edit only the items you want before saving.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-editorial text-xl font-medium">3. Full AI Architect</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Unlock the &ldquo;Plan My Day&rdquo; daily focus ritual and conversational AI
                Copilot drawer to design realistic schedules, surface quick wins, and prevent
                burnout.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--ink-muted)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          Atelier Flow · Built with Next.js, TypeScript, Tailwind CSS, Neon Postgres &amp; Auth,
          Groq GPT-OSS 120B, ready for Vultr.
        </div>
      </footer>
    </div>
  );
}
