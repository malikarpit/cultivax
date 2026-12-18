# CultivaX

**Event-Driven Crop Lifecycle Intelligence & Service Orchestration Platform**

CultivaX is a full-stack agricultural platform combining a deterministic **Crop Timeline Intelligence System (CTIS)**, a fraud-aware **Service Orchestration Ecosystem (SOE)**, an ML risk pipeline with rule-based fallback, and an offline-first **Next.js 14 PWA** localized in 5 Indian languages (**English, Hindi, Tamil, Telugu, Marathi**).

[![Backend CI](https://github.com/malikarpit/cultivax/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/malikarpit/cultivax/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/malikarpit/cultivax/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/malikarpit/cultivax/actions/workflows/frontend-ci.yml)
[![Security Pipeline](https://github.com/malikarpit/cultivax/actions/workflows/security.yml/badge.svg)](https://github.com/malikarpit/cultivax/actions/workflows/security.yml)
[![Interactive Lab](https://github.com/malikarpit/cultivax/actions/workflows/pages.yml/badge.svg)](https://malikarpit.github.io/cultivax/)
[![Release](https://img.shields.io/github/v/release/malikarpit/cultivax?color=10b981)](https://github.com/malikarpit/cultivax/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> **Interactive Engineering Lab:** Explore the live CTIS stress/drift/risk simulator (exact production weights), SOE trust-score calculator, and architecture explorer at **[malikarpit.github.io/cultivax](https://malikarpit.github.io/cultivax/)**.

![CultivaX System Architecture](docs/assets/cultivax_architecture.svg)

---

## Verified Repository Inventory

Every figure below is counted directly from the repository tree and verified via GitHub Actions:

| Component | Observed Count | Details |
| :--- | :---: | :--- |
| **Next.js 14 Pages** | **52** | `frontend/src/app/**/page.tsx` (Farmer, Provider, Admin, Public portals) |
| **FastAPI v1 Routers** | **37** | `backend/app/api/v1/*.py` (excl. `__init__.py`) |
| **SQLAlchemy ORM Models** | **51** | `backend/app/models/*.py` (excl. `__init__.py`) |
| **Alembic Migrations** | **27** | Linear chain converging to single head `4504e00c64f6` on PostgreSQL 15 |
| **Backend Service Units** | **16** | 8 domain packages (`ctis`, `soe`, `ml`, `event_dispatcher`, `media`, `notifications`, `recommendations`, `weather`) + 8 core service modules |
| **Backend Pytest Suite** | **58 files** | **516 passed, 20 skipped** against real PostgreSQL 15 + Redis 7 in CI |
| **Offline i18n Languages** | **5** | Inline dictionaries for `EN`, `HI`, `TA`, `TE`, `MR` (zero CDN dependency) |

![CultivaX Verification Scorecard](docs/assets/cultivax_ci_scorecard.svg)

---

## Core Architecture & Design

```mermaid
flowchart TB
  subgraph Client["Offline-First Client (Next.js 14 PWA)"]
    UI["52 App Router Pages · MapLibre GL"]
    I18N["Inline i18n (EN · HI · TA · TE · MR)"]
    SW["Service Worker & Sync Queue (Idempotency-Key)"]
  end

  subgraph Gateway["FastAPI Backend (Python 3.11 · 37 v1 Routers)"]
    AUTH["Argon2id Auth · HttpOnly Cookies · OTP · RBAC"]
    MW["Rate Limiter · Idempotency · Error Envelope"]
  end

  subgraph Engines["Domain Intelligence Engines"]
    CTIS["CTIS: Replay · Stress EMA · Drift Clamp · Risk Index · What-If"]
    SOE["SOE: 6-Factor Trust · Exposure Cap · Fraud · Disputes"]
    ML["ML Risk Predictor · Kill Switch Fallback · Model Registry"]
  end

  subgraph Data["Persistence & Async Event Bus"]
    PG[("PostgreSQL 15 (51 Models · 27 Migrations)")]
    Q["DB FIFO Event Queue (SKIP LOCKED · DLQ)"]
    REDIS[("Redis 7 (Optional Distributed Limits)")]
    GCS["Media Storage (GCS / Local Fallback)"]
  end

  Client -->|"REST / JSON + JWT Cookie"| Gateway
  Gateway --> CTIS & SOE & ML
  CTIS & SOE & ML --> PG & Q
  MW -.-> REDIS
  ML --> GCS
```

### Real Mathematical Weights (Grounded in Source)

- **CTIS Multi-Signal Stress** ([`stress_engine.py`](backend/app/services/ctis/stress_engine.py)):
  `signal = 0.35·ML + 0.25·weather + 0.25·deviation + 0.15·edge` scaled by confidence, smoothed with EMA `α = 0.30`, and guarded by `MAX_DAILY_JUMP = 0.15`.
- **CTIS Composite Risk Index** ([`risk_calculator.py`](backend/app/services/ctis/risk_calculator.py)):
  `risk = 0.70·weather_risk + 0.30·(0.70·stress + 0.30·deviation) + seasonal_adjustment` (`Low < 0.30`, `Moderate < 0.50`, `High < 0.70`, `Critical ≥ 0.85`).
- **CTIS Drift Clamping** ([`drift_enforcer.py`](backend/app/services/ctis/drift_enforcer.py)):
  Clamps stage offsets per state (`Created: ±7d`, `Active: ±14d`, `Delayed: ±21d`, `AtRisk: ±28d`, `ReadyToHarvest: ±14d`, absolute cap `±30d`).
- **SOE Provider Trust** ([`trust_engine.py`](backend/app/services/soe/trust_engine.py)):
  `raw = 0.25·CR + 0.20·(1 − CPR) + 0.25·(rating/5) + 0.05·verified + 0.15·consistency − 0.10·escalation`, decayed monthly by `0.98^months_inactive`.

### Key Engineering Decisions

| Decision | Rationale |
| :--- | :--- |
| **DB-backed FIFO event queue (`SKIP LOCKED`)** | ACID-safe event dispatch with crash recovery & dead-letter queue without requiring a separate message broker |
| **Inline i18n dictionaries** | Guarantees full 5-language rendering offline on rural connections with zero CDN calls |
| **CTIS snapshot checkpoints** | Fast deterministic state replay without scanning the entire historical action log |
| **Mandatory `Idempotency-Key` on mutations** | Safe retries when the offline PWA syncs queued farmer actions |
| **HttpOnly cookies + Argon2id + OTP** | XSS-resistant token storage with transparent bcrypt → Argon2id upgrade on login |
| **`debug_otp` gated to `development`/`testing`** | Supports automated OTP flow verification while strictly hiding codes in production |
| **Open-Meteo weather fallback** | Works immediately out of the box without requiring a paid OpenWeatherMap API key |

---

## Quick Start

### Option 1 — Docker Compose (Recommended)

```bash
git clone https://github.com/malikarpit/cultivax.git
cd cultivax
cp .env.example .env
docker compose up
```

| Service | Local URL |
| :--- | :--- |
| **Frontend (Next.js 14 PWA)** | http://localhost:3000 |
| **API Docs (Swagger UI)** | http://localhost:8000/docs |
| **API Health Check** | http://localhost:8000/api/v1/health |

### Option 2 — Manual Local Setup

#### Backend (Python 3.11 + PostgreSQL 15)

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env

# Verify single migration head and apply all 27 migrations
alembic heads
alembic upgrade head

# Seed local demo accounts (development/evaluation only)
python -m scripts.seed_demo_users

# Start FastAPI
uvicorn app.main:app --reload --port 8000
```

#### Frontend (Node.js 20 + Next.js 14)

```bash
cd frontend
npm ci --legacy-peer-deps
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local
npx tsc --noEmit
npm run build
npm run dev
```

> **Note:** `frontend/package.json` pairs Next.js `14.1.0` / React `18.2` with ESLint `9` / `eslint-config-next 16.2`, so CI installs with `npm ci --legacy-peer-deps`.

### Demo Accounts (Local Development Seed Only)

| Role | Phone | Password | Access Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `+919999999991` | `password123` | Governance, users, providers, ML registry, health, dead letters |
| **Farmer** | `+919999999992` | `password123` | Crops, CTIS timeline, simulator, services, schemes, alerts |
| **Provider** | `+919999999993` | `password123` | Equipment, onboarding, incoming service requests, reviews |

---

## Testing & CI Pipelines

Four GitHub Actions workflows run automatically on pushes to `main`:

- **[`backend-ci.yml`](.github/workflows/backend-ci.yml)** — Spins up PostgreSQL 15 + Redis 7 services, verifies `alembic heads` + `alembic upgrade head`, and runs `pytest tests/ -q --tb=short`.
- **[`frontend-ci.yml`](.github/workflows/frontend-ci.yml)** — Installs with Node 20 (`npm ci --legacy-peer-deps`), runs `npx tsc --noEmit`, and executes a full production `npm run build`.
- **[`security.yml`](.github/workflows/security.yml)** — Runs Bandit high-severity SAST on `backend/app` and audits tracked files for local path or personal Gmail leaks.
- **[`pages.yml`](.github/workflows/pages.yml)** — Validates `site/app.js`, packages generated SVG visuals, and deploys the interactive lab to GitHub Pages.

```bash
# Run backend tests locally (requires PostgreSQL 15 cultivax_test DB)
cd backend
pytest tests/ -q --tb=short

# Run targeted test modules
pytest tests/test_auth.py tests/test_soe_flow.py tests/test_dispute_resolution.py -v
```

---

## Key Features & Portal Surfaces

- **CTIS (Crop Timeline Intelligence):** Deterministic replay, snapshot checkpoints, crop state machine (`Created → Active → Harvested / Closed`), multi-signal stress EMA, drift clamping, temporal anomaly detection, isolated what-if simulation, behavioral adapter, and Farmer-vs-ML yield verification.
- **SOE (Service Orchestration):** Equipment/labor/provider marketplace, 6-factor trust score with temporal decay, 70% exposure fairness cap, 3-signal fraud detection, SLA-tracked disputes, escalation policy, and in-app farmer↔provider messaging.
- **Governance & Admin:** User/provider management, rule templates, feature flags, ML model registry & inference audits, scheduled maintenance monitor, system health, dead-letter queue, analytics, and reports.
- **Farmer Utilities:** Government schemes browser (subsidy, insurance, advisory, loan) with redirect audit logging, weather integration (OpenWeather / Open-Meteo), land parcels with MapLibre GL, and throttled SMS/in-app alerts.

---

## Environment Variables & Scope Note

Root `.env.example` supplies safe local defaults (`SMS_PROVIDER=stub`, Open-Meteo weather fallback, local media upload directory). Real Twilio, GCS, or OpenWeatherMap credentials are optional and must **never** be committed.

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL 15 connection string | Local `cultivax_db` |
| `REDIS_URL` | Optional Redis 7 for distributed rate limits & idempotency | In-memory fallback |
| `SECRET_KEY` | JWT signing key (must be rotated in production) | Dev placeholder |
| `APP_ENV` | `development`, `testing`, or `production` | `development` |
| `SMS_PROVIDER` | `stub` (logs locally) or `twilio` | `stub` |
| `GCS_BUCKET_NAME` | Optional Google Cloud Storage bucket | Local disk fallback |
| `OPENWEATHER_API_KEY` | Optional live weather key | Open-Meteo fallback |

GCP Cloud Run deployment scripts live under [`deploy/`](deploy/) (`setup-cloud-sql.sh`, `deploy-backend.sh`, `run-migrations.sh`).

---

## Documentation & Community Policies

| Document | Description |
| :--- | :--- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Deep-dive system design, CTIS internals, SOE, event dispatcher |
| [docs/API.md](docs/API.md) | API reference — auth, request/response envelopes, rate limits |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Database schema, constraints, and entity relationships |
| [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) | Adding models, endpoints, pages, events, and tests |
| [docs/TECH_STACK.md](docs/TECH_STACK.md) | Technology choices and architectural trade-offs |
| [docs/SECURITY.md](docs/SECURITY.md) | Hardening details, middleware stack, RBAC |
| [docs/SECRETS_ROTATION.md](docs/SECRETS_ROTATION.md) | Secret management and key rotation runbook |
| [SECURITY.md](SECURITY.md) | Vulnerability disclosure policy |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Contribution workflow and PR checklist |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Community standards |
| [SUPPORT.md](SUPPORT.md) | Support channels and troubleshooting |

---

## Team & Attribution

Developed as a team Software Engineering project at the **Faculty of Technology, Delhi University**:

| Contributor | Focus & Contributions |
| :--- | :--- |
| **Arpit** | Lead Developer — Core FastAPI architecture, CTIS engines (stress, drift, simulator), recommendation & alert systems, 5-language i18n dictionaries, infrastructure & Cloud Run deployment |
| **Shivam Yadav** | Full-Stack — ML inference runtime & model registry, media analysis workers, frontend PWA service worker, offline sync hooks |
| **Ravi Patel** | Full-Stack — V1 API controllers & RBAC, SOE trust module, government schemes & analytics APIs, admin dashboard UI, provider/service marketplace frontend |
| **Ayush Kumar Meena** | Full-Stack — CTIS replay engine & DB-backed event dispatcher, auth system & security middleware, dispute resolution API, testing infrastructure |
| **Prince** | Frontend — UI pages, MapLibre GL integration, data grids, charts, stat cards, offline sync UI, frontend polish |

---

## License

Released under the **[MIT License](LICENSE)** — Copyright © 2026 Arpit and CultivaX Contributors.
