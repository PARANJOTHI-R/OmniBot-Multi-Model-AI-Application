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
    status: 'idle',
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
  const active = conversations.find(chat => chat.id === activeId)
  const { title, messages, draft, error, status } = active
  const inputRef = useRef(null)
  const requestRef = useRef(null)
  const queueRef = useRef([])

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
      queueRef.current = []
      const request = requestRef.current
      requestRef.current = null
      request?.controller.abort()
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

  function cancelRequest(id) {
    const request = requestRef.current
    if (request?.conversationId === id) {
      request.controller.abort()
      updateConversation(id, { status: 'stopped' })
      return
    }

    const queue = queueRef.current
    queueRef.current = queue.filter(job => job.conversationId !== id)
    if (queue.length !== queueRef.current.length) {
      updateConversation(id, { status: 'stopped' })
    }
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
    setActiveId(id)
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
    cancelRequest(id)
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

  function sendMessage() {
    if (!draft.trim() || requestRef.current?.conversationId === activeId ||
        queueRef.current.some(job => job.conversationId === activeId)) return

    queueRef.current.push({
      conversationId: activeId,
      messages: [...messages, { role: 'user', text: draft }],
      title: messages.length ? title : conversationTitle(draft),
    })
    updateConversation(activeId, { status: 'queued', error: '' })
    inputRef.current.focus()
    void processQueue()
  }

  async function processQueue() {
    if (requestRef.current || !queueRef.current.length) return

    const job = queueRef.current.shift()
    const { conversationId, messages: updatedMessages, title } = job
    const controller = new AbortController()
    const request = { conversationId, controller }
    requestRef.current = request
    updateConversation(conversationId, {
      messages: updatedMessages,
      title,
      draft: '',
      status: 'generating',
    })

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
      updateConversation(conversationId, { status: 'completed' })
    } catch (error) {
      if (controller.signal.aborted) return
      let message = error.message
      if (reply) {
        message = 'The response was interrupted. The text above may be incomplete.'
      } else if (error instanceof TypeError) {
        message = 'Cannot read the response. Check the backend connection and allowed origin.'
      }
      updateConversation(conversationId, { error: message, status: 'error' })
    } finally {
      // An older request must never unlock a newer conversation.
      if (requestRef.current === request) {
        requestRef.current = null
        void processQueue()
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
          onStop={() => cancelRequest(activeId)}
          status={status}
          error={error}
        />
      </main>
    </div>
  )
}

export default App
