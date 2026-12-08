import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  Compass,
  Feather,
  Heart,
  ListTree,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { ThemeToggle } from "@/components/theme-toggle";
import { DemoLaunchButton } from "@/components/landing/demo-launch-button";
import { SiteFooter } from "@/components/site-footer";

export const dynamic = "force-dynamic";

function Squiggle() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 18"
      preserveAspectRatio="none"
      className="absolute -bottom-2 left-0 h-3 w-full text-[var(--accent-primary)]"
    >
      <path
        d="M3 11 C 35 2, 62 17, 96 8 S 160 3, 192 11 S 255 16, 297 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default async function LandingPage() {
  const user = await getSessionUser();

  return (
    <div className="flex min-h-svh flex-col text-[var(--ink-primary)]">
      {/* Header */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-[var(--ink-primary)] no-underline">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-primary)] font-editorial text-xl font-semibold text-white shadow-[var(--shadow-card)] -rotate-6">
            P
          </span>
          <span className="font-editorial text-xl font-medium">PROGRESS Flow</span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-2.5">
          <ThemeToggle />
          {user ? (
            <Link
              href="/workspace"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--ink-primary)] px-5 text-sm font-semibold text-[var(--bg-canvas)] no-underline transition hover:opacity-90"
            >
              <span>Open my journal</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                href="/auth/sign-in"
                className="hidden min-h-[46px] items-center rounded-full px-4 text-sm font-medium text-[var(--ink-secondary)] no-underline transition hover:text-[var(--ink-primary)] sm:inline-flex"
              >
                Sign in
              </Link>
              <Link
                href="/auth/sign-up"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--ink-primary)] px-5 text-sm font-semibold text-[var(--bg-canvas)] no-underline transition hover:opacity-90"
              >
                <span>Start gently</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-24 pt-6 sm:px-8 sm:pt-12">
        {/* Hero */}
        <section className="grid items-center gap-14 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="font-hand text-2xl text-[var(--accent-primary)] sm:text-3xl">
              hello, you. take a breath ✿
            </p>

            <h1 className="mt-3 font-editorial text-[2.6rem] leading-[1.04] font-medium sm:text-6xl lg:text-7xl">
              A to-do list that{" "}
              <span className="relative inline-block italic text-[var(--accent-primary)]">
                feels human.
                <Squiggle />
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-lg leading-relaxed text-[var(--ink-secondary)]">
              Write things down the way you&apos;d tell a friend. Keep it entirely by hand,
              ask AI for a nudge on one task, or let it help shape your whole day.{" "}
              <span className="marker font-medium text-[var(--ink-primary)]">You choose how much.</span>
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {user ? (
                <Link
                  href="/workspace"
                  className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-7 text-base font-semibold text-white no-underline shadow-[var(--shadow-float)] transition hover:bg-[var(--accent-primary-hover)]"
                >
                  <span>Continue as {user.name.split(" ")[0]}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/auth/sign-up"
                    className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full bg-[var(--accent-primary)] px-7 text-base font-semibold text-white no-underline shadow-[var(--shadow-float)] transition hover:bg-[var(--accent-primary-hover)]"
                  >
                    <span>Create my free account</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <DemoLaunchButton
                    label="Peek inside — demo"
                    className="!min-h-[54px] !rounded-full !px-6 !text-base"
                  />
                </>
              )}
            </div>

            {!user && (
              <p className="mt-5 flex items-center gap-2 text-sm text-[var(--ink-muted)]">
                <Heart className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                No card, no pressure. The demo needs no sign-up at all.
              </p>
            )}
          </div>

          {/* Tilted, floating preview cards */}
          <div className="relative mx-auto w-full max-w-md lg:col-span-5" aria-hidden="true">
            <div
              className="paper float-slow relative z-10 p-5"
              style={{ "--tilt": "-2deg", transform: "rotate(-2deg)" } as React.CSSProperties}
            >
              <div className="flex items-center justify-between">
                <p className="font-hand text-2xl text-[var(--accent-primary)]">Today, gently</p>
                <span className="rounded-full bg-[var(--sage-soft)] px-3 py-1 text-xs font-semibold text-[var(--sage-primary)]">
                  2 of 4 done
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg-subtle)]/70 p-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--sage-primary)] text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-sm text-[var(--ink-muted)] line-through">Water the plants</span>
                </div>
                <div className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 pl-4">
                  <span className="task-ribbon" style={{ ["--ribbon" as string]: "var(--accent-primary)" }} />
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 h-6 w-6 rounded-full border-2 border-[var(--border-strong)]" />
                    <div>
                      <p className="text-sm font-semibold">Send the proposal to Amara</p>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-medium text-[var(--accent-primary)]">
                          High
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> 25m
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="paper float-slow absolute -bottom-10 -right-2 z-20 w-60 p-4 sm:-right-8"
              style={{ "--tilt": "3deg", transform: "rotate(3deg)", animationDelay: "-3s" } as React.CSSProperties}
            >
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--sage-primary)]">
                <ListTree className="h-3.5 w-3.5" /> A little suggestion
              </p>
              <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
                Break &ldquo;Plan trip&rdquo; into 3 small steps?
              </p>
              <div className="mt-3 flex gap-2">
                <span className="rounded-full bg-[var(--sage-primary)] px-3 py-1 text-xs font-semibold text-white">
                  Yes, show me
                </span>
                <span className="rounded-full px-3 py-1 text-xs font-medium text-[var(--ink-muted)]">
                  Not now
                </span>
              </div>
            </div>

            <span className="absolute -left-4 top-1/2 -z-0 h-40 w-40 rounded-full bg-[var(--accent-soft)] blur-3xl" />
          </div>
        </section>

        {/* Three comfort levels */}
        <section aria-labelledby="modes-heading" className="mt-32">
          <p className="font-hand text-2xl text-[var(--sage-primary)]">your pace, your rules</p>
          <h2
            id="modes-heading"
            className="mt-1 max-w-2xl font-editorial text-3xl leading-tight font-medium sm:text-5xl"
          >
            Three ways to work. Switch whenever you like.
          </h2>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: Feather,
                tone: "var(--ink-primary)",
                bg: "var(--bg-subtle)",
                title: "Just me",
                body: "No AI anywhere. Quick shorthand like !high @tomorrow #home ~30m, steps, collections and a calm focus timer.",
              },
              {
                icon: SlidersHorizontal,
                tone: "var(--sage-primary)",
                bg: "var(--sage-soft)",
                title: "A helping hand",
                body: "Ask for ideas on a single task. You see every suggestion first and keep only what feels right.",
              },
              {
                icon: Compass,
                tone: "var(--accent-primary)",
                bg: "var(--accent-soft)",
                title: "Full companion",
                body: "Plan My Day builds a realistic, kind schedule, and Copilot is there to talk things through.",
              },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.title} className="paper rise-in p-7">
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ background: m.bg, color: m.tone }}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-editorial text-2xl font-medium">{m.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink-secondary)]">{m.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Closing note */}
        <section className="paper mt-28 flex flex-col items-center gap-5 px-6 py-14 text-center">
          <Sun className="h-8 w-8 text-[var(--amber-primary)]" aria-hidden="true" />
          <h2 className="max-w-xl font-editorial text-3xl leading-tight font-medium sm:text-4xl">
            Done is lovely. <span className="italic text-[var(--accent-primary)]">Rested</span> is better.
          </h2>
          {!user && <DemoLaunchButton label="Try the demo journal" className="!rounded-full !px-7" />}
        </section>
      </main>

      <SiteFooter className="!pb-7" />
    </div>
  );
}
