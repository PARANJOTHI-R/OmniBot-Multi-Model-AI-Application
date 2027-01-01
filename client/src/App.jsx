import { useEffect, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import ChatHeader from './components/ChatHeader'
import ChatWindow from './components/ChatWindow'
import ChatInput from './components/ChatInput'
import './App.css'

const mobileScreen = window.matchMedia('(max-width: 760px)')

function App() {
  const [darkMode, setDarkMode] = useState(document.documentElement.dataset.theme === 'dark')
  const [isMobile, setIsMobile] = useState(mobileScreen.matches)
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile)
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

  function startNewChat() {
    // Cancel any pending response from the previous conversation.
    requestRef.current?.abort()
    requestRef.current = null

    setMessages([])
    setDraft('')
    setError('')
    setIsLoading(false)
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
    // 1. Validate the input
    if (!draft.trim() || isLoading) return

    // 2. Create the user message
    const userMessage = {
      role: 'user',
      text: draft
    }

    // 3. Prepare the updated conversation
    const updatedMessages = [...messages, userMessage]

    // 4. Update the UI immediately
    setMessages(updatedMessages)
    setDraft('')
    setError('')
    setIsLoading(true)

    inputRef.current.focus()

    // 5. Convert frontend messages into Ollama's format
    const apiMessages = updatedMessages.map(message => ({
      role: message.role,
      content: message.text
    }))

    // 6. Create a controller for request cancellation
    const controller = new AbortController()
    requestRef.current = controller

    try {
      // 7. Send the conversation to Express
      const response = await fetch('http://localhost:3000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messages: apiMessages
        }),
        signal: controller.signal
      })

      // 8. Check for HTTP errors
      if (!response.ok) {
        setMessages([
          ...updatedMessages,
          {
            role: 'assistant',
            text:`Request failed: ${response.status}`
          }
        ])
        throw new Error(`Request failed: ${response.status}`);
      }

      // 9. Read the complete AI response
      // 9. Create a stream reader
      if (!response.body) {
        throw new Error('Response stream is unavailable')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      let assistantReply = ''

      // 10. Read the response progressively
      while (true) {
        const { done, value } = await reader.read()

        if (controller.signal.aborted) return

        if (done) {
          assistantReply += decoder.decode()
        } else {
          assistantReply += decoder.decode(value, {
            stream: true
          })
        }

        // 11. Update the same assistant message
        if (assistantReply.length > 0) {
          setMessages([
            ...updatedMessages,
            {
              role: 'assistant',
              text: assistantReply
            }
          ])
        }

        if (done) break
      }

      // 12. Check for an empty response
      if (!assistantReply.trim()) {
        throw new Error('The model returned an empty response')
      }

    } catch (error) {
      if (controller.signal.aborted) return

      console.error('Chat error:', error)

      setError(
        'Unable to get a response. Check your backend and Ollama.'
      )

    } finally {
      if (requestRef.current === controller) {
        setIsLoading(false)
        requestRef.current = null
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
        <ChatHeader title={title} sidebarOpen={sidebarOpen} onOpen={() => setSidebarOpen(true)} />
        <ChatWindow messages={messages} onSelectPrompt={selectPrompt} />
        <ChatInput inputRef={inputRef} draft={draft} onChange={setDraft} onSend={sendMessage} />
      </main>
    </div>
  )
}

export default App
