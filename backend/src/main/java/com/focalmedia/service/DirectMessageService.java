package com.focalmedia.service;

import com.focalmedia.domain.DirectConversation;
import com.focalmedia.domain.DirectMessage;
import com.focalmedia.domain.Member;
import com.focalmedia.repository.DirectConversationRepository;
import com.focalmedia.repository.DirectMessageRepository;
import com.focalmedia.repository.MemberRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.*;

@Service
public class DirectMessageService {
    public record MemberView(UUID id, String username, String displayName, String avatar) {}
    public record MessageView(UUID id, UUID conversationId, UUID senderId, String username, String displayName,
                              String avatar, String body, Instant createdAt) {}
    public record ConversationView(UUID id, MemberView participant, MessageView lastMessage, Instant updatedAt) {}
    public record PageView(List<MessageView> items, int page, int size, boolean hasMore) {}
    public record RealtimeMessage(UUID conversationId, MessageView message) {}

    private final DirectConversationRepository conversations;
    private final DirectMessageRepository messages;
    private final MemberRepository members;
    private final ChatRateLimiter limiter;
    private final DirectMessagePublisher publisher;

    public DirectMessageService(DirectConversationRepository conversations, DirectMessageRepository messages,
                                MemberRepository members, ChatRateLimiter limiter, DirectMessagePublisher publisher) {
        this.conversations = conversations; this.messages = messages; this.members = members;
        this.limiter = limiter; this.publisher = publisher;
    }

    public List<MemberView> availableMembers(UUID viewer) {
        return members.findAllByStatusOrderByCreatedAtAsc("ACTIVE").stream().filter(m -> !m.id.equals(viewer)).map(this::memberView).toList();
    }

    @Transactional
    public DirectConversation getOrCreate(UUID viewer, UUID targetId) {
        if (targetId == null || viewer.equals(targetId)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose another member");
        Member target = members.findById(targetId).filter(m -> "ACTIVE".equals(m.status))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found"));
        UUID one = viewer.toString().compareTo(target.id.toString()) < 0 ? viewer : target.id;
        UUID two = one.equals(viewer) ? target.id : viewer;
        return conversations.findByParticipantOneIdAndParticipantTwoId(one, two).orElseGet(() -> {
            DirectConversation conversation = new DirectConversation();
            conversation.participantOneId = one; conversation.participantTwoId = two;
            return conversations.save(conversation);
        });
    }

    public List<ConversationView> list(UUID viewer) {
        return conversations.findForMember(viewer).stream().map(c -> {
            Member other = members.findById(otherParticipant(c, viewer)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
            MessageView latest = messages.findTop1ByConversationIdOrderByCreatedAtDesc(c.id).stream().findFirst().map(this::messageView).orElse(null);
            return new ConversationView(c.id, memberView(other), latest, c.updatedAt);
        }).toList();
    }

    public PageView history(UUID viewer, UUID conversationId, int page, int size) {
        requireParticipant(conversationId, viewer);
        int safePage = Math.max(0, page), safeSize = Math.max(1, Math.min(100, size));
        List<MessageView> items = messages.findByConversationIdOrderByCreatedAtDesc(conversationId, PageRequest.of(safePage, safeSize))
                .stream().map(this::messageView).toList();
        return new PageView(items, safePage, safeSize, items.size() == safeSize);
    }

    @Transactional
    public MessageView send(UUID viewer, UUID conversationId, String body) {
        DirectConversation conversation = requireParticipant(conversationId, viewer);
        Member sender = members.findById(viewer).filter(m -> "ACTIVE".equals(m.status))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Active account required"));
        String clean = body == null ? "" : body.strip();
        if (clean.isEmpty() || clean.length() > 1200) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message must be 1–1200 characters");
        if (!limiter.allow(viewer)) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "You’re sending messages too quickly");
        DirectMessage message = new DirectMessage(); message.conversationId = conversation.id; message.senderId = viewer; message.body = clean;
        messages.save(message);
        conversation.updatedAt = Instant.now(); conversations.save(conversation);
        MessageView view = messageView(message);
        Member recipient = members.findById(otherParticipant(conversation, viewer)).orElseThrow();
        publisher.publishToMember(sender.email, "/queue/direct-messages", new RealtimeMessage(conversation.id, view));
        publisher.publishToMember(recipient.email, "/queue/direct-messages", new RealtimeMessage(conversation.id, view));
        return view;
    }

    private DirectConversation requireParticipant(UUID conversationId, UUID viewer) {
        DirectConversation c = conversations.findById(conversationId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!c.participantOneId.equals(viewer) && !c.participantTwoId.equals(viewer)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return c;
    }
    private UUID otherParticipant(DirectConversation c, UUID viewer) { return c.participantOneId.equals(viewer) ? c.participantTwoId : c.participantOneId; }
    private MemberView memberView(Member m) { return new MemberView(m.id, m.username, m.displayName, Objects.toString(m.avatarKey, "")); }
    private MessageView messageView(DirectMessage m) {
        Member sender = members.findById(m.senderId).orElseThrow();
        return new MessageView(m.id, m.conversationId, sender.id, sender.username, sender.displayName, Objects.toString(sender.avatarKey, ""), m.body, m.createdAt);
    }
}
