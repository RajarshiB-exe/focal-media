package com.focalmedia.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import java.io.*;
import java.nio.file.*;

@Component
public class LocalSnapObjectStorage implements SnapObjectStorage {
    private final Path root;
    public LocalSnapObjectStorage(@Value("${app.storage-path:/tmp/focal-media}") String path) {
        this.root = Path.of(path).toAbsolutePath().normalize().resolve("snaps").normalize();
    }
    @Override public String provider() { return "LOCAL"; }
    @Override public void put(String key, byte[] bytes, String contentType) {
        Path target = resolve(key);
        try { Files.createDirectories(target.getParent()); Files.write(target, bytes, StandardOpenOption.CREATE_NEW); }
        catch (IOException e) { throw new StorageException("Snap storage is unavailable", e); }
    }
    @Override public InputStream get(String key) {
        try { return Files.newInputStream(resolve(key), StandardOpenOption.READ); }
        catch (IOException e) { throw new StorageException("Snap media is unavailable", e); }
    }
    @Override public void delete(String key) {
        try { Files.deleteIfExists(resolve(key)); }
        catch (IOException e) { throw new StorageException("Snap deletion failed", e); }
    }
    private Path resolve(String key) {
        if (key == null || !key.matches("[a-fA-F0-9-]{36}\\.jpg")) throw new StorageException("Invalid snap object key");
        Path target = root.resolve(key).normalize();
        if (!target.startsWith(root)) throw new StorageException("Invalid snap object key");
        return target;
    }
}
