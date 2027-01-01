import { useEffect, useRef } from 'react'
import Icon from './Icon'

export default function Sidebar({
  onClose, onNewChat, darkMode, onToggleTheme,
  conversations, activeId, onSelect, onDelete,
}) {
  const historyRef = useRef(null)
  const newestId = conversations[0]?.id
  const activeButton = useRef(null)

  useEffect(() => {
    if (activeId === newestId) {
      historyRef.current.scrollTop = 0
    } else {
      activeButton.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeId, newestId])

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside>
        <div className="brand">
          <img className="logo" src="/omnibot.svg" alt="" width="32" />
          OmniBot
          <button className="icon-button" aria-label="Close sidebar" onClick={onClose}>
            <Icon name="panel" size={20} />
          </button>
        </div>
        <button className="new-chat" disabled={!onNewChat} onClick={onNewChat}>
          <Icon name="plus" size={20} /> New Chat
        </button>
        <section ref={historyRef} className="history" aria-label="Conversation history">
          <h2>Conversations</h2>
          <ul>
            {conversations.map(chat => (
              <li key={chat.id}>
                <button
                  ref={chat.id === activeId ? activeButton : null}
                  className="chat-link"
                  aria-current={chat.id === activeId ? 'true' : undefined}
                  title={chat.title}
                  onClick={() => onSelect(chat.id)}
                >
                  <Icon name="chat" size={17} />
                  <span>
                    {chat.title}
                    {chat.status !== 'idle' && (
                      <small className="chat-status">{chat.status}</small>
                    )}
                  </span>
                </button>
                <button
                  className="delete-chat"
                  aria-label={`Delete conversation: ${chat.title}`}
                  title="Delete conversation"
                  onClick={() => {
                    if (window.confirm(`Delete “${chat.title}” and its messages?`)) {
                      onDelete(chat.id)
                    }
                  }}
                >
                  <Icon name="trash" size={17} />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <div className="sidebar-footer">
          <button className="theme-toggle" role="switch" aria-checked={darkMode} onClick={onToggleTheme}>
            <Icon name="moon" size={20} /> Dark mode
            <span className="switch-track" aria-hidden="true" />
          </button>
          <div className="settings"><Icon name="settings" size={20} /> Settings</div>
        </div>
      </aside>
    </>
  )
}
