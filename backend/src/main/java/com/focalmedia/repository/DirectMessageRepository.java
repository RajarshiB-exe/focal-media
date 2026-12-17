package com.focalmedia.repository;

import com.focalmedia.domain.DirectMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface DirectMessageRepository extends JpaRepository<DirectMessage, UUID> {
    List<DirectMessage> findByConversationIdOrderByCreatedAtDesc(UUID conversationId, Pageable pageable);
    List<DirectMessage> findTop1ByConversationIdOrderByCreatedAtDesc(UUID conversationId);
}
