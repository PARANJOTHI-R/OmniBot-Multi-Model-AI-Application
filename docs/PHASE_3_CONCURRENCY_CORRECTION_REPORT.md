# Phase 3 concurrency correction

## Queue and lifecycle

App uses an in-memory FIFO queue and a single active request ref. Submission captures the source ID, title and ordered message snapshot. Each chat can have one accepted request at a time. Other chats can submit while a request runs. Switching and New Chat change selection while pending work continues. The older [Phase 3 policy](PHASE_3_IMPLEMENTATION_REPORT.md) is superseded here.

The sidebar and composer read per-chat status from React state. States are idle, queued, generating, completed, stopped and error. A queued prompt stays in its read-only composer until generation starts. Cancelling it keeps the draft editable. When a job starts, it appends the user message, clears the draft and begins streaming. Chunks and errors update only the job’s conversation.

Stop aborts the corresponding request and preserves received text. Deletion aborts that chat’s running request or removes its queued job. The active slot is released after the request settles. Controller identity prevents stale cleanup. Express already watches premature response closure and aborts its Ollama fetch.

## Changes

- App.jsx owns queue scheduling, lifecycle and request ownership.
- ChatInput.jsx shows per-chat status and the correct cancellation action.
- Sidebar.jsx and App.css show statuses beside chat titles.
- The context and learning notes describe the corrected policy. The docs allowlist includes this report.

## Verification

ESLint, Vite build and targeted Chrome checks passed. The browser used Vite, existing Express and a controlled local provider. Checks verified background chunk delivery after switching, queued submission and FIFO advancement, explicit Stop, queued cancellation, active and queued deletion, separate history and errors, and queue advancement after an HTTP failure. Regression checks covered Markdown, highlighted open fences, both themes, and full-message and code clipboard values.

## Limits

Live Ollama and mobile devices were outside the verification run. Aborting releases the slot after the browser request settles. Provider compute termination timing can vary. Queue and chat data reset on reload. Stopped replies remain in context. The existing bundle-size warning remains at about 561 kB minified.
