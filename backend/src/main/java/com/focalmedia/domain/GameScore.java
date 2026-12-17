package com.focalmedia.domain;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="game_scores",indexes=@Index(name="idx_score_member",columnList="memberId,createdAt")) public class GameScore {@Id @GeneratedValue(strategy=GenerationType.UUID) public UUID id;@Column(nullable=false) public UUID memberId;@Column(name="session_id") public UUID sessionId;@Column(nullable=false,length=32) public String game;@Column(nullable=false) public int points;@Column(nullable=false) public int metric;@Column(nullable=false) public Instant createdAt=Instant.now();}
