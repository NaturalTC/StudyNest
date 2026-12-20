package com.github.wsustudygroupapp.config;

import com.github.wsustudygroupapp.service.ChatAccessService;
import com.github.wsustudygroupapp.util.JwtUtil;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.List;

/**
 * Authenticates WebSocket (STOMP) traffic.
 *
 * CONNECT must carry "Authorization: Bearer <jwt>"; the email in the token becomes the
 * session's user. Every SUBSCRIBE and SEND is then checked against ChatAccessService,
 * so a client can only read and post to chats it belongs to.
 */
@Slf4j
@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtUtil jwtUtil;
    private final ChatAccessService chatAccessService;

    public WebSocketAuthInterceptor(JwtUtil jwtUtil, ChatAccessService chatAccessService) {
        this.jwtUtil = jwtUtil;
        this.chatAccessService = chatAccessService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) return message;

        StompCommand command = accessor.getCommand();
        if (command == StompCommand.CONNECT) {
            String header = accessor.getFirstNativeHeader("Authorization");
            String token = header != null && header.startsWith("Bearer ") ? header.substring(7) : null;
            if (token == null || !jwtUtil.isTokenValid(token)) {
                throw new MessageDeliveryException("Missing or invalid token");
            }
            accessor.setUser(new UsernamePasswordAuthenticationToken(jwtUtil.extractEmail(token), null, List.of()));
            return message;
        }

        if (command == StompCommand.SUBSCRIBE || command == StompCommand.SEND) {
            Principal user = accessor.getUser();
            String destination = accessor.getDestination();
            if (user == null || !chatAccessService.canUseDestination(user.getName(), destination)) {
                log.warn("WebSocket {} refused for user={} destination={}", command,
                        user == null ? "anonymous" : user.getName(), destination);
                throw new MessageDeliveryException("Not allowed: " + destination);
            }
        }
        return message;
    }
}
