package com.focalmedia.repository;

import com.focalmedia.domain.Snap;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

public interface SnapRepository extends JpaRepository<Snap, UUID> {
    List<Snap> findTop60ByGroupDayAndStatusOrderByCreatedAtDesc(LocalDate day, String status);
    List<Snap> findAllByGroupDayAndStatusOrderByCreatedAtDesc(LocalDate day, String status, Pageable pageable);
    Optional<Snap> findByObjectKeyAndStatus(String objectKey, String status);
    Optional<Snap> findTopByMemberIdAndGroupDayAndIdNotAndStatusOrderByCreatedAtAsc(UUID memberId, LocalDate groupDay, UUID id, String status);
    List<Snap> findTop100ByStatusAndExpiresAtBeforeOrderByExpiresAtAsc(String status, Instant instant);
    List<Snap> findTop100ByStatusOrderByCreatedAtAsc(String status);
}
