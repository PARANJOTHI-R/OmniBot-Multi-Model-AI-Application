import pool from '../config/dbconfig.js'

const columns = 'CAST(id AS CHAR) AS id, conversation_id, role, content, sequence_number, status, created_at'

export async function createMessage(connection, conversationId, role, content, sequenceNumber, status) {
  await connection.execute(
    `INSERT INTO messages
     (conversation_id, role, content, sequence_number, status, created_at)
     VALUES (?, ?, ?, ?, ?, NOW(3))`,
    [conversationId, role, content, sequenceNumber, status]
  )
  const [rows] = await connection.execute(
    `SELECT ${columns} FROM messages WHERE conversation_id = ? AND sequence_number = ?`,
    [conversationId, sequenceNumber]
  )
  return rows[0]
}

export async function getMessagesByConversationId(conversationId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT ${columns} FROM messages WHERE conversation_id = ? ORDER BY sequence_number ASC`,
    [conversationId]
  )
  return rows
}

// Call only after locking the parent conversation in the same transaction.
export async function getNextSequenceNumber(conversationId, connection) {
  const [rows] = await connection.execute(
    `SELECT sequence_number FROM messages WHERE conversation_id = ?
     ORDER BY sequence_number DESC LIMIT 1 FOR UPDATE`, [conversationId]
  )
  return (rows[0]?.sequence_number ?? 0) + 1
}

export async function updateMessageStatus(conversationId, messageId, status, connection) {
  const [rows] = await connection.execute(
    `SELECT ${columns} FROM messages WHERE conversation_id = ? AND id = CAST(? AS SIGNED) AND role = 'assistant' FOR UPDATE`,
    [conversationId, messageId]
  )
  if (!rows.length) return null

  await connection.execute(
    'UPDATE messages SET status = ? WHERE conversation_id = ? AND id = CAST(? AS SIGNED)',
    [status, conversationId, messageId]
  )
  return { ...rows[0], status }
}

export async function finalizeReply(connection, id, sequence, content, status) {
  const [result] = await connection.execute(
    `UPDATE messages SET content = ?, status = ?
     WHERE conversation_id = ? AND sequence_number = ? AND role = 'assistant'`,
    [content, status, id, sequence]
  )
  if (!result.affectedRows) throw new Error('Missing assistant row')
}

export async function deleteMessagesByConversationId(id, connection) {
  await connection.execute('DELETE FROM messages WHERE conversation_id = ?', [id])
}
