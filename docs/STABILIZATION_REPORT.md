# OmniBot integration stabilization

Working tree on main, based on 48f9488. No commit created. The earlier report described Qwen. The checkout actually defaulted to llama3.2:3b, which remains the default.

## Run and configure

Use separate terminals. Run Ollama with the configured model installed, then `npm start` in backend and `npm run dev` in client. Defaults work without environment files.

| Setting | Default | Use |
| --- | --- | --- |
| PORT | 3000 | Express port |
| CLIENT_ORIGIN | http://localhost:5173 | Exact allowed browser origin |
| OLLAMA_CHAT_URL | http://localhost:11434/api/chat | Complete local provider endpoint |
| OLLAMA_MODEL | llama3.2:3b | Tag forwarded to Ollama and reported by GET /api/config |
| VITE_API_URL | http://localhost:3000 | Public backend base URL without /api |

Backend variables come from the process environment. For a file on Node 24, copy backend/.env.example to backend/.env and run `node --env-file=.env server.js` from backend. The nodemon start script alone does not load that file. Vite reads client/.env.local automatically at startup. Rebuild production assets after changing VITE_API_URL. Restart Express and reload the page after changing the model.

## Change inventory

| File | Change |
| --- | --- |
| backend/server.js | Model metadata, CORS and provider configuration, message validation, error mapping, UTF-8 and NDJSON processing, disconnect handling. |
| backend/.env.example | Server settings and defaults. |
| client/.env.example | Vite API base setting. |
| client/src/App.jsx | Fetch model metadata, forward loading and error props, decode text incrementally, handle errors outside chat history, guard cancellation and stale requests. |
| client/src/components/ChatHeader.jsx | Show backend model tag. |
| client/src/App.css | Constrain long model labels. |
| client/src/components/ChatInput.jsx | Replace Send with an accessible Stop button during generation. Preserve keyboard controls and the draft. |
| .gitignore | Permit the three handoff documents in Git and exclude local environment files. |
| docs/PROJECT_CONTEXT.md | Current architecture and API. |
| docs/LEARNING_NOTES.md | Streaming and cancellation walkthrough. |
| docs/STABILIZATION_REPORT.md | This handoff. |

## Request lifecycle

Stop aborts the current browser fetch and keeps the partial reply. New Chat aborts and clears the conversation. Unmount also aborts. Controller identity protects a newer request from stale cleanup. Express listens for response close before writableFinished and aborts its Ollama fetch. The provider decides when to release compute.

Before output, invalid requests return 400, oversized bodies 413, missing model/endpoint 404, upstream throttling 429, unreachable or unavailable provider 503 and upstream timeout status 504. Other upstream failures or malformed/empty streams return 502. Unexpected Express errors return 500. After output starts the HTTP status cannot be changed. A broken response is terminated and the UI warns about incomplete text.

## Executed checks

- Node v24.19.0 syntax check, client ESLint and Vite production build passed. Temporary Express processes started successfully and GET / returned the health text.
- **Real local Ollama** on a temporary loopback port, Node HTTP client through Express. Final run returned HTTP 200 with 8 and 18 decoded chunks across two turns. The follow-up recalled BlueFalcon. An earlier short code test returned Unknown, so recall varies. Aborted a longer live request after its first chunk.
- **Headless Chrome through Vite and Express to a controlled local provider**. Verified a model override, visible partial response before completion, split UTF-8, newlines, fenced JavaScript and exact user/assistant/user history. Stop preserved partial text and closed the upstream connection. New Chat closed it before any reply and restored the welcome view. Confirmed visible missing-model and interrupted-stream errors without synthetic assistant errors.
- Controlled HTTP checks passed for invalid content (400), missing model (404), upstream 500 mapped to 502, empty and whitespace-only output (502), and provider offline (503). The test processes used isolated ports. These were temporary checks, not a checked-in suite.

## Remaining limits

No direct measurement of Ollama compute termination or single browser-to-real-model run. No exhaustive browser, mobile or status-code matrix. Midstream errors cannot carry a new JSON status. Stopped or interrupted text remains in the context until reset. History is in memory and subject to request and model limits. No automatic timeout, retry or live configuration refresh. No new providers or persistence were added.
