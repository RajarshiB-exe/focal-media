package com.focalmedia.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import java.net.URI;

@Configuration
@ConditionalOnProperty(prefix = "app.storage", name = "provider", havingValue = "s3")
public class S3StorageConfiguration {
    @Bean(destroyMethod = "close")
    S3Client s3Client(@Value("${STORAGE_ENDPOINT:}") String endpoint,
                      @Value("${STORAGE_ACCESS_KEY:}") String accessKey,
                      @Value("${STORAGE_SECRET_KEY:}") String secretKey,
                      @Value("${STORAGE_REGION:auto}") String region) {
        if (endpoint.isBlank() || accessKey.isBlank() || secretKey.isBlank()) throw new IllegalStateException("STORAGE_ENDPOINT, STORAGE_ACCESS_KEY, and STORAGE_SECRET_KEY are required for S3 storage");
        try {
            return S3Client.builder().endpointOverride(URI.create(endpoint)).region(Region.of(region))
                    .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey)))
                    .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).chunkedEncodingEnabled(false).build()).build();
        } catch (RuntimeException e) { throw new IllegalStateException("S3 storage configuration is invalid", e); }
    }
}
