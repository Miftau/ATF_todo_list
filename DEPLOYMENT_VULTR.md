# Deploying PROGRESS Flow on Vultr

This guide covers **Zero-Touch GitHub Actions CI/CD** (recommended) as well as **Manual SSH Deployment** to a **Vultr Cloud Compute** Ubuntu VPS using **Docker Compose** and **Caddy** (automatic Let's Encrypt HTTPS).

---

## 1. Provision a Vultr Cloud Compute Instance

1. Sign in to the [Vultr Customer Portal](https://my.vultr.com/) and click **Deploy +** -> **Deploy New Server**.
2. **Choose Type**: **Cloud Compute — Shared CPU**.
3. **Server Location**: Pick the region closest to your Neon project region (e.g., New Jersey / Chicago for `aws-us-east-1` / `aws-us-east-2`, or Frankfurt for `aws-eu-central-1`).
4. **Server Image**: **Ubuntu 24.04 LTS x64**.
5. **Server Size**: Even a **1 vCPU / 1–2 GB RAM** plan works smoothly because GitHub Actions builds the Docker image on GitHub's 16 GB RAM runners before shipping it to Vultr!
6. **SSH Keys**: Select the `vultr_ed25519` public key you added to Vultr.
7. Click **Deploy Now** and copy the server's **Public IPv4 Address**.

---

## 2. Add GitHub Actions Secrets (`Settings -> Secrets and variables -> Actions`)

Open your repository on GitHub (`https://github.com/Miftau/ATF_todo_list/settings/secrets/actions`) and click **New repository secret** for the following:

### Required SSH Secrets
| Secret Name | Value |
| --- | --- |
| `VULTR_HOST` | Your Vultr server's Public IPv4 address (e.g., `203.0.113.42`) |
| `VULTR_SSH_KEY` | Your private SSH key (`Get-Content -Raw "$env:USERPROFILE\.ssh\vultr_ed25519" \| Set-Clipboard` in PowerShell) |

### Application Runtime Secrets (Automatically synced to `/opt/atf-todo/.env` on Vultr)
| Secret Name | Value |
| --- | --- |
| `DATABASE_URL` | Your Neon Lakebase Postgres pooled (`-pooler`) connection string |
| `NEON_AUTH_BASE_URL` | Your Neon Managed Better Auth URL |
| `GROQ_API_KEY` | Your free Groq API key (`gsk_...`) for `openai/gpt-oss-120b` |
| `APP_DOMAIN` | *(Optional)* Custom domain pointing an A-record to `VULTR_HOST` (e.g. `todo.yourdomain.com`) for automatic Let's Encrypt HTTPS. Leave unset to serve immediately over `http://<VULTR_HOST>`! |
| `DATABASE_URL_UNPOOLED` | *(Optional)* Direct Neon Postgres URL |
| `NEON_AUTH_COOKIE_SECRET` | *(Optional)* 32+ char random string; auto-generated and persisted on the server if omitted |
| `VULTR_USER` | *(Optional)* Defaults to `root` |
| `VULTR_PORT` | *(Optional)* Defaults to `22` |

---

## 3. Add Your Production URL to Neon Auth Trusted Domains

Before signing in with Neon Auth on the live URL, whitelist your Vultr origin in **Neon Console -> Auth -> Domains** (or via CLI):

```powershell
# If using a custom HTTPS domain:
neon.cmd neon-auth domain add https://todo.yourdomain.com

# Or if testing directly on the raw Vultr IPv4 address:
neon.cmd neon-auth domain add http://<YOUR_VULTR_IPV4>
```

---

## 4. Push to `main` to Trigger Automated Deployment

Once your secrets are saved in GitHub, commit and push to `main`:

```powershell
git add .
git commit -m "Implement PROGRESS Flow app and automated Vultr CI/CD"
git push origin main
```

What [.github/workflows/deploy-vultr.yml](./.github/workflows/deploy-vultr.yml) does automatically on every push to `main` (or manual **Actions -> CI & Deploy to Vultr -> Run workflow**):
1. Runs `npm ci`, `npm run typecheck`, and `npm run build` to block broken builds.
2. Builds the standalone production Docker image (`atf-todo-app:latest`) using GitHub Actions layer caching.
3. Connects to your Vultr Ubuntu VPS over SSH (automatically normalizing Windows CRLF line endings in `VULTR_SSH_KEY`).
4. Self-bootstraps Docker Engine, Docker Compose v2, and UFW firewall (`22`, `80`, `443`) on first run if not yet installed.
5. Syncs `/opt/atf-todo/.env` with `0600` permissions, loads the container image, launches `app` + `caddy`, and verifies `GET /api/health` returns `200 OK`.

---

## Alternative: Manual Bootstrap Directly on the Vultr VPS

If you ever want to set up or rebuild directly on the server without GitHub Actions, SSH in and run [deploy/vultr-setup.sh](./deploy/vultr-setup.sh):

```bash
ssh -i ~/.ssh/vultr_ed25519 root@<YOUR_VULTR_IPV4>
bash /opt/atf-todo/deploy/vultr-setup.sh
```
