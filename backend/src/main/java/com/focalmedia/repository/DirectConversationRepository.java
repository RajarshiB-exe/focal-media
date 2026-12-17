package com.focalmedia.repository;

import com.focalmedia.domain.DirectConversation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DirectConversationRepository extends JpaRepository<DirectConversation, UUID> {
    Optional<DirectConversation> findByParticipantOneIdAndParticipantTwoId(UUID one, UUID two);
    @Query("select c from DirectConversation c where c.participantOneId = :member or c.participantTwoId = :member order by c.updatedAt desc")
    List<DirectConversation> findForMember(@Param("member") UUID member);
}
