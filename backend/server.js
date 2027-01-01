import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import * as chats from './services/conversationService.js'
import { beginTurn, finishTurn } from './services/messageService.js'
import * as ollama from './providers/ollamaProvider.js'
import * as gemini from './providers/geminiProvider.js'

const app = express()
const port = Number(process.env.PORT || 3000)
const providers = { ollama, gemini }
const running = new Map()
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(express.json())
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

app.get('/', (req, res) => res.send('OmniBot Backend is running'))

app.get('/api/config', async (req, res) => {
  const groups = await Promise.all(Object.entries(providers).map(async ([provider, adapter]) => {
    try {
      const models = await adapter.discover()
      const preferred = provider === 'ollama' ? process.env.OLLAMA_MODEL : process.env.GEMINI_MODEL
      return { provider, models, preferred: models.includes(preferred) ? preferred : models[0] }
    } catch (error) {
      return { provider, models: [], error: error.providerStatus ? error.message : 'Unavailable' }
    }
  }))
  res.json({ groups })
})

app.get('/api/conversations', async (req, res) => res.json(await chats.listConversations()))
app.post('/api/conversations', async (req, res) => {
  res.status(201).json(await chats.createConversation(req.body?.title))
})
app.get('/api/conversations/:id', async (req, res) => {
  const chat = await chats.getConversation(req.params.id)
  chat.messages = chat.messages.map(({ role, content, status }) => ({ role, text: content, status }))
  res.json(chat)
})
app.patch('/api/conversations/:id', async (req, res) => {
  res.json(await chats.updateConversationTitle(req.params.id, req.body?.title))
})
app.delete('/api/conversations/:id', async (req, res) => {
  const id = req.params.id.toLowerCase()
  running.get(id)?.controller.abort()
  await chats.deleteConversation(id)
  res.sendStatus(204)
})

app.post('/api/chat/stop', (req, res) => {
  const job = running.get(req.body?.conversationId)
  if (!job || job.requestId !== req.body.requestId) return res.status(409).json({ error: 'Request no longer active.' })
  if (job.finalizing) return res.json({ finalizing: true })
  job.controller.abort()
  res.status(202).json({ stopping: true })
})

app.post('/api/chat', async (req, res) => {
  const { conversationId, requestId, provider, model, text, expectedCount } = req.body || {}
  if (typeof conversationId !== 'string' || typeof requestId !== 'string' || !requestId ||
      typeof text !== 'string' || !text.trim() || typeof model !== 'string' ||
      !['ollama', 'gemini'].includes(provider) || !Number.isSafeInteger(expectedCount) || expectedCount < 0) {
    return res.status(400).json({ error: 'Invalid conversation, message or model selection.' })
  }

  const id = conversationId.toLowerCase()
  if (running.has(id)) return res.status(409).json({ error: 'This chat is still generating.' })
  const controller = new AbortController()
  const job = { controller, requestId, finalizing: false }
  running.set(id, job)
  res.on('close', () => {
    if (!res.writableFinished) controller.abort()
  })

  function emit(event) {
    if (!res.destroyed) res.write(JSON.stringify(event) + '\n')
  }

  try {
    const adapter = providers[provider]
    let available
    try {
      available = await adapter.discover()
    } catch (error) {
      return res.status(error.providerStatus || 503).json({
        error: error.providerStatus ? error.message : 'Cannot reach provider. Refresh models and retry.'
      })
    }
    if (!available.includes(model)) {
      return res.status(400).json({ error: 'Model unavailable. Refresh models and retry.' })
    }
    const turn = await beginTurn(id, text, expectedCount)
    res.type('application/x-ndjson')
    emit({ title: turn.title })
    let reply = ''
    let failure
    try {
      controller.signal.throwIfAborted()
      for await (const chunk of adapter.stream(model, turn.context, controller.signal)) {
        if (controller.signal.aborted) break
        reply += chunk
        emit({ delta: chunk })
      }
      if (!reply.trim()) throw new Error('Empty response')
    } catch (error) {
      failure = error.providerStatus ? error.message : 'Provider failed or returned an incomplete response.'
    }

    job.finalizing = true
    const status = controller.signal.aborted ? 'stopped' : failure ? 'failed' : 'completed'
    try {
      await finishTurn(id, turn.sequence, reply, status)
      emit({ status, error: status === 'failed' ? failure : undefined })
    } catch (error) {
      if (error.code === 'NOT_FOUND') {
        emit({ status: 'stopped', error: 'Conversation deleted.' })
      } else {
        emit({ status: 'failed', unsaved: true, error: 'Database save failed. Copy the reply before refreshing.' })
      }
    }
    res.end()
  } finally {
    running.delete(id)
  }
})

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  const status = { INVALID_INPUT: 400, NOT_FOUND: 404, CONFLICT: 409 }[error.code]
  if (status) return res.status(status).json({ error: error.message })
  if (error.status === 413) return res.status(413).json({ error: 'Request too large.' })
  if (error.status === 400) return res.status(400).json({ error: 'Invalid JSON.' })
  res.status(503).json({ error: 'Database operation failed. Check the connection and reload.' })
})

app.listen(port, () => console.log(`Server is running on port ${port}`))
