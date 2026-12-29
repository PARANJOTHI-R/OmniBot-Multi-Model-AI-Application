import { useEffect, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import ChatHeader from './components/ChatHeader'
import ChatWindow from './components/ChatWindow'
import ChatInput from './components/ChatInput'
import './App.css'

const mobileScreen = window.matchMedia('(max-width: 760px)')

function App() {
  const [darkMode, setDarkMode] = useState(document.documentElement.dataset.theme === 'dark')
  const [classicDesign, setClassicDesign] = useState(document.documentElement.dataset.design === 'classic')
  const [isMobile, setIsMobile] = useState(mobileScreen.matches)
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    function handleResize(event) {
      setIsMobile(event.matches)
      setSidebarOpen(!event.matches)
    }

    mobileScreen.addEventListener('change', handleResize)
    return () => mobileScreen.removeEventListener('change', handleResize)
  }, [])

  function saveAppearance(key, value) {
    document.documentElement.dataset[key] = value
    try {
      localStorage.setItem(`omnibot-${key}`, value)
    } catch {
      // Appearance changes still work for this session.
    }
  }

  function updateIcon(classic, dark) {
    const logo = dark ? '/omnibot-dark.svg' : '/omnibot.svg'
    document.querySelector('link[rel="icon"]').href = classic ? '/favicon.svg' : logo
  }

  function toggleTheme() {
    saveAppearance('theme', darkMode ? 'light' : 'dark')
    updateIcon(classicDesign, !darkMode)
    setDarkMode(!darkMode)
  }

  function toggleDesign() {
    saveAppearance('design', classicDesign ? 'modern' : 'classic')
    updateIcon(!classicDesign, darkMode)
    setClassicDesign(!classicDesign)
  }

  function startNewChat() {
    setMessages([])
    setDraft('')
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

  function sendMessage() {
    if (!draft.trim()) return

    setMessages([
      ...messages,
      { role: 'user', text: draft },
      { role: 'assistant', text: 'Placeholder only. No AI model is connected yet.' },
    ])
    setDraft('')
    inputRef.current.focus()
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
          classicDesign={classicDesign}
          onToggleDesign={toggleDesign}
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
