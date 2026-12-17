package com.focalmedia.storage;

import java.io.InputStream;

public interface SnapObjectStorage {
    String provider();
    void put(String key, byte[] bytes, String contentType);
    InputStream get(String key);
    void delete(String key);
}
