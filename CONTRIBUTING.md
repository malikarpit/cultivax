# Contributing to CultivaX

Contributions improving crop lifecycle modeling (CTIS), service marketplace trust scoring (SOE), multilingual accessibility (i18n), ML evaluation, or documentation are welcome.

## Development Workflow

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/malikarpit/cultivax.git
   cd cultivax
   ```
2. **Backend (`backend/`, Python 3.11 + PostgreSQL 15):**
   ```bash
   cd backend
   python3 -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   alembic upgrade head
   pytest tests/ -q
   ```
3. **Frontend (`frontend/`, Next.js 14 + Node 20):**
   ```bash
   cd frontend
   npm ci --legacy-peer-deps
   npm run build
   ```
4. **Full Stack (Docker Compose):**
   ```bash
   cp .env.example .env
   docker compose up --build
   ```

## Pull Request Checklist

- All GitHub Actions workflows (`Backend CI`, `Frontend CI`, `Security Pipeline`) pass cleanly.
- No `.env` files, personal emails, logs (`*.log`), SQLite files, or large PDFs/videos are committed.
- Database schema changes include an Alembic migration chained cleanly to the current single head (`4504e00c64f6`).
