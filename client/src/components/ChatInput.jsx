import Icon from './Icon'

export default function ChatInput({
  inputRef,
  draft,
  onChange,
  onSend,
  onStop,
  isLoading,
  error
}) {

  function handleKeyDown(event) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()

      if (!isLoading) {
        onSend()
      }
    }
  }

  function handleSubmit(event) {
    event.preventDefault()

    if (!isLoading) {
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
          onChange={event => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
        />

        {isLoading ? (
          <button
            type="button"
            className="send"
            aria-label="Stop generating"
            title="Stop generating"
            onClick={onStop}
          >
            <svg width="20" height="20" aria-hidden="true">
              <rect x="4" y="4" width="12" height="12" rx="2" fill="currentColor" />
            </svg>
          </button>
        ) : (
          <button type="submit" className="send" aria-label="Send message" disabled={!draft.trim()}>
            <Icon name="send" size={22} />
          </button>
        )}
      </form>

      {isLoading ? (
        <p role="status">Generating…</p>
      ) : error ? (
        <p role="alert">{error}</p>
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
