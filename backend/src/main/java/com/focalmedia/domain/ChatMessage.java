package com.focalmedia.domain;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="chat_messages",indexes=@Index(name="idx_chat_created",columnList="createdAt")) public class ChatMessage {@Id @GeneratedValue(strategy=GenerationType.UUID) public UUID id;@Column(nullable=false) public UUID senderId;@Column(nullable=false,length=1200) public String body;@Column(nullable=false) public Instant createdAt=Instant.now();public ChatMessage(){} public ChatMessage(UUID sender,String body){this.senderId=sender;this.body=body;}}
