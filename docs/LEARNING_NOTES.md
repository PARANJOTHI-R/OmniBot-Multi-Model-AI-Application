# OmniBot learning notes

Use [Project context](PROJECT_CONTEXT.md) for the file map and API contract. These notes describe concepts visible in the code. The exercises are ways to check your understanding, not claims about what you have mastered.

## Trace a chat through React

1. Open [App.jsx](../client/src/App.jsx). `useState` holds the draft and messages. The title is set once on first submission. The active conversation is derived from its ID.
2. Follow `EmptyState → selectPrompt → ChatInput`. A child calls a function supplied through props. The parent updates `draft`, which controls the textarea's `value`. Typing sends `event.target.value` back through `onChange`. A shared parent lets both children work with one draft.
3. Read `handleKeyDown` in [ChatInput.jsx](../client/src/components/ChatInput.jsx). `preventDefault()` suppresses the newline for Enter. Shift allows multiline input. The composition check protects users selecting characters with an input method. Form submission uses the same send callback.
4. sendMessage rejects blank input, appends the user message, clears the draft and posts the conversation to Express.
5. `ChatWindow` switches between the empty state and `messages.map(...)`. An index key works for this append-and-reset flow. Reordering or deleting individual messages would make stable IDs useful.
6. [MessageBubble](../client/src/components/MessageBubble.jsx) keeps user input literal except for fenced code. AssistantMarkdown receives the growing raw text. react-markdown parses it, remark-gfm adds GitHub syntax and rehype-highlight marks code tokens. React.memo skips earlier replies with unchanged text. CopyButton reads the original message or the code element’s textContent, so highlight spans never enter the clipboard.

### Phase 3 — One conversation per record

- **Derived data** — App keeps an array and active ID. Finding the active chat during render avoids maintaining a second copy of its messages. The draft and error travel with their chat.
- **Immutable updates** — updateConversation uses a functional setter and map. Unchanged chats keep their references. Spread replaces only the supplied fields. A queued stream update therefore preserves a newly typed draft or another chat’s deletion.
- **Closures** — sendMessage captures the source conversation ID before awaiting the network. The FIFO job captures the source ID and history when submitted. Navigation changes selection. The ID directs stream updates and controller identity protects cleanup.
- **Keys** — stable row IDs preserve identity across insertions. Changing ChatWindow’s key resets child UI state, including copy feedback, while App retains the history.
- **Effect** — Sidebar scrolls the selection into view after React commits the new rows. The newest chat returns to the top.

Practice by starting two chats with the same title. Predict which ID changes when deleting one and what should happen if the other is still streaming.

### Request queue

The queue ref holds jobs in submission order. The active request ref prevents two jobs from running at once. React state holds each chat’s visible status. When the active job settles, its finally block releases the slot and starts the next job. Queued cancellation removes a job before it sends HTTP. Active cancellation aborts the browser connection.

### Hooks and browser state

| Tool | What to understand in OmniBot |
| --- | --- |
| `useState` | Each render sees a snapshot. A setter schedules another render. For future stream updates based on prior messages, practise functional setters such as `setMessages(previous => ...)`. |
| `useRef` | `inputRef.current.focus()` and the chat scroll container access DOM elements without storing them in rendering state. |
| `useEffect` | `ChatWindow` sets `scrollTop` after messages render. `App` subscribes to `matchMedia` changes and removes the listener on cleanup. StrictMode helps expose missing cleanup during development. |
| `localStorage` and `dataset` | The HTML bootstrap reads the saved theme early to avoid a theme flash. `toggleTheme` writes to the root element and storage. CSS custom properties let both themes share the layout. |

Keep shared data in `App` and transient feedback near the relevant element. Learn to distinguish UI state, browser preferences and durable conversation storage. Only the first two exist here.

## Trace streaming and cancellation

1. In [App.jsx](../client/src/App.jsx), follow the new array from `updatedMessages` through `map`. The request includes the latest prompt immediately because the handler builds the array before scheduling a render.
2. In [server.js](../backend/server.js), Express runs CORS and JSON middleware before validating roles and content. A rejected fetch indicates a transport failure. HTTP errors still resolve to a response, so check `response.ok` before reading records.
3. Network chunks can split UTF-8 characters and JSON records. `TextDecoderStream` handles characters. The `readLines` async generator buffers the last unfinished line and yields complete lines. Ollama's `done` record confirms completion. End-of-file alone may mean truncation.
4. Express writes only text. After the first write, HTTP headers are committed. An interrupted stream must be signaled by closing the transport instead of mixing an error object into the answer.
5. React reads plain text and replaces the growing assistant bubble with the accumulated reply. Reusing the conversation snapshot prevents creating one bubble per chunk. The request ref guards against overlapping submissions.
6. Stop aborts the browser fetch. Express watches the response for premature closure and aborts the upstream fetch. A cancelled handler must not reset a newer request's loading state, so compare controller identity in `finally`.

## Independent practice

Try these in a scratch file or on paper before looking back at the implementation.

1. **Controlled input** — rebuild a textarea and send button from memory. Verify whitespace rejection, multiline entry and reset after sending.
2. **State ownership** — draw the prop and callback path for a prompt click. Predict which values survive switching away and back, a theme switch and a reload. Check those predictions in the browser.
3. **Rendering** — trace a Java fence across three chunks. Compare the open fence, the completed block and the raw message. Predict what Copy Code and Copy each return.
4. **Validation** — write a small Express route that rejects missing, empty and non-array message lists. Explain why an array containing one malformed object fails the current check.
5. **Streaming** — split a JSON line containing an emoji across several byte chunks. Test two records in one read and a final record without a newline. Verify each text fragment appears exactly once.

## Topics still ahead

Automated regression tests, persistent history, authentication, cloud adapters, routing and agents remain outside the current implementation.
