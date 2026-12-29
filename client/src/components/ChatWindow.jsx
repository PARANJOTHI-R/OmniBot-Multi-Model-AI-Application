import { useEffect, useRef } from 'react'
import EmptyState from './EmptyState'
import MessageBubble from './MessageBubble'

export default function ChatWindow({ messages, onSelectPrompt }) {
  const windowRef = useRef(null)

  useEffect(() => {
    const chat = windowRef.current
    chat.scrollTop = messages.length ? chat.scrollHeight : 0
  }, [messages])

  return (
    <div className="chat-window" ref={windowRef}>
      {messages.length === 0 ? (
        <EmptyState onSelectPrompt={onSelectPrompt} />
      ) : (
        <div className="messages" role="log" aria-label="Conversation">
          {messages.map((message, index) => (
            <MessageBubble key={index} message={message} />
          ))}
        </div>
      )}
    </div>
  )
}
