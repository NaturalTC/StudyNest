package com.github.wsustudygroupapp.controller;

import com.github.wsustudygroupapp.dto.AiChatRequest;
import com.github.wsustudygroupapp.dto.AiChatResponse;
import com.github.wsustudygroupapp.service.AiService;
import com.github.wsustudygroupapp.service.ChatAccessService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@Tag(name = "AI Assistant", description = "ChatGPT-powered study assistant for group chat")
@RestController
@RequestMapping("/ai")
public class AiController {

    private final AiService aiService;
    private final ChatAccessService chatAccessService;

    public AiController(AiService aiService, ChatAccessService chatAccessService) {
        this.aiService = aiService;
        this.chatAccessService = chatAccessService;
    }

    @Operation(summary = "Ask the AI study assistant a question in the context of a study group")
    @PostMapping("/chat")
    public ResponseEntity<AiChatResponse> chat(
            @RequestBody AiChatRequest request,
            @AuthenticationPrincipal UserDetails userDetails) {
        // the question and answer are posted into the group, so members only
        chatAccessService.requireGroupMember(userDetails.getUsername(), request.getGroupId());
        return ResponseEntity.ok(aiService.chat(request, userDetails.getUsername()));
    }
}
