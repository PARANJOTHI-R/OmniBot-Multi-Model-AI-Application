import { checked, lines } from './common.js'

const url = process.env.OLLAMA_CHAT_URL || 'http://localhost:11434/api/chat'

export async function discover() {
  const response = await checked(new URL('tags', url), { signal: AbortSignal.timeout(5000) })
  const { models } = await response.json()
  const candidates = models.filter(item => !/(?:-|:)cloud$/.test(item.name))
  const names = await Promise.all(candidates.map(async ({ name }) => {
    try {
      const info = await checked(new URL('show', url), {
        method: 'POST', signal: AbortSignal.timeout(5000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: name })
      })
      const { capabilities, remote_host } = await info.json()
      if (!remote_host && (!capabilities || capabilities.includes('completion'))) return name
    } catch {
      // Skip an unavailable model without hiding other installed models.
    }
  }))
  return names.filter(Boolean)
}

export async function* stream(model, messages, signal) {
  const response = await checked(url, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: true })
  })
  for await (const line of lines(response)) {
    if (!line.trim()) continue
    const record = JSON.parse(line)
    if (record.error) throw new Error('Ollama stream error')
    if (record.message?.content) yield record.message.content
    if (record.done) return
  }
  throw new Error('Incomplete Ollama stream')
}
