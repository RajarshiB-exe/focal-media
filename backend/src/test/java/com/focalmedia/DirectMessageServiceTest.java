package com.focalmedia;

import com.focalmedia.domain.DirectConversation;
import com.focalmedia.domain.Member;
import com.focalmedia.repository.DirectConversationRepository;
import com.focalmedia.repository.DirectMessageRepository;
import com.focalmedia.repository.MemberRepository;
import com.focalmedia.service.ChatRateLimiter;
import com.focalmedia.service.DirectMessageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import com.focalmedia.service.DirectMessagePublisher;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DirectMessageServiceTest {
    private DirectConversationRepository conversations;
    private DirectMessageRepository messages;
    private MemberRepository members;
    private DirectMessagePublisher publisher;
    private DirectMessageService service;
    private UUID aliceId, bobId, outsiderId, conversationId;
    private Member alice, bob, outsider;
    private DirectConversation conversation;

    @BeforeEach void setUp() {
        conversations = mock(DirectConversationRepository.class); messages = mock(DirectMessageRepository.class);
        members = mock(MemberRepository.class); publisher = mock(DirectMessagePublisher.class);
        service = new DirectMessageService(conversations, messages, members, new ChatRateLimiter(), publisher);
        aliceId = UUID.randomUUID(); bobId = UUID.randomUUID(); outsiderId = UUID.randomUUID(); conversationId = UUID.randomUUID();
        alice = member(aliceId, "alice@example.test", "alice"); bob = member(bobId, "bob@example.test", "bob"); outsider = member(outsiderId, "third@example.test", "third");
        conversation = new DirectConversation(); conversation.id = conversationId; conversation.participantOneId = aliceId; conversation.participantTwoId = bobId;
    }

    @Test void conversationCreationRejectsSelfAndInactiveOrMissingMembers() {
        assertThrows(ResponseStatusException.class, () -> service.getOrCreate(aliceId, aliceId));
        when(members.findById(bobId)).thenReturn(Optional.empty());
        assertThrows(ResponseStatusException.class, () -> service.getOrCreate(aliceId, bobId));
        verify(conversations, never()).save(any());
    }

    @Test void historyIsHiddenFromNonParticipants() {
        when(conversations.findById(conversationId)).thenReturn(Optional.of(conversation));
        ResponseStatusException denied = assertThrows(ResponseStatusException.class, () -> service.history(outsiderId, conversationId, 0, 40));
        assertEquals(404, denied.getStatusCode().value());
        verifyNoInteractions(messages);
    }

    @Test void sendRequiresParticipantAndDeliversOnlyToTheTwoParticipants() {
        when(conversations.findById(conversationId)).thenReturn(Optional.of(conversation));
        assertThrows(ResponseStatusException.class, () -> service.send(outsiderId, conversationId, "private"));
        verifyNoInteractions(messages, publisher);

        when(members.findById(aliceId)).thenReturn(Optional.of(alice));
        when(members.findById(bobId)).thenReturn(Optional.of(bob));
        when(messages.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        var sent = service.send(aliceId, conversationId, "  hello Bob  ");
        assertEquals("hello Bob", sent.body());
        assertEquals(aliceId, sent.senderId());
        verify(publisher).publishToMember(eq(alice.email), eq("/queue/direct-messages"), any());
        verify(publisher).publishToMember(eq(bob.email), eq("/queue/direct-messages"), any());
        verify(publisher, times(2)).publishToMember(anyString(), anyString(), any());
    }

    private static Member member(UUID id, String email, String username) {
        Member m = new Member(); m.id = id; m.email = email; m.username = username; m.displayName = username; m.status = "ACTIVE"; return m;
    }
}
