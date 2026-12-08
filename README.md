# PROGRESS Flow — Human-First, AI-Optional Task Workspace

An editorial, mobile-friendly To-Do web application built for the **ATF Challenge** with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Neon Lakebase Postgres & Neon Auth**, and **Groq API (`openai/gpt-oss-120b`)** — packaged for one-command deployment on **Vultr Cloud Compute**.

---

## Key Highlights

- **Human-First, Optional AI Philosophy**: Switch seamlessly at any moment between three working modes:
  1. **Manual Only (`AI Off`)**: Pure, distraction-free task journal with deterministic keyboard shorthands (`!urgent`, `!high`, `@tomorrow`, `#tag`, `~30m`), custom collections, subtasks, and a built-in Pomodoro Focus Timer. All AI buttons disappear completely.
  2. **Selective AI (`Partial`)**: Stay in control — click **AI Structure** on messy notes or **Suggest Steps** on complex tasks to preview draft suggestions from Groq `openai/gpt-oss-120b`, then check, uncheck, or edit only what you want to keep.
  3. **Full AI Flow (`Full`)**: Unlocks the **"Plan My Day"** burnout-aware daily focus architect and the conversational **PROGRESS Copilot** drawer with 1-click task proposal cards.
- **Neon Auth + 1-Click Demo Login**:
  - Full Registration, Login, Password Strength validation, accessible password unmasking, Email OTP verification, and Password Reset powered by **Neon Managed Better Auth (`@neon/auth`)**.
  - **1-Click Demo Login** creates an isolated, HMAC-signed Demo Workspace pre-populated with realistic tasks and collections (with a 1-click **Reset Sample Data** option) so reviewers can test immediately without signing up.
- **Warm Editorial Focus UI/UX**:
  - Paired editorial serif (`Newsreader`), humanist UI sans (`Plus Jakarta Sans`), and precision monospace (`JetBrains Mono`) with adaptive **Warm Paper (Light)** and **Obsidian Candlelight (Dark)** themes.
  - Built with accessible native `<dialog>` modals, semantic `<search>` landmarks, IME-safe inputs, and 48px+ mobile thumb navigation.

---

## Quick Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure `.env.local`** (a starter `.env.local` with a secure random `NEON_AUTH_COOKIE_SECRET` is already created):
   - `DATABASE_URL`: Your Neon Lakebase Postgres pooled connection string (`-pooler`)
   - `DATABASE_URL_UNPOOLED`: Your Neon direct connection string (optional; used for `npm run db:push`)
   - `NEON_AUTH_BASE_URL`: Your Neon Managed Better Auth URL
   - `GROQ_API_KEY`: Your free-tier Groq API key from [console.groq.com](https://console.groq.com/keys)

3. **(Optional) Push Drizzle schema explicitly**:
   *(Tables also auto-initialize idempotently on first server query.)*
   ```bash
   npm run db:push
   ```

4. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Deploying to Vultr

Full production files (`Dockerfile`, `docker-compose.yml`, `deploy/Caddyfile`, `deploy/vultr-setup.sh`, and `.github/workflows/deploy-vultr.yml`) are included. See **[DEPLOYMENT_VULTR.md](./DEPLOYMENT_VULTR.md)** for the step-by-step Vultr Cloud Compute guide.
