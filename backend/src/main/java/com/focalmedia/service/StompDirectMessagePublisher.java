package com.focalmedia.service;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

@Component
public class StompDirectMessagePublisher implements DirectMessagePublisher {
    private final SimpMessagingTemplate messaging;
    public StompDirectMessagePublisher(SimpMessagingTemplate messaging) { this.messaging = messaging; }
    @Override public void publishToMember(String email, String destination, Object payload) {
        messaging.convertAndSendToUser(email, destination, payload);
    }
}
