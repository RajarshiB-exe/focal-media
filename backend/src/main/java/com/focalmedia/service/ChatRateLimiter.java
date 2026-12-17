package com.focalmedia.service;
import org.springframework.stereotype.Service;import java.time.*;import java.util.*;import java.util.concurrent.*;
@Service public class ChatRateLimiter {private final Map<UUID,Deque<Instant>> sends=new ConcurrentHashMap<>();public boolean allow(UUID member){Instant now=Instant.now();Deque<Instant> window=sends.computeIfAbsent(member,k->new ConcurrentLinkedDeque<>());while(!window.isEmpty()&&window.peekFirst().isBefore(now.minusSeconds(10)))window.pollFirst();if(window.size()>=8)return false;window.addLast(now);return true;}}
