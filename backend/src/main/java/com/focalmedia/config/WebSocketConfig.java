package com.focalmedia.config;

import com.focalmedia.repository.MemberRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {
    @Value("${app.frontend-origin}") String origin;
    private final MemberRepository members;
    public WebSocketConfig(MemberRepository members) { this.members = members; }

    @Override public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic", "/queue");
        config.setApplicationDestinationPrefixes("/app");
        config.setUserDestinationPrefix("/user");
    }

    @Override public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOrigins(origin);
    }

    @Override public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (accessor == null) return message;
                StompCommand command = accessor.getCommand();
                if (command != StompCommand.CONNECT && command != StompCommand.SEND && command != StompCommand.SUBSCRIBE) return message;
                var principal = accessor.getUser();
                if (principal == null) throw new org.springframework.messaging.MessageDeliveryException("Authenticated members only");
                members.findByEmailIgnoreCase(principal.getName()).filter(member -> "ACTIVE".equals(member.status))
                        .orElseThrow(() -> new org.springframework.messaging.MessageDeliveryException("Active members only"));
                String destination = accessor.getDestination();
                if (command == StompCommand.SEND && !"/app/chat.send".equals(destination))
                    throw new org.springframework.messaging.MessageDeliveryException("Unsupported chat destination");
                if (command == StompCommand.SUBSCRIBE && !"/topic/group-chat".equals(destination)
                        && !"/user/queue/direct-messages".equals(destination))
                    throw new org.springframework.messaging.MessageDeliveryException("Unsupported subscription");
                return message;
            }
        });
    }
}
