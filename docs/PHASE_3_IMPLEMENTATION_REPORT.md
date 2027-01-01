# Phase 3 — Chat experience and conversation management

Base commit `5343d55` on main. No commit created. No added dependencies, storage, database, backend changes or model calls for titles.

## Architecture and changes

Before this phase, App held one messages array, draft and error. New Chat cleared them. Sidebar showed sample groups. Inspection covered the composer, header, ChatWindow, Markdown and copy controls, CSS, App's reader and cancellation logic, and Express validation and disconnect propagation. Express already accepts an ordered messages array and needs no conversation state.

| File | Change |
| --- | --- |
| client/src/App.jsx | Conversation factory, title rule, active selection, immutable updates, navigation, deletion and request ownership. |
| client/src/components/Sidebar.jsx | Real history rows, accessible controls, confirmation and scrolling to the active chat. |
| client/src/components/Icon.jsx | Trash icon in the existing SVG set. |
| client/src/App.css | Wrapping titles, active marker, hover and separate delete targets using the current theme. |
| .gitignore | Allow this report in the existing docs allowlist. |
| docs/PROJECT_CONTEXT.md | Current architecture and scope. |
| docs/LEARNING_NOTES.md | State ownership, keys, updates and cancellation exercise. |
| docs/PHASE_3_IMPLEMENTATION_REPORT.md | This report. |

## Data and state

App initializes one empty chat. The conversations array is newest-created first. The active ID points to one record. The active object is derived on each render.

```js
{
  id: '9a30b47c-7313-4529-b01c-8622bab4afe2',
  title: 'Explain React keys',
  messages: [{ role: 'user', text: 'Explain React keys' }],
  createdAt: '2026-01-01T12:00:00.000Z',
  updatedAt: '2026-01-01T12:00:05.000Z',
  draft: '',
  error: ''
}
```

IDs use crypto.randomUUID with a random integer string fallback for browsers without that method. Timestamps are UTC ISO strings. Creating sets both timestamps. Draft edits, submission, partial replies and errors update updatedAt. Selection does not. Draft and error are transient UI fields. A later database design can separate conversation metadata from ordered message rows keyed by conversation ID.

New Chat always prepends a fresh record. The first submitted prompt sets the title immediately, even if generation fails. Whitespace is collapsed and titles longer than 48 Unicode code points become the first 47 trimmed at the end plus an ellipsis. Later prompts never retitle a chat.

## Selection, streaming and deletion

- The sidebar marks the current row with aria-current, a surface change and an accent stripe. Selection closes the mobile drawer. Separate named buttons select or request deletion. A native confirmation precedes deletion.
- One request runs at a time. Switching to another chat or creating one first aborts the active request. Selecting the same row leaves it running. Stop retains received text. Unsent drafts and errors belong to their chat. Sending again resets that chat's error.
- The request captures its source ID and submitted history. Each decoded update replaces one assistant reply using that history. A functional state update changes only the matching record in the latest array. This protects edits to other records, including deletion. The abort signal guards late replies and errors. Controller identity guards cleanup. No draft, ID, error or other conversation is sent to Ollama.
- Deleting an inactive row leaves the current request running. Deleting the active chat stops it and selects the newest remaining chat. Removing the last creates an empty replacement. The active ID keys ChatWindow so copied-state feedback cannot leak between chats.

## Executed checks

Client ESLint passed. Vite build passed with a 560.01 kB minified JS chunk warning (170.09 kB gzip). No warning suppression.

Headless Chrome ran the Vite app and unchanged Express server with a controlled loopback Ollama stand-in. This lets the test hold a response midway through a Java fence, emit a specific error or observe a disconnect.

- Passed initial chat, New Chat, separate history in outgoing requests, switching, draft restoration, whitespace normalization, title truncation and title stability after another submission.
- Passed switching and New Chat during streaming, partial answer retention, Stop, upstream disconnect, per-chat HTTP error visibility and clearing on navigation to a different chat.
- Passed cancelling deletion, deleting an inactive chat during streaming, deleting the active generating chat and deleting the last chat. Verified a fresh empty chat on reload.
- Passed Markdown structure, code token checks, full-message and code clipboard readback, raw history, both themes, narrow 390px mobile drawer interactions and 820px tablet sidebar behavior. A long-history test initially left the section heading offscreen on New Chat. Fixed scrolling and reran the suite successfully.

## Limits and next phase

All chats disappear on refresh. Only the pre-existing theme preference persists. Multiple empty chats can share the same label. Interrupted text remains part of subsequent context. No parallel generation, history size limit in the UI or undo. Tests were temporary, with no live model, physical mobile device or other browser engine tested in this phase.

Suggested next phase for review only — design MySQL persistence for conversation metadata and ordered messages, including explicit rules for incomplete responses and deletion. No persistence implemented here.
