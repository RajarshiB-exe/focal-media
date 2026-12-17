ALTER TABLE members ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE AFTER status;
ALTER TABLE game_scores ADD COLUMN session_id BINARY(16) NULL AFTER member_id;
ALTER TABLE game_scores ADD CONSTRAINT uq_score_session_member UNIQUE(session_id,member_id);
ALTER TABLE game_scores ADD CONSTRAINT fk_score_session FOREIGN KEY(session_id) REFERENCES game_sessions(id);
ALTER TABLE email_verification_tokens ADD COLUMN created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);
ALTER TABLE email_verification_tokens ADD INDEX idx_verify_expiry(expires_at);
