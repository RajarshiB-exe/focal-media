package com.focalmedia.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
public class SnapObjectStorageRegistry {
    private final Map<String, SnapObjectStorage> providers;
    private final String activeProvider;
    public SnapObjectStorageRegistry(List<SnapObjectStorage> available, @Value("${app.storage.provider:local}") String activeProvider) {
        this.providers = available.stream().collect(Collectors.toUnmodifiableMap(SnapObjectStorage::provider, Function.identity()));
        this.activeProvider = normalize(activeProvider);
        if (!providers.containsKey(this.activeProvider)) throw new IllegalStateException("Configured snap storage provider is unavailable: " + this.activeProvider);
    }
    public SnapObjectStorage active() { return byProvider(activeProvider); }
    public SnapObjectStorage byProvider(String provider) {
        SnapObjectStorage storage = providers.get(normalize(provider));
        if (storage == null) throw new StorageException("The snap storage provider is not configured");
        return storage;
    }
    private String normalize(String value) { if("s3".equalsIgnoreCase(value))return "S3";if("local".equalsIgnoreCase(value))return "LOCAL";throw new StorageException("Unknown snap storage provider"); }
}
