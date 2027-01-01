import Icon from './Icon'

export default function ChatInput({
  disabled,
  inputRef,
  draft,
  onChange,
  onSend,
  onStop,
  status,
  error
}) {

  const queued = status === 'queued'
  const busy = queued || status === 'generating'
  const cancelLabel = queued ? 'Cancel queued request' : 'Stop generating'

  function handleKeyDown(event) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()

      if (!busy) {
        onSend()
      }
    }
  }

  function handleSubmit(event) {
    event.preventDefault()

    if (!busy) {
      onSend()
    }
  }

  return (
    <footer>
      <form onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          rows="1"
          aria-label="Message OmniBot"
          placeholder="Message OmniBot…"
          value={draft}
          readOnly={queued}
          onChange={event => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
        />

        {busy ? (
          <button
            type="button"
            className="send"
            aria-label={cancelLabel}
            title={cancelLabel}
            onClick={onStop}
          >
            <svg width="20" height="20" aria-hidden="true">
              <rect x="4" y="4" width="12" height="12" rx="2" fill="currentColor" />
            </svg>
          </button>
        ) : (
          <button type="submit" className="send" aria-label="Send message" disabled={disabled || !draft.trim()}>
            <Icon name="send" size={22} />
          </button>
        )}
      </form>

      {busy ? (
        <p role="status">{queued ? 'Queued. Waiting for the current response.' : 'Generating…'}</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : status === 'stopped' || status === 'completed' ? (
        <p role="status">{status === 'stopped' ? 'Stopped' : 'Response complete'}</p>
      ) : (
        <p>
          <kbd>Enter</kbd> to send
          <span>·</span>
          <kbd>Shift + Enter</kbd> for a new line
        </p>
      )}
    </footer>
  )
}
