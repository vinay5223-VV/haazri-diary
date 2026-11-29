# HAAZRI DIARY · हाज़िरी डायरी

A voice-first Hindi work diary for a civic-services hackathon. A worker records a day, checks the spoken interpretation, confirms it and sees their wage balance. An overdue week can become a bilingual complaint they can listen to, print or share.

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

## Three-minute demo

| Time | Action |
| --- | --- |
| 0:00 | Open the welcome screen in Chrome, tap **डेमो देखें** and accept the spoken storage notice. Each demo session opens an independent sample diary. |
| 0:20 | Tap **आज का काम**, then the microphone. Say “आज पूरा दिन। नहीं, आधा दिन। पानी नहीं था। पैसा नहीं आया।” A picture picker and a typing panel provide two more ways to give the same entry. |
| 0:50 | Listen to the half-day, unpaid-work and water-problem read-back. Use **बदलें** to change one field, then **हाँ, लिख लें**. With the ₹300 sample rate this adds half a day and ₹150 pending. |
| 1:20 | Tap the day's calendar card and listen. Re-entering the same date updates that record. The totals cover the whole account and the calendar shows the last 30 days. |
| 1:45 | Tap **मसौदा बनाएँ** on the overdue-week card. Listen to the Hindi draft and show the short English block. The complaint screen also has **नमूना तारीख**, which advances the demo by one week. |
| 2:20 | Print or open the share sheet. Mark **शिकायत भेज दी** after sharing. Tap **पैसा आ गया** to mark the linked workdays paid and verify the diary balance. |
| 2:50 | To show picture sign-in, leave the demo via settings. Choose a worksite, an available symbol and three pictures, then repeat the sequence. |

For the last-week parser example, try “Aaj talab pe kaam kiya, poora din. Nahi, aadha din. Paani nahi tha. Pichhle hafte ka paisa nahi aaya.” The last spoken day length wins. Last-week payment statements update confirmed work from the previous Monday–Sunday only. A new worked day starts unpaid unless payment for that day is recorded. A previous payment state for that date is preserved when payment refers to last week.

## Accounts and storage

- Four picture worksites, thirty personal symbols and sixteen secret pictures. The three-picture secret uses scrypt with a per-account random salt. The server uses a signed HttpOnly session cookie and generates its key on first start.
- Three wrong sequences lock an account for ten minutes. Someone who knows the site and symbol could deliberately trigger that lockout. This picture secret suits a prototype.
- The morning stamp and evening entry share a single calendar row. Each account can store 500 distinct dates. Settings show usage, a one-time daily rate, sign-out and confirmed account deletion. The daily rate applies to all worked days.
- The service worker caches the interface. Reading or changing personal records needs the server. An offline reload offers a retry. Account data and complaints stay out of the service-worker cache.
- This prototype does not request phone numbers, IDs, location, faces or photos. It never writes audio to disk. Confirming an entry stores its transcript and fields on the app server. Browser speech recognition may use the browser vendor's online service. Only share a complaint with a recipient you choose.

## Sample scheme rules and simulation

The diary is the worker’s own record. All official attendance comparisons are simulated (यह सिर्फ़ नमूना है). Three seed profiles each contain twenty workdays, an overdue wage week and a check-in discrepancy. The demo button copies sample data into a separate diary. Real accounts start empty and have no official attendance feed. No endpoint calls a government service.

All dates use Asia/Kolkata. For each completed unpaid week, count the days after Sunday plus fifteen days. After that grace period, the approximate compensation is unpaid wages × 0.0005 × delay days. Verify this sample rule with the applicable state scheme. Facility drafts identify missing water, shade, first aid or a distant worksite. Shared complaints open for fifteen days offer a follow-up. Sharing opens the device share sheet or WhatsApp, and the worker separately confirms the status.

## Voice and optional services

Use Chrome or Edge with microphone access on localhost or HTTPS. Browser recognition requires connectivity and can vary by device or browser. Hindi read-aloud requires an installed or available Hindi voice. Tap once to enable speech. Replay uses the speaker button. Picture and typing controls work independently of speech availability.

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

`node --test` covers the Hindi/Hinglish parser, India midnight, week and compensation boundaries, registration collisions, lockout and expiry, quota, demo separation, deletion and optional service contracts. Tests create a temporary database. For an interactive check, run the demo above and confirm the paid and pending totals before and after resolving the complaint.
