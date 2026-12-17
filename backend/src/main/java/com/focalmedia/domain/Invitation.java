package com.focalmedia.domain;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="invitations") public class Invitation {@Id @GeneratedValue(strategy=GenerationType.UUID) public UUID id;@Column(nullable=false,unique=true,length=64) public String codeHash;@Column(nullable=false) public Instant expiresAt;public UUID createdBy;public Instant redeemedAt;public UUID redeemedBy;@Column(nullable=false) public Instant createdAt=Instant.now();}
