package com.github.wsustudygroupapp.controller;

import com.github.wsustudygroupapp.model.Message;
import com.github.wsustudygroupapp.service.ChatService;
import com.github.wsustudygroupapp.service.ChatAccessService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@Tag(name = "Direct Messages", description = "REST endpoint for loading direct message history")
@RestController
@RequestMapping("/dm")
public class DmController {

    private final ChatService chatService;
    private final ChatAccessService chatAccessService;

    public DmController(ChatService chatService, ChatAccessService chatAccessService) {
        this.chatService = chatService;
        this.chatAccessService = chatAccessService;
    }

    @Operation(summary = "Get the message history for a direct message room")
    @GetMapping("/{dmRoomId}/messages")
    public ResponseEntity<List<Message>> getDmHistory(@PathVariable String dmRoomId,
                                                      @AuthenticationPrincipal UserDetails userDetails) {
        chatAccessService.requireDmParticipant(userDetails.getUsername(), dmRoomId);
        return ResponseEntity.ok(chatService.getDmHistory(dmRoomId));
    }
}
