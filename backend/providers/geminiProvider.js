import { checked, lines } from './common.js'

const url = 'https://generativelanguage.googleapis.com/v1beta/models'
const key = process.env.GEMINI_API_KEY
const headers = { 'x-goog-api-key': key, 'Content-Type': 'application/json' }
const configured = (process.env.GEMINI_MODELS || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').split(',').map(id => id.trim())

export async function discover() {
  if (!key) return []
  const response = await checked(url + '?pageSize=1000', { headers, signal: AbortSignal.timeout(8000) })
  const { models } = await response.json()
  return configured.filter(id => /^gemini-[\w.-]+$/.test(id) &&
    models.some(item => item.name === 'models/' + id && item.supportedGenerationMethods?.includes('generateContent')))
}

export async function* stream(model, messages, signal) {
  const contents = messages.map(({ role, content }) => ({
    role: role === 'assistant' ? 'model' : 'user',
    parts: [{ text: content }]
  }))
  const response = await checked(url + '/' + model + ':streamGenerateContent?alt=sse', {
    method: 'POST', headers, signal, body: JSON.stringify({ contents })
  })
  let finished = false
  for await (const line of lines(response)) {
    if (!line.startsWith('data:')) continue
    const event = JSON.parse(line.slice(5))
    const candidate = event.candidates?.[0]
    if (event.error || event.promptFeedback?.blockReason) throw new Error('Gemini stream error')
    for (const part of candidate?.content?.parts || []) {
      if (!part.thought && part.text) yield part.text
    }
    if (candidate?.finishReason) finished = ['STOP', 'MAX_TOKENS'].includes(candidate.finishReason)
  }
  if (!finished) throw new Error('Incomplete Gemini stream')
}
