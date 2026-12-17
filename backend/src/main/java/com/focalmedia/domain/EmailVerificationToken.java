package com.focalmedia.domain;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="email_verification_tokens") public class EmailVerificationToken {@Id @GeneratedValue(strategy=GenerationType.UUID) public UUID id;@Column(nullable=false) public UUID memberId;@Column(nullable=false,unique=true,length=64) public String tokenHash;@Column(nullable=false) public Instant expiresAt;public Instant usedAt;@Column(nullable=false) public Instant createdAt=Instant.now();}
