export function unavailable(status, message) {
  return Object.assign(new Error(message), { providerStatus: status })
}

export async function checked(url, options) {
  const response = await fetch(url, { ...options, redirect: 'error' })
  if (response.ok) return response
  await response.body?.cancel()
  const status = response.status
  if (status === 429) throw unavailable(429, 'Provider rate limit reached. Try again later.')
  if ([401, 403].includes(status)) throw unavailable(502, 'Provider access denied. Check server credentials.')
  throw unavailable(502, 'Provider rejected the request. Check model availability and context size.')
}

export async function* lines(response) {
  let buffer = ''
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    const records = (buffer + chunk).split('\n')
    buffer = records.pop()
    yield* records
  }
  if (buffer) yield buffer
}
