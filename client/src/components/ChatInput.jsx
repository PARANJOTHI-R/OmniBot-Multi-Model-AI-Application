import Icon from './Icon'

export default function ChatInput({ inputRef, draft, onChange, onSend }) {
  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      onSend()
    }
  }

  return (
    <footer>
      <form onSubmit={event => {
        event.preventDefault()
        onSend()
      }}>
        <textarea
          ref={inputRef}
          rows="1"
          aria-label="Message OmniBot"
          placeholder="Message OmniBot…"
          value={draft}
          onChange={event => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button className="send" aria-label="Send message" disabled={!draft.trim()}>
          <Icon name="send" size={22} />
        </button>
      </form>
      <p><kbd>Enter</kbd> to send <span>·</span> <kbd>Shift + Enter</kbd> for a new line</p>
    </footer>
  )
}
