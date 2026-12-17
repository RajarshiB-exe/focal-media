package com.focalmedia.service;

import org.springframework.stereotype.Service;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthRateLimiter {
    private record Window(long startedAt, int count) {}
    private final ConcurrentHashMap<String, Window> attempts = new ConcurrentHashMap<>();

    public boolean allow(String action, String client, int limit, long windowSeconds) {
        long now = Instant.now().getEpochSecond();
        String key = action + ":" + client;
        Window updated = attempts.compute(key, (ignored, current) -> {
            if (current == null || now - current.startedAt() >= windowSeconds) return new Window(now, 1);
            return new Window(current.startedAt(), current.count() + 1);
        });
        if (attempts.size() > 20_000) attempts.entrySet().removeIf(e -> now - e.getValue().startedAt() > 3600);
        return updated.count() <= limit;
    }
}
