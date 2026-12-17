package com.focalmedia.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "direct_conversations", uniqueConstraints =
        @UniqueConstraint(name = "uq_direct_conversation_pair", columnNames = {"participant_one_id", "participant_two_id"}))
public class DirectConversation {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    public UUID id;
    @Column(name = "participant_one_id", nullable = false, columnDefinition = "BINARY(16)")
    public UUID participantOneId;
    @Column(name = "participant_two_id", nullable = false, columnDefinition = "BINARY(16)")
    public UUID participantTwoId;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt = Instant.now();
    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt = Instant.now();
}
