"use client";

import { useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { ThemeToggle } from "@/components/theme-toggle";

export type AuthViewMode = "sign-in" | "sign-up" | "forgot-password" | "verify-otp";

interface AuthCardProps {
  initialMode: AuthViewMode;
  neonAuthConfigured: boolean;
  databaseConfigured: boolean;
}

function evaluatePasswordStrength(pwd: string): {
  score: number;
  label: string;
  checks: { length: boolean; mixed: boolean; numberOrSymbol: boolean };
} {
  const length = pwd.length >= 8;
  const mixed = /[a-z]/.test(pwd) && /[A-Z]/.test(pwd);
  const numberOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd);
  const longBonus = pwd.length >= 12;

  const score = [length, mixed, numberOrSymbol, longBonus].filter(Boolean).length;
  const labels = ["Too short", "Fair", "Good", "Strong", "Excellent"];

  return {
    score,
    label: pwd.length === 0 ? "Minimum 8 characters" : labels[score],
    checks: { length, mixed, numberOrSymbol },
  };
}

export function AuthCard({
  initialMode,
  neonAuthConfigured,
  databaseConfigured,
}: AuthCardProps) {
  const router = useRouter();
  const formHeadingId = useId();
  const unmaskWarningId = useId();

  const [mode, setMode] = useState<AuthViewMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const otpRef = useRef<HTMLInputElement>(null);

  const pwdStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  function validateField(field: "name" | "email" | "password" | "otp", value: string): string {
    if (field === "name" && mode === "sign-up") {
      if (value.trim().length < 2) return "Please enter your name (at least 2 characters).";
    }
    if (field === "email") {
      if (!value.trim()) return "Please enter your email address.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        return "Please enter a valid email address (for example, alex@domain.com).";
      }
    }
    if (field === "password" && mode !== "verify-otp") {
      if (!value) return "Please enter a password.";
      if ((mode === "sign-up" || mode === "forgot-password") && value.length < 8) {
        return "Use at least 8 characters for your password.";
      }
    }
    if (field === "otp" && (mode === "verify-otp" || (mode === "forgot-password" && bannerSuccess))) {
      if (value.trim().length < 4) return "Enter the verification code sent to your email.";
    }
    return "";
  }

  function handleBlur(field: "name" | "email" | "password" | "otp", value: string) {
    if (!touched[field]) return;
    const err = validateField(field, value);
    setFieldErrors((prev) => ({ ...prev, [field]: err }));
  }

  function switchMode(nextMode: AuthViewMode) {
    setMode(nextMode);
    setFieldErrors({});
    setBannerError(null);
    setBannerSuccess(null);
  }

  async function handleDemoLogin() {
    setBannerError(null);
    setIsDemoLoading(true);
    try {
      const res = await fetch("/api/demo-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Guest Explorer" }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error || "Unable to launch demo workspace.");
      }
      router.push("/workspace");
      router.refresh();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Demo login failed.");
      setIsDemoLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBannerError(null);

    const nextErrors: Record<string, string> = {};
    if (mode === "sign-up") {
      const eName = validateField("name", name);
      if (eName) nextErrors.name = eName;
    }
    const eEmail = validateField("email", email);
    if (eEmail) nextErrors.email = eEmail;

    if (mode === "sign-in" || mode === "sign-up") {
      const ePwd = validateField("password", password);
      if (ePwd) nextErrors.password = ePwd;
    }

    if (mode === "verify-otp") {
      const eOtp = validateField("otp", otp);
      if (eOtp) nextErrors.otp = eOtp;
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.otp) otpRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      return;
    }

    if (!neonAuthConfigured) {
      setBannerError(
        "Neon Auth is not configured in .env.local yet (NEON_AUTH_BASE_URL). Use 'Launch Instant Demo Workspace' below to test everything right now, or add your Neon Auth URL."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === "sign-in") {
        // Clear any leftover demo cookie first so real session takes priority cleanly
        await fetch("/api/demo-auth", { method: "DELETE" }).catch(() => {});

        const { error } = await authClient.signIn.email({
          email: email.trim(),
          password,
          rememberMe,
        });

        if (error) {
          if (
            error.code === "EMAIL_NOT_VERIFIED" ||
            error.message?.toLowerCase().includes("verify")
          ) {
            await authClient.emailOtp
              .sendVerificationOtp({
                email: email.trim(),
                type: "email-verification",
              })
              .catch(() => {});
            setMode("verify-otp");
            setBannerSuccess("We sent a verification code to your email address.");
            setIsSubmitting(false);
            return;
          }
          throw new Error(error.message || "Invalid email or password. Please check and try again.");
        }

        router.push("/workspace");
        router.refresh();
        return;
      }

      if (mode === "sign-up") {
        await fetch("/api/demo-auth", { method: "DELETE" }).catch(() => {});

        const { data, error } = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });

        if (error) {
          throw new Error(error.message || "Could not create account. This email may already be registered.");
        }

        // If branch requires email verification before creating a session token
        if (data?.user && !data.token && !data.user.emailVerified) {
          await authClient.emailOtp
            .sendVerificationOtp({
              email: email.trim(),
              type: "email-verification",
            })
            .catch(() => {});
          setMode("verify-otp");
          setBannerSuccess(
            "Account created! Enter the verification code sent to your email to finish signing in."
          );
          setIsSubmitting(false);
          return;
        }

        router.push("/workspace");
        router.refresh();
        return;
      }

      if (mode === "verify-otp") {
        const { error } = await authClient.emailOtp.verifyEmail({
          email: email.trim(),
          otp: otp.trim(),
        });
        if (error) {
          throw new Error(error.message || "Invalid or expired verification code.");
        }
        // Now sign in or enter workspace
        await authClient.signIn
          .email({ email: email.trim(), password })
          .catch(() => {});
        router.push("/workspace");
        router.refresh();
        return;
      }

      if (mode === "forgot-password") {
        if (!bannerSuccess) {
          // Step 1: Request OTP code
          const { error } = await authClient.emailOtp.sendVerificationOtp({
            email: email.trim(),
            type: "forget-password",
          });
          if (error) {
            throw new Error(error.message || "Could not send password reset code.");
          }
          setBannerSuccess(
            "If an account exists for that email, a 6-digit reset code has been sent. Enter the code and your new password below."
          );
          setIsSubmitting(false);
          return;
        } else {
          // Step 2: Reset password with OTP + new password
          const eOtp = validateField("otp", otp);
          const ePwd = validateField("password", password);
          if (eOtp || ePwd) {
            setFieldErrors({ otp: eOtp, password: ePwd });
            setIsSubmitting(false);
            return;
          }
          const { error } = await authClient.emailOtp.resetPassword({
            email: email.trim(),
            otp: otp.trim(),
            password,
          });
          if (error) {
            throw new Error(error.message || "Could not reset password. Check your code and try again.");
          }
          setMode("sign-in");
          setOtp("");
          setPassword("");
          setBannerSuccess("Password updated! You can now sign in with your new password.");
          setIsSubmitting(false);
          return;
        }
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Authentication failed.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-svh flex flex-col bg-[var(--bg-canvas)]">
      {/* Top minimal navigation */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-8">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 text-[var(--ink-primary)] no-underline"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-primary)] font-editorial text-lg font-semibold text-white shadow-sm">
            A
          </span>
          <span className="font-editorial text-xl font-medium tracking-tight">
            Atelier Flow
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-4 py-6 sm:px-8 lg:grid-cols-12 lg:py-10">
        {/* Left editorial story column (desktop) */}
        <section className="hidden lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:pr-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--ink-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--sage-primary)]" aria-hidden="true" />
              Neon Auth + Lakebase Postgres
            </span>
            <h2 className="mt-5 font-editorial text-4xl leading-[1.15] font-normal tracking-tight text-[var(--ink-primary)]">
              Deliberate focus,{" "}
              <span className="italic text-[var(--accent-primary)]">tailored to how you think.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[var(--ink-secondary)]">
              Use Atelier Flow purely by hand as a serene daily task journal, invite selective AI
              suggestions when breaking down tough goals, or let Groq GPT-OSS 120B help plan your
              entire day.
            </p>

            <ul className="mt-8 space-y-4 text-sm text-[var(--ink-secondary)]">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--sage-soft)] text-[var(--sage-primary)]">
                  ✓
                </span>
                <span>
                  <strong className="text-[var(--ink-primary)]">100% Human-First:</strong> Toggle AI
                  completely off anytime for zero-clutter manual planning.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                  ✨
                </span>
                <span>
                  <strong className="text-[var(--ink-primary)]">Selective or Full AI:</strong> Preview
                  and pick only the subtasks or schedule blocks you actually want.
                </span>
              </li>
            </ul>
          </div>

          <div className="mt-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 p-4 text-xs text-[var(--ink-secondary)]">
            <p className="font-medium text-[var(--ink-primary)]">Environment status</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-surface)] px-2.5 py-1">
                <span
                  className={`h-2 w-2 rounded-full ${
                    databaseConfigured ? "bg-[var(--sage-primary)]" : "bg-[var(--amber-primary)]"
                  }`}
                />
                {databaseConfigured ? "Neon Postgres Ready" : "DB Preview Mode"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-surface)] px-2.5 py-1">
                <span
                  className={`h-2 w-2 rounded-full ${
                    neonAuthConfigured ? "bg-[var(--sage-primary)]" : "bg-[var(--amber-primary)]"
                  }`}
                />
                {neonAuthConfigured ? "Neon Auth Live" : "Demo Auth Ready"}
              </span>
            </div>
          </div>
        </section>

        {/* Right authentication card */}
        <section className="lg:col-span-7">
          <div
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            {/* Mode Switcher Tabs */}
            {(mode === "sign-in" || mode === "sign-up") && (
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="mb-6 grid grid-cols-2 rounded-2xl bg-[var(--bg-subtle)] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "sign-in"}
                  onClick={() => switchMode("sign-in")}
                  className={`min-h-[44px] rounded-xl text-sm font-medium transition cursor-pointer ${
                    mode === "sign-in"
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-sm"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "sign-up"}
                  onClick={() => switchMode("sign-up")}
                  className={`min-h-[44px] rounded-xl text-sm font-medium transition cursor-pointer ${
                    mode === "sign-up"
                      ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-sm"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            <div className="mb-6">
              <h1
                id={formHeadingId}
                className="font-editorial text-3xl font-normal tracking-tight text-[var(--ink-primary)]"
              >
                {mode === "sign-in" && "Welcome back"}
                {mode === "sign-up" && "Create your workspace"}
                {mode === "forgot-password" && "Reset your password"}
                {mode === "verify-otp" && "Verify your email"}
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                {mode === "sign-in" && "Sign in with your Neon Auth account or launch a 1-click demo."}
                {mode === "sign-up" &&
                  "Register a persistent account backed by Neon Lakebase Postgres."}
                {mode === "forgot-password" &&
                  "We will send a one-time verification code to help you set a new password."}
                {mode === "verify-otp" &&
                  `Enter the verification code sent to ${email || "your inbox"}.`}
              </p>
            </div>

            {/* Live Status Banners */}
            <div aria-live="polite" role="status">
              {bannerError && (
                <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[var(--danger-primary)]/30 bg-[var(--danger-soft)] p-3.5 text-sm text-[var(--danger-primary)]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{bannerError}</span>
                </div>
              )}
              {bannerSuccess && (
                <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[var(--sage-primary)]/30 bg-[var(--sage-soft)] p-3.5 text-sm text-[var(--sage-primary)]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{bannerSuccess}</span>
                </div>
              )}
            </div>

            <form
              method="POST"
              action="/api/auth"
              aria-labelledby={formHeadingId}
              onSubmit={handleSubmit}
              noValidate
              className="space-y-4"
            >
              {mode === "sign-up" && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="auth-full-name"
                    className="text-sm font-medium text-[var(--ink-primary)]"
                  >
                    Full name <span aria-hidden="true" className="text-[var(--accent-primary)]">*</span>
                  </label>
                  <input
                    ref={nameRef}
                    id="auth-full-name"
                    name="name"
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyHint="next"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setTouched((prev) => ({ ...prev, name: true }));
                      if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: "" }));
                    }}
                    onBlur={() => handleBlur("name", name)}
                    aria-invalid={Boolean(fieldErrors.name) || undefined}
                    aria-describedby={fieldErrors.name ? "auth-name-error" : undefined}
                    placeholder="Ada Lovelace"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition focus:border-[var(--accent-primary)]"
                  />
                  {fieldErrors.name && (
                    <p id="auth-name-error" className="text-xs font-medium text-[var(--danger-primary)]">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-email"
                  className="text-sm font-medium text-[var(--ink-primary)]"
                >
                  Email address{" "}
                  <span aria-hidden="true" className="text-[var(--accent-primary)]">*</span>
                </label>
                <input
                  ref={emailRef}
                  id="auth-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setTouched((prev) => ({ ...prev, email: true }));
                    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: "" }));
                  }}
                  onBlur={() => handleBlur("email", email)}
                  aria-invalid={Boolean(fieldErrors.email) || undefined}
                  aria-describedby={fieldErrors.email ? "auth-email-error" : undefined}
                  placeholder="you@domain.com"
                  className="min-h-[48px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition focus:border-[var(--accent-primary)]"
                />
                {fieldErrors.email && (
                  <p id="auth-email-error" className="text-xs font-medium text-[var(--danger-primary)]">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              {(mode === "verify-otp" || (mode === "forgot-password" && bannerSuccess)) && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="auth-otp"
                    className="text-sm font-medium text-[var(--ink-primary)]"
                  >
                    Verification code{" "}
                    <span aria-hidden="true" className="text-[var(--accent-primary)]">*</span>
                  </label>
                  <input
                    ref={otpRef}
                    id="auth-otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value);
                      setTouched((prev) => ({ ...prev, otp: true }));
                      if (fieldErrors.otp) setFieldErrors((prev) => ({ ...prev, otp: "" }));
                    }}
                    onBlur={() => handleBlur("otp", otp)}
                    aria-invalid={Boolean(fieldErrors.otp) || undefined}
                    aria-describedby="auth-otp-hint"
                    placeholder="123456"
                    className="font-mono-code min-h-[48px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 tracking-widest text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                  />
                  <p id="auth-otp-hint" className="text-xs text-[var(--ink-muted)]">
                    {fieldErrors.otp ? (
                      <span className="font-medium text-[var(--danger-primary)]">
                        {fieldErrors.otp}
                      </span>
                    ) : (
                      "Paste or type the numeric code from your email."
                    )}
                  </p>
                </div>
              )}

              {(mode === "sign-in" ||
                mode === "sign-up" ||
                (mode === "forgot-password" && bannerSuccess)) && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="text-sm font-medium text-[var(--ink-primary)]"
                    >
                      {mode === "forgot-password" ? "New password" : "Password"}{" "}
                      <span aria-hidden="true" className="text-[var(--accent-primary)]">*</span>
                    </label>

                    {mode === "sign-in" && (
                      <button
                        type="button"
                        onClick={() => switchMode("forgot-password")}
                        className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      ref={passwordRef}
                      id="auth-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={mode === "sign-in" ? 1 : 8}
                      autoComplete={
                        mode === "sign-in" ? "current-password" : "new-password"
                      }
                      enterKeyHint="done"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setTouched((prev) => ({ ...prev, password: true }));
                        if (fieldErrors.password)
                          setFieldErrors((prev) => ({ ...prev, password: "" }));
                      }}
                      onBlur={() => handleBlur("password", password)}
                      aria-invalid={Boolean(fieldErrors.password) || undefined}
                      aria-describedby={
                        fieldErrors.password ? "auth-password-error" : "auth-password-help"
                      }
                      placeholder={mode === "sign-in" ? "Enter your password" : "At least 8 characters"}
                      className="min-h-[48px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pl-4 pr-12 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition focus:border-[var(--accent-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-pressed={showPassword}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-describedby={unmaskWarningId}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                    <span id={unmaskWarningId} className="visually-hidden">
                      Warning: activating this button displays your password visibly on the screen.
                    </span>
                  </div>

                  {fieldErrors.password && (
                    <p
                      id="auth-password-error"
                      className="text-xs font-medium text-[var(--danger-primary)]"
                    >
                      {fieldErrors.password}
                    </p>
                  )}

                  {(mode === "sign-up" || (mode === "forgot-password" && bannerSuccess)) && (
                    <div id="auth-password-help" className="mt-1 space-y-1.5">
                      <div className="flex gap-1.5" aria-hidden="true">
                        {[1, 2, 3, 4].map((bar) => (
                          <span
                            key={bar}
                            className={`h-1.5 flex-1 rounded-full transition-colors ${
                              pwdStrength.score >= bar
                                ? pwdStrength.score >= 3
                                  ? "bg-[var(--sage-primary)]"
                                  : "bg-[var(--amber-primary)]"
                                : "bg-[var(--border-subtle)]"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Strength: <span className="font-medium">{pwdStrength.label}</span> (8+
                        characters, mix upper/lowercase & numbers)
                      </p>
                    </div>
                  )}
                </div>
              )}

              {mode === "sign-in" && (
                <div className="flex items-center gap-2.5 pt-1">
                  <input
                    id="auth-remember"
                    name="rememberMe"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded accent-[var(--accent-primary)] cursor-pointer"
                  />
                  <label
                    htmlFor="auth-remember"
                    className="text-sm text-[var(--ink-secondary)] cursor-pointer"
                  >
                    Keep me signed in on this device
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isDemoLoading}
                className="mt-2 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Please wait...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === "sign-in" && "Sign In to Workspace"}
                      {mode === "sign-up" && "Create Free Account"}
                      {mode === "verify-otp" && "Verify & Continue"}
                      {mode === "forgot-password" &&
                        (bannerSuccess ? "Save New Password" : "Send Reset Code")}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>

              {(mode === "forgot-password" || mode === "verify-otp") && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => switchMode("sign-in")}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to Sign In
                  </button>
                </div>
              )}
            </form>

            {/* Divider + 1-Click Demo Login Card */}
            <div className="relative my-6 flex items-center">
              <div className="flex-grow border-t border-[var(--border-subtle)]" />
              <span className="mx-3 shrink-0 text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                Or test immediately
              </span>
              <div className="flex-grow border-t border-[var(--border-subtle)]" />
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                    <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                    Interactive Demo Workspace
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    Explore pre-populated tasks, manual mode, and Groq AI tools in one click — no
                    registration needed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  disabled={isDemoLoading || isSubmitting}
                  className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-primary)] shadow-xs transition hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-60 cursor-pointer"
                >
                  {isDemoLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Preparing Demo...</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>Demo Login</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
