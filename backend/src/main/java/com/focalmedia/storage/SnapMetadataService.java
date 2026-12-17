package com.focalmedia.storage;

import com.focalmedia.domain.Snap;
import com.focalmedia.repository.SnapRepository;
import com.focalmedia.service.GroupStreakService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;

@Service
public class SnapMetadataService {
    private final SnapRepository snaps;
    private final JdbcTemplate jdbc;
    private final GroupStreakService streaks;
    public SnapMetadataService(SnapRepository snaps, JdbcTemplate jdbc, GroupStreakService streaks) { this.snaps=snaps;this.jdbc=jdbc;this.streaks=streaks; }
    @Transactional public Snap saveAndRecord(Snap snap) { Snap saved=snaps.save(snap);streaks.record(saved);return saved; }
    @Transactional(readOnly=true) public Optional<Snap> find(UUID id) { return snaps.findById(id); }
    @Transactional public void markPending(UUID id) { snaps.findById(id).filter(s->"ACTIVE".equals(s.status)).ifPresent(s->{s.status="PENDING_DELETE";snaps.save(s);}); }
    @Transactional public void markExpired() { for(Snap snap:snaps.findTop100ByStatusAndExpiresAtBeforeOrderByExpiresAtAsc("ACTIVE",Instant.now()))snap.status="PENDING_DELETE"; }
    @Transactional(readOnly=true) public List<Snap> pending() { return snaps.findTop100ByStatusOrderByCreatedAtAsc("PENDING_DELETE"); }
    @Transactional public void finalizeDeletion(UUID id) {
        Snap snap=snaps.findById(id).orElse(null);if(snap==null)return;
        Snap replacement=snaps.findTopByMemberIdAndGroupDayAndIdNotAndStatusOrderByCreatedAtAsc(snap.memberId,snap.groupDay,snap.id,"ACTIVE").orElse(null);
        if(replacement==null)jdbc.update("DELETE FROM daily_participation WHERE member_id=UUID_TO_BIN(?) AND group_day=?",snap.memberId.toString(),snap.groupDay);
        else jdbc.update("UPDATE daily_participation SET snap_id=UUID_TO_BIN(?) WHERE member_id=UUID_TO_BIN(?) AND group_day=?",replacement.id.toString(),snap.memberId.toString(),snap.groupDay);
        snaps.delete(snap);streaks.refresh(streaks.today());
    }
}
