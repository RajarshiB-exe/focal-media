CREATE TABLE direct_conversations (
    id BINARY(16) PRIMARY KEY,
    participant_one_id BINARY(16) NOT NULL,
    participant_two_id BINARY(16) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_direct_conversation_one FOREIGN KEY (participant_one_id) REFERENCES members(id) ON DELETE CASCADE,
    CONSTRAINT fk_direct_conversation_two FOREIGN KEY (participant_two_id) REFERENCES members(id) ON DELETE CASCADE,
    CONSTRAINT ck_direct_conversation_distinct CHECK (participant_one_id <> participant_two_id),
    CONSTRAINT uq_direct_conversation_pair UNIQUE (participant_one_id, participant_two_id),
    INDEX idx_direct_conversation_one (participant_one_id, updated_at),
    INDEX idx_direct_conversation_two (participant_two_id, updated_at)
);

CREATE TABLE direct_messages (
    id BINARY(16) PRIMARY KEY,
    conversation_id BINARY(16) NOT NULL,
    sender_id BINARY(16) NOT NULL,
    body VARCHAR(1200) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_direct_message_conversation FOREIGN KEY (conversation_id) REFERENCES direct_conversations(id) ON DELETE CASCADE,
    CONSTRAINT fk_direct_message_sender FOREIGN KEY (sender_id) REFERENCES members(id),
    INDEX idx_direct_message_history (conversation_id, created_at DESC)
);
