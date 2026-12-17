package com.focalmedia.storage;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import java.net.InetSocketAddress;
import java.net.URI;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.jupiter.api.Assertions.*;

class S3SnapObjectStorageTest {
    @Test void s3AdapterUploadsRetrievesAndDeletesPrivateObjects() throws Exception {
        AtomicReference<byte[]> object=new AtomicReference<>();HttpServer server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/",exchange->{String method=exchange.getRequestMethod();if(method.equals("PUT")){object.set(exchange.getRequestBody().readAllBytes());exchange.sendResponseHeaders(200,-1);}else if(method.equals("GET")){byte[] bytes=object.get();if(bytes==null){exchange.sendResponseHeaders(404,-1);}else{exchange.getResponseHeaders().add("Content-Type","image/jpeg");exchange.sendResponseHeaders(200,bytes.length);exchange.getResponseBody().write(bytes);}}else if(method.equals("DELETE")){object.set(null);exchange.sendResponseHeaders(204,-1);}exchange.close();});server.start();
        try(S3Client client=client(server)){var storage=new S3SnapObjectStorage(client,"private-bucket");String key=UUID.randomUUID()+".jpg";byte[] bytes={8,6,7,5,3,0,9};storage.put(key,bytes,"image/jpeg");assertArrayEquals(bytes,storage.get(key).readAllBytes());storage.delete(key);assertNull(object.get());}
        finally{server.stop(0);}
    }
    @Test void providerFailureIsTranslatedWithoutLeakingPrivateDetails() throws Exception {
        HttpServer server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);server.createContext("/",exchange->{byte[] error="<Error><Code>SlowDown</Code></Error>".getBytes();exchange.sendResponseHeaders(503,error.length);exchange.getResponseBody().write(error);exchange.close();});server.start();
        try(S3Client client=client(server)){var storage=new S3SnapObjectStorage(client,"private-bucket");var error=assertThrows(StorageException.class,()->storage.put(UUID.randomUUID()+".jpg",new byte[]{1},"image/jpeg"));assertEquals("Snap storage is unavailable",error.getMessage());}
        finally{server.stop(0);}
    }
    private S3Client client(HttpServer server){return S3Client.builder().endpointOverride(URI.create("http://127.0.0.1:"+server.getAddress().getPort())).region(Region.US_EAST_1).credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create("local-test-access","local-test-secret"))).serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).chunkedEncodingEnabled(false).build()).build();}
}
