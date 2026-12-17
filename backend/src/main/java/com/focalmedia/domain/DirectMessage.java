package com.focalmedia.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "direct_messages", indexes = @Index(name = "idx_direct_message_history", columnList = "conversation_id,created_at"))
public class DirectMessage {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    public UUID id;
    @Column(name = "conversation_id", nullable = false, columnDefinition = "BINARY(16)")
    public UUID conversationId;
    @Column(name = "sender_id", nullable = false, columnDefinition = "BINARY(16)")
    public UUID senderId;
    @Column(nullable = false, length = 1200)
    public String body;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt = Instant.now();
}
