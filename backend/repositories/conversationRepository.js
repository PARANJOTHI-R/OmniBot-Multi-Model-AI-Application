import pool from '../config/dbconfig.js'

export async function createConversation(id, title) {
  await pool.execute(
    `INSERT INTO conversations (id, title, created_at, updated_at)
     VALUES (?, ?, NOW(3), NOW(3))`, [id, title]
  )
  return getConversationById(id)
}

export async function getAllConversations() {
  const [rows] = await pool.execute(
    'SELECT * FROM conversations ORDER BY updated_at DESC, created_at DESC, id ASC'
  )
  return rows
}

export async function getConversationById(id, executor = pool) {
  const [rows] = await executor.execute('SELECT * FROM conversations WHERE id = ?', [id])
  return rows[0] ?? null
}

export async function lockConversation(id, connection) {
  const [rows] = await connection.execute(
    'SELECT * FROM conversations WHERE id = ? FOR UPDATE', [id]
  )
  return rows[0] ?? null
}

export async function updateConversation(id, title, executor = pool) {
  const [result] = await executor.execute(
    'UPDATE conversations SET title = ?, updated_at = NOW(3) WHERE id = ?',
    [title, id]
  )
  return result
}

export async function touchConversation(id, connection) {
  await connection.execute(
    'UPDATE conversations SET updated_at = NOW(3) WHERE id = ?', [id]
  )
}

export async function deleteConversation(id, executor = pool) {
  const [result] = await executor.execute('DELETE FROM conversations WHERE id = ?', [id])
  return result
}
