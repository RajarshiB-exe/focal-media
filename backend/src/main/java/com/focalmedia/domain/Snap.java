package com.focalmedia.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name="snaps", indexes={@Index(name="idx_snap_day",columnList="groupDay"),@Index(name="idx_snap_expiration",columnList="status,expiresAt")})
public class Snap {
    @Id @GeneratedValue(strategy=GenerationType.UUID) public UUID id;
    @Column(nullable=false) public UUID memberId;
    @Column(nullable=false) public LocalDate groupDay;
    @Column(nullable=false,length=500) public String objectKey;
    @Column(nullable=false,length=24) public String storageProvider="LOCAL";
    @Column(nullable=false,length=100) public String contentType="image/jpeg";
    @Column(nullable=false) public long byteSize;
    @Column(nullable=false) public int width;
    @Column(nullable=false) public int height;
    @Column(nullable=false,length=24) public String status="ACTIVE";
    public Instant expiresAt;
    @Column(length=240) public String caption;
    @Column(nullable=false) public Instant createdAt=Instant.now();
}
