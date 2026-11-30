# HAAZRI DIARY · हाज़िरी डायरी

[![Docker CI](https://github.com/vinay5223-VV/haazri-diary/actions/workflows/docker.yml/badge.svg)](https://github.com/vinay5223-VV/haazri-diary/actions/workflows/docker.yml)

Live demo: _add the deployed HTTPS link here._

A voice-first Hindi and English work diary for a civic-services hackathon. A worker records a day, checks the spoken interpretation, confirms it and sees their wage balance. An overdue week can become a bilingual complaint they can listen to, print or share.

## Run

With Docker Engine and the Compose plugin running, open a terminal in this folder.

```sh
docker compose up --build
```

Open [the diary on localhost:3000](http://localhost:3000). The app starts with no keys and no `.env`. The health endpoint returns `{"status":"ok"}`. Compose stores SQLite and the generated signing secret in the local `data/` directory. Stop with Ctrl+C. Starting again uses the same data.

### Windows and Node

Double-click **Start HAAZRI DIARY.cmd** on Windows. It opens a running copy or starts the local server using Node 20. It needs npm and internet access the first time it fetches the runtime or dependencies. Keep its server window open during the demo.

For a normal Node 20 installation:

```sh
npm ci
node --test
npm start
```

The backend uses Express and better-sqlite3. The browser loads ES modules directly. Use the same Node major version for installing native dependencies and running the server.

## Supervisor admin

Open `/admin` for the separate supervisor login. Set `ADMIN_PASSPHRASE` in the environment before starting the server. For the clearly labelled **DEMO deployment only**, use `HAAZRI-DEMO-SUPERVISOR` as the passphrase. Do not use that demo passphrase for real worker data. If `ADMIN_PASSPHRASE` is unset, the first run creates a random passphrase, stores its scrypt hash and salt in `data/admin.key`, and prints the passphrase once in the server log; save it before closing that log.

The admin page shows per-worksite account counts, picture symbols, locked/unlocked state, last-active day and an entries meter. It does not expose diary contents, transcripts or complaints. A worker can request account deletion from Settings; the supervisor can delete only after that request. Unlock, picture reset and deletion actions are written to an audit table that contains action, worksite, symbol and timestamp, with no worker name or diary content. Worker and admin sessions use separate signed cookies.

## Deploy a free HTTPS demo

Both free hosts use ephemeral disks, so saved accounts and diary entries can be lost when an instance restarts or redeploys. The server idempotently seeds the sample worksites and demo diaries every time it starts with an empty database. Keep the demo free of real personal records.

### Render

1. Push this repository to GitHub and create a new **Web Service** in Render from it.
2. Choose **Docker** as the runtime and the **Free** instance plan. `render.yaml` contains these settings and `/health` health check.
3. Deploy and open the HTTPS URL Render provides. Render supplies `PORT` to the container; the server listens on it.

### Hugging Face Spaces

1. Create a new Space and select the **Docker** SDK.
2. Upload or connect this repository, keeping the root `Dockerfile`.
3. Set the Space port to **7860** and set `PORT=7860` in the Space variables. The server listens on `0.0.0.0` and honors the supplied `PORT` (the image defaults to 3000 for local Compose).
4. Open the HTTPS Space URL. Space storage is ephemeral; sample data is seeded again after a cold start.

## Language and layout

On first visit, choose Hindi or English. That first tap saves the language and speaks the greeting in both languages; next choose **मेरा फ़ोन** or **साझा फ़ोन**. After the first tap, each screen speaks its question and starts listening. Use **हिं | EN** on any screen to switch labels, picture names, recognition and read-aloud. The choice persists on this device. Switching during an entry or picture sign-in keeps your progress. The parser accepts English, Devanagari and Roman Hinglish in either language. If speech recognition is unavailable, the app asks once more and leaves the tap and typing controls available.

Phones have a bottom navigation bar, tablets use two-column card grids and desktops have a left sidebar. At desktop width, the diary places wage totals beside the calendar. The typing box on the evening screen is always visible.

## Three-minute demo

| Time | Action |
| --- | --- |
| 0:00 | Open in Chrome. Tap **हिन्दी** or **English**, hear the bilingual greeting, then choose **मेरा फ़ोन**. Say “demo” or tap **See demo**, and accept the notice. |
| 0:25 | Let the morning question play. Say “haazri” or “chhutti”; show the large sun and holiday buttons as fallbacks. |
| 0:45 | Open evening work. Say “Worked today, full day, no, half day. No water. Not paid.” Review the read-back and say “haan” to save. Speech matching is automatic; the deterministic matcher is covered by unit tests. |
| 1:20 | Open the diary and tap today’s card, then **Edit this day**. Choose a field, change it by voice or button, and confirm. |
| 1:50 | Open complaints. Dictate into the complaint box or type, wait for the draft-saved message, then use Listen, Share or Print. Say “shikayat bhej di” to mark it shared. |
| 2:25 | Open `/admin` in a separate tab and sign in with the configured supervisor passphrase. Show only worksite counts, symbols, status and entry meters. |
| 2:50 | Return to the worker tab and replay the diary totals. |

For the last-week parser example, try “Aaj talab pe kaam kiya, poora din. Nahi, aadha din. Paani nahi tha. Pichhle hafte ka paisa nahi aaya.” The last spoken day length wins. Last-week payment statements update confirmed work from the previous Monday–Sunday only. A new worked day starts unpaid unless payment for that day is recorded. A previous payment state for that date is preserved when payment refers to last week.

## Accounts and storage

- Four picture worksites, thirty personal symbols and sixteen secret pictures. The three-picture secret uses scrypt with a per-account random salt. The server uses a signed HttpOnly session cookie and generates its key on first start.
- Three wrong sequences lock an account for ten minutes. Someone who knows the site and symbol could deliberately trigger that lockout. This picture secret suits a prototype.
- The morning stamp and evening entry share a single calendar row. Each account can store 500 distinct dates. Settings show usage, a one-time daily rate, sign-out and confirmed account deletion. The daily rate applies to all worked days.
- The service worker caches the interface. Reading or changing personal records needs the server. An offline reload offers a retry. Account data and complaints stay out of the service-worker cache. Shared-phone mode remembers the selected worksite, requires all three secret pictures for diary access, and signs out after a save or 60 seconds without activity. It offers a separate symbol-only morning check-in that cannot read diary or complaint data and is rate limited.
- This prototype does not request phone numbers, IDs, location, faces or photos. It never writes audio to disk. Confirming an entry stores its transcript and fields on the app server. Browser speech recognition may use the browser vendor's online service. Only share a complaint with a recipient you choose.
- Picture-login speech is used transiently in the browser to match the spoken picture name. Voiceprints are deliberately not used because of privacy and replay risk; HAAZRI DIARY does not store login audio or the recognized login phrase. Browser speech recognition may process microphone audio through the browser vendor's service. The admin dashboard never reads worker diaries, transcripts or complaints.

## Sample scheme rules and simulation

The diary is the worker’s own record. All official attendance comparisons are simulated (यह सिर्फ़ नमूना है). Three seed profiles each contain twenty workdays, an overdue wage week and a check-in discrepancy. The demo button copies sample data into a separate diary. Real accounts start empty and have no official attendance feed. No endpoint calls a government service.

All dates use Asia/Kolkata. For each completed unpaid week, count the days after Sunday plus fifteen days. After that grace period, the approximate compensation is unpaid wages × 0.0005 × delay days. Verify this sample rule with the applicable state scheme. Facility drafts identify missing water, shade, first aid or a distant worksite. Shared complaints open for fifteen days offer a follow-up. Sharing opens the device share sheet or WhatsApp, and the worker separately confirms the status.

## Voice and optional services

Use Chrome or Edge with microphone access on localhost or HTTPS. Browser recognition requires connectivity and can vary by device or browser. Read-aloud requires an available voice for the selected language. The voice-matcher and intent tests run against simulated text transcripts; they do not prove live microphone recognition. Replay uses the speaker button. Picture and typing controls work independently of speech availability.

The optional services are inside **वैकल्पिक सेवाएँ** on the evening screen. Each disabled service displays **key not set**. With credentials present, the worker can explicitly send a short recording to Sarvam or typed text to Groq. The normal browser and rule-based flow stays available.

| Variable | Purpose |
| --- | --- |
| `SARVAM_API_KEY` | Optional Sarvam transcription. Up to eighteen seconds of audio is held in memory for the request. |
| `LLM_API_KEY` | Optional Groq key for filling missing day length and pay status. |
| `LLM_MODEL` | A model available to your Groq account that supports JSON object output. |
| `PORT` | Native server port, default 3000. Compose exposes 3000:3000. |

Compose reads optional settings from the shell or a local `.env`; see `.env.example`. Native Node reads process environment variables. Both adapters time out and preserve the manual confirmation step. Adapter contract tests use mocked responses. Vendor calls may incur charges on your own account.

Adapter documentation: [Sarvam REST transcription](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) and [Groq structured responses](https://console.groq.com/docs/structured-outputs).

## Verification

`node --test` covers the English/Hindi/Hinglish parser, translation key parity, language selection, complaint variants, India midnight, week and compensation boundaries, registration collisions, lockout and expiry, quota, demo separation, deletion and optional service contracts. Tests create a temporary database. For an interactive check, run the demo above and confirm the paid and pending totals before and after resolving the complaint.

The admin auth/privacy test checks the separation of worker and admin cookies, the limited dashboard fields, action audit records and the deletion-request gate. Picture matcher tests cover Devanagari, Roman names, synonyms, tolerant spelling, weak-match rejection and yes/no confirmation. Actual browser speech recognition and spoken output still depend on the chosen browser, its voices and microphone permissions.
