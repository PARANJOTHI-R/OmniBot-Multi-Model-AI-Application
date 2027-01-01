import { useEffect, useEffectEvent, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import ChatHeader from './components/ChatHeader'
import ChatWindow from './components/ChatWindow'
import ChatInput from './components/ChatInput'
import './App.css'

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')
const mobileScreen = window.matchMedia('(max-width: 760px)')

async function api(path, method = 'GET', body, signal) {
  const response = await fetch(apiUrl + '/api/' + path, {
    method, signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  if (response.status === 204) return
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Request failed.')
  return data
}

function chatState(row) {
  return { ...row, messages: [], draft: '', error: '', status: 'idle', loaded: false }
}

function App() {
  const [darkMode, setDarkMode] = useState(document.documentElement.dataset.theme === 'dark')
  const [isMobile, setIsMobile] = useState(mobileScreen.matches)
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile)
  const [loading, setLoading] = useState(true)
  const [welcomeDraft, setWelcomeDraft] = useState('')
  const [groups, setGroups] = useState(null)
  const [notice, setNotice] = useState('Loading conversations…')
  const [conversations, setConversations] = useState([])
  const [selectedId, setActiveId] = useState(null)
  const active = conversations.find(chat => chat.id === selectedId) || (loading ? null : conversations[0])
  const activeId = active?.id
  const { title, messages, error, status } = active || chatState({})
  const draft = active?.draft ?? welcomeDraft
  const local = groups?.find(group => group.provider === 'ollama')
  const selection = active?.selection || (local?.preferred ? 'ollama/' + local.preferred : '')
  const available = groups?.some(group => group.models.some(name => group.provider + '/' + name === selection))
  const ready = active?.loaded && available && !active.unsaved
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

  async function refreshModels() {
    try {
      const config = await api('config')
      setGroups(config.groups)
    } catch {
      setGroups([])
    }
  }

  const showWelcomeChat = useEffectEvent((chat, saved) => {
    // Keep any text entered while the initial history request was pending.
    const welcome = { ...chat, draft: welcomeDraft, loaded: true }
    setConversations([welcome, ...saved.filter(row => row.id !== chat.id)])
    setActiveId(chat.id)
    setWelcomeDraft('')
    setNotice('')
  })

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    api('config', 'GET', undefined, signal)
      .then(config => setGroups(config.groups))
      .catch(() => { if (!signal.aborted) setGroups([]) })
    api('conversations', 'GET', undefined, signal)
      .then(async rows => {
        if (signal.aborted) return
        const saved = rows.map(chatState)
        setConversations(saved)
        const empty = saved.find(chat => chat.title === 'New Chat')
        if (empty) {
          const history = await api('conversations/' + empty.id, 'GET', undefined, signal)
          if (!history.messages.length) {
            if (!signal.aborted) showWelcomeChat(empty, saved)
            return
          }
        }
        if (signal.aborted) return
        const chat = chatState(await api('conversations', 'POST', {}, signal))
        if (signal.aborted) return
        showWelcomeChat(chat, saved)
      })
      .catch(() => { if (!signal.aborted) setNotice('Cannot load conversations. Reload to retry.') })
      .finally(() => { if (!signal.aborted) setLoading(false) })
    return () => {
      controller.abort()
      queueRef.current = []
      requestRef.current?.controller.abort()
      requestRef.current = null
    }
  }, [])

  const loadHistory = useEffectEvent(() => {
    if (!activeId || !active || active.loaded || active.unsaved || ['queued', 'generating'].includes(status)) return
    const controller = new AbortController()
    api('conversations/' + activeId, 'GET', undefined, controller.signal)
      .then(row => {
        if (controller.signal.aborted) return
        const last = row.messages.at(-1)
        const result = last?.role === 'assistant' ? last.status : 'idle'
        setConversations(previous => previous.map(chat => {
          if (chat.id !== row.id || chat.unsaved || ['queued', 'generating'].includes(chat.status)) return chat
          return {
            ...chat,
            messages: row.messages, title: row.title, loaded: true,
            status: result === 'failed' ? 'error' : result,
            error: result === 'failed' ? 'Previous response failed or was interrupted.' : ''
          }
        }))
      })
      .catch(() => {
        if (!controller.signal.aborted) updateConversation(activeId, { loaded: false, error: 'Cannot load this conversation.' })
      })
    return () => controller.abort()
  })

  useEffect(() => loadHistory(), [activeId])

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
      api('chat/stop', 'POST', { conversationId: id, requestId: request.id })
        .catch(() => { if (requestRef.current === request) request.controller.abort() })
      return
    }

    const queue = queueRef.current
    queueRef.current = queue.filter(job => job.conversationId !== id)
    if (queue.length !== queueRef.current.length) {
      updateConversation(id, { status: 'stopped' })
    }
  }

  function updateConversation(id, changes) {
    setConversations(previous => previous.map(chat =>
      chat.id === id ? { ...chat, ...changes } : chat
    ))
  }

  function setDraft(text) {
    if (!active) {
      setWelcomeDraft(text)
      return
    }
    updateConversation(activeId, { draft: text })
  }

  function openConversation(id) {
    if (loading) return
    if (activeId !== id) {
      const target = conversations.find(chat => chat.id === id)
      if (target && !target.unsaved && !['queued', 'generating'].includes(target.status)) {
        updateConversation(id, { loaded: false })
      }
      setActiveId(id)
    }
    if (isMobile) setSidebarOpen(false)
  }

  async function startNewChat() {
    if (loading) return
    try {
      const chat = { ...chatState(await api('conversations', 'POST', {})), loaded: true }
      setConversations(previous => [chat, ...previous])
      openConversation(chat.id)
      setNotice('')
    } catch {
      setNotice('Cannot create a conversation. Try again.')
    }
  }

  async function deleteConversation(id) {
    if (loading) return
    cancelRequest(id)
    try {
      await api('conversations/' + id, 'DELETE')
      setConversations(previous => previous.filter(chat => chat.id !== id))
      if (conversations.length === 1) await startNewChat()
      setNotice('')
    } catch {
      setNotice('Could not delete this chat. Reload to check its state.')
    }
  }

  async function renameConversation() {
    const name = window.prompt('Conversation title', title)?.trim()
    if (!name || name === title) return
    try {
      const row = await api('conversations/' + activeId, 'PATCH', { title: name })
      updateConversation(activeId, { title: row.title })
      setNotice('')
    } catch (error) {
      setNotice(error.message)
    }
  }

  function selectPrompt(prompt) {
    setDraft(prompt)
    inputRef.current?.focus()
  }

  function sendMessage() {
    if (['queued', 'generating'].includes(status) || !ready || !draft.trim() || requestRef.current?.conversationId === activeId ||
        queueRef.current.some(job => job.conversationId === activeId)) return

    queueRef.current.push({
      conversationId: activeId,
      messages: [...messages, { role: 'user', text: draft }],
      selection,
    })
    updateConversation(activeId, { status: 'queued', error: '' })
    inputRef.current.focus()
    void processQueue()
  }

  async function processQueue() {
    if (requestRef.current || !queueRef.current.length) return

    const job = queueRef.current.shift()
    const { conversationId, messages: updatedMessages } = job
    const controller = new AbortController()
    const request = { conversationId, controller, id: crypto.randomUUID() }
    requestRef.current = request
    updateConversation(conversationId, {
      selection: job.selection,
      messages: updatedMessages,
      draft: '',
      status: 'generating',
    })

    const [provider, ...name] = job.selection.split('/')
    let reply = ''
    try {
      const response = await fetch(`${apiUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId, provider, model: name.join('/'), requestId: request.id,
          text: updatedMessages.at(-1).text, expectedCount: updatedMessages.length - 1
        }),
        signal: controller.signal
      })

      if (!response.ok) {
        const detail = await response.json()
        updateConversation(conversationId, {
          status: 'error', error: detail.error, messages: updatedMessages.slice(0, -1),
          draft: updatedMessages.at(-1).text
        })
        if (response.status === 400 || response.status >= 500) void refreshModels()
        return
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      while (true) {
        const { value, done } = await reader.read()
        if (done) throw new Error('Missing save confirmation')
        const lines = (buffer + value).split('\n')
        buffer = lines.pop()
        for (const line of lines) {
          const event = JSON.parse(line)
          if (event.title) updateConversation(conversationId, { title: event.title })
          if (event.delta) reply += event.delta
          if (event.delta || event.status) {
            updateConversation(conversationId, {
              messages: [...updatedMessages, { role: 'assistant', text: reply, status: event.status }],
            })
          }
          if (event.status) {
            updateConversation(conversationId, {
              status: event.status === 'failed' ? 'error' : event.status,
              error: event.error || '', unsaved: event.unsaved
            })
            return
          }
        }
      }
    } catch {
      updateConversation(conversationId, {
        error: 'Connection interrupted. Save unconfirmed. Copy any text before reloading.',
        status: 'error', unsaved: true
      })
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
          onNewChat={loading ? null : startNewChat}
          conversations={conversations}
          activeId={activeId}
          onSelect={openConversation}
          onDelete={deleteConversation}
          darkMode={darkMode}
          onToggleTheme={toggleTheme}
        />
      )}
      <main inert={isMobile && sidebarOpen}>
        <ChatHeader
          title={title || 'New Chat'} sidebarOpen={sidebarOpen} onOpen={() => setSidebarOpen(true)}
          groups={groups} selection={available ? selection : ''} onRefresh={refreshModels}
          onSelect={selection => updateConversation(activeId, { selection })}
          onRename={active?.loaded && !['queued','generating'].includes(status) ? renameConversation : null}
          disabled={!active || ['queued','generating'].includes(status)}
        />
        {notice && <p className="notice" role="status">{notice}</p>}
        <ChatWindow key={activeId} messages={messages} onSelectPrompt={selectPrompt} />
        <ChatInput
          disabled={!ready}
          inputRef={inputRef}
          draft={draft}
          onChange={setDraft}
          onSend={sendMessage}
          onStop={() => cancelRequest(activeId)}
          status={status}
          error={error || (!active?.loaded ? 'Loading history…' : !groups ? 'Loading models…' : !available ? 'Select an available model or refresh models.' : '')}
        />
      </main>
    </div>
  )
}

export default App
