package com.focalmedia.storage;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;
import java.io.InputStream;

@Component
@ConditionalOnProperty(prefix = "app.storage", name = "provider", havingValue = "s3")
public class S3SnapObjectStorage implements SnapObjectStorage {
    private final S3Client client;
    private final String bucket;
    public S3SnapObjectStorage(S3Client client, @org.springframework.beans.factory.annotation.Value("${STORAGE_BUCKET:}") String bucket) {
        this.client = client;
        this.bucket = bucket;
        if (bucket.isBlank()) throw new IllegalStateException("STORAGE_BUCKET is required when STORAGE_PROVIDER=s3");
    }
    @Override public String provider() { return "S3"; }
    @Override public void put(String key, byte[] bytes, String contentType) {
        try { client.putObject(PutObjectRequest.builder().bucket(bucket).key(key(key)).contentType(contentType).contentLength((long) bytes.length).build(), software.amazon.awssdk.core.sync.RequestBody.fromBytes(bytes)); }
        catch (RuntimeException e) { throw new StorageException("Snap storage is unavailable", e); }
    }
    @Override public InputStream get(String key) {
        try { return client.getObject(GetObjectRequest.builder().bucket(bucket).key(key(key)).build()); }
        catch (RuntimeException e) { throw new StorageException("Snap media is unavailable", e); }
    }
    @Override public void delete(String key) {
        try { client.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key(key)).build()); }
        catch (RuntimeException e) { throw new StorageException("Snap deletion failed", e); }
    }
    private String key(String key) {
        if (key == null || !key.matches("[a-fA-F0-9-]{36}\\.jpg")) throw new StorageException("Invalid snap object key");
        return "snaps/" + key;
    }
}
