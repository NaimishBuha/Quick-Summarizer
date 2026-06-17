# Deployment Guide

This guide covers deploying Quick Summarizer with the frontend on **Vercel**, the backend on **Render**, and the database on **MongoDB Atlas**. All three have a free tier sufficient for a portfolio deployment.

## Overview

```
Browser → Vercel (React static build) → Render (Flask API) → MongoDB Atlas
```

The frontend never talks to the database directly — all data access goes through the Flask API, so the only secret the frontend needs is the backend's public URL.

---

## 1. MongoDB Atlas (database)

1. Create a free account at mongodb.com/atlas and create a new free-tier (M0) cluster.
2. Under **Database Access**, create a database user with a strong, generated password — not your account password.
3. Under **Network Access**, add an IP allowlist entry. For Render specifically, allow `0.0.0.0/0` (all IPs) since Render's outbound IPs aren't static on the free tier — this is safe because the database itself still requires the username/password to authenticate; the allowlist only controls which IPs can attempt a connection at all.
4. Click **Connect** on your cluster, choose "Drivers", and copy the connection string. It looks like:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
5. Save this — it's your `MONGO_URI` for the backend.

---

## 2. Render (backend)

1. Push your repository to GitHub if you haven't already (see the main README for the git commands).
2. On render.com, click **New → Web Service** and connect your GitHub repo.
3. Configure the service:
   - **Root Directory:** `backend`
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `gunicorn --bind 0.0.0.0:$PORT app:create_app()`
4. Add environment variables under the **Environment** tab — these correspond exactly to `backend/.env.example`:

   | Key | Value |
   |-----|-------|
   | `SECRET_KEY` | Generate with `python -c "import secrets; print(secrets.token_hex(32))"` |
   | `JWT_SECRET_KEY` | Generate a **different** one the same way |
   | `JWT_EXPIRES_HOURS` | `24` |
   | `GOOGLE_API_KEY` | Your Gemini API key from aistudio.google.com |
   | `GEMINI_MODEL` | `gemini-1.5-flash` |
   | `MONGO_URI` | The connection string from Atlas, step 1.4 |
   | `DB_NAME` | `quick_summarizer` |
   | `ALLOWED_ORIGINS` | Your Vercel URL once deployed, e.g. `https://quick-summarizer.vercel.app` |
   | `FLASK_DEBUG` | `false` |

   Remember: this app **fails to start** without `SECRET_KEY` and `JWT_SECRET_KEY` set when `FLASK_DEBUG=false` — this is intentional (see the Security section of the main README) and confirms your secrets are actually configured rather than silently falling back to an insecure default.

5. Deploy. Render will give you a public URL like `https://quick-summarizer-api.onrender.com` — this is your backend's base URL.
6. Verify it's running by visiting `https://your-backend-url.onrender.com/api/health` — you should see `{"status": "ok", "version": "2.0.0"}`.

**Note on the free tier:** Render's free web services spin down after 15 minutes of inactivity and take 30-60 seconds to wake up on the next request. This is normal — your first request after idling will be slow, then fast again. For a portfolio demo, consider a quick "warm-up" visit before sharing the link.

---

## 3. Vercel (frontend)

1. On vercel.com, click **Add New → Project** and import your GitHub repo.
2. Configure the project:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite (should auto-detect)
   - **Build Command:** `npm run build` (default)
   - **Output Directory:** `dist` (default)
3. Add one environment variable:

   | Key | Value |
   |-----|-------|
   | `VITE_API_BASE_URL` | Your Render backend URL + `/api`, e.g. `https://quick-summarizer-api.onrender.com/api` |

4. Deploy. Vercel gives you a URL like `https://quick-summarizer.vercel.app`.
5. **Go back to Render** and update `ALLOWED_ORIGINS` to this exact Vercel URL (no trailing slash), then redeploy the backend. Without this step, the browser will block all API requests with a CORS error — the backend only accepts requests from origins explicitly listed here.

---

## 4. Post-deployment checklist

- [ ] Visit the Vercel URL and confirm the homepage loads
- [ ] Try generating a summary (YouTube URL is the easiest first test)
- [ ] Register an account and confirm login persists across a page refresh
- [ ] Check the Dashboard and History pages load without CORS errors (open browser dev tools → Network tab if anything looks broken)
- [ ] Confirm `ALLOWED_ORIGINS` on Render exactly matches your Vercel URL — a mismatch (even `https://x.vercel.app/` with a trailing slash vs without) will cause silent CORS failures

## 5. Custom domains (optional)

Both Vercel and Render support custom domains on their free tiers. If you attach one, remember to update `ALLOWED_ORIGINS` on Render and `VITE_API_BASE_URL` on Vercel to match — these two values must always stay in sync with each other's actual deployed URLs.

## 6. Rotating secrets later

If a secret is ever accidentally exposed (committed to git, pasted somewhere public), rotate it immediately:
1. Generate a new value with the same `secrets.token_hex(32)` command
2. Update it in Render's environment variables
3. Redeploy — note this invalidates all existing JWT sessions, so users will need to log in again
