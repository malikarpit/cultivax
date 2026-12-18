# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :---: |
| `1.x` / `main` | Yes |

## Security Architecture & Hygiene

- **Secrets Isolation:** Keep live credentials (`SECRET_KEY`, `DATABASE_URL`, `OPENWEATHER_API_KEY`, `TWILIO_*`, `GCS_*`) strictly in `.env` files excluded by `.gitignore`. Only sanitized `.env.example` templates are committed.
- **Safe Offline Defaults:** Out of the box, CultivaX defaults to the stub SMS provider (`SMS_PROVIDER=stub`) and Open-Meteo weather fallback without requiring external API keys.
- **Hardened Middleware & Auth:** JWT access/refresh authentication with Argon2/bcrypt password hashing, RBAC enforcement, `Idempotency-Key` checks on mutating requests, distributed rate limiting (Redis-backed with in-memory fallback), and strict security headers.
- **Automated SAST:** GitHub Actions runs Bandit high-severity checks on `backend/app/` and scans tracked files for accidental secrets or local paths.

## Reporting a Vulnerability

Please report suspected security issues privately via **GitHub Security Advisories** (`Security` → `Report a vulnerability` on `malikarpit/cultivax`) rather than opening a public issue. Include affected endpoint or page, reproduction steps, and potential impact; expect an initial acknowledgment within 72 hours.
