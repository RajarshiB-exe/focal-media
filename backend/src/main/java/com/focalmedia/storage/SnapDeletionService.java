package com.focalmedia.storage;

import com.focalmedia.domain.Snap;
import org.springframework.stereotype.Service;
import java.util.UUID;

@Service
public class SnapDeletionService {
    private final SnapMetadataService metadata;
    private final SnapObjectStorageRegistry storage;
    public SnapDeletionService(SnapMetadataService metadata, SnapObjectStorageRegistry storage) { this.metadata=metadata;this.storage=storage; }
    public void delete(UUID snapId, UUID requester) {
        Snap snap=metadata.find(snapId).orElseThrow(()->new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
        if(!snap.memberId.equals(requester))throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN,"You can only delete your own snap");
        metadata.markPending(snapId);
        storage.byProvider(snap.storageProvider).delete(snap.objectKey);
        metadata.finalizeDeletion(snapId);
    }
    public void cleanupExpiredAndPending() {
        metadata.markExpired();
        for(Snap snap:metadata.pending())try{storage.byProvider(snap.storageProvider).delete(snap.objectKey);metadata.finalizeDeletion(snap.id);}catch(StorageException e){/* Keep the pending row for a later retry. */}
    }
}
