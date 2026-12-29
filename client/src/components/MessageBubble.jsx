import { useState } from 'react'
import Icon from './Icon'

function renderMessage(text) {
  // Keep plain text intact and style only fenced code blocks.
  return text.split(/^```[^\n]*\n([\s\S]*?)^```[ \t]*$/gm).map((part, index) => {
    if (index % 2 === 0) return part
    return <pre key={index}><code>{part}</code></pre>
  })
}

export default function MessageBubble({ message }) {
  const [copyStatus, setCopyStatus] = useState('Copy')
  const isUser = message.role === 'user'

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message.text)
      setCopyStatus('Copied')
    } catch {
      setCopyStatus('Copy failed')
    }
    setTimeout(() => setCopyStatus('Copy'), 2000)
  }

  return (
    <article className={message.role} aria-label={isUser ? 'You' : 'OmniBot'}>
      {!isUser && (
        <strong className="author"><img className="logo" src="/omnibot.svg" width="24" alt="" />OmniBot</strong>
      )}
      <div className="message-text">{renderMessage(message.text)}</div>
      <button className="copy" onClick={copyMessage} aria-live="polite">
        <Icon name={copyStatus === 'Copied' ? 'check' : 'copy'} size={15} />
        {copyStatus}
      </button>
    </article>
  )
}
