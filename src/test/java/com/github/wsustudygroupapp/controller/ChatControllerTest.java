package com.github.wsustudygroupapp.controller;

import com.github.wsustudygroupapp.dto.MessageDTO;
import com.github.wsustudygroupapp.service.ActiveDmTracker;
import com.github.wsustudygroupapp.service.ChatAccessService;
import com.github.wsustudygroupapp.service.ChatService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.security.Principal;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

// Socket messages can only carry text: attachments have to come through the upload endpoints.
@ExtendWith(MockitoExtension.class)
class ChatControllerTest {

    @Mock private ChatService chatService;
    @Mock private ActiveDmTracker activeDmTracker;
    @Mock private ChatAccessService chatAccessService;
    @InjectMocks private ChatController chatController;

    private final Principal principal = () -> "student@westfield.ma.edu";

    private MessageDTO forged() {
        MessageDTO dto = new MessageDTO();
        dto.setContent("totally the real slides");
        dto.setImageUrl("https://evil.example/x.png");
        dto.setFileUrl("https://evil.example/slides.pdf.exe");
        dto.setFileName("slides.pdf");
        dto.setFileSize(1234L);
        dto.setFileType("application/pdf");
        return dto;
    }

    private static void assertNoAttachment(MessageDTO dto) {
        assertNull(dto.getImageUrl());
        assertNull(dto.getFileUrl());
        assertNull(dto.getFileName());
        assertNull(dto.getFileSize());
        assertNull(dto.getFileType());
    }

    @Test
    void groupSocketMessageCantInjectAFile() {
        MessageDTO out = chatController.sendMessage(4L, forged(), principal);

        assertNoAttachment(out);
        assertEquals("totally the real slides", out.getContent());
        ArgumentCaptor<MessageDTO> saved = ArgumentCaptor.forClass(MessageDTO.class);
        verify(chatService).saveMessageFrom(eq("student@westfield.ma.edu"), saved.capture());
        assertNoAttachment(saved.getValue());
    }

    @Test
    void dmSocketMessageCantInjectAFile() {
        MessageDTO out = chatController.sendDirectMessage("dm-1-2", forged(), principal);

        assertNoAttachment(out);
        verify(chatService).saveMessageFrom(eq("student@westfield.ma.edu"), any());
    }
}
