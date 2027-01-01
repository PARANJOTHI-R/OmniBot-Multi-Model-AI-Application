import { useEffect, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import ChatHeader from './components/ChatHeader'
import ChatWindow from './components/ChatWindow'
import ChatInput from './components/ChatInput'
import './App.css'

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')
const mobileScreen = window.matchMedia('(max-width: 760px)')

function createConversation() {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-'),
    title: 'New Chat',
    messages: [],
    createdAt: now,
    updatedAt: now,
    draft: '',
    error: '',
  }
}

function conversationTitle(text) {
  const characters = Array.from(text.trim().replace(/\s+/g, ' '))
  if (characters.length <= 48) return characters.join('')
  return characters.slice(0, 47).join('').trimEnd() + '…'
}

function App() {
  const [darkMode, setDarkMode] = useState(document.documentElement.dataset.theme === 'dark')
  const [isMobile, setIsMobile] = useState(mobileScreen.matches)
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile)
  const [model, setModel] = useState('Local model')
  const [conversations, setConversations] = useState(() => [createConversation()])
  const [activeId, setActiveId] = useState(conversations[0].id)
  const [isLoading, setIsLoading] = useState(false)
  const active = conversations.find(chat => chat.id === activeId)
  const { title, messages, draft, error } = active
  const inputRef = useRef(null)
  const requestRef = useRef(null)

  useEffect(() => {
    function handleResize(event) {
      setIsMobile(event.matches)
      setSidebarOpen(!event.matches)
    }

    mobileScreen.addEventListener('change', handleResize)
    return () => mobileScreen.removeEventListener('change', handleResize)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${apiUrl}/api/config`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Model configuration unavailable')
        return response.json()
      })
      .then(config => setModel(config.model))
      .catch(() => {
        if (!controller.signal.aborted) setModel('Model unavailable')
      })

    return () => {
      controller.abort()
      requestRef.current?.abort()
    }
  }, [])

  function toggleTheme() {
    const theme = darkMode ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    document.querySelector('link[rel="icon"]').href = darkMode ? '/omnibot.svg' : '/omnibot-dark.svg'
    setDarkMode(!darkMode)

    try {
      localStorage.setItem('omnibot-theme', theme)
    } catch {
      // Theme changes still work for this session.
    }
  }

  function stopGenerating() {
    requestRef.current?.abort()
    requestRef.current = null
    setIsLoading(false)
  }

  function updateConversation(id, changes) {
    const updatedAt = new Date().toISOString()
    setConversations(previous => previous.map(chat =>
      chat.id === id ? { ...chat, ...changes, updatedAt } : chat
    ))
  }

  function setDraft(text) {
    updateConversation(activeId, { draft: text })
  }

  function openConversation(id) {
    if (id !== activeId) {
      stopGenerating()
      setActiveId(id)
    }
    if (isMobile) {
      setSidebarOpen(false)
    } else {
      inputRef.current.focus()
    }
  }

  function startNewChat() {
    const chat = createConversation()
    setConversations(previous => [chat, ...previous])
    openConversation(chat.id)
  }

  function deleteConversation(id) {
    if (conversations.length === 1) {
      const replacement = createConversation()
      setConversations([replacement])
      openConversation(replacement.id)
      return
    }

    setConversations(previous => previous.filter(chat => chat.id !== id))
    if (activeId === id) {
      const next = conversations.find(chat => chat.id !== id)
      openConversation(next.id)
    }
  }

  function selectPrompt(prompt) {
    setDraft(prompt)
    inputRef.current.focus()
  }

  async function sendMessage() {
    if (!draft.trim() || requestRef.current) return

    // This request keeps its original destination across renders.
    const conversationId = activeId
    const updatedMessages = [...messages, { role: 'user', text: draft }]
    const controller = new AbortController()
    requestRef.current = controller
    updateConversation(conversationId, {
      messages: updatedMessages,
      title: messages.length ? title : conversationTitle(draft),
      draft: '',
      error: '',
    })
    setIsLoading(true)
    inputRef.current.focus()

    const apiMessages = updatedMessages.map(message => ({
      role: message.role,
      content: message.text
    }))

    let reply = ''
    try {
      const response = await fetch(`${apiUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages }),
        signal: controller.signal
      })

      if (!response.ok) {
        const detail = await response.json().catch(() => null)
        throw new Error(detail?.error || `Chat request failed (HTTP ${response.status}).`)
      }
      if (!response.body) throw new Error('Response stream is unavailable.')

      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      while (true) {
        const { value, done } = await reader.read()
        if (controller.signal.aborted) return
        if (done) break

        reply += value
        if (reply.trim()) {
          updateConversation(conversationId, {
            messages: [...updatedMessages, { role: 'assistant', text: reply }],
          })
        }
      }
      if (!reply.trim()) throw new Error('The model returned no text.')
    } catch (error) {
      if (controller.signal.aborted) return
      let message = error.message
      if (reply) {
        message = 'The response was interrupted. The text above may be incomplete.'
      } else if (error instanceof TypeError) {
        message = 'Cannot read the response. Check the backend connection and allowed origin.'
      }
      updateConversation(conversationId, { error: message })
    } finally {
      // An older request must never unlock a newer conversation.
      if (requestRef.current === controller) {
        requestRef.current = null
        setIsLoading(false)
      }
    }
  }

  return (
    <div className="app" onKeyDown={event => {
      if (event.key === 'Escape') setSidebarOpen(false)
    }}>
      {sidebarOpen && (
        <Sidebar
          onClose={() => setSidebarOpen(false)}
          onNewChat={startNewChat}
          conversations={conversations}
          activeId={activeId}
          onSelect={openConversation}
          onDelete={deleteConversation}
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
        />
      )}
      <main inert={isMobile && sidebarOpen}>
        <ChatHeader model={model} title={title} sidebarOpen={sidebarOpen} onOpen={() => setSidebarOpen(true)} />
        <ChatWindow key={activeId} messages={messages} onSelectPrompt={selectPrompt} />
        <ChatInput
          inputRef={inputRef}
          draft={draft}
          onChange={setDraft}
          onSend={sendMessage}
          onStop={stopGenerating}
          isLoading={isLoading}
          error={error}
        />
      </main>
    </div>
  )
}

export default App
