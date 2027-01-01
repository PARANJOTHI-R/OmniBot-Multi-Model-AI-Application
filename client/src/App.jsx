import { useEffect, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import ChatHeader from './components/ChatHeader'
import ChatWindow from './components/ChatWindow'
import ChatInput from './components/ChatInput'
import './App.css'

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')
const mobileScreen = window.matchMedia('(max-width: 760px)')

function App() {
  const [darkMode, setDarkMode] = useState(document.documentElement.dataset.theme === 'dark')
  const [isMobile, setIsMobile] = useState(mobileScreen.matches)
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile)
  const [model, setModel] = useState('Local model')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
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

  function startNewChat() {
    stopGenerating()
    setMessages([])
    setDraft('')
    setError('')
    if (isMobile) {
      setSidebarOpen(false)
    } else {
      inputRef.current.focus()
    }
  }

  function selectPrompt(prompt) {
    setDraft(prompt)
    inputRef.current.focus()
  }

  async function sendMessage() {
    if (!draft.trim() || requestRef.current) return

    const updatedMessages = [...messages, { role: 'user', text: draft }]
    const controller = new AbortController()
    requestRef.current = controller
    setMessages(updatedMessages)
    setDraft('')
    setError('')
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
          setMessages([...updatedMessages, { role: 'assistant', text: reply }])
        }
      }
      if (!reply.trim()) throw new Error('The model returned no text.')
    } catch (error) {
      if (controller.signal.aborted) return
      if (reply) {
        setError('The response was interrupted. The text above may be incomplete.')
      } else if (error instanceof TypeError) {
        setError('Cannot read the response. Check the backend connection and allowed origin.')
      } else {
        setError(error.message)
      }
    } finally {
      // An older request must never unlock a newer conversation.
      if (requestRef.current === controller) {
        requestRef.current = null
        setIsLoading(false)
      }
    }
  }

  const title = messages.length ? messages[0].text.trim().split('\n')[0] : 'New Chat'

  return (
    <div className="app" onKeyDown={event => {
      if (event.key === 'Escape') setSidebarOpen(false)
    }}>
      {sidebarOpen && (
        <Sidebar
          onClose={() => setSidebarOpen(false)}
          onNewChat={startNewChat}
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
        />
      )}
      <main inert={isMobile && sidebarOpen}>
        <ChatHeader model={model} title={title} sidebarOpen={sidebarOpen} onOpen={() => setSidebarOpen(true)} />
        <ChatWindow messages={messages} onSelectPrompt={selectPrompt} />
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
