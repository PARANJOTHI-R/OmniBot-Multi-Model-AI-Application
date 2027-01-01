import Icon from './Icon'

export default function ChatInput({
  inputRef,
  draft,
  onChange,
  onSend,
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

        <button
          type="submit"
          className="send"
          aria-label="Send message"
          disabled={!draft.trim() || isLoading}
        >
          <Icon name="send" size={22} />
        </button>
      </form>

      {isLoading ? (
        <p role="status">OmniBot is thinking...</p>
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