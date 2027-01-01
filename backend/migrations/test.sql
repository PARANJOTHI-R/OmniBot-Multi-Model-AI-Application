use omnibot;
SHOW TABLES;
DESCRIBE conversations;
DESCRIBE messages;
SHOW CREATE TABLE messages;
-- Create a conversation
INSERT INTO conversations (
    id,
    title,
    created_at,
    updated_at
)
VALUES (
    '550e8400-e29b-41d4-a716-446655440000',
    'Learning Express.js',
    NOW(3),
    NOW(3)
);
INSERT INTO messages (
    conversation_id,
    role,
    content,
    sequence_number,
    status,
    created_at
)
VALUES
(
    '550e8400-e29b-41d4-a716-446655440000',
    'user',
    'What is Express.js?',
    1,
    'completed',
    NOW(3)
),
(
    '550e8400-e29b-41d4-a716-446655440000',
    'assistant',
    'Express.js is a Node.js web framework.',
    2,
    'completed',
    NOW(3)
);
SELECT
    c.id,
    c.title,
    m.id AS message_id,
    m.role,
    m.content,
    m.sequence_number
FROM conversations c
JOIN messages m
    ON c.id = m.conversation_id
WHERE c.id = '550e8400-e29b-41d4-a716-446655440000'
ORDER BY m.sequence_number;
DELETE FROM conversations
WHERE id = '550e8400-e29b-41d4-a716-446655440000';
SELECT * FROM messages;