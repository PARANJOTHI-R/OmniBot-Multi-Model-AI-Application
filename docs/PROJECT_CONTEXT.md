# OmniBot project context

**Source snapshot** — main, Phase 3 changes based on 5343d55.

OmniBot is a full-stack JavaScript learning project for chatting with local and cloud models. The long-term goals include streaming, saved conversations, intelligent model selection and routing, and agents working together.

**Current milestone** — background generation and FIFO requests across in-memory chats. See the [concurrency correction report](PHASE_3_CONCURRENCY_CORRECTION_REPORT.md).

## Repository map

Tracked application files and these docs are shown below. Generated dependencies, build output and local tooling are omitted.

```text
OmniBot/
├── .gitignore, README.md
├── backend/
│   ├── package.json, package-lock.json, .env.example
│   └── server.js, main.js
├── client/
│   ├── .gitignore, README.md, package.json, package-lock.json, .env.example
│   ├── index.html, vite.config.js, eslint.config.js
│   ├── public/
│   │   └── omnibot.svg, omnibot-dark.svg, icons.svg
│   └── src/
│       ├── main.jsx, App.jsx, App.css, index.css
│       ├── assets/
│       │   ├── hero.png, react.svg, vite.svg
│       │   └── space-grotesk/
│       │       └── LICENSE, space-grotesk-latin-wght-normal.woff2
│       └── components/
│           ├── Sidebar.jsx, ChatHeader.jsx, ChatWindow.jsx
│           └── EmptyState.jsx, MessageBubble.jsx, Markdown.css, ChatInput.jsx, Icon.jsx
└── docs/
    └── PROJECT_CONTEXT.md, LEARNING_NOTES.md, STABILIZATION_REPORT.md, MARKDOWN_IMPLEMENTATION_REPORT.md, PHASE_3_IMPLEMENTATION_REPORT.md
```

## Stack and entry points

Two independent npm packages use JavaScript ES modules. Versions below come from their lockfiles. Node v24.19.0 was observed locally. Neither package pins a Node version.

| Package | Dependencies and tools | Commands from that directory |
| --- | --- | --- |
| `client/` | React and React DOM 19.3.1, plain CSS, react-markdown, remark-gfm, rehype-highlight, highlight.js, Vite 8.4.6, React plugin 6.4.0 | `npm run dev`, `npm run lint`, `npm run build`, `npm run preview` |
| `backend/` | Node.js, Express 5.3.0, cors, nodemon 3.1.14, built-in fetch and Web Streams | `npm start` runs `nodemon server.js` |

Client development dependencies also include ESLint 10.17.0, `@eslint/js`, React Hooks and Refresh plugins, `globals` and React/DOM type definitions. Source is JSX and JavaScript. No automated test suite is checked in. The backend test script is a failing placeholder.

## Frontend architecture

`main.jsx` mounts `App` under React StrictMode. State flows down through props and callbacks pass actions back up.

| Component | Responsibility |
| --- | --- |
| `App` | Owns conversations, active ID, one running request and a FIFO queue, composer focus, viewport/sidebar state and theme. |
| `Sidebar` | Creates, selects and deletes chats, highlights the active row and controls the theme. Settings remains static. |
| `ChatHeader` | Title, reopen button and configured local model label. The dot is a visual indicator only. |
| `ChatWindow` | Chooses the welcome view or maps messages to bubbles. Scrolls when the message array changes. |
| `EmptyState` | Four suggested prompts populate and focus the composer. |
| `MessageBubble` | Renders assistant Markdown and GFM, highlights code and supports code-only or whole-message copying. User text retains the original fence handling. |
| `ChatInput` | Controlled multiline textarea. Send or Enter submits, Shift + Enter inserts a line break. Blank input is ignored. Shows Stop during requests and displays errors. |
| `Icon` | Shared inline SVG paths for controls and suggestions. |

Each chat has a unique ID, first-prompt title (48 code points maximum), ordered role/text messages, creation and update timestamps, draft and error. Each request sends its originating chat’s history. Switching or starting a chat leaves existing requests running. Each chat has a generation status. Deleting the active chat selects the newest remaining one or creates an empty replacement.

### Appearance

- Light mode is the default. It uses a cobalt chat logo, cool white canvas and navy text. Dark mode uses a monochrome logo, near-black canvas and charcoal surfaces. Both use locally bundled Space Grotesk for display text and system fonts for body text.
- `index.css` owns tokens and fonts. `App.css` handles layout, a 760px content cap, a mobile sidebar overlay at 760px and below, and a 440px container query for the welcome view.
- `index.html` restores `omnibot-theme` (`light` or `dark`) from localStorage before first paint. `App` updates the root theme attribute, favicon and saved preference. If storage fails, changes still work until reload.

## Backend and provider contract

Run `npm start` in backend and `npm run dev` in client with Ollama running. See the [stabilization report](STABILIZATION_REPORT.md) for environment overrides, test evidence and limits. The alternate backend/main.js is an independent experiment with a different request shape. Only server.js is launched by npm start.

| Route | Behavior |
| --- | --- |
| GET / | Express health text. Does not probe Ollama. |
| GET /api/config | Returns the configured model name for the header. |
| POST /api/chat | Accepts JSON such as `{"messages":[{"role":"user","content":"Hello"}]}`. Each role must be user, assistant or system with nonblank string content. |

The browser sends the entire current conversation directly to Express using CORS. Express requests streaming from Ollama, decodes newline-delimited JSON and returns UTF-8 plain text. HTTP failures before output return JSON with an error field. An interrupted stream after output closes abnormally so the client can flag partial text.

## Current scope

Local chat, appearance, streaming, Stop and New Chat cancellation are implemented. History exists only in React memory. Settings is a visual placeholder. Reloading loses all conversations. Model routing, cloud providers, agents, authentication and durable history remain outside this milestone.
