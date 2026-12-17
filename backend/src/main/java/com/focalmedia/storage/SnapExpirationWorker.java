package com.focalmedia.storage;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class SnapExpirationWorker {
    private final SnapDeletionService deletion;
    public SnapExpirationWorker(SnapDeletionService deletion) { this.deletion=deletion; }
    @Scheduled(fixedDelayString="${app.snap-cleanup-interval-ms:3600000}")
    public void cleanExpired() { deletion.cleanupExpiredAndPending(); }
}
