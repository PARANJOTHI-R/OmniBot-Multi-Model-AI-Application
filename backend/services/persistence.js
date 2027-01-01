import pool from '../config/dbconfig.js'
import { lockConversation } from '../repositories/conversationRepository.js'

export function persistenceError(code, message) {
  return Object.assign(new Error(message), { code })
}

export async function withConversation(id, operation) {
  if (typeof id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
    throw persistenceError('INVALID_INPUT', 'Conversation ID must be a UUID.')
  }

  const connection = await pool.getConnection()
  try {
    await connection.beginTransaction()
    const conversation = await lockConversation(id, connection)
    if (!conversation) throw persistenceError('NOT_FOUND', 'Conversation not found.')
    const result = await operation(connection, conversation)
    await connection.commit()
    return result
  } catch (error) {
    try {
      await connection.rollback()
    } catch {
      connection.destroy()
    }
    throw error
  } finally {
    connection.release()
  }
}
