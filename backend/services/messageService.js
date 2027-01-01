import { touchConversation, updateConversation } from '../repositories/conversationRepository.js'
import * as messages from '../repositories/messageRepository.js'
import { persistenceError, withConversation } from './persistence.js'

function validateStatus(status) {
  if (!['completed', 'stopped', 'failed'].includes(status)) {
    throw persistenceError('INVALID_INPUT', 'Unsupported message status.')
  }
}

function saveMessage(conversationId, role, content, status) {
  validateStatus(status)
  if (typeof content !== 'string' || (!content.trim() && status === 'completed')) {
    throw persistenceError('INVALID_INPUT', 'Completed messages require nonblank text.')
  }

  return withConversation(conversationId, async connection => {
    const sequence = await messages.getNextSequenceNumber(conversationId, connection)
    const message = await messages.createMessage(connection, conversationId, role, content, sequence, status)
    await touchConversation(conversationId, connection)
    return message
  })
}

export function saveUserMessage(conversationId, content) {
  return saveMessage(conversationId, 'user', content, 'completed')
}

export function saveAssistantMessage(conversationId, content, status = 'completed') {
  return saveMessage(conversationId, 'assistant', content, status)
}

export function getConversationHistory(conversationId) {
  return withConversation(conversationId, connection =>
    messages.getMessagesByConversationId(conversationId, connection)
  )
}

export function updateAssistantMessageStatus(conversationId, messageId, status) {
  validateStatus(status)
  if (typeof messageId !== 'string' || !/^[1-9]\d{0,18}$/.test(messageId)
      || BigInt(messageId) > 9223372036854775807n) {
    throw persistenceError('INVALID_INPUT', 'Message ID must be a positive BIGINT string.')
  }

  return withConversation(conversationId, async connection => {
    const message = await messages.updateMessageStatus(conversationId, messageId, status, connection)
    if (!message) throw persistenceError('NOT_FOUND', 'Assistant message not found in this conversation.')
    return message
  })
}

export function beginTurn(id, text, expectedCount) {
  return withConversation(id, async (connection, chat) => {
    const history = await messages.getMessagesByConversationId(id, connection)
    if (history.length !== expectedCount) {
      throw persistenceError('CONFLICT', 'History changed. Reopen the conversation.')
    }
    const sequence = await messages.getNextSequenceNumber(id, connection)
    await messages.createMessage(connection, id, 'user', text, sequence, 'completed')
    // A crash before finalization leaves an explicit failure marker.
    await messages.createMessage(connection, id, 'assistant', '', sequence + 1, 'failed')
    let title = chat.title
    if (!history.length && title === 'New Chat') {
      const chars = Array.from(text.trim().replace(/\s+/g, ' '))
      title = chars.length > 48 ? chars.slice(0, 47).join('').trimEnd() + '…' : chars.join('')
      await updateConversation(id, title, connection)
    } else {
      await touchConversation(id, connection)
    }
    const context = history.filter(row => row.content.trim() && row.status !== 'failed')
      .map(({ role, content }) => ({ role, content }))
    context.push({ role: 'user', content: text })
    return { title, sequence: sequence + 1, context }
  })
}

export function finishTurn(id, sequence, content, status) {
  validateStatus(status)
  return withConversation(id, async connection => {
    await messages.finalizeReply(connection, id, sequence, content, status)
    await touchConversation(id, connection)
  })
}
