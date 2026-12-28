package com.github.wsustudygroupapp.controller;

import com.github.wsustudygroupapp.dto.MessageDTO;
import com.github.wsustudygroupapp.model.Message;
import com.github.wsustudygroupapp.service.ActiveDmTracker;
import com.github.wsustudygroupapp.service.ChatService;
import com.github.wsustudygroupapp.service.ChatAccessService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.stereotype.Controller;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.time.LocalDate;
import java.security.Principal;
import java.time.LocalDateTime;

// TODO: Brian — WebSocket message handler
// This is NOT a @RestController — it uses @MessageMapping for WebSocket (STOMP)
// When a client sends a message to /app/chat/{groupId}, this method handles it
// The response is broadcast to everyone subscribed to /topic/chat/{groupId}

@Tag(name = "Chat (WebSocket)", description = "STOMP WebSocket handlers for group chat and direct messages")
@Controller
public class ChatController {

    private final ChatService chatService;
    private final ActiveDmTracker activeDmTracker;
    private final ChatAccessService chatAccessService;

    public ChatController(ChatService chatService, ActiveDmTracker activeDmTracker,
                          ChatAccessService chatAccessService) {
        this.chatService = chatService;
        this.activeDmTracker = activeDmTracker;
        this.chatAccessService = chatAccessService;
    }

    // TODO: set the sentAt timestamp on the incoming message DTO
    // TODO: call chatService.saveMessage(dto) to persist it
    // TODO: return the dto — Spring will broadcast it to /topic/chat/{groupId}
    @Operation(summary = "Send a group chat message via WebSocket")
    @MessageMapping("/chat/{groupId}")
    @SendTo("/topic/chat/{groupId}")
    public MessageDTO sendMessage(@DestinationVariable Long groupId, MessageDTO dto, Principal principal) {
        // WebSocketAuthInterceptor has already checked the user is a member of groupId.
        // The group comes from the path and the sender from the token, not the payload.
        dto.setStudyGroupId(groupId);
        dto.setDmRoomId(null);
        dto.setSentAt(LocalDateTime.now());
        dto.setImageUrl(null); // photos and files only come through the upload endpoints
        clearFile(dto);
        chatService.saveMessageFrom(principal.getName(), dto);
        return dto;
    }

    @Operation(summary = "Send a direct message via WebSocket")
    @MessageMapping("/dm/{dmRoomId}")
    @SendTo("/topic/dm/{dmRoomId}")
    public MessageDTO sendDirectMessage(@DestinationVariable String dmRoomId, MessageDTO dto, Principal principal) {
        dto.setDmRoomId(dmRoomId);
        dto.setStudyGroupId(null);
        dto.setSentAt(LocalDateTime.now());
        dto.setImageUrl(null); // photos and files only come through the upload endpoints
        clearFile(dto);
        chatService.saveMessageFrom(principal.getName(), dto);
        return dto;
    }

    @Operation(summary = "Mark the user as active in a DM room (suppresses notifications)")
    @MessageMapping("/dm/enter/{dmRoomId}")
    public void enterDm(SimpMessageHeaderAccessor headerAccessor,
                        @DestinationVariable String dmRoomId,
                        Principal principal) {
        // profile id comes from the token, not the payload
        chatAccessService.profileFor(principal.getName()).ifPresent(me ->
                activeDmTracker.enter(headerAccessor.getSessionId(), me.getId(), dmRoomId));
    }

    @Operation(summary = "Mark the user as inactive in a DM room (re-enables notifications)")
    @MessageMapping("/dm/leave/{dmRoomId}")
    public void leaveDm(SimpMessageHeaderAccessor headerAccessor,
                        @DestinationVariable String dmRoomId) {
        activeDmTracker.leave(headerAccessor.getSessionId());
    }

    /** Clients can't attach a file over the socket, so whatever they put in these fields is dropped. */
    private static void clearFile(MessageDTO dto) {
        dto.setFileUrl(null);
        dto.setFileName(null);
        dto.setFileSize(null);
        dto.setFileType(null);
    }

    @EventListener
    public void handleDisconnect(SessionDisconnectEvent event) {
        activeDmTracker.leave(event.getSessionId());
    }
}
