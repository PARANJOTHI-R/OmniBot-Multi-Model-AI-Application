import { touchConversation } from '../repositories/conversationRepository.js'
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
