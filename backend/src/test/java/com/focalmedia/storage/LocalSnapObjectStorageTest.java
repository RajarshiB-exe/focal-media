package com.focalmedia.storage;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import java.nio.file.Path;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

class LocalSnapObjectStorageTest {
    @TempDir Path temp;
    @Test void uploadsRetrievesAndDeletesOnlyKnownSnapKeys() throws Exception {
        var storage=new LocalSnapObjectStorage(temp.toString());String key=UUID.randomUUID()+".jpg";byte[] expected={1,2,3,4};
        storage.put(key,expected,"image/jpeg");assertArrayEquals(expected,storage.get(key).readAllBytes());storage.delete(key);
        assertThrows(StorageException.class,()->storage.get(key));assertThrows(StorageException.class,()->storage.put("../private.jpg",expected,"image/jpeg"));
    }
    @Test void storageWriteFailureIsReported() throws Exception {
        Path blocked=temp.resolve("blocked");java.nio.file.Files.writeString(blocked,"not a directory");var storage=new LocalSnapObjectStorage(blocked.toString());
        assertThrows(StorageException.class,()->storage.put(UUID.randomUUID()+".jpg",new byte[]{1},"image/jpeg"));
    }
}
