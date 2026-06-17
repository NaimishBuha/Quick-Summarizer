# ✨ Quick Summarizer

> **AI-powered SaaS application** that distills YouTube videos, PDFs, and web articles into clear, actionable summaries — with keyword extraction, key insights, multi-language support, and a full analytics dashboard.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.11-blue?logo=python)](https://python.org)
[![React](https://img.shields.io/badge/React-18-61dafb?logo=react)](https://react.dev)
[![MongoDB](https://img.shields.io/badge/MongoDB-7-4EA94B?logo=mongodb)](https://mongodb.com)

---

## 📸 Screenshots

> Screenshots aren't included yet — they require a running instance with live data. See [`screenshots/README.md`](screenshots/README.md) for exactly what to capture and the expected filenames. Once captured, the table below will render automatically.

| Home | Dashboard | History |
|------|-----------|---------|
| ![Home](screenshots/home.png) | ![Dashboard](screenshots/dashboard.png) | ![History](screenshots/history.png) |

---

## 🚀 Features

### Core Summarization
- **YouTube** — paste any YouTube URL to get an AI-generated summary
- **PDF** — drag & drop PDF files up to 16MB
- **Article / URL** — paste any article URL for instant extraction and summary

### AI Intelligence
- 🔑 **Keyword Extraction** — automatically identifies key topics
- 💡 **Key Insights** — surfaces the most important takeaways
- 📊 **Summary Statistics** — word count, reading time, compression %
- 🎯 **6 AI Modes** — General, Executive, Study Notes, Blog, Meeting Notes, Research Paper

### Summary Controls
- **4 length options** — Short, Medium, Detailed, Bullet Points
- **9 output languages** — English, Spanish, French, German, Hindi, and more
- **Real-time translation** — translate any summary post-generation

### User Features
- 🔐 **JWT Authentication** — register, login, protected routes
- 📁 **Summary History** — searchable, filterable archive of past summaries
- 📈 **Analytics Dashboard** — usage stats, activity feed, feature breakdown
- 📋 **Export** — copy to clipboard, download as .txt, or download a styled PDF
- 💬 **AI Chat With Summary** — ask follow-up questions grounded in a saved summary's content, with the conversation persisted so you can pick it back up later

### Developer Features
- 🌙 **Dark / Light Mode** — persisted via localStorage
- 📱 **Fully Responsive** — mobile-first design
- 🔒 **Secure** — environment variables with no insecure fallback secrets, JWT auth, rate limiting, regex-injection-safe search, input validation
- 🐳 **Docker Ready** — compose file for one-command startup
- ⚡ **CI Pipeline** — GitHub Actions verifies the backend imports cleanly and the frontend lints/builds on every push
- 🚀 **Code-Split Routes** — non-landing pages load on demand to keep the initial bundle small

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, React Router v6, CSS Modules |
| Backend | Python, Flask, Flask-JWT-Extended |
| Database | MongoDB, PyMongo |
| AI | Google Gemini 1.5 Flash, tiktoken (chunking) |
| PDF Parsing | pypdf |
| PDF Generation | ReportLab |
| Translation | deep-translator |
| Auth | JWT (JSON Web Tokens) |
| Rate Limiting | Flask-Limiter |
| CI/CD | GitHub Actions |
| Deployment | Docker, Docker Compose, Nginx, Vercel, Render, MongoDB Atlas |

---

## 📁 Project Structure

```
Quick-Summarizer/
├── backend/
│   ├── app.py                  # Flask application factory
│   ├── config/
│   │   └── settings.py         # Env-based configuration
│   ├── routes/
│   │   ├── auth.py             # Register / Login / Me
│   │   ├── summarize.py        # YouTube / PDF / URL endpoints
│   │   ├── history.py          # CRUD for saved summaries
│   │   └── analytics.py        # Dashboard data
│   ├── models/
│   │   └── schemas.py          # MongoDB document schemas
│   ├── utils/
│   │   └── ai_processor.py     # Gemini AI + text processing
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx             # Router + providers
│   │   ├── pages/              # Home, Login, Register, Dashboard, History
│   │   ├── components/
│   │   │   ├── ui/             # Button, Badge (reusable)
│   │   │   ├── layout/         # Navbar
│   │   │   └── features/       # SummaryResult, SummaryControls
│   │   ├── context/            # AuthContext, ThemeContext
│   │   ├── services/           # Axios API layer
│   │   └── styles/             # Global CSS design system
│   ├── index.html
│   ├── vite.config.js
│   └── .env.example
│
├── docs/
├── screenshots/
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## ⚙️ Installation

> **Security note:** `.env.example` files contain placeholder values only. Never commit a real `.env` file — both are already covered by `.gitignore`.

### Prerequisites
- Python 3.11+
- Node.js 18+
- MongoDB 7+ (local or [MongoDB Atlas](https://mongodb.com/atlas))
- [Google Gemini API Key](https://aistudio.google.com/app/apikey)

### 1. Clone

```bash
git clone https://github.com/yourusername/Quick-Summarizer.git
cd Quick-Summarizer
```

### 2. Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env and add your GOOGLE_API_KEY, SECRET_KEY, JWT_SECRET_KEY, MONGO_URI

python app.py
# Runs on http://localhost:5000
```

### 3. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env

npm run dev
# Runs on http://localhost:5173
```

### 4. Docker (Optional — runs everything)

```bash
# From root directory
cp backend/.env.example backend/.env
# Edit backend/.env with your values

docker-compose up --build
```

---

## 🔑 Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|----------|-------------|
| `GOOGLE_API_KEY` | Google Gemini API key |
| `SECRET_KEY` | Flask secret key. **Required** when `FLASK_DEBUG=false` — the app refuses to start without it rather than falling back to an insecure default |
| `JWT_SECRET_KEY` | JWT signing secret. Same requirement as above — use a different value than `SECRET_KEY` |
| `JWT_EXPIRES_HOURS` | How long a login session lasts (default: `24`) |
| `MONGO_URI` | MongoDB connection string |
| `DB_NAME` | Database name (default: `quick_summarizer`) |
| `ALLOWED_ORIGINS` | CORS origins (comma-separated) |
| `RATELIMIT_STORAGE_URI` | Optional. Defaults to in-memory; set to a Redis URI for multi-instance deployments so rate limits are enforced consistently across processes |

### Frontend (`frontend/.env`)

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | Backend API base URL |

---

## 🗺 API Reference

| Method | Endpoint | Auth | Rate Limit | Description |
|--------|----------|------|------------|-------------|
| `POST` | `/api/auth/register` | — | 10/hour | Create account |
| `POST` | `/api/auth/login` | — | 15/15min | Login, returns JWT |
| `GET`  | `/api/auth/me` | ✅ | — | Current user info |
| `POST` | `/api/summarize/youtube` | optional | 20/hour | Summarize YouTube video |
| `POST` | `/api/summarize/pdf` | optional | 20/hour | Summarize PDF (multipart) |
| `POST` | `/api/summarize/url` | optional | 20/hour | Summarize web article |
| `POST` | `/api/summarize/translate` | — | 40/hour | Translate text |
| `POST` | `/api/summarize/export-pdf` | optional | 20/hour | Export an unsaved summary to PDF |
| `GET`  | `/api/history/` | ✅ | — | Paginated, searchable history |
| `GET`  | `/api/history/:id` | ✅ | — | Single summary |
| `DELETE` | `/api/history/:id` | ✅ | — | Delete summary |
| `GET`  | `/api/history/:id/export` | ✅ | — | Export a saved summary to PDF |
| `GET`  | `/api/analytics/dashboard` | ✅ | — | User analytics |
| `GET`  | `/api/chat/:id/messages` | ✅ | — | Get chat history for a summary |
| `POST` | `/api/chat/:id/messages` | ✅ | 30/hour | Ask a question about a summary |
| `DELETE` | `/api/chat/:id/messages` | ✅ | — | Clear a summary's chat history |

---

## 🚀 Deployment

For a full walkthrough of deploying the frontend to Vercel, the backend to Render, and the database to MongoDB Atlas, see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## 🔮 Roadmap

- [ ] Automated test coverage (backend pytest suite, frontend component tests) — the CI pipeline currently verifies the app builds and imports cleanly, but does not yet run behavioral tests
- [ ] Browser extension for one-click summarization
- [ ] Batch processing for multiple files
- [ ] Team / workspace sharing
- [ ] API key management for developers
- [ ] Webhook support for summary completion
- [ ] GPT-4 / Claude model support
- [ ] Custom AI prompt templates

---

## 📄 License

MIT © 2026 — Quick Summarizer
