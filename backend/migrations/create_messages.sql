use omnibot;
CREATE TABLE messages(id BIGINT AUTO_INCREMENT PRIMARY KEY,conversation_id CHAR(36) NOT NULL,
role ENUM('user','assistant') NOT NULL,
content LONGTEXT NOT NULL,
sequence_number INT NOT NULL,
status ENUM('completed','stopped','failed') NOT NULL DEFAULT 'completed',
created_at DATETIME(3) NOT NULL,
CONSTRAINT fk_messages_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
CONSTRAINT uq_conversation_sequence UNIQUE (conversation_id,sequence_number))Engine = InnoDB;
DESCRIBE messages;