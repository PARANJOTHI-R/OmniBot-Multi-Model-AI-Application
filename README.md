# OmniBot

Single-user React 19 + Vite chat client, Express 5 API, MySQL 8 history and streamed text from Ollama or Gemini. Keep the API on a trusted local machine. There is no authentication, and CORS does not restrict non-browser clients.

## Setup

Use Node 22.12+ or a current LTS, npm and MySQL 8. From the repository root in PowerShell, install dependencies and initialize **missing** environment files.

```powershell
npm ci --prefix backend
npm ci --prefix client
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
```

Skip schema creation for an existing OmniBot database. For a fresh install, run `mysql -u root -p` from the repository root and enter the following in the MySQL client.

```sql
CREATE DATABASE omnibot CHARACTER SET utf8mb4;
SOURCE backend/migrations/create_conversation.sql
SOURCE backend/migrations/create_messages.sql
```

Use an application account with SELECT, INSERT, UPDATE and DELETE on omnibot.*. The scripts select omnibot and are not repeatable migrations. Do not run test.sql for setup.

### Settings

- In backend/.env set DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME for your local database. PORT defaults to 3000 and CLIENT_ORIGIN defaults to http://localhost:5173.
- In client/.env set VITE_API_URL to the Express origin, normally http://localhost:3000, without /api. Never store keys in VITE_ variables.
- Install [Ollama](https://ollama.com/download), start the desktop app or run `ollama serve` and run `ollama pull llama3.2:3b`. OLLAMA_CHAT_URL defaults to http://localhost:11434/api/chat. Set OLLAMA_MODEL to your preferred installed chat model. Discovery uses the adjacent tags and show endpoints.
- Optional cloud access requires a [Gemini API key](https://aistudio.google.com/apikey) in backend/.env as GEMINI_API_KEY. GEMINI_MODEL is the preferred ID. GEMINI_MODELS is a comma-separated allowlist of text generation models, defaulting to GEMINI_MODEL or gemini-3.5-flash-lite. Check the [catalog](https://ai.google.dev/gemini-api/docs/models) for current availability. Only configured IDs advertised for generateContent by [models.list](https://ai.google.dev/api/models) appear. Availability may still depend on quota or region.
- Restart after editing environment files. Both .env files are Git-ignored.

Run in separate terminals from the repository root.

```powershell
cd backend
npm start
```

```powershell
cd client
npm run dev
```

Open http://localhost:5173. A new chat opens automatically. Select a model and send a prompt. The pencil renames the chat. Refresh models after starting Ollama or installing models. Gemini is opt-in. Selecting it sends the conversation context, including earlier local turns, to Google. No automatic cloud fallback occurs.

## Architecture and persistence

- App.jsx opens an empty New Chat on startup, reusing an unused default chat when possible. MySQL supplies the sidebar and ordered history. The browser keeps only the theme in local storage. Per-chat drafts, model choices and queued prompts are session state.
- A single FIFO per page snapshots the chosen model for each request. One outstanding turn per chat is allowed. Switching chats leaves generation running. Cancelling queued work keeps the draft without saving a turn.
- Express validates the provider and model before starting a turn. The message service checks the expected row count under a conversation row lock. In one transaction, on one connection, it allocates consecutive sequence numbers, saves the prompt, reserves a failed assistant row and updates activity or the initial title. Repositories own parameterized SQL. No transaction stays open during inference.
- Providers expose discover and stream. Ollama uses NDJSON. Gemini uses [streamGenerateContent](https://ai.google.dev/api/generate-content) over SSE with a server-side x-goog-api-key header. Assistant roles become model and text goes into parts. Previous nonempty stopped replies are included, failed assistant rows excluded.
- A second transaction locks the parent and updates the reserved row with the accumulated text and final status. Stop uses a request-specific control endpoint so the original stream can confirm the save. Disconnect aborts the provider too. Delete aborts active work and cascades to messages. Finalization cannot recreate a deleted row.
- After a save failure the UI retains the reply and blocks further sends for that chat. Copy it before reloading. An interrupted connection can leave the save outcome unknown. A process crash before finalization leaves a failed marker, without transient chunks.

## HTTP API

JSON unless indicated. Conversation summaries have id, title, created_at and updated_at. IDs are UUIDs.

| Method and path | Input and result |
| --- | --- |
| GET /api/config | groups array with provider, models, optional preferred and error |
| GET /api/conversations | Array of summaries, newest activity first |
| POST /api/conversations | Optional title, defaults to New Chat. Returns 201 and summary |
| GET /api/conversations/:id | Summary plus messages ordered by sequence, each with role, text, status |
| PATCH /api/conversations/:id | title of 1–100 characters. Returns updated summary |
| DELETE /api/conversations/:id | 204 on success |
| POST /api/chat | JSON below. Returns application/x-ndjson |
| POST /api/chat/stop | conversationId and requestId. Returns 202 for cancellation, 200 if finalizing or 409 if no matching request |

Example body for a new chat, replacing IDs with actual values. expectedCount includes all prior stored rows, including empty failure markers.

```json
{"conversationId":"<chat UUID>","requestId":"<fresh UUID>","text":"Hello","expectedCount":0,"provider":"ollama","model":"llama3.2:3b"}
```

Example stream, one JSON object per line.

```json
{"title":"Hello"}
{"delta":"Hi"}
{"status":"completed"}
```

Before streaming, failures return JSON with error and an HTTP status such as 400 (input), 404 (missing chat), 409 (conflict), 413 (body limit), 429 (quota), 502 or 503 (provider or database). After streaming begins, inspect the terminal status completed, stopped or failed and optional error and unsaved fields. EOF alone does not confirm persistence.

## Limits

One Express process and one active browser session are intended. No cross-tab queue, recovery of queued prompts, live reattachment, automatic retries or context truncation. Refresh can interrupt an active request. Model selection resets on reload. History is sent as text and may exceed provider limits. The Express JSON body limit defaults to 100 KB. Run `npm run lint` and `npm run build` in client for frontend checks.
