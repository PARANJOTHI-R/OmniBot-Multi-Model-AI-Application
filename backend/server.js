import express from 'express'
import cors from 'cors'
import 'dotenv/config'
const app = express()
const port = Number(process.env.PORT || 3000)
const model = process.env.OLLAMA_MODEL || 'llama3.2:3b'
const ollamaUrl = process.env.OLLAMA_CHAT_URL || 'http://localhost:11434/api/chat'

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(express.json())

app.get('/', (req, res) => {
  res.send('OmniBot Backend is running')
})

app.get('/api/config', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ model })
})

function validMessage(message) {
  return ['user', 'assistant', 'system'].includes(message?.role)
    && typeof message.content === 'string' && message.content.trim().length > 0
}

async function* readLines(body) {
  // Decode split UTF-8 characters before splitting the NDJSON records.
  let buffer = ''
  for await (const chunk of body.pipeThrough(new TextDecoderStream())) {
    const lines = (buffer + chunk).split('\n')
    buffer = lines.pop()
    yield* lines
  }
  if (buffer) yield buffer
}

async function streamReply(body, res) {
  let leadingSpace = ''
  res.set('Cache-Control', 'no-cache')

  for await (const line of readLines(body)) {
    if (!line.trim()) continue
    const record = JSON.parse(line)
    if (record.error) throw new Error(record.error)

    const text = record.message?.content
    if (text) {
      // Delay headers until useful output so empty replies can still return 502.
      if (res.headersSent) {
        res.write(text)
      } else if (text.trim()) {
        res.type('text/plain').write(leadingSpace + text)
      } else {
        leadingSpace += text
      }
    }
    if (record.done) {
      if (!res.headersSent) throw new Error('Empty Ollama response')
      res.end()
      return
    }
  }
  throw new Error('Ollama stream ended without a completion record')
}

app.post('/api/chat', async (req, res) => {
  const messages = req.body?.messages
  if (!Array.isArray(messages) || !messages.length || !messages.every(validMessage)) {
    return res.status(400).json({ error: 'Send a nonempty messages array with a valid role and text content for each message.' })
  }

  const controller = new AbortController()
  // A POST body can finish long before the response. Watch the outgoing connection.
  res.on('close', () => {
    if (!res.writableFinished) controller.abort()
  })

  let upstream
  try {
    upstream = await fetch(ollamaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: true }),
      signal: controller.signal
    })

    if (!upstream.ok) {
      const status = upstream.status
      const detail = await upstream.json().catch(() => null)
      if (status === 404) {
        return res.status(404).json({ error: `Ollama could not find ${model}. Check the model name and Ollama URL.` })
      }
      const code = [400, 429, 503, 504].includes(status) ? status : 502
      const error = typeof detail?.error === 'string' && detail.error || `Ollama request failed (HTTP ${status}).`
      return res.status(code).json({ error })
    }

    await streamReply(upstream.body, res)
  } catch (error) {
    if (controller.signal.aborted || res.destroyed) return
    controller.abort()
    console.error('Ollama request failed:', error.message)
    // After the first text chunk, a JSON error would become part of the answer.
    if (res.headersSent) return res.destroy()
    if (!upstream) {
      return res.status(503).json({ error: 'Cannot reach Ollama. Check that it is running and the URL is correct.' })
    }
    res.status(502).json({ error: 'Ollama returned an invalid or incomplete response.' })
  }
})

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Conversation too large. Start a new chat.' })
  }
  if (error.status === 400) return res.status(400).json({ error: 'Invalid JSON request.' })
  console.error(error)
  res.status(500).json({ error: 'Unexpected server error.' })
})

app.listen(port, () => {
  console.log(`Server is running on port ${port}`)
})
