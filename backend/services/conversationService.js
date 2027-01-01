import { randomUUID } from 'node:crypto'
import * as conversations from '../repositories/conversationRepository.js'
import { getMessagesByConversationId } from '../repositories/messageRepository.js'
import { persistenceError, withConversation } from './persistence.js'

function validateTitle(title) {
  if (typeof title !== 'string' || !title.trim() || Array.from(title.trim()).length > 100) {
    throw persistenceError('INVALID_INPUT', 'Title must contain 1 to 100 characters.')
  }
  return title.trim()
}

export function createConversation(title = 'New Chat') {
  return conversations.createConversation(randomUUID(), validateTitle(title))
}

export function listConversations() {
  return conversations.getAllConversations()
}

export function getConversation(id) {
  return withConversation(id, async (connection, conversation) => ({
    ...conversation,
    messages: await getMessagesByConversationId(id, connection)
  }))
}

export function updateConversationTitle(id, title) {
  const validTitle = validateTitle(title)
  return withConversation(id, async connection => {
    await conversations.updateConversation(id, validTitle, connection)
    return conversations.getConversationById(id, connection)
  })
}

export function deleteConversation(id) {
  return withConversation(id, async connection => {
    await conversations.deleteConversation(id, connection)
  })
}
