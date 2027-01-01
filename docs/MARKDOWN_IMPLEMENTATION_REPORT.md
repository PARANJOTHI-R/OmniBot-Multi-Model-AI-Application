# OmniBot Markdown implementation report

Phase 2 builds on commit `84ba197` on main. Only assistant presentation changed. The backend, message shape, fetch loop, Stop and New Chat handlers are unchanged.

## Files and dependencies

| File | Change |
| --- | --- |
| client/package.json | Added the four dependencies below. |
| client/package-lock.json | Locked their versions and transitive dependencies. |
| client/src/components/MessageBubble.jsx | Added assistant Markdown, safe link and image handling, labeled code blocks and reusable clipboard feedback. Kept user rendering separate. |
| client/src/components/Markdown.css | Added scoped typography, theme-aware code toolbars, table and code scrolling, inline code and quote styles. |
| .gitignore | Allowed this report through the existing docs ignore rule. |
| docs/PROJECT_CONTEXT.md | Updated the repository map, dependencies and rendering contract. |
| docs/LEARNING_NOTES.md | Updated the rendering walkthrough and practice exercise. |
| docs/MARKDOWN_IMPLEMENTATION_REPORT.md | Recorded implementation, checks and limitations. |

- `react-markdown` 10.1.0 parses Markdown and converts syntax trees to React elements.
- `remark-gfm` 4.0.1 extends parsing with tables, task lists, strikethrough and autolinks.
- `rehype-highlight` 7.0.2 processes block code in the HTML syntax tree through lowlight.
- `highlight.js` 11.13.0 provides the language grammars used by lowlight and the GitHub Dark token stylesheet imported by the client.

## Rendering and streaming

Previously a regular expression split both roles on complete triple-backtick fences. That behavior remains for user input. The assistant path parses the accumulated string as CommonMark with GFM extensions. The Markdown tree becomes an HTML syntax tree in memory. Highlighting adds token spans before React constructs the visible elements. Inline code stays inline. Custom components wrap tables and code for horizontal scrolling.

The code toolbar prefers fence metadata. For untagged code the highlighter tries a limited language subset. Unrecognized tags retain their label and readable text. No match falls back to plain text. Both themes retain the existing dark code surface. Copy Code reads the preformatted text without token markup or fences and removes one terminal newline. Copy uses the entire original message, including Markdown.

Each changed reply is parsed on render. An open fence can extend to the current end of input. Subsequent chunks can close the fence and introduce new paragraphs. Stop leaves the partial string visible. React memoization skips unchanged earlier assistant replies. No buffering delay, final-response gate or transformation of conversation history was added.

## Security

Raw HTML is skipped. No HTML injection or raw HTML plugin is used. React Markdown's URL filtering stays enabled. The link component allows HTTP(S), mailto and fragment references. Other destinations become non-clickable text. External links use noopener and noreferrer. Images display alt text only, avoiding unsolicited network loads. Link destinations are not checked for trustworthiness.

## Executed verification

- Client ESLint and Vite production build passed. Vite reported a 558.96 kB minified JavaScript chunk (169.63 kB gzip), above its 500 kB warning threshold.
- Headless Chrome ran the Vite app through the existing Express route with a temporary local provider emitting controlled NDJSON. The test paused an unfinished Java fence, confirmed partial rendering and loading state, then completed the response. No uncaught browser exceptions were observed.
- DOM checks covered a heading, paragraph, bold, italic, nested ordered/unordered lists, blockquote, inline code, rule, GFM table, checked task and strikethrough. User emphasis markers stayed literal.
- Inspected token spans and labels for Java, JavaScript, Python, HTML, CSS, SQL and JSON. An unlabeled JavaScript example was detected. An unknown tag remained readable without token spans.
- Verified HTTPS link isolation, rejected javascript link and absence of a raw HTML image. Checked light and dark computed styles, long-line scrolling and no chat overflow at desktop and 390px width.
- Read back clipboard values for Java Copy Code and full Markdown Copy. Confirmed exact raw history on the next request. Stopped a second open fence from the mobile layout and confirmed partial output survived, loading cleared and the upstream connection closed.

## Limits

These were temporary integration checks. No live LLM, manual visual review, other browser engines or clipboard denial tests were run in this phase. Autolinks and mailto were inspected in configuration only. Language guesses may change during generation. Large replies incur repeated parsing and highlighting. Incomplete markup can change layout when closed. No full GitHub platform features, executable HTML, remote image loading or math renderer are included.
