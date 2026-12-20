package com.github.wsustudygroupapp.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/** One photo or file shared in a group chat, as listed in the group's Files view. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "A photo or document shared in a group chat")
public class GroupFileDTO {

    @Schema(description = "ID of the chat message the file was shared in", example = "42")
    private Long id;

    @Schema(description = "\"photo\" or \"file\"", example = "file")
    private String kind;

    @Schema(description = "S3 URL of the photo or file")
    private String url;

    @Schema(description = "Original file name (null for photos)", example = "Week 5 slides.pptx")
    private String fileName;

    @Schema(description = "Size in bytes (null for photos)", example = "2516582")
    private Long fileSize;

    @Schema(description = "Content type (null for photos)", example = "application/pdf")
    private String fileType;

    @Schema(description = "Display name of the student who shared it", example = "Jose Jimenez")
    private String senderName;

    @Schema(description = "When it was shared", example = "2026-04-01T19:30:00")
    private LocalDateTime sentAt;
}
