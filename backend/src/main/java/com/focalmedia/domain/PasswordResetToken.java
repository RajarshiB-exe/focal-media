package com.focalmedia.domain;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="password_reset_tokens") public class PasswordResetToken {@Id @GeneratedValue(strategy=GenerationType.UUID) public UUID id;@Column(nullable=false) public UUID memberId;@Column(nullable=false,unique=true,length=64) public String tokenHash;@Column(nullable=false) public Instant expiresAt;public Instant usedAt;}
