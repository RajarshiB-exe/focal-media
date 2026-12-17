package com.focalmedia.repository;

import com.focalmedia.domain.Invitation;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface InvitationRepository extends JpaRepository<Invitation, UUID> {
    Optional<Invitation> findByCodeHashAndRedeemedAtIsNull(String hash);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Invitation i where i.codeHash = :hash and i.redeemedAt is null")
    Optional<Invitation> findForRedemption(@Param("hash") String hash);
}
