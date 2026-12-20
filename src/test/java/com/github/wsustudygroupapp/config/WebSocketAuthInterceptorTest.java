package com.github.wsustudygroupapp.config;

import com.github.wsustudygroupapp.service.ChatAccessService;
import com.github.wsustudygroupapp.util.JwtUtil;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class WebSocketAuthInterceptorTest {

    @Mock private JwtUtil jwtUtil;
    @Mock private ChatAccessService chatAccessService;
    @InjectMocks private WebSocketAuthInterceptor interceptor;

    private Message<byte[]> frame(StompHeaderAccessor accessor) {
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    @Test
    void connectWithValidTokenSetsUser() {
        when(jwtUtil.isTokenValid("good")).thenReturn(true);
        when(jwtUtil.extractEmail("good")).thenReturn("me@westfield.ma.edu");
        StompHeaderAccessor a = StompHeaderAccessor.create(StompCommand.CONNECT);
        a.setNativeHeader("Authorization", "Bearer good");

        Message<?> out = interceptor.preSend(frame(a), null);

        StompHeaderAccessor result = StompHeaderAccessor.wrap(out);
        assertEquals("me@westfield.ma.edu", result.getUser().getName());
    }

    @Test
    void connectWithoutTokenIsRefused() {
        StompHeaderAccessor a = StompHeaderAccessor.create(StompCommand.CONNECT);
        assertThrows(MessageDeliveryException.class, () -> interceptor.preSend(frame(a), null));
    }

    @Test
    void connectWithBadTokenIsRefused() {
        when(jwtUtil.isTokenValid("forged")).thenReturn(false);
        StompHeaderAccessor a = StompHeaderAccessor.create(StompCommand.CONNECT);
        a.setNativeHeader("Authorization", "Bearer forged");
        assertThrows(MessageDeliveryException.class, () -> interceptor.preSend(frame(a), null));
    }

    @Test
    void subscribeChecksAccess() {
        StompHeaderAccessor ok = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        ok.setUser(new UsernamePasswordAuthenticationToken("me@westfield.ma.edu", null, List.of()));
        ok.setDestination("/topic/chat/4");
        when(chatAccessService.canUseDestination("me@westfield.ma.edu", "/topic/chat/4")).thenReturn(true);
        assertNotNull(interceptor.preSend(frame(ok), null));

        StompHeaderAccessor denied = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        denied.setUser(new UsernamePasswordAuthenticationToken("me@westfield.ma.edu", null, List.of()));
        denied.setDestination("/topic/chat/5");
        when(chatAccessService.canUseDestination("me@westfield.ma.edu", "/topic/chat/5")).thenReturn(false);
        assertThrows(MessageDeliveryException.class, () -> interceptor.preSend(frame(denied), null));
    }

    @Test
    void sendWithoutUserIsRefused() {
        StompHeaderAccessor a = StompHeaderAccessor.create(StompCommand.SEND);
        a.setDestination("/app/chat/4");
        assertThrows(MessageDeliveryException.class, () -> interceptor.preSend(frame(a), null));
        verifyNoInteractions(chatAccessService);
    }
}
