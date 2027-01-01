use omnibot;
CREATE table conversations (id CHAR(36) primary key,
title VARCHAR(100) NOT NULL,created_at DATETIME(3) NOT NULL,
updated_at DATETIME(3) NOT NULL);
DESCRIBE conversations;
