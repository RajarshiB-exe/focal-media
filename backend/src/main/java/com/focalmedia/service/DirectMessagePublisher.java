package com.focalmedia.service;

public interface DirectMessagePublisher {
    void publishToMember(String email, String destination, Object payload);
}
