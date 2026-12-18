'use strict';

// Exact constants mirrored from backend/app/services/ctis/{stress_engine,drift_enforcer,risk_calculator}.py
const STRESS_WEIGHTS = {
  backend_ml: 0.35,
  weather_risk: 0.25,
  deviation_penalty: 0.25,
  edge_signal: 0.15,
};
const EMA_ALPHA = 0.3;
const MAX_DAILY_JUMP = 0.15;

const DRIFT_LIMITS = {
  Created: 7,
  Active: 14,
  Delayed: 21,
  AtRisk: 28,
  ReadyToHarvest: 14,
};
const MAX_ABSOLUTE_DRIFT = 30;

const WEATHER_WEIGHT = 0.7;
const FARMER_WEIGHT = 0.3;

// Exact constants mirrored from backend/app/services/soe/trust_engine.py
const TRUST_WEIGHTS = {
  completion_ratio: 0.25,
  complaint_ratio: 0.20,
  normalized_rating: 0.25,
  verification_bonus: 0.05,
  consistency_score: 0.15,
  escalation_penalty: 0.10,
};
const DECAY_PER_MONTH = 0.98;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function updateCTIS() {
  const state = document.getElementById('ctis-state').value;
  const ml = parseFloat(document.getElementById('ctis-ml').value);
  const weather = parseFloat(document.getElementById('ctis-weather').value);
  const dev = parseFloat(document.getElementById('ctis-dev').value);
  const edge = parseFloat(document.getElementById('ctis-edge').value);
  const prev = parseFloat(document.getElementById('ctis-prev').value);
  const conf = parseFloat(document.getElementById('ctis-conf').value);
  const season = parseFloat(document.getElementById('ctis-season').value);
  const offset = parseInt(document.getElementById('ctis-offset').value, 10);

  document.getElementById('ctis-ml-val').textContent = ml.toFixed(2);
  document.getElementById('ctis-weather-val').textContent = weather.toFixed(2);
  document.getElementById('ctis-dev-val').textContent = dev.toFixed(2);
  document.getElementById('ctis-edge-val').textContent = edge.toFixed(2);
  document.getElementById('ctis-prev-val').textContent = prev.toFixed(2);
  document.getElementById('ctis-conf-val').textContent = conf.toFixed(2);
  document.getElementById('ctis-season-val').textContent = season.toFixed(2);
  document.getElementById('ctis-offset-val').textContent = `${offset >= 0 ? '+' : ''}${offset}d`;

  // stress_engine.py formula
  const cML = STRESS_WEIGHTS.backend_ml * ml;
  const cWeather = STRESS_WEIGHTS.weather_risk * weather;
  const cDev = STRESS_WEIGHTS.deviation_penalty * dev;
  const cEdge = STRESS_WEIGHTS.edge_signal * edge;
  const rawSignal = cML + cWeather + cDev + cEdge;
  const effectiveSignal = rawSignal * conf;
  let newStress = clamp(EMA_ALPHA * effectiveSignal + (1 - EMA_ALPHA) * prev, 0, 1);

  const delta = newStress - prev;
  let jumpClamped = false;
  if (Math.abs(delta) > MAX_DAILY_JUMP) {
    newStress = clamp(prev + Math.sign(delta) * MAX_DAILY_JUMP, 0, 1);
    jumpClamped = true;
  }

  // risk_calculator.py formula
  const farmerRisk = newStress * 0.7 + dev * 0.3;
  const riskIndex = clamp(
    Math.floor((WEATHER_WEIGHT * weather + FARMER_WEIGHT * farmerRisk + season) * 10000) / 10000,
    0,
    1
  );

  // drift_enforcer.py formula
  const maxAllowed = DRIFT_LIMITS[state] ?? MAX_ABSOLUTE_DRIFT;
  let clampedOffset = offset;
  let driftClamped = false;
  if (Math.abs(offset) > maxAllowed) {
    clampedOffset = Math.sign(offset) * maxAllowed;
    driftClamped = true;
  }
  if (Math.abs(clampedOffset) > MAX_ABSOLUTE_DRIFT) {
    clampedOffset = Math.sign(clampedOffset) * MAX_ABSOLUTE_DRIFT;
    driftClamped = true;
  }

  document.getElementById('out-stress').textContent = newStress.toFixed(3);
  document.getElementById('out-stress-clamp').textContent = jumpClamped
    ? `Clamped by ±${MAX_DAILY_JUMP.toFixed(2)}/day jump guard`
    : `Effective signal: ${effectiveSignal.toFixed(3)} (Δ ${delta >= 0 ? '+' : ''}${delta.toFixed(3)})`;

  document.getElementById('out-risk').textContent = riskIndex.toFixed(3);
  const badge = document.getElementById('out-risk-badge');
  let label = 'Low';
  let cls = 'risk-low';
  let advisory = 'Crop remains within nominal stage envelope. Continue scheduled monitoring and log actions normally.';
  if (riskIndex >= 0.85) {
    label = 'Critical';
    cls = 'risk-crit';
    advisory = 'Critical risk threshold (≥ 0.85). Emit high-priority farmer alert, consider stage delay review, and verify field imagery.';
  } else if (riskIndex >= 0.7) {
    label = 'High';
    cls = 'risk-high';
    advisory = 'High risk threshold (0.70–0.84). Recommend corrective irrigation/protection action within 24h and monitor stress trend.';
  } else if (riskIndex >= 0.5) {
    label = 'Moderate';
    cls = 'risk-mod';
    advisory = 'Moderate risk (0.50–0.69). Keep checking weather outlook and avoid stacking missed actions across stages.';
  }
  badge.textContent = label;
  badge.className = `risk-pill ${cls}`;
  document.getElementById('ctis-advisory').textContent = advisory;

  // Component bars (scaled relative to max possible weight contribution)
  const setBar = (id, numId, val, maxW) => {
    document.getElementById(id).style.width = `${clamp((val / maxW) * 100, 0, 100)}%`;
    document.getElementById(numId).textContent = val.toFixed(3);
  };
  setBar('bar-ml', 'num-ml', cML, STRESS_WEIGHTS.backend_ml);
  setBar('bar-weather', 'num-weather', cWeather, STRESS_WEIGHTS.weather_risk);
  setBar('bar-dev', 'num-dev', cDev, STRESS_WEIGHTS.deviation_penalty);
  setBar('bar-edge', 'num-edge', cEdge, STRESS_WEIGHTS.edge_signal);

  const driftStatus = document.getElementById('drift-status');
  driftStatus.textContent = driftClamped ? 'Clamped' : 'Unclamped';
  driftStatus.className = driftClamped ? 'badge-small clamped' : 'badge-small';
  const ratio = (Math.abs(clampedOffset) / maxAllowed).toFixed(2);
  document.getElementById('drift-detail').textContent =
    `State "${state}" allows ±${maxAllowed}d (hard cap ±${MAX_ABSOLUTE_DRIFT}d). Proposed ${offset >= 0 ? '+' : ''}${offset}d → applied ${clampedOffset >= 0 ? '+' : ''}${clampedOffset}d (drift ratio ${ratio}).`;
}

function updateSOE() {
  const cr = parseFloat(document.getElementById('soe-comp').value);
  const cpr = parseFloat(document.getElementById('soe-cpr').value);
  const rating = parseFloat(document.getElementById('soe-rating').value);
  const cons = parseFloat(document.getElementById('soe-cons').value);
  const esc = parseFloat(document.getElementById('soe-esc').value);
  const months = parseInt(document.getElementById('soe-months').value, 10);
  const verified = document.getElementById('soe-verified').checked ? 1 : 0;

  document.getElementById('soe-comp-val').textContent = cr.toFixed(2);
  document.getElementById('soe-cpr-val').textContent = cpr.toFixed(2);
  document.getElementById('soe-rating-val').textContent = `${rating.toFixed(1)} ★`;
  document.getElementById('soe-cons-val').textContent = cons.toFixed(2);
  document.getElementById('soe-esc-val').textContent = esc.toFixed(2);
  document.getElementById('soe-months-val').textContent = `${months} mo`;

  const raw =
    TRUST_WEIGHTS.completion_ratio * cr +
    TRUST_WEIGHTS.complaint_ratio * (1 - cpr) +
    TRUST_WEIGHTS.normalized_rating * (rating / 5) +
    TRUST_WEIGHTS.verification_bonus * verified +
    TRUST_WEIGHTS.consistency_score * cons -
    TRUST_WEIGHTS.escalation_penalty * esc;

  const clampedRaw = clamp(raw, 0, 1);
  const decayMult = Math.pow(DECAY_PER_MONTH, months);
  const finalScore = clamp(clampedRaw * decayMult, 0, 1);

  let tier = 'Probation';
  if (finalScore >= 0.8) tier = 'Trusted';
  else if (finalScore >= 0.65) tier = 'Standard';
  else if (finalScore >= 0.4) tier = 'Watchlist';

  document.getElementById('out-trust').textContent = finalScore.toFixed(3);
  document.getElementById('out-trust-raw').textContent = `Raw pre-decay: ${clampedRaw.toFixed(3)}`;
  document.getElementById('out-trust-tier').textContent = tier;
  document.getElementById('out-decay-mult').textContent = `Decay factor: ×${decayMult.toFixed(3)}`;
  document.getElementById('trust-meter').style.width = `${finalScore * 100}%`;
}

const SNIPPETS = {
  docker: `git clone https://github.com/malikarpit/cultivax.git
cd cultivax
cp .env.example .env
docker compose up

# Endpoints:
# Frontend  → http://localhost:3000
# Swagger   → http://localhost:8000/docs
# Health    → http://localhost:8000/api/v1/health`,

  backend: `cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env

# Run migrations (single linear head: 4504e00c64f6)
alembic upgrade head

# Seed demo accounts (local dev only)
python -m scripts.seed_demo_users

# Run full pytest suite against PostgreSQL 15
pytest tests/ -q --tb=short

# Start FastAPI server
uvicorn app.main:app --reload --port 8000`,

  frontend: `cd frontend
npm ci --legacy-peer-deps
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local

# Verify TypeScript & production Next.js 14 build
npx tsc --noEmit
npm run build

# Start dev server
npm run dev`,
};

function setupTabs() {
  const codeBlock = document.getElementById('code-block');
  const tabs = document.querySelectorAll('.tab');
  const copyBtn = document.getElementById('copy-btn');

  codeBlock.textContent = SNIPPETS.docker;

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      codeBlock.textContent = SNIPPETS[tab.dataset.tab];
    });
  });

  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(codeBlock.textContent);
      copyBtn.textContent = 'Copied!';
      setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1400);
    } catch {
      copyBtn.textContent = 'Select & Copy';
      setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1400);
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  [
    'ctis-state', 'ctis-ml', 'ctis-weather', 'ctis-dev',
    'ctis-edge', 'ctis-prev', 'ctis-conf', 'ctis-season', 'ctis-offset',
  ].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateCTIS);
  });

  [
    'soe-comp', 'soe-cpr', 'soe-rating', 'soe-cons',
    'soe-esc', 'soe-months', 'soe-verified',
  ].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateSOE);
  });

  updateCTIS();
  updateSOE();
  setupTabs();
});
