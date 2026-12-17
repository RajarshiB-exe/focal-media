package com.focalmedia.controller;

import com.focalmedia.domain.DirectConversation;
import com.focalmedia.service.DirectMessageService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/v1/direct-messages")
public class DirectMessageController {
    public record StartConversation(@jakarta.validation.constraints.NotNull UUID memberId) {}
    public record MessageInput(@NotBlank @Size(max = 1200) String body) {}
    private final DirectMessageService directMessages;
    public DirectMessageController(DirectMessageService directMessages) { this.directMessages = directMessages; }

    @GetMapping("/members") public List<DirectMessageService.MemberView> members(HttpSession session) {
        return directMessages.availableMembers((UUID) session.getAttribute("memberId"));
    }
    @GetMapping("/conversations") public List<DirectMessageService.ConversationView> conversations(HttpSession session) {
        return directMessages.list((UUID) session.getAttribute("memberId"));
    }
    @PostMapping("/conversations") @ResponseStatus(HttpStatus.CREATED)
    public DirectMessageService.ConversationView create(@Valid @RequestBody StartConversation request, HttpSession session) {
        UUID viewer = (UUID) session.getAttribute("memberId");
        DirectConversation c = directMessages.getOrCreate(viewer, request.memberId());
        return directMessages.list(viewer).stream().filter(view -> view.id().equals(c.id)).findFirst()
                .orElseThrow(() -> new IllegalStateException("Conversation could not be loaded"));
    }
    @GetMapping("/conversations/{id}/messages")
    public DirectMessageService.PageView history(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "40") int size, HttpSession session) {
        return directMessages.history((UUID) session.getAttribute("memberId"), id, page, size);
    }
    @PostMapping("/conversations/{id}/messages") @ResponseStatus(HttpStatus.CREATED)
    public DirectMessageService.MessageView send(@PathVariable UUID id, @Valid @RequestBody MessageInput request, HttpSession session) {
        return directMessages.send((UUID) session.getAttribute("memberId"), id, request.body());
    }
}
