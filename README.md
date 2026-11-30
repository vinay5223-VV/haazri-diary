# HAAZRI DIARY · हाज़िरी डायरी

[![Docker CI](https://github.com/vinay5223-VV/haazri-diary/actions/workflows/docker.yml/badge.svg)](https://github.com/vinay5223-VV/haazri-diary/actions/workflows/docker.yml)

**Live demo:** https://haazri-diary.onrender.com

A voice-first Hindi/English diary for rural workers in India's VB-G RAM G job scheme. Speak your day, hear it read back, confirm by voice, and track wages. If pay is late, the app prepares a complaint you can listen to, print or share. No phone numbers, OTPs or IDs are ever asked.

## Run (no keys, no .env needed)

```sh
docker compose up --build
```

Open http://localhost:3000. Health check: `/health`.

Without Docker (Node 20): `npm ci && npm start`. Tests: `node --test`.

## Try it

1. Choose Hindi or English, then **See demo**.
2. Morning: say “haazri” or “chhutti”.
3. Evening: say “Worked today, full day. No water. Not paid.” then say “haan” to save.
4. Diary: tap a day to hear or edit it. Complaints: dictate or type, then Listen / Share / Print.
5. Supervisor: open `/admin`. Demo passphrase (demo only): `HAAZRI-DEMO-SUPERVISOR`.

## Key design choices

- **Voice-first, picture login:** worksite, symbol, 3 secret pictures. Voice can pick pictures, but voiceprints are deliberately not used (privacy and replay risk).
- **Private by design:** admin sees only counts and lock status, never diaries or complaints. Audio is never stored.
- **Shared phones:** shared mode signs out after a save or 60 seconds idle.

## Simulated

Official attendance and complaint filing are simulated (“यह सिर्फ़ नमूना है”). Nothing calls a government system. The 15-day / 0.05% delay rule is a sample rule: verify with the state scheme. The diary is the worker's own record, not official proof.

## Limits

- Speech needs Chrome or Edge, with the mic on localhost or HTTPS.
- Free hosts reset data on restart. Demo data is re-seeded automatically.
- Optional `SARVAM_API_KEY`, `LLM_API_KEY`, `LLM_MODEL` show “key not set” when empty. See `.env.example`.
